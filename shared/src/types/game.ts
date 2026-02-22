// ============================================================
// Secret Hitler — Shared Types
// Single source of truth for both client and server
// ============================================================

export type Role = 'liberal' | 'fascist' | 'hitler';
export type Party = 'liberal' | 'fascist';
export type Policy = 'liberal' | 'fascist';
export type Vote = 'ja' | 'nein';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type GameMode = 'multiplayer' | 'singleplayer';
export type ExecutiveAction =
  | 'policy_peek'
  | 'investigate_loyalty'
  | 'special_election'
  | 'execution';

export type Phase =
  | 'lobby'
  | 'role_reveal'
  | 'nomination'
  | 'voting'
  | 'vote_reveal'
  | 'legislative_president'
  | 'legislative_chancellor'
  | 'executive_peek'
  | 'executive_investigate'
  | 'executive_special_election'
  | 'executive_execution'
  | 'veto_request'
  | 'veto_response'
  | 'game_over';

// ── Player shapes ─────────────────────────────────────────

/** Everything about a player that is safe to broadcast to all clients */
export interface PublicPlayer {
  id: string;
  name: string;
  isAI: boolean;
  difficulty?: Difficulty;
  isAlive: boolean;
  isPresidentialCandidate: boolean;
  isChancellor: boolean;
  isFormerPresident: boolean;
  isFormerChancellor: boolean;
  /** True once a vote has been cast; value stays hidden until vote_reveal */
  hasVoted: boolean;
  /** ID of the player who investigated this player (only visible to that president) */
  investigatedBy?: string;
}

/** Secret info delivered only to the owning socket */
export interface PrivatePlayerInfo {
  role: Role;
  party: Party;
  /** Fellow fascist player IDs. Hitler gets [] in 7-10 player games. */
  knownFascistIds: string[];
  /** If player is Hitler, this is true */
  isHitler: boolean;
}

// ── Game State ────────────────────────────────────────────

/** Full game state broadcast to all clients (roles/hands never included) */
export interface GameState {
  roomCode: string;
  phase: Phase;
  players: PublicPlayer[];
  round: number;
  electionTracker: number;
  liberalPoliciesEnacted: number;
  fascistPoliciesEnacted: number;
  presidentialCandidateId: string;
  chancellorNomineeId: string | null;
  /** null until vote_reveal phase; then populated for all to see */
  votes: Record<string, Vote> | null;
  vetoUnlocked: boolean;
  vetoRequested: boolean;
  winner: 'liberal' | 'fascist' | null;
  winReason: string | null;
  chat: ChatMessage[];
  policiesRemaining: number;
  /** Which executive action is pending (if any) */
  pendingAction: ExecutiveAction | null;
  /** Result of investigate_loyalty (sent only to acting president, but stored for ref) */
  investigateResult?: { targetId: string; party: Party };
  /** ID of who triggered a special election (to handle ineligibility) */
  specialElectionCallerId?: string;
}

// ── Chat ──────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
  isAI: boolean;
  /** Typing indicator — true while AI is generating */
  isTyping?: boolean;
}

// ── Socket Event Payloads ─────────────────────────────────

// Client → Server
export interface CreateRoomPayload {
  playerName: string;
  mode: GameMode;
  aiCount?: number;
  difficulty?: Difficulty;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
}

export interface NominateChancellorPayload {
  roomCode: string;
  nomineeId: string;
}

export interface CastVotePayload {
  roomCode: string;
  vote: Vote;
}

export interface DiscardPolicyPayload {
  roomCode: string;
  policyIndex: number;
}

export interface EnactPolicyPayload {
  roomCode: string;
  policyIndex: number;
}

export interface ApproveVetoPayload {
  roomCode: string;
  approved: boolean;
}

export interface ExecutiveActionPayload {
  roomCode: string;
  targetId: string;
}

export interface SendChatPayload {
  roomCode: string;
  text: string;
}

// Server → Client
export interface RoleAssignedPayload {
  privateInfo: PrivatePlayerInfo;
}

export interface PresidentHandPayload {
  policies: Policy[];
}

export interface ChancellorHandPayload {
  policies: Policy[];
}

export interface PeekResultPayload {
  policies: Policy[];
}

export interface InvestigateResultPayload {
  targetId: string;
  targetName: string;
  party: Party;
}

export interface GameOverPayload {
  gameState: GameState;
  allRoles: Record<string, PrivatePlayerInfo>;
}

export interface VotesRevealedPayload {
  votes: Record<string, Vote>;
  passed: boolean;
  gameState: GameState;
}
