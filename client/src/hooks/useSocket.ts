import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  GameState,
  PrivatePlayerInfo,
  Policy,
  ChatMessage,
  Vote,
} from '@secret-hitler/shared';
import { useGameStore } from '../store/gameStore';

const SERVER_URL = 'http://localhost:3001';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SERVER_URL, { autoConnect: false });
  }
  return socket;
}

export function useSocket() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const s = getSocket();
    s.connect();

    s.on('connect', () => useGameStore.getState().setConnected(true));
    s.on('disconnect', () => useGameStore.getState().setConnected(false));

    // Server tells us our player ID immediately on create/join
    s.on('my_player_id', ({ playerId }: { playerId: string }) => {
      const store = useGameStore.getState();
      // Store player ID; name will be updated when game_state arrives
      useGameStore.setState({ myPlayerId: playerId });
    });

    // Room created (host only)
    s.on('room_created', ({ roomCode, gameState }: { roomCode: string; gameState: GameState }) => {
      const store = useGameStore.getState();
      store.setRoomCode(roomCode);
      store.setGameState(gameState);
      // Identify name from the game state using our known playerId
      const myId = useGameStore.getState().myPlayerId;
      const me = myId ? gameState.players.find((p) => p.id === myId) : gameState.players.find((p) => !p.isAI);
      if (me) store.setMyIdentity(me.id, me.name);
    });

    // Any game state update
    s.on('game_state', (gameState: GameState) => {
      const store = useGameStore.getState();
      store.setGameState(gameState);
      // Set room code if not yet set (e.g., after join_room)
      if (!store.roomCode) {
        store.setRoomCode(gameState.roomCode);
      }
      // Resolve name if we have an ID but no name yet
      if (store.myPlayerId && !store.myPlayerName) {
        const me = gameState.players.find((p) => p.id === store.myPlayerId);
        if (me) store.setMyIdentity(me.id, me.name);
      }
    });

    // Private role assignment
    s.on('role_assigned', ({ privateInfo }: { privateInfo: PrivatePlayerInfo }) => {
      useGameStore.getState().setPrivateInfo(privateInfo);
    });

    // President's 3-card hand
    s.on('president_hand', ({ policies }: { policies: Policy[] }) => {
      useGameStore.getState().setMyHand(policies);
    });

    // Chancellor's 2-card hand
    s.on('chancellor_hand', ({ policies }: { policies: Policy[] }) => {
      useGameStore.getState().setMyHand(policies);
    });

    // Peek result (president only)
    s.on('peek_result', ({ policies }: { policies: Policy[] }) => {
      useGameStore.getState().setPeekResult(policies);
    });

    // Investigate result (president only)
    s.on('investigate_result', (result: { targetId: string; targetName: string; party: import('@secret-hitler/shared').Party }) => {
      useGameStore.getState().setInvestigateResult(result);
    });

    // Votes revealed
    s.on('votes_revealed', ({ votes, passed, gameState }: { votes: Record<string, Vote>; passed: boolean; gameState: GameState }) => {
      useGameStore.getState().setVotesRevealed(votes, passed);
      useGameStore.getState().setGameState(gameState);
    });

    // Chat messages
    s.on('chat_message', (msg: ChatMessage) => {
      useGameStore.getState().addLiveChat(msg);
    });

    // Game over
    s.on('game_over', ({ gameState, allRoles }: { gameState: GameState; allRoles: Record<string, PrivatePlayerInfo> }) => {
      useGameStore.getState().setGameState(gameState);
      useGameStore.getState().setAllRoles(allRoles);
    });

    // Error
    s.on('error', ({ message }: { message: string }) => {
      useGameStore.getState().setError(message);
    });
  }, []);

  return getSocket();
}
