import type { GameRoom } from '../game/GameRoom';

export class RoomManager {
  private rooms = new Map<string, GameRoom>();

  add(room: GameRoom): void {
    this.rooms.set(room.roomCode, room);
  }

  get(roomCode: string): GameRoom | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  remove(roomCode: string): void {
    this.rooms.delete(roomCode.toUpperCase());
  }

  has(roomCode: string): boolean {
    return this.rooms.has(roomCode.toUpperCase());
  }

  getAll(): Map<string, GameRoom> {
    return this.rooms;
  }

  generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code: string;
    do {
      code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  /** Clean up empty/finished rooms older than 30 minutes */
  cleanup(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      if (room.isEmpty() || (room.isFinished() && now - room.finishedAt > 30 * 60_000)) {
        this.rooms.delete(code);
      }
    }
  }
}

export const roomManager = new RoomManager();
