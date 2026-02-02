import { Injectable } from '@nestjs/common';
import { CallState, CallStatus } from '../types/call-state.types';

@Injectable()
export class CallStateService {
  private activeCalls: Map<string, CallState> = new Map();

  createCall(callData: Partial<CallState>): CallState {
    const callState: CallState = {
      callId: callData.callId!,
      callerId: callData.callerId!,
      calleeId: callData.calleeId!,
      callType: callData.callType!,
      status: 'initiated',
      startedAt: new Date(),
    };
    this.activeCalls.set(callState.callId, callState);
    return callState;
  }

  getCall(callId: string): CallState | null {
    return this.activeCalls.get(callId) || null;
  }

  updateCallStatus(callId: string, status: CallStatus): void {
    const call = this.activeCalls.get(callId);
    if (call) {
      call.status = status;
      if (status === 'connected' && !call.connectedAt) {
        call.connectedAt = new Date();
      }
      if (status === 'ended') {
        call.endedAt = new Date();
      }
    }
  }

  isUserInCall(userId: string): boolean {
    for (const call of this.activeCalls.values()) {
      if (
        (call.callerId === userId || call.calleeId === userId) &&
        call.status !== 'ended'
      ) {
        return true;
      }
    }
    return false;
  }

  getUserActiveCall(userId: string): CallState | null {
    for (const call of this.activeCalls.values()) {
      if (
        (call.callerId === userId || call.calleeId === userId) &&
        call.status !== 'ended'
      ) {
        return call;
      }
    }
    return null;
  }

  endCall(callId: string): void {
    this.activeCalls.delete(callId);
  }
}
