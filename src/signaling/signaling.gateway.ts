import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SignalingService } from './services/signaling.service';
import { CallStateService } from './services/call-state.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class SignalingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private signalingService: SignalingService,
    private callStateService: CallStateService,
    private usersService: UsersService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake?.auth?.token ||
        client.handshake?.headers?.authorization?.split(' ')[1];

      if (!token) {
        client.disconnect();
        return;
      }

      const secret =
        this.configService.get<string>('JWT_SECRET') ||
        'your-secret-key-change-in-production';
      const payload = this.jwtService.verify(token, { secret });

      client['userId'] = payload.userId;
      client['mobile'] = payload.mobile;

      this.signalingService.storeConnection(payload.userId, client.id);

      await this.usersService.updatePresence(payload.userId, true);

      client.emit('authenticated', {
        success: true,
        userId: payload.userId,
      });

      console.log(`User ${payload.userId} connected via socket ${client.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('WebSocket authentication failed:', message);
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client['userId'];
    if (!userId) return;

    console.log(`User ${userId} disconnected from socket ${client.id}`);

    const activeCall = this.callStateService.getUserActiveCall(userId);
    if (activeCall) {
      const otherUserId =
        activeCall.callerId === userId
          ? activeCall.calleeId
          : activeCall.callerId;
      const otherSocketId = this.signalingService.getSocketId(otherUserId);

      if (otherSocketId) {
        this.server.to(otherSocketId).emit('call-ended', {
          callId: activeCall.callId,
          reason: 'connection_lost',
        });
      }

      this.callStateService.endCall(activeCall.callId);
    }

    this.signalingService.removeConnection(userId);

    await this.usersService.updatePresence(userId, false);
  }

  @SubscribeMessage('call-initiate')
  handleCallInitiate(@ConnectedSocket() client: Socket, @MessageBody() data: any) {
    const { callId, callerId, callerName, calleeId, callType } = data;

    const calleeSocketId = this.signalingService.getSocketId(calleeId);
    if (!calleeSocketId) {
      client.emit('call-failed', {
        callId,
        reason: 'user_offline',
        message: 'User is not available',
      });
      return;
    }

    if (this.callStateService.isUserInCall(calleeId)) {
      client.emit('call-failed', {
        callId,
        reason: 'user_busy',
        message: 'User is busy',
      });
      return;
    }

    this.callStateService.createCall({
      callId,
      callerId,
      calleeId,
      callType,
    });

    this.server.to(calleeSocketId).emit('incoming-call', {
      callId,
      callerId,
      callerName,
      callType,
    });

    console.log(`Call initiated: ${callerId} -> ${calleeId}`);
  }

  @SubscribeMessage('call-accept')
  handleCallAccept(@ConnectedSocket() client: Socket, @MessageBody() data: any) {
    const { callId, calleeId } = data;

    const call = this.callStateService.getCall(callId);
    if (!call) {
      client.emit('error', { code: 'INVALID_CALL', message: 'Call not found' });
      return;
    }

    this.callStateService.updateCallStatus(callId, 'accepted');

    const callerSocketId = this.signalingService.getSocketId(call.callerId);
    if (callerSocketId) {
      this.server.to(callerSocketId).emit('call-accepted', {
        callId,
        calleeId,
      });
    }

    console.log(`Call accepted: ${callId}`);
  }

  @SubscribeMessage('call-reject')
  handleCallReject(@ConnectedSocket() client: Socket, @MessageBody() data: any) {
    const { callId, calleeId, reason } = data;

    const call = this.callStateService.getCall(callId);
    if (!call) {
      return;
    }

    this.callStateService.endCall(callId);

    const callerSocketId = this.signalingService.getSocketId(call.callerId);
    if (callerSocketId) {
      this.server.to(callerSocketId).emit('call-rejected', {
        callId,
        reason: reason || 'rejected',
      });
    }

    console.log(`Call rejected: ${callId}`);
  }

  @SubscribeMessage('webrtc-offer')
  handleWebRTCOffer(@ConnectedSocket() client: Socket, @MessageBody() data: any) {
    const { callId, senderId, receiverId, sdp } = data;

    const receiverSocketId = this.signalingService.getSocketId(receiverId);
    if (!receiverSocketId) {
      client.emit('error', {
        code: 'USER_OFFLINE',
        message: 'Receiver is offline',
      });
      return;
    }

    this.server.to(receiverSocketId).emit('webrtc-offer', {
      callId,
      senderId,
      receiverId,
      sdp,
    });

    console.log(`WebRTC offer forwarded: ${senderId} -> ${receiverId}`);
  }

  @SubscribeMessage('webrtc-answer')
  handleWebRTCAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: any,
  ) {
    const { callId, senderId, receiverId, sdp } = data;

    const receiverSocketId = this.signalingService.getSocketId(receiverId);
    if (!receiverSocketId) {
      client.emit('error', {
        code: 'USER_OFFLINE',
        message: 'Receiver is offline',
      });
      return;
    }

    this.callStateService.updateCallStatus(callId, 'connected');

    this.server.to(receiverSocketId).emit('webrtc-answer', {
      callId,
      senderId,
      receiverId,
      sdp,
    });

    console.log(`WebRTC answer forwarded: ${senderId} -> ${receiverId}`);
  }

  @SubscribeMessage('webrtc-ice-candidate')
  handleICECandidate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: any,
  ) {
    const { callId, senderId, receiverId, candidate } = data;

    const receiverSocketId = this.signalingService.getSocketId(receiverId);
    if (!receiverSocketId) {
      return;
    }

    this.server.to(receiverSocketId).emit('webrtc-ice-candidate', {
      callId,
      senderId,
      receiverId,
      candidate,
    });
  }

  @SubscribeMessage('call-end')
  handleCallEnd(@ConnectedSocket() client: Socket, @MessageBody() data: any) {
    const { callId, endedBy, reason } = data;

    const call = this.callStateService.getCall(callId);
    if (!call) {
      return;
    }

    this.callStateService.endCall(callId);

    const otherUserId =
      call.callerId === endedBy ? call.calleeId : call.callerId;
    const otherSocketId = this.signalingService.getSocketId(otherUserId);

    if (otherSocketId) {
      this.server.to(otherSocketId).emit('call-ended', {
        callId,
        reason: reason || 'user_hangup',
      });
    }

    console.log(`Call ended: ${callId} by ${endedBy}`);
  }
}
