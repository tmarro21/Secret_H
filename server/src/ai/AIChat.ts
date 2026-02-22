import Anthropic from '@anthropic-ai/sdk';
import type { GameState, PrivatePlayerInfo, ChatMessage } from '@secret-hitler/shared';
import type { InternalPlayer } from '../game/GameEngine';
import { DIFFICULTY_PERSONAS, buildGameContext } from './prompts';

const client = new Anthropic();

interface ChatTriggerData {
  event: string;
  [key: string]: unknown;
}

const EVENT_DESCRIPTIONS: Record<string, (data: ChatTriggerData, state: GameState) => string> = {
  chancellor_nominated: (d, s) => {
    const nominee = s.players.find((p) => p.id === d.chancellorNomineeId);
    const president = s.players.find((p) => p.isPresidentialCandidate);
    return `${president?.name ?? 'The President'} has just nominated ${nominee?.name ?? 'someone'} as Chancellor. Players are now discussing before voting.`;
  },
  vote_failed: (d) =>
    `The vote just FAILED. Election tracker is now at ${d.electionTracker}/3. Players are reacting to the failed vote.`,
  policy_enacted: (d) =>
    `A ${(d.policy as string).toUpperCase()} policy was just enacted. Players are reacting.`,
  peek_done: () =>
    `The President just used Policy Peek to view the top 3 policy cards. Players are curious what was seen.`,
  investigate_done: (d, s) => {
    const target = s.players.find((p) => p.id === d.targetId);
    return `The President just investigated ${target?.name ?? 'a player'}'s loyalty. Players are discussing the results.`;
  },
  special_election: (d, s) => {
    const target = s.players.find((p) => p.id === d.targetId);
    return `A Special Election was called! ${target?.name ?? 'A player'} will be the next Presidential Candidate.`;
  },
  execution: (d, s) => {
    const target = s.players.find((p) => p.id === d.targetId);
    return `${target?.name ?? 'A player'} has just been EXECUTED. Players react to the elimination.`;
  },
  veto_approved: (d) =>
    `The Veto was approved! Both policy cards discarded. Election tracker: ${d.electionTracker}/3.`,
  new_round: (d) =>
    `Round ${d.round} is beginning. A new Presidential Candidate has been selected.`,
  nomination_phase: () =>
    `A new nomination phase is starting.`,
};

function buildChatPrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer,
  trigger: ChatTriggerData,
  recentChat: ChatMessage[]
): string {
  const context = buildGameContext(state, privateInfo, self);
  const eventDesc = EVENT_DESCRIPTIONS[trigger.event]?.(trigger, state) ?? `Game event: ${trigger.event}`;
  const chatHistory = recentChat.length > 0
    ? recentChat.map((m) => `${m.playerName}: ${m.text}`).join('\n')
    : '(no recent messages)';

  const roleInstruction = privateInfo.role === 'liberal'
    ? `As a Liberal, you genuinely do not know who the Fascists are. React authentically. Voice suspicion when you notice suspicious behavior. Be direct and sincere.`
    : privateInfo.role === 'fascist'
    ? `As a Fascist, you are trying to blend in and deceive the Liberals. Act like a Liberal. Deflect suspicion onto others — including other Fascists if needed to save yourself. Be convincing.`
    : `As Hitler, you must NEVER reveal your identity. Play as a convincing Liberal. Use charm and logic to deflect any suspicion.`;

  return `
${context}

## Event That Just Happened
${eventDesc}

## Recent Chat
${chatHistory}

## Your Task
${roleInstruction}

Write ONE natural chat message (1-2 sentences max) reacting to the event. Sound like a real person playing a board game. No special formatting, no quotes — just the message text itself.

If you have nothing meaningful to add (to avoid spam), respond with: SKIP
`.trim();
}

export class AIChat {
  private async askClaude(prompt: string, persona: string): Promise<string> {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 120,
      system: `You are playing Secret Hitler, a social deduction board game. ${persona}\n\nWrite only the chat message text, nothing else. If you have nothing meaningful to say, write exactly: SKIP`,
      messages: [{ role: 'user', content: prompt }],
    });
    return response.content[0].type === 'text' ? response.content[0].text.trim() : 'SKIP';
  }

  async generateMessage(
    state: GameState,
    privateInfo: PrivatePlayerInfo,
    self: InternalPlayer,
    trigger: ChatTriggerData,
    recentChat: ChatMessage[]
  ): Promise<string | null> {
    const persona = DIFFICULTY_PERSONAS[self.difficulty ?? 'medium'];
    const prompt = buildChatPrompt(state, privateInfo, self, trigger, recentChat);

    try {
      const text = await this.askClaude(prompt, persona);
      if (!text || text === 'SKIP' || text.length < 3) return null;
      // Strip any accidental quotes
      return text.replace(/^["']|["']$/g, '').trim();
    } catch (e) {
      console.error('AIChat error:', e);
      return null;
    }
  }
}
