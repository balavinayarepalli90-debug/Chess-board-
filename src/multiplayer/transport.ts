import { PieceColor, PieceType, TimeControl } from '../types/chess';

export type ConnectionStatus = 'idle' | 'waiting' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type MultiplayerMessage =
  | {
      type: 'hello';
      name: string;
      friendCode: string;
      hostColor?: PieceColor;
      timeControl?: TimeControl;
      pgn?: string;
      whiteMs?: number;
      blackMs?: number;
    }
  | {
      type: 'move';
      from: string;
      to: string;
      promotion?: PieceType;
      fen: string;
      whiteMs: number;
      blackMs: number;
    }
  | { type: 'draw_offer' }
  | { type: 'draw_accept' }
  | { type: 'draw_decline' }
  | { type: 'resign' }
  | { type: 'rematch_offer' }
  | { type: 'rematch_accept' }
  | { type: 'quick_chat'; text: string; sender: string }
  | { type: 'ping'; fromCode: string; fromName: string }
  | { type: 'pong'; fromCode: string; fromName: string }
  | {
      type: 'challenge_invite';
      roomCode: string;
      fromCode: string;
      fromName: string;
      timeControl: TimeControl;
      hostColor: PieceColor;
    }
  | { type: 'challenge_decline'; fromCode: string; fromName: string };

export interface MultiplayerTransport {
  createRoom(roomCode: string, onMessage: (msg: MultiplayerMessage) => void, onStatus: (s: ConnectionStatus) => void): Promise<void>;
  joinRoom(roomCode: string, onMessage: (msg: MultiplayerMessage) => void, onStatus: (s: ConnectionStatus) => void): Promise<void>;
  send(msg: MultiplayerMessage): void;
  disconnect(): void;
}
