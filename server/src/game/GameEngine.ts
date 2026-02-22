import { randomUUID as uuid } from 'crypto';
import type {
  GameState,
  Phase,
  Policy,
  Role,
  Party,
  Vote,
  PublicPlayer,
  PrivatePlayerInfo,
  ChatMessage,
  ExecutiveAction,
} from '@secret-hitler/shared';
import {
  INITIAL_DECK,
  ROLE_DISTRIBUTION,
  LIBERAL_POLICIES_TO_WIN,
  FASCIST_POLICIES_TO_WIN,
  getExecutiveAction,
} from './constants';

// ── Internal types (server-only) ──────────────────────────

export interface InternalPlayer {
  id: string;
  name: string;
  isAI: boolean;
  difficulty?: import('@secret-hitler/shared').Difficulty;
  role: Role;
  party: Party;
  isAlive: boolean;
  socketId: string | null; // null for AI
  isFormerPresident: boolean;
  isFormerChancellor: boolean;
  investigatedBy?: string;
}

export interface EngineEvent {
  type:
    | 'phase_changed'
    | 'votes_revealed'
    | 'policy_enacted'
    | 'executive_action'
    | 'chaos_policy'
    | 'game_over'
    | 'president_hand'
    | 'chancellor_hand'
    | 'peek_result'
    | 'investigate_result'
    | 'role_assigned';
  data: unknown;
}

// ── GameEngine ────────────────────────────────────────────

export class GameEngine {
  private players: InternalPlayer[] = [];
  private deck: Policy[] = [];
  private discardPile: Policy[] = [];
  private presidentHandCards: Policy[] = [];
  private chancellorHandCards: Policy[] = [];
  private presidentialCandidateIndex = 0;
  private phase: Phase = 'lobby';
  private round = 0;
  private electionTracker = 0;
  private liberalPoliciesEnacted = 0;
  private fascistPoliciesEnacted = 0;
  private chancellorNomineeId: string | null = null;
  private votes: Record<string, Vote> = {};
  private vetoUnlocked = false;
  private vetoRequested = false;
  private winner: 'liberal' | 'fascist' | null = null;
  private winReason: string | null = null;
  private chat: ChatMessage[] = [];
  private pendingAction: ExecutiveAction | null = null;
  private investigateResult?: { targetId: string; party: Party };
  private specialElectionCallerId?: string;
  private roomCode: string;

  /** Called whenever the engine emits an event that the room needs to handle */
  public onEvent: (event: EngineEvent) => void = () => {};

  constructor(roomCode: string) {
    this.roomCode = roomCode;
  }

  // ── Setup ──────────────────────────────────────────────

  addPlayer(player: Omit<InternalPlayer, 'role' | 'party' | 'isFormerPresident' | 'isFormerChancellor'>): void {
    this.players.push({
      ...player,
      role: 'liberal', // placeholder until startGame
      party: 'liberal',
      isFormerPresident: false,
      isFormerChancellor: false,
    });
  }

  removePlayer(id: string): void {
    this.players = this.players.filter((p) => p.id !== id);
  }

  getPlayerCount(): number {
    return this.players.length;
  }

  hasPlayer(id: string): boolean {
    return this.players.some((p) => p.id === id);
  }

  getPlayer(id: string): InternalPlayer | undefined {
    return this.players.find((p) => p.id === id);
  }

  getPlayerBySocketId(socketId: string): InternalPlayer | undefined {
    return this.players.find((p) => p.socketId === socketId);
  }

  getAIPlayers(): InternalPlayer[] {
    return this.players.filter((p) => p.isAI && p.isAlive);
  }

  getAlivePlayers(): InternalPlayer[] {
    return this.players.filter((p) => p.isAlive);
  }

  getPhase(): Phase {
    return this.phase;
  }

  getPresidentialCandidate(): InternalPlayer {
    return this.players.filter((p) => p.isAlive)[this.presidentialCandidateIndex % this.getAlivePlayers().length];
  }

  getChancellorNominee(): InternalPlayer | undefined {
    return this.chancellorNomineeId ? this.players.find((p) => p.id === this.chancellorNomineeId) : undefined;
  }

  getPresidentHandCards(): Policy[] {
    return this.presidentHandCards;
  }

  getChancellorHandCards(): Policy[] {
    return this.chancellorHandCards;
  }

  // ── Game Start ─────────────────────────────────────────

  startGame(): void {
    if (this.players.length < 5 || this.players.length > 10) {
      throw new Error('Need 5–10 players to start');
    }

    this.deck = this.shuffleDeck([...INITIAL_DECK]);
    this.assignRoles();

    this.presidentialCandidateIndex = 0;
    this.round = 1;
    this.electionTracker = 0;
    this.liberalPoliciesEnacted = 0;
    this.fascistPoliciesEnacted = 0;
    this.winner = null;
    this.winReason = null;
    this.chat = [];

    this.setPhase('role_reveal');

    // Emit role assignments to each player
    for (const player of this.players) {
      const knownFascistIds = this.getKnownFascistIds(player);
      this.emit('role_assigned', {
        playerId: player.id,
        privateInfo: {
          role: player.role,
          party: player.party,
          knownFascistIds,
          isHitler: player.role === 'hitler',
        } satisfies PrivatePlayerInfo,
      });
    }
  }

  advanceToNomination(): void {
    this.setPhase('nomination');
  }

  // ── Nomination ─────────────────────────────────────────

  nominateChancellor(nomineeId: string): void {
    if (this.phase !== 'nomination') throw new Error('Not nomination phase');
    const nominee = this.players.find((p) => p.id === nomineeId);
    if (!nominee || !nominee.isAlive) throw new Error('Invalid nominee');

    // Eligibility: cannot nominate last elected president or chancellor (with 5 player exception)
    const alivePlayers = this.getAlivePlayers();
    const lastPresident = alivePlayers.find((p) => p.isFormerPresident);
    const lastChancellor = alivePlayers.find((p) => p.isFormerChancellor);

    if (lastPresident && lastPresident.id === nomineeId) {
      throw new Error('Cannot nominate the last elected President');
    }
    if (lastChancellor && lastChancellor.id === nomineeId) {
      throw new Error('Cannot nominate the last elected Chancellor');
    }
    if (nomineeId === this.getPresidentialCandidate().id) {
      throw new Error('President cannot nominate themselves');
    }

    this.chancellorNomineeId = nomineeId;
    this.votes = {};
    this.setPhase('voting');
  }

  // ── Voting ─────────────────────────────────────────────

  castVote(playerId: string, vote: Vote): void {
    if (this.phase !== 'voting') throw new Error('Not voting phase');
    const player = this.players.find((p) => p.id === playerId && p.isAlive);
    if (!player) throw new Error('Invalid voter');

    this.votes[playerId] = vote;

    const aliveIds = this.getAlivePlayers().map((p) => p.id);
    const allVoted = aliveIds.every((id) => this.votes[id] !== undefined);

    if (allVoted) {
      this.resolveVote();
    }
  }

  private resolveVote(): void {
    const aliveCount = this.getAlivePlayers().length;
    const jaVotes = Object.values(this.votes).filter((v) => v === 'ja').length;
    const passed = jaVotes > aliveCount / 2;

    this.setPhase('vote_reveal');
    this.emit('votes_revealed', {
      votes: { ...this.votes },
      passed,
      gameState: this.buildPublicState(),
    });

    if (passed) {
      this.onVotePassed();
    } else {
      this.onVoteFailed();
    }
  }

  private onVotePassed(): void {
    // Mark current government
    const president = this.getPresidentialCandidate();
    const chancellor = this.players.find((p) => p.id === this.chancellorNomineeId)!;

    // Hitler chancellor win condition
    if (chancellor.role === 'hitler' && this.fascistPoliciesEnacted >= 3) {
      this.endGame('fascist', 'Hitler was elected Chancellor after 3 Fascist policies were enacted!');
      return;
    }

    // Clear former marks, set new
    for (const p of this.players) {
      p.isFormerPresident = false;
      p.isFormerChancellor = false;
    }
    president.isFormerPresident = true;
    chancellor.isFormerChancellor = true;

    this.electionTracker = 0;
    this.drawPresidentHand();
  }

  private onVoteFailed(): void {
    this.electionTracker++;

    if (this.electionTracker >= 3) {
      this.handleChaosPolicy();
    } else {
      this.advancePresidentialCandidate();
    }
  }

  // ── Legislative Session ────────────────────────────────

  private drawPresidentHand(): void {
    this.reshuffleDeckIfNeeded();
    this.presidentHandCards = this.deck.splice(0, 3);
    this.setPhase('legislative_president');
    this.emit('president_hand', {
      playerId: this.getPresidentialCandidate().id,
      policies: this.presidentHandCards,
    });
  }

  presidentDiscardPolicy(policyIndex: number): void {
    if (this.phase !== 'legislative_president') throw new Error('Not president legislative phase');
    if (policyIndex < 0 || policyIndex >= this.presidentHandCards.length) throw new Error('Invalid index');

    const discarded = this.presidentHandCards.splice(policyIndex, 1)[0];
    this.discardPile.push(discarded);
    this.chancellorHandCards = [...this.presidentHandCards];
    this.presidentHandCards = [];

    const chancellor = this.players.find((p) => p.id === this.chancellorNomineeId)!;
    this.setPhase('legislative_chancellor');
    this.emit('chancellor_hand', {
      playerId: chancellor.id,
      policies: this.chancellorHandCards,
    });
  }

  chancellorEnactPolicy(policyIndex: number): void {
    if (this.phase !== 'legislative_chancellor') throw new Error('Not chancellor legislative phase');
    if (policyIndex < 0 || policyIndex >= this.chancellorHandCards.length) throw new Error('Invalid index');

    const discardIndex = policyIndex === 0 ? 1 : 0;
    this.discardPile.push(this.chancellorHandCards[discardIndex]);
    const enacted = this.chancellorHandCards[policyIndex];
    this.chancellorHandCards = [];

    this.enactPolicy(enacted);
  }

  private enactPolicy(policy: Policy, fromChaos = false): void {
    if (policy === 'liberal') {
      this.liberalPoliciesEnacted++;
    } else {
      this.fascistPoliciesEnacted++;
    }

    this.emit('policy_enacted', { policy, fromChaos });

    if (policy === 'liberal' && this.liberalPoliciesEnacted >= LIBERAL_POLICIES_TO_WIN) {
      this.endGame('liberal', 'Liberals enacted 5 Liberal policies!');
      return;
    }
    if (policy === 'fascist' && this.fascistPoliciesEnacted >= FASCIST_POLICIES_TO_WIN) {
      this.endGame('fascist', 'Fascists enacted 6 Fascist policies!');
      return;
    }

    // Unlock veto at 5 fascist policies
    if (this.fascistPoliciesEnacted >= 5) {
      this.vetoUnlocked = true;
    }

    if (!fromChaos && policy === 'fascist') {
      const action = getExecutiveAction(this.players.length, this.fascistPoliciesEnacted);
      if (action) {
        this.pendingAction = action;
        this.triggerExecutiveAction(action);
        return;
      }
    }

    this.advancePresidentialCandidate();
  }

  // ── Veto ───────────────────────────────────────────────

  chancellorRequestVeto(): void {
    if (this.phase !== 'legislative_chancellor') throw new Error('Wrong phase for veto');
    if (!this.vetoUnlocked) throw new Error('Veto not unlocked yet');
    this.vetoRequested = true;
    this.setPhase('veto_response');
  }

  presidentRespondToVeto(approved: boolean): void {
    if (this.phase !== 'veto_response') throw new Error('Wrong phase');
    this.vetoRequested = false;

    if (approved) {
      // Both cards discarded
      this.discardPile.push(...this.chancellorHandCards);
      this.chancellorHandCards = [];
      this.electionTracker++;
  
      if (this.electionTracker >= 3) {
        this.handleChaosPolicy();
      } else {
        this.advancePresidentialCandidate();
      }
    } else {
      // Veto rejected, chancellor must enact
      this.setPhase('legislative_chancellor');
      this.emit('chancellor_hand', {
        playerId: this.chancellorNomineeId!,
        policies: this.chancellorHandCards,
      });
    }
  }

  // ── Executive Actions ──────────────────────────────────

  private triggerExecutiveAction(action: ExecutiveAction): void {
    const phaseMap: Record<ExecutiveAction, Phase> = {
      policy_peek: 'executive_peek',
      investigate_loyalty: 'executive_investigate',
      special_election: 'executive_special_election',
      execution: 'executive_execution',
    };
    this.setPhase(phaseMap[action]);
    this.emit('executive_action', { action });
  }

  /** Policy Peek: president looks at top 3 cards (no target needed) */
  executePolicyPeek(): void {
    if (this.phase !== 'executive_peek') throw new Error('Wrong phase');
    this.reshuffleDeckIfNeeded();
    const peeked = this.deck.slice(0, 3);
    this.emit('peek_result', {
      playerId: this.getPresidentialCandidate().id,
      policies: peeked,
    });
    // After president "acknowledges" peek, advance (handled by presidentAcknowledgePeek)
  }

  presidentAcknowledgePeek(): void {
    this.pendingAction = null;
    this.advancePresidentialCandidate();
  }

  /** Investigate Loyalty */
  executeInvestigateLoyalty(targetId: string): void {
    if (this.phase !== 'executive_investigate') throw new Error('Wrong phase');
    const target = this.players.find((p) => p.id === targetId && p.isAlive);
    if (!target) throw new Error('Invalid target');
    if (target.id === this.getPresidentialCandidate().id) throw new Error('Cannot investigate yourself');

    target.investigatedBy = this.getPresidentialCandidate().id;
    this.investigateResult = { targetId, party: target.party };

    this.emit('investigate_result', {
      playerId: this.getPresidentialCandidate().id,
      targetId,
      targetName: target.name,
      party: target.party,
    });
    this.pendingAction = null;
    this.advancePresidentialCandidate();
  }

  /** Special Election */
  executeSpecialElection(targetId: string): void {
    if (this.phase !== 'executive_special_election') throw new Error('Wrong phase');
    const target = this.players.find((p) => p.id === targetId && p.isAlive);
    if (!target) throw new Error('Invalid target');
    if (target.id === this.getPresidentialCandidate().id) throw new Error('Cannot choose yourself');

    this.specialElectionCallerId = this.getPresidentialCandidate().id;
    const aliveIds = this.getAlivePlayers().map((p) => p.id);
    this.presidentialCandidateIndex = aliveIds.indexOf(targetId);
    this.pendingAction = null;

    this.startNewRound(); // Index already set above; no extra advance needed
  }

  /** Execution */
  executeExecution(targetId: string): void {
    if (this.phase !== 'executive_execution') throw new Error('Wrong phase');
    const target = this.players.find((p) => p.id === targetId && p.isAlive);
    if (!target) throw new Error('Invalid target');
    if (target.id === this.getPresidentialCandidate().id) throw new Error('Cannot execute yourself');

    target.isAlive = false;
    this.pendingAction = null;


    if (target.role === 'hitler') {
      this.endGame('liberal', `Hitler (${target.name}) was executed! Liberals win!`);
      return;
    }

    this.advancePresidentialCandidate();
  }

  // ── Chaos Policy (Election Tracker = 3) ───────────────

  private handleChaosPolicy(): void {
    this.reshuffleDeckIfNeeded();
    const policy = this.deck.splice(0, 1)[0];
    this.electionTracker = 0;

    // Reset former marks
    for (const p of this.players) {
      p.isFormerPresident = false;
      p.isFormerChancellor = false;
    }

    this.emit('chaos_policy', { policy });
    this.enactPolicy(policy, true);
  }

  // ── Presidential Rotation ──────────────────────────────

  advancePresidentialCandidate(): void {
    const alive = this.getAlivePlayers();
    this.presidentialCandidateIndex =
      (this.presidentialCandidateIndex + 1) % alive.length;
    this.startNewRound();
  }

  private startNewRound(): void {
    this.round++;
    this.chancellorNomineeId = null;
    this.votes = {};
    this.setPhase('nomination');
  }

  // ── Win Conditions ─────────────────────────────────────

  private endGame(winner: 'liberal' | 'fascist', reason: string): void {
    this.winner = winner;
    this.winReason = reason;
    this.setPhase('game_over');

    const allRoles: Record<string, PrivatePlayerInfo> = {};
    for (const p of this.players) {
      allRoles[p.id] = {
        role: p.role,
        party: p.party,
        knownFascistIds: this.getKnownFascistIds(p),
        isHitler: p.role === 'hitler',
      };
    }

    this.emit('game_over', { gameState: this.buildPublicState(), allRoles });
  }

  // ── Chat ───────────────────────────────────────────────

  addChatMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const full: ChatMessage = {
      ...message,
      id: uuid(),
      timestamp: Date.now(),
    };
    this.chat.push(full);
    if (this.chat.length > 200) this.chat = this.chat.slice(-200);
    return full;
  }

  // ── State Serialization ────────────────────────────────

  buildPublicState(): GameState {
    const alive = this.getAlivePlayers();
    const presidentId = alive[this.presidentialCandidateIndex % alive.length]?.id ?? '';

    return {
      roomCode: this.roomCode,
      phase: this.phase,
      players: this.players.map((p) => this.toPublicPlayer(p, presidentId)),
      round: this.round,
      electionTracker: this.electionTracker,
      liberalPoliciesEnacted: this.liberalPoliciesEnacted,
      fascistPoliciesEnacted: this.fascistPoliciesEnacted,
      presidentialCandidateId: presidentId,
      chancellorNomineeId: this.chancellorNomineeId,
      votes: this.phase === 'vote_reveal' ? { ...this.votes } : null,
      vetoUnlocked: this.vetoUnlocked,
      vetoRequested: this.vetoRequested,
      winner: this.winner,
      winReason: this.winReason,
      chat: [...this.chat],
      policiesRemaining: this.deck.length,
      pendingAction: this.pendingAction,
      investigateResult: this.investigateResult,
      specialElectionCallerId: this.specialElectionCallerId,
    };
  }

  /** Build private state for a specific player (role, hand, etc.) */
  getPrivateInfo(playerId: string): PrivatePlayerInfo | null {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return null;
    return {
      role: player.role,
      party: player.party,
      knownFascistIds: this.getKnownFascistIds(player),
      isHitler: player.role === 'hitler',
    };
  }

  // ── Helpers ────────────────────────────────────────────

  private toPublicPlayer(player: InternalPlayer, presidentId: string): PublicPlayer {
    const alive = this.getAlivePlayers();
    const chancellorPlayer = this.chancellorNomineeId
      ? this.players.find((p) => p.id === this.chancellorNomineeId)
      : null;
    return {
      id: player.id,
      name: player.name,
      isAI: player.isAI,
      difficulty: player.difficulty,
      isAlive: player.isAlive,
      isPresidentialCandidate: player.id === presidentId,
      isChancellor: chancellorPlayer?.id === player.id && this.phase !== 'nomination' && this.phase !== 'voting',
      isFormerPresident: player.isFormerPresident,
      isFormerChancellor: player.isFormerChancellor,
      hasVoted: this.votes[player.id] !== undefined,
      investigatedBy: player.investigatedBy,
    };
  }

  private assignRoles(): void {
    const dist = ROLE_DISTRIBUTION[this.players.length];
    const roles: Role[] = [
      ...Array(dist.liberals).fill('liberal' as Role),
      ...Array(dist.fascists).fill('fascist' as Role),
      'hitler' as Role,
    ];

    const shuffled = this.shuffleArray(roles);
    for (let i = 0; i < this.players.length; i++) {
      const role = shuffled[i];
      this.players[i].role = role;
      this.players[i].party = role === 'liberal' ? 'liberal' : 'fascist';
    }
  }

  private getKnownFascistIds(player: InternalPlayer): string[] {
    if (player.role === 'liberal') return [];
    if (player.role === 'hitler') {
      // In 5-6 player games, Hitler knows fascists; 7-10 player games: Hitler is kept in the dark
      if (this.players.length <= 6) {
        return this.players
          .filter((p) => p.party === 'fascist' && p.role !== 'hitler')
          .map((p) => p.id);
      }
      return [];
    }
    // Regular fascist: knows all fellow fascists + Hitler
    return this.players
      .filter((p) => p.party === 'fascist' && p.id !== player.id)
      .map((p) => p.id);
  }

  private reshuffleDeckIfNeeded(): void {
    if (this.deck.length < 3) {
      this.deck = this.shuffleDeck([...this.deck, ...this.discardPile]);
      this.discardPile = [];
    }
  }

  private shuffleDeck(deck: Policy[]): Policy[] {
    return this.shuffleArray(deck);
  }

  private shuffleArray<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    if (phase !== 'vote_reveal') {
      // votes are only visible during vote_reveal
      // (they're cleared next nomination)
    }
    this.emit('phase_changed', { phase, gameState: this.buildPublicState() });
  }

  private emit(type: EngineEvent['type'], data: unknown): void {
    this.onEvent({ type, data });
  }

  // Eligible chancellors for nomination
  getEligibleChancellors(): InternalPlayer[] {
    const alive = this.getAlivePlayers();
    return alive.filter((p) => {
      if (p.id === this.getPresidentialCandidate().id) return false;
      if (p.isFormerChancellor) return false;
      if (alive.length > 5 && p.isFormerPresident) return false;
      return true;
    });
  }

  // Eligible execution / investigate targets (all alive except president)
  getEligibleTargets(): InternalPlayer[] {
    const presId = this.getPresidentialCandidate().id;
    return this.getAlivePlayers().filter((p) => p.id !== presId);
  }

  // Eligible special election targets (all alive except current president)
  getEligibleSpecialElectionTargets(): InternalPlayer[] {
    return this.getEligibleTargets();
  }
}
