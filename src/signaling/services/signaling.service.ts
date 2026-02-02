import { Injectable } from '@nestjs/common';

@Injectable()
export class SignalingService {
  private connections: Map<string, string> = new Map(); // userId -> socketId
  private socketToUser: Map<string, string> = new Map(); // socketId -> userId

  storeConnection(userId: string, socketId: string): void {
    this.connections.set(userId, socketId);
    this.socketToUser.set(socketId, userId);
  }

  removeConnection(userId: string): void {
    const socketId = this.connections.get(userId);
    if (socketId) {
      this.socketToUser.delete(socketId);
    }
    this.connections.delete(userId);
  }

  getSocketId(userId: string): string | null {
    return this.connections.get(userId) || null;
  }

  getUserIdBySocketId(socketId: string): string | null {
    return this.socketToUser.get(socketId) || null;
  }

  isUserOnline(userId: string): boolean {
    return this.connections.has(userId);
  }
}
