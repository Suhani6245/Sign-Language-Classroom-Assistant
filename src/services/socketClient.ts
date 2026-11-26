import type { CaptionEntry, ClassroomRoom } from '../types';

export type SocketMessage = 
  | { type: 'NEW_CAPTION'; caption: CaptionEntry }
  | { type: 'UPDATE_INTERIM_CAPTION'; caption: CaptionEntry }
  | { type: 'CLEAR_CAPTIONS'; roomId: string }
  | { type: 'ROOM_STATE'; room: ClassroomRoom }
  | { type: 'STUDENT_JOINED'; studentName: string }
  | { type: 'TEACHER_STATUS'; isLive: boolean };

export class ClassroomSocketClient {
  private ws: WebSocket | null = null;
  private channel: BroadcastChannel | null = null;
  private roomId: string;
  private onMessageCallbacks: ((msg: SocketMessage) => void)[] = [];
  private isConnected = false;
  private reconnectTimeout: any = null;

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
      // In Vite dev, port 3000 proxies /ws to backend on port 5000
      const host = window.location.port === '3000' 
        ? `${window.location.hostname}:5000` 
        : window.location.host;
      const wsUrl = `${protocol}//${host}/ws/${this.roomId}`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as SocketMessage;
          this.notify(data);
        } catch {
          // Ignore malformed payloads
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.reconnectTimeout = setTimeout(() => this.connectWebSocket(), 3000);
      };

      this.ws.onerror = () => {
        this.isConnected = false;
        // Non-blocking graceful fallback to BroadcastChannel
      };
    } catch {
      this.isConnected = false;
    }
  }

  public send(msg: SocketMessage): void {
    this.channel?.postMessage(msg);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(msg));
      } catch {
        // Fallback
      }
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

  public setRoom(roomId: string): void {
    this.roomId = roomId;
    if (this.channel) {
      this.channel.close();
      this.channel = new BroadcastChannel(`signvani_room_${roomId}`);
      this.channel.onmessage = (event) => this.notify(event.data);
    }
    if (this.ws) {
      this.ws.close();
      this.connectWebSocket();
    }
  }

  public getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

export const socketClient = new ClassroomSocketClient('class-101');
