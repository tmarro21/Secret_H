import Anthropic from '@anthropic-ai/sdk';
import type { Difficulty, GameState, PrivatePlayerInfo, Policy, Vote } from '@secret-hitler/shared';
import type { InternalPlayer } from '../game/GameEngine';
import {
  DIFFICULTY_PERSONAS,
  nominationPrompt,
  votePrompt,
  discardPrompt,
  enactPrompt,
  executiveTargetPrompt,
  vetoPrompt,
} from './prompts';

const client = new Anthropic();

export class AIPlayer {
  private difficulty: Difficulty;

  constructor(difficulty: Difficulty) {
    this.difficulty = difficulty;
  }

  private get systemPrompt(): string {
    return `You are playing Secret Hitler, a social deduction game. ${DIFFICULTY_PERSONAS[this.difficulty]}\n\nALWAYS respond with only valid JSON. No markdown fences, no extra text.`;
  }

  private async askClaude(prompt: string): Promise<string> {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 300,
      system: this.systemPrompt,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = response.content[0].type === 'text' ? response.content[0].text : '{}';
    return text.trim();
  }

  private parseJSON(raw: string): Record<string, unknown> {
    try {
      // Strip markdown if present
      const cleaned = raw.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      return {};
    }
  }

  async nominateChancellor(
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    eligible: InternalPlayer[],
    self: InternalPlayer
  ): Promise<string> {
    const prompt = nominationPrompt(state, privateInfo, self, eligible);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    const nomineeId = parsed.nomineeId as string;

    // Validate — fallback to random if invalid
    const found = eligible.find((p) => p.id === nomineeId);
    if (!found) {
      return eligible[Math.floor(Math.random() * eligible.length)].id;
    }
    return nomineeId;
  }

  async castVote(state: GameState, privateInfo: PrivatePlayerInfo, self: InternalPlayer): Promise<Vote> {
    const prompt = votePrompt(state, privateInfo, self);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    const vote = parsed.vote as string;
    return vote === 'nein' ? 'nein' : 'ja';
  }

  async discardPolicy(
    hand: Policy[],
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    self: InternalPlayer
  ): Promise<number> {
    const prompt = discardPrompt(state, privateInfo, self, hand);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    const idx = Number(parsed.discardIndex);
    if (isNaN(idx) || idx < 0 || idx >= hand.length) return 0;
    return idx;
  }

  async enactPolicy(
    hand: Policy[],
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    self: InternalPlayer
  ): Promise<number> {
    const prompt = enactPrompt(state, privateInfo, self, hand);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    const idx = Number(parsed.enactIndex);
    if (isNaN(idx) || idx < 0 || idx >= hand.length) return 0;
    return idx;
  }

  async shouldRequestVeto(
    hand: Policy[],
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    self: InternalPlayer
  ): Promise<boolean> {
    const prompt = vetoPrompt(state, privateInfo, self, false, hand);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    return parsed.approved === true;
  }

  async approveVeto(
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    self: InternalPlayer
  ): Promise<boolean> {
    const prompt = vetoPrompt(state, privateInfo, self, true, []);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    return parsed.approved === true;
  }

  async chooseExecutiveTarget(
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    action: string,
    targets: InternalPlayer[],
    self: InternalPlayer
  ): Promise<string> {
    const prompt = executiveTargetPrompt(state, privateInfo, self, action, targets);
    const raw = await this.askClaude(prompt);
    const parsed = this.parseJSON(raw);
    const targetId = parsed.targetId as string;

    const found = targets.find((p) => p.id === targetId);
    if (!found) {
      return targets[Math.floor(Math.random() * targets.length)].id;
    }
    return targetId;
  }
}
