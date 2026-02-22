import type { Server, Socket } from 'socket.io';
import type {
  CreateRoomPayload,
  JoinRoomPayload,
  NominateChancellorPayload,
  CastVotePayload,
  DiscardPolicyPayload,
  EnactPolicyPayload,
  ApproveVetoPayload,
  ExecutiveActionPayload,
  SendChatPayload,
} from '@secret-hitler/shared';
import { roomManager } from '../rooms/RoomManager';
import { GameRoom } from '../game/GameRoom';
import { emitToRoom } from './emitters';

export function registerHandlers(io: Server, socket: Socket): void {
  // ── Create Room ────────────────────────────────────────
  socket.on('create_room', (payload: CreateRoomPayload) => {
    try {
      const { playerName, mode, aiCount = 0, difficulty = 'medium' } = payload;
      if (!playerName?.trim()) {
        socket.emit('error', { message: 'Player name is required' });
        return;
      }

      const roomCode = roomManager.generateRoomCode();
      const room = new GameRoom(roomCode, mode, difficulty, io);
      roomManager.add(room);

      const humanPlayer = room.addHumanPlayer(socket, playerName.trim());

      if (mode === 'singleplayer' && aiCount > 0) {
        room.addAIPlayers(aiCount, difficulty);
      }

      // Tell this socket their own player ID
      socket.emit('my_player_id', { playerId: humanPlayer.id });
      socket.emit('room_created', {
        roomCode,
        gameState: room.getCurrentState(),
      });
    } catch (e: unknown) {
      socket.emit('error', { message: (e as Error).message });
    }
  });

  // ── Join Room ──────────────────────────────────────────
  socket.on('join_room', (payload: JoinRoomPayload) => {
    try {
      const { roomCode, playerName } = payload;
      const room = roomManager.get(roomCode);
      if (!room) {
        socket.emit('error', { message: 'Room not found' });
        return;
      }
      if (room.getPlayerCount() >= 10) {
        socket.emit('error', { message: 'Room is full (max 10 players)' });
        return;
      }
      if (room.getCurrentState().phase !== 'lobby') {
        socket.emit('error', { message: 'Game already started' });
        return;
      }

      const humanPlayer = room.addHumanPlayer(socket, playerName.trim());
      socket.emit('my_player_id', { playerId: humanPlayer.id });
      emitToRoom(io, roomCode, 'game_state', room.getCurrentState());
    } catch (e: unknown) {
      socket.emit('error', { message: (e as Error).message });
    }
  });

  // ── Start Game ─────────────────────────────────────────
  socket.on('start_game', (payload: { roomCode: string }) => {
    try {
      const room = roomManager.get(payload.roomCode);
      if (!room) { socket.emit('error', { message: 'Room not found' }); return; }
      if (!room.isHost(socket.id)) { socket.emit('error', { message: 'Only the host can start' }); return; }
      if (room.getPlayerCount() < 5) {
        socket.emit('error', { message: 'Need at least 5 players to start' });
        return;
      }
      room.startGame();
    } catch (e: unknown) {
      socket.emit('error', { message: (e as Error).message });
    }
  });

  // ── Nominate Chancellor ────────────────────────────────
  socket.on('nominate_chancellor', (payload: NominateChancellorPayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.nominateChancellor(playerId, payload.nomineeId);
    });
  });

  // ── Cast Vote ──────────────────────────────────────────
  socket.on('cast_vote', (payload: CastVotePayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.castVote(playerId, payload.vote);
    });
  });

  // ── President Discard ──────────────────────────────────
  socket.on('president_discard', (payload: DiscardPolicyPayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.presidentDiscard(playerId, payload.policyIndex);
    });
  });

  // ── Chancellor Enact ───────────────────────────────────
  socket.on('chancellor_enact', (payload: EnactPolicyPayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.chancellorEnact(playerId, payload.policyIndex);
    });
  });

  // ── Request Veto ───────────────────────────────────────
  socket.on('request_veto', (payload: { roomCode: string }) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.requestVeto(playerId);
    });
  });

  // ── Approve / Reject Veto ──────────────────────────────
  socket.on('approve_veto', (payload: ApproveVetoPayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.approveVeto(playerId, payload.approved);
    });
  });

  // ── Executive Action ───────────────────────────────────
  socket.on('executive_action', (payload: ExecutiveActionPayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.executeAction(playerId, payload.targetId);
    });
  });

  // ── Send Chat ──────────────────────────────────────────
  socket.on('send_chat', (payload: SendChatPayload) => {
    withRoom(socket, payload.roomCode, (room) => {
      const playerId = room.getPlayerId(socket.id);
      if (!playerId) return;
      room.sendChat(playerId, payload.text.slice(0, 300));
    });
  });

  // ── Disconnect ─────────────────────────────────────────
  socket.on('disconnect', () => {
    for (const [code, room] of roomManager.getAll()) {
      if (room.getPlayerId(socket.id)) {
        room.removePlayer(socket.id);
        if (room.isEmpty()) {
          roomManager.remove(code);
        } else {
          emitToRoom(io, code, 'game_state', room.getCurrentState());
        }
        break;
      }
    }
  });
}

// ── Helper ─────────────────────────────────────────────────

function withRoom(socket: Socket, roomCode: string, fn: (room: GameRoom) => void): void {
  const room = roomManager.get(roomCode);
  if (!room) {
    socket.emit('error', { message: 'Room not found' });
    return;
  }
  try {
    fn(room);
  } catch (e: unknown) {
    socket.emit('error', { message: (e as Error).message });
  }
}
