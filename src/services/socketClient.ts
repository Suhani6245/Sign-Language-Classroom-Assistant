import type { CaptionEntry, ClassroomRoom, MeetingParticipant } from '../types';

export type SocketMessage = 
  | { type: 'NEW_CAPTION'; caption: CaptionEntry }
  | { type: 'UPDATE_INTERIM_CAPTION'; caption: CaptionEntry }
  | { type: 'CLEAR_CAPTIONS'; roomId: string }
  | { type: 'ROOM_STATE'; room: ClassroomRoom }
  | { type: 'STUDENT_JOINED'; studentName: string }
  | { type: 'TEACHER_STATUS'; isLive: boolean }
  | { type: 'PARTICIPANT_UPDATE'; id: string; role: 'teacher' | 'student'; name: string; isMicOn: boolean; isCamOn: boolean }
  | { type: 'JOIN_MEETING'; participant: MeetingParticipant }
  | { type: 'LEAVE_MEETING'; participantId: string }
  | { type: 'MEETING_PARTICIPANTS'; participants: MeetingParticipant[] }
  | {
      type: 'WEBRTC_SIGNAL';
      senderId: string;
      targetId: string;
      description?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    };

export class ClassroomSocketClient {
  private ws: WebSocket | null = null;
  private channel: BroadcastChannel | null = null;
  private roomId: string;
  private onMessageCallbacks: ((msg: SocketMessage) => void)[] = [];
  private isConnected = false;
  private reconnectTimeout: any = null;
  private pendingMessages: SocketMessage[] = [];
  private connectionCallbacks: ((connected: boolean) => void)[] = [];

  constructor(roomId = 'class-101') {
    this.roomId = roomId;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(`signvani_room_${roomId}`);
      this.channel.onmessage = (event) => {
        this.notify(event.data);
      };
    }
    this.connectWebSocket();
  }

  private connectWebSocket(): void {
    if (typeof window === 'undefined') return;

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.port === '3000'
        ? `${window.location.hostname}:5000`
        : window.location.host;
      const baseUrl = (import.meta.env.VITE_WS_URL?.trim() || `${protocol}//${host}`).replace(/\/+$/, '');
      const wsUrl = `${baseUrl}/ws/${encodeURIComponent(this.roomId)}`;

      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.isConnected = true;
        this.notifyConnectionStatus();
        for (const message of this.pendingMessages.splice(0)) {
          ws.send(JSON.stringify(message));
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as SocketMessage;
          this.notify(data);
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.isConnected = false;
        this.notifyConnectionStatus();
        this.reconnectTimeout = setTimeout(() => this.connectWebSocket(), 3000);
      };

      ws.onerror = () => {
        if (this.ws !== ws) return;
        this.isConnected = false;
        this.notifyConnectionStatus();
      };
    } catch {
      this.isConnected = false;
      this.notifyConnectionStatus();
    }
  }

  public send(msg: SocketMessage): void {
    const isWsOpen = Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);

    if (isWsOpen && this.ws) {
      try {
        this.ws.send(JSON.stringify(msg));
        return;
      } catch {
        if (msg.type !== 'WEBRTC_SIGNAL') this.pendingMessages.push(msg);
      }
    } else if (msg.type !== 'WEBRTC_SIGNAL') {
      this.pendingMessages.push(msg);
    }

    // Only use BroadcastChannel as an offline fallback when WebSocket is unavailable
    // so WebRTC signals and meeting presence are never delivered twice.
    if (
      msg.type !== 'WEBRTC_SIGNAL' &&
      msg.type !== 'JOIN_MEETING' &&
      msg.type !== 'LEAVE_MEETING' &&
      msg.type !== 'PARTICIPANT_UPDATE'
    ) {
      this.channel?.postMessage(msg);
    }
  }

  public onMessage(cb: (msg: SocketMessage) => void): () => void {
    this.onMessageCallbacks.push(cb);
    return () => {
      this.onMessageCallbacks = this.onMessageCallbacks.filter((c) => c !== cb);
    };
  }

  private notify(msg: SocketMessage): void {
    for (const cb of this.onMessageCallbacks) {
      cb(msg);
    }
  }

  private notifyConnectionStatus(): void {
    for (const callback of this.connectionCallbacks) callback(this.isConnected);
  }

  public onConnectionStatus(callback: (connected: boolean) => void): () => void {
    this.connectionCallbacks.push(callback);
    callback(this.isConnected);
    return () => {
      this.connectionCallbacks = this.connectionCallbacks.filter((item) => item !== callback);
    };
  }

  public setRoom(roomId: string): void {
    if (this.roomId === roomId) return;
    this.roomId = roomId;
    this.pendingMessages = [];
    if (this.channel) {
      this.channel.close();
      this.channel = new BroadcastChannel(`signvani_room_${roomId}`);
      this.channel.onmessage = (event) => this.notify(event.data);
    }
    this.isConnected = false;
    this.notifyConnectionStatus();
    const previousSocket = this.ws;
    this.ws = null;
    previousSocket?.close();
    this.connectWebSocket();
  }

  public getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

export const socketClient = new ClassroomSocketClient('class-101');
