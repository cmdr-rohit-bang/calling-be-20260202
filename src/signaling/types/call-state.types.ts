export type CallStatus =
  | 'initiated'
  | 'ringing'
  | 'accepted'
  | 'connected'
  | 'ended';
export type CallType = 'audio' | 'video';

export interface CallState {
  callId: string;
  callerId: string;
  calleeId: string;
  callType: CallType;
  status: CallStatus;
  startedAt: Date;
  connectedAt?: Date;
  endedAt?: Date;
}
