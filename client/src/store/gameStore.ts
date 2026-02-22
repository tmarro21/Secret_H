import { create } from 'zustand';
import type {
  GameState,
  PrivatePlayerInfo,
  Policy,
  Vote,
  ChatMessage,
} from '@secret-hitler/shared';

export interface GameStore {
  // Connection
  connected: boolean;
  setConnected: (v: boolean) => void;

  // Identity
  myPlayerId: string | null;
  myPlayerName: string | null;
  setMyIdentity: (id: string, name: string) => void;

  // Room
  roomCode: string | null;
  setRoomCode: (code: string) => void;

  // Game State (public, from server)
  gameState: GameState | null;
  setGameState: (state: GameState) => void;

  // Private info (role, party, known allies)
  privateInfo: PrivatePlayerInfo | null;
  setPrivateInfo: (info: PrivatePlayerInfo) => void;

  // Cards dealt to me this phase
  myHand: Policy[] | null;
  setMyHand: (hand: Policy[] | null) => void;

  // Peek result (president only)
  peekResult: Policy[] | null;
  setPeekResult: (policies: Policy[] | null) => void;

  // Investigate result
  investigateResult: { targetId: string; targetName: string; party: import('@secret-hitler/shared').Party } | null;
  setInvestigateResult: (r: { targetId: string; targetName: string; party: import('@secret-hitler/shared').Party } | null) => void;

  // My pending vote (UI state)
  myVote: Vote | null;
  setMyVote: (v: Vote | null) => void;

  // Votes revealed
  revealedVotes: Record<string, Vote> | null;
  votePassed: boolean | null;
  setVotesRevealed: (votes: Record<string, Vote>, passed: boolean) => void;

  // Roles at game over
  allRoles: Record<string, PrivatePlayerInfo> | null;
  setAllRoles: (roles: Record<string, PrivatePlayerInfo>) => void;

  // Error
  error: string | null;
  setError: (msg: string | null) => void;

  // Chat (additional messages that come in live, merged with gameState.chat)
  liveChat: ChatMessage[];
  addLiveChat: (msg: ChatMessage) => void;
  clearLiveChat: () => void;

  // Reset
  reset: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  connected: false,
  setConnected: (v) => set({ connected: v }),

  myPlayerId: null,
  myPlayerName: null,
  setMyIdentity: (id, name) => set({ myPlayerId: id, myPlayerName: name }),

  roomCode: null,
  setRoomCode: (code) => set({ roomCode: code }),

  gameState: null,
  setGameState: (state) => set({ gameState: state }),

  privateInfo: null,
  setPrivateInfo: (info) => set({ privateInfo: info }),

  myHand: null,
  setMyHand: (hand) => set({ myHand: hand }),

  peekResult: null,
  setPeekResult: (policies) => set({ peekResult: policies }),

  investigateResult: null,
  setInvestigateResult: (r) => set({ investigateResult: r }),

  myVote: null,
  setMyVote: (v) => set({ myVote: v }),

  revealedVotes: null,
  votePassed: null,
  setVotesRevealed: (votes, passed) => set({ revealedVotes: votes, votePassed: passed }),

  allRoles: null,
  setAllRoles: (roles) => set({ allRoles: roles }),

  error: null,
  setError: (msg) => set({ error: msg }),

  liveChat: [],
  addLiveChat: (msg) =>
    set((s) => ({ liveChat: [...s.liveChat.slice(-100), msg] })),
  clearLiveChat: () => set({ liveChat: [] }),

  reset: () =>
    set({
      roomCode: null,
      gameState: null,
      privateInfo: null,
      myHand: null,
      peekResult: null,
      investigateResult: null,
      myVote: null,
      revealedVotes: null,
      votePassed: null,
      allRoles: null,
      error: null,
      liveChat: [],
    }),
}));
