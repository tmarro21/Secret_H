import type { Server } from 'socket.io';

/** Emit an event to every client in a room */
export function emitToRoom(io: Server, roomCode: string, event: string, data: unknown): void {
  io.to(roomCode).emit(event, data);
}

/** Emit a private event to a single socket (role, hand, peek, investigate) */
export function emitToPlayer(io: Server, socketId: string, event: string, data: unknown): void {
  io.to(socketId).emit(event, data);
}

/** Alias for emitToPlayer — semantically clear for private game info */
export function emitPrivateInfo(io: Server, socketId: string, event: string, data: unknown): void {
  io.to(socketId).emit(event, data);
}
