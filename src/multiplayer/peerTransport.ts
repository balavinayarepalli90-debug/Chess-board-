import Peer, { DataConnection } from 'peerjs';
import { ConnectionStatus, MultiplayerMessage, MultiplayerTransport } from './transport';

export function roomCodeToPeerId(roomCode: string): string {
  return `chessboard-room-${roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export class PeerJSMultiplayerTransport implements MultiplayerTransport {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private statusCb: ((s: ConnectionStatus) => void) | null = null;
  private msgCb: ((m: MultiplayerMessage) => void) | null = null;

  public async createRoom(
    roomCode: string,
    onMessage: (msg: MultiplayerMessage) => void,
    onStatus: (s: ConnectionStatus) => void
  ): Promise<void> {
    this.disconnect();
    this.msgCb = onMessage;
    this.statusCb = onStatus;
    onStatus('waiting');

    const peerId = roomCodeToPeerId(roomCode);
    await new Promise<void>((resolve, reject) => {
      const peer = new Peer(peerId, { debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        resolve();
      }, 6000);

      peer.on('open', () => {
        window.clearTimeout(timeout);
        onStatus('waiting');
        resolve();
      });

      peer.on('connection', (connection) => {
        this.attachConnection(connection);
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        if (err.type === 'unavailable-id') {
          reject(new Error('Room code already in use. Try creating a new room.'));
        } else {
          onStatus('reconnecting');
        }
      });

      peer.on('disconnected', () => {
        onStatus('reconnecting');
      });
    });
  }

  public async joinRoom(
    roomCode: string,
    onMessage: (msg: MultiplayerMessage) => void,
    onStatus: (s: ConnectionStatus) => void
  ): Promise<void> {
    this.disconnect();
    this.msgCb = onMessage;
    this.statusCb = onStatus;
    onStatus('connecting');

    const targetId = roomCodeToPeerId(roomCode);
    await new Promise<void>((resolve, reject) => {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        reject(new Error('Connection timed out. Check the room code and make sure the host is waiting.'));
      }, 10_000);

      peer.on('open', () => {
        const connection = peer.connect(targetId, { reliable: true });
        this.attachConnection(connection, () => {
          window.clearTimeout(timeout);
          resolve();
        });
      });

      peer.on('error', () => {
        window.clearTimeout(timeout);
        onStatus('disconnected');
        reject(new Error('Could not reach host room. Verify the 6-character code.'));
      });
    });
  }

  private attachConnection(connection: DataConnection, onOpen?: () => void) {
    this.conn = connection;
    connection.on('open', () => {
      this.statusCb?.('connected');
      onOpen?.();
    });
    connection.on('data', (data) => {
      if (data && typeof data === 'object' && 'type' in (data as Record<string, unknown>)) {
        this.msgCb?.(data as MultiplayerMessage);
      }
    });
    connection.on('close', () => {
      this.statusCb?.('reconnecting');
    });
    connection.on('error', () => {
      this.statusCb?.('reconnecting');
    });
  }

  public send(msg: MultiplayerMessage) {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  public disconnect() {
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}

// Lightweight Friend Presence & Challenge Service over PeerJS
export class FriendPresenceService {
  private peer: Peer | null = null;
  private onMessageCb: ((msg: MultiplayerMessage) => void) | null = null;

  public start(myPeerId: string, onMessage: (msg: MultiplayerMessage) => void) {
    this.stop();
    this.onMessageCb = onMessage;
    try {
      const peer = new Peer(myPeerId, { debug: 0 });
      this.peer = peer;
      peer.on('connection', (conn) => {
        conn.on('data', (data) => {
          if (!data || typeof data !== 'object') return;
          const msg = data as MultiplayerMessage;
          if (msg.type === 'ping') {
            conn.send({
              type: 'pong',
              fromCode: myPeerId.replace('chessboard-user-', ''),
              fromName: '',
            } satisfies MultiplayerMessage);
          }
          this.onMessageCb?.(msg);
        });
      });
      peer.on('error', () => {
        // Silently ignore presence broker errors so app remains offline-capable
      });
    } catch {
      // ignore
    }
  }

  public pingFriend(targetPeerId: string, myCode: string, myName: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.peer || this.peer.destroyed) {
        resolve(false);
        return;
      }
      let settled = false;
      const done = (val: boolean) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      const timer = window.setTimeout(() => done(false), 2600);
      try {
        const conn = this.peer.connect(targetPeerId, { reliable: true });
        conn.on('open', () => {
          conn.send({ type: 'ping', fromCode: myCode, fromName: myName } satisfies MultiplayerMessage);
        });
        conn.on('data', (d) => {
          if (d && typeof d === 'object' && (d as MultiplayerMessage).type === 'pong') {
            window.clearTimeout(timer);
            conn.close();
            done(true);
          }
        });
        conn.on('error', () => {
          window.clearTimeout(timer);
          done(false);
        });
      } catch {
        window.clearTimeout(timer);
        done(false);
      }
    });
  }

  public sendChallenge(targetPeerId: string, msg: MultiplayerMessage): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.peer || this.peer.destroyed) {
        resolve(false);
        return;
      }
      let settled = false;
      const done = (val: boolean) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      const timer = window.setTimeout(() => done(false), 3000);
      try {
        const conn = this.peer.connect(targetPeerId, { reliable: true });
        conn.on('open', () => {
          conn.send(msg);
          window.clearTimeout(timer);
          window.setTimeout(() => conn.close(), 400);
          done(true);
        });
        conn.on('error', () => {
          window.clearTimeout(timer);
          done(false);
        });
      } catch {
        window.clearTimeout(timer);
        done(false);
      }
    });
  }

  public stop() {
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}

export const friendPresence = new FriendPresenceService();
