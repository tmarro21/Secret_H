import { randomUUID as uuid } from 'crypto';
import type { Server, Socket } from 'socket.io';
import type { Difficulty, GameMode, Policy, PrivatePlayerInfo } from '@secret-hitler/shared';
import { GameEngine, type EngineEvent, type InternalPlayer } from './GameEngine';
import { emitToRoom, emitPrivateInfo } from '../socket/emitters';
import { AIPlayer } from '../ai/AIPlayer';

export class GameRoom {
  public readonly roomCode: string;
  public readonly mode: GameMode;
  public finishedAt = 0;

  private engine: GameEngine;
  private io: Server;
  private aiPlayer: AIPlayer;
  private socketToPlayerId = new Map<string, string>();
  private difficulty: Difficulty;
  private hostSocketId: string;

  constructor(roomCode: string, mode: GameMode, difficulty: Difficulty = 'medium', io: Server) {
    this.roomCode = roomCode;
    this.mode = mode;
    this.difficulty = difficulty;
    this.io = io;
    this.engine = new GameEngine(roomCode);
    this.aiPlayer = new AIPlayer(difficulty);
    this.hostSocketId = '';

    this.engine.onEvent = (event: EngineEvent) => this.handleEngineEvent(event);
  }

  // ── Player Management ──────────────────────────────────

  addHumanPlayer(socket: Socket, name: string): InternalPlayer {
    const id = uuid();
    this.socketToPlayerId.set(socket.id, id);
    if (!this.hostSocketId) this.hostSocketId = socket.id;

    this.engine.addPlayer({
      id,
      name,
      isAI: false,
      isAlive: true,
      socketId: socket.id,
    });

    socket.join(this.roomCode);
    return this.engine.getPlayer(id)!;
  }

  addAIPlayers(count: number, difficulty: Difficulty): void {
    const aiNames = [
      'Magnus', 'Elara', 'Viktor', 'Sophia', 'Heinrich',
      'Ingrid', 'Klaus', 'Anna', 'Otto', 'Hilde',
    ];
    const used = new Set(this.engine.getAlivePlayers().map((p) => p.name));
    const available = aiNames.filter((n) => !used.has(n));

    for (let i = 0; i < count && i < available.length; i++) {
      const id = uuid();
      this.engine.addPlayer({
        id,
        name: available[i],
        isAI: true,
        difficulty,
        isAlive: true,
        socketId: null,
      });
    }
  }

  removePlayer(socketId: string): void {
    const playerId = this.socketToPlayerId.get(socketId);
    if (playerId) {
      this.engine.removePlayer(playerId);
      this.socketToPlayerId.delete(socketId);
    }
  }

  getPlayerId(socketId: string): string | undefined {
    return this.socketToPlayerId.get(socketId);
  }

  isEmpty(): boolean {
    return this.socketToPlayerId.size === 0 && this.engine.getPlayerCount() === 0;
  }

  isFinished(): boolean {
    return this.engine.getPhase() === 'game_over';
  }

  isHost(socketId: string): boolean {
    return socketId === this.hostSocketId;
  }

  getPlayerCount(): number {
    return this.engine.getPlayerCount();
  }

  // ── Game Control ───────────────────────────────────────

  startGame(): void {
    this.engine.startGame();
    // Brief delay for role reveal, then start nominations
    setTimeout(() => {
      this.engine.advanceToNomination();
    }, 5000);
  }

  // ── Player Actions (from socket handlers) ─────────────

  nominateChancellor(playerId: string, nomineeId: string): void {
    this.engine.nominateChancellor(nomineeId);
  }

  castVote(playerId: string, vote: import('@secret-hitler/shared').Vote): void {
    this.engine.castVote(playerId, vote);
  }

  presidentDiscard(playerId: string, policyIndex: number): void {
    this.engine.presidentDiscardPolicy(policyIndex);
    // After president discards, check if chancellor is AI
    setTimeout(() => this.triggerAIChancellorIfNeeded(), 500);
  }

  chancellorEnact(playerId: string, policyIndex: number): void {
    this.engine.chancellorEnactPolicy(policyIndex);
  }

  requestVeto(playerId: string): void {
    this.engine.chancellorRequestVeto();
    // If president is AI, auto-respond
    setTimeout(() => this.triggerAIVetoResponseIfNeeded(), 800);
  }

  approveVeto(playerId: string, approved: boolean): void {
    this.engine.presidentRespondToVeto(approved);
  }

  executeAction(playerId: string, targetId: string): void {
    const phase = this.engine.getPhase();
    if (phase === 'executive_peek') {
      this.engine.executePolicyPeek();
      setTimeout(() => {
        this.engine.presidentAcknowledgePeek();
        this.scheduleAITurn();
      }, 2000);
    } else if (phase === 'executive_investigate') {
      this.engine.executeInvestigateLoyalty(targetId);
      setTimeout(() => this.scheduleAITurn(), 500);
    } else if (phase === 'executive_special_election') {
      this.engine.executeSpecialElection(targetId);
    } else if (phase === 'executive_execution') {
      this.engine.executeExecution(targetId);
      setTimeout(() => this.scheduleAITurn(), 500);
    }
  }

  sendChat(playerId: string, text: string): void {
    const player = this.engine.getPlayer(playerId);
    if (!player) return;
    const msg = this.engine.addChatMessage({
      playerId,
      playerName: player.name,
      text,
      isAI: false,
    });
    emitToRoom(this.io, this.roomCode, 'chat_message', msg);
  }

  // ── Engine Event Handling ──────────────────────────────

  private handleEngineEvent(event: EngineEvent): void {
    const { type, data } = event;
    const d = data as Record<string, unknown>;

    switch (type) {
      case 'phase_changed':
        emitToRoom(this.io, this.roomCode, 'game_state', d.gameState);
        this.scheduleAITurn();
        break;

      case 'votes_revealed':
        emitToRoom(this.io, this.roomCode, 'votes_revealed', {
          votes: d.votes,
          passed: d.passed,
          gameState: d.gameState,
        });
        break;

      case 'role_assigned': {
        const playerId = d.playerId as string;
        const player = this.engine.getPlayer(playerId);
        if (player && !player.isAI) {
          emitPrivateInfo(this.io, player.socketId!, 'role_assigned', {
            privateInfo: d.privateInfo,
          });
        }
        break;
      }

      case 'president_hand': {
        const presId = d.playerId as string;
        const presPlayer = this.engine.getPlayer(presId);
        if (presPlayer && !presPlayer.isAI) {
          emitPrivateInfo(this.io, presPlayer.socketId!, 'president_hand', {
            policies: d.policies,
          });
        }
        // If AI is president, schedule decision
        if (presPlayer?.isAI) {
          setTimeout(() => this.triggerAIPresidentDiscard(presPlayer, d.policies as Policy[]), 1200);
        }
        break;
      }

      case 'chancellor_hand': {
        const chanId = d.playerId as string;
        const chanPlayer = this.engine.getPlayer(chanId);
        if (chanPlayer && !chanPlayer.isAI) {
          emitPrivateInfo(this.io, chanPlayer.socketId!, 'chancellor_hand', {
            policies: d.policies,
          });
        }
        if (chanPlayer?.isAI) {
          setTimeout(() => this.triggerAIChancellorEnact(chanPlayer, d.policies as Policy[]), 1200);
        }
        break;
      }

      case 'peek_result': {
        const presId = d.playerId as string;
        const presPlayer = this.engine.getPlayer(presId);
        if (presPlayer && !presPlayer.isAI) {
          emitPrivateInfo(this.io, presPlayer.socketId!, 'peek_result', {
            policies: d.policies,
          });
        }
        break;
      }

      case 'investigate_result': {
        const presId = this.engine.getPresidentialCandidate().id;
        const presPlayer = this.engine.getPlayer(presId);
        if (presPlayer && !presPlayer.isAI) {
          emitPrivateInfo(this.io, presPlayer.socketId!, 'investigate_result', {
            targetId: d.targetId,
            targetName: d.targetName,
            party: d.party,
          });
        }
        break;
      }

      case 'chaos_policy':
        emitToRoom(this.io, this.roomCode, 'chaos_policy', { policy: d.policy });
        break;

      case 'policy_enacted':
        emitToRoom(this.io, this.roomCode, 'policy_enacted', { policy: d.policy, fromChaos: d.fromChaos });
        break;

      case 'executive_action':
        emitToRoom(this.io, this.roomCode, 'executive_action', { action: d.action, gameState: this.engine.buildPublicState() });
        break;

      case 'game_over':
        this.finishedAt = Date.now();
        emitToRoom(this.io, this.roomCode, 'game_over', {
          gameState: d.gameState,
          allRoles: d.allRoles,
        });
        break;

    }
  }

  // ── AI Turn Orchestration ──────────────────────────────

  private scheduleAITurn(): void {
    const phase = this.engine.getPhase();

    switch (phase) {
      case 'nomination': {
        const president = this.engine.getPresidentialCandidate();
        if (president.isAI) {
          setTimeout(() => this.triggerAINomination(president), 1500);
        }
        break;
      }
      case 'voting': {
        // All AI players vote
        for (const ai of this.engine.getAIPlayers()) {
          const delay = 800 + Math.random() * 1500;
          setTimeout(() => this.triggerAIVote(ai), delay);
        }
        break;
      }
      case 'executive_peek': {
        const pres = this.engine.getPresidentialCandidate();
        if (pres.isAI) {
          setTimeout(() => {
            this.engine.executePolicyPeek();
            setTimeout(() => {
              this.engine.presidentAcknowledgePeek();
            }, 1500);
          }, 1000);
        }
        break;
      }
      case 'executive_investigate': {
        const pres = this.engine.getPresidentialCandidate();
        if (pres.isAI) {
          setTimeout(() => this.triggerAIExecutiveAction(pres, 'investigate_loyalty'), 1500);
        }
        break;
      }
      case 'executive_special_election': {
        const pres = this.engine.getPresidentialCandidate();
        if (pres.isAI) {
          setTimeout(() => this.triggerAIExecutiveAction(pres, 'special_election'), 1500);
        }
        break;
      }
      case 'executive_execution': {
        const pres = this.engine.getPresidentialCandidate();
        if (pres.isAI) {
          setTimeout(() => this.triggerAIExecutiveAction(pres, 'execution'), 1500);
        }
        break;
      }
    }
  }

  private async triggerAINomination(ai: InternalPlayer): Promise<void> {
    try {
      const state = this.engine.buildPublicState();
      const privateInfo = this.engine.getPrivateInfo(ai.id)!;
      const eligible = this.engine.getEligibleChancellors();
      const nomineeId = await this.aiPlayer.nominateChancellor(state, privateInfo, eligible, ai);
      this.engine.nominateChancellor(nomineeId);
    } catch (e) {
      console.error('AI nomination error:', e);
    }
  }

  private async triggerAIVote(ai: InternalPlayer): Promise<void> {
    if (this.engine.getPhase() !== 'voting') return;
    try {
      const state = this.engine.buildPublicState();
      const privateInfo = this.engine.getPrivateInfo(ai.id)!;
      const vote = await this.aiPlayer.castVote(state, privateInfo, ai);
      this.engine.castVote(ai.id, vote);
    } catch (e) {
      console.error('AI vote error:', e);
      // Fallback
      this.engine.castVote(ai.id, Math.random() > 0.4 ? 'ja' : 'nein');
    }
  }

  private async triggerAIPresidentDiscard(ai: InternalPlayer, hand: Policy[]): Promise<void> {
    try {
      const state = this.engine.buildPublicState();
      const privateInfo = this.engine.getPrivateInfo(ai.id)!;
      const idx = await this.aiPlayer.discardPolicy(hand, state, privateInfo, ai);
      this.engine.presidentDiscardPolicy(idx);
    } catch (e) {
      console.error('AI president discard error:', e);
      this.engine.presidentDiscardPolicy(0);
    }
  }

  private async triggerAIChancellorEnact(ai: InternalPlayer, hand: Policy[]): Promise<void> {
    try {
      const state = this.engine.buildPublicState();
      const privateInfo = this.engine.getPrivateInfo(ai.id)!;
      // Check if chancellor should request veto
      if (this.engine.buildPublicState().vetoUnlocked) {
        const requestVeto = await this.aiPlayer.shouldRequestVeto(hand, state, privateInfo, ai);
        if (requestVeto) {
          this.engine.chancellorRequestVeto();
          setTimeout(() => this.triggerAIPresidentVetoResponseIfNeeded(), 1000);
          return;
        }
      }
      const idx = await this.aiPlayer.enactPolicy(hand, state, privateInfo, ai);
      this.engine.chancellorEnactPolicy(idx);
    } catch (e) {
      console.error('AI chancellor enact error:', e);
      this.engine.chancellorEnactPolicy(0);
    }
  }

  // Chancellor hand is triggered via engine event (chancellor_hand) — no separate call needed
  private triggerAIChancellorIfNeeded(): void {
    // no-op: AI chancellor action is triggered by the 'chancellor_hand' engine event
  }

  private async triggerAIVetoResponseIfNeeded(): Promise<void> {
    const pres = this.engine.getPresidentialCandidate();
    if (!pres.isAI || this.engine.getPhase() !== 'veto_response') return;
    await this.triggerAIPresidentVetoResponseIfNeeded();
  }

  private async triggerAIPresidentVetoResponseIfNeeded(): Promise<void> {
    const pres = this.engine.getPresidentialCandidate();
    if (!pres.isAI || this.engine.getPhase() !== 'veto_response') return;
    try {
      const state = this.engine.buildPublicState();
      const privateInfo = this.engine.getPrivateInfo(pres.id)!;
      const approved = await this.aiPlayer.approveVeto(state, privateInfo, pres);
      this.engine.presidentRespondToVeto(approved);
    } catch (e) {
      this.engine.presidentRespondToVeto(false);
    }
  }

  private async triggerAIExecutiveAction(ai: InternalPlayer, action: string): Promise<void> {
    try {
      const state = this.engine.buildPublicState();
      const privateInfo = this.engine.getPrivateInfo(ai.id)!;
      let targets: InternalPlayer[];
      if (action === 'special_election') {
        targets = this.engine.getEligibleSpecialElectionTargets();
      } else {
        targets = this.engine.getEligibleTargets();
      }
      const targetId = await this.aiPlayer.chooseExecutiveTarget(state, privateInfo, action, targets, ai);

      if (action === 'investigate_loyalty') {
        this.engine.executeInvestigateLoyalty(targetId);
      } else if (action === 'special_election') {
        this.engine.executeSpecialElection(targetId);
      } else if (action === 'execution') {
        this.engine.executeExecution(targetId);
      }
    } catch (e) {
      console.error('AI executive action error:', e);
    }
  }

  getCurrentState() {
    return this.engine.buildPublicState();
  }
}
