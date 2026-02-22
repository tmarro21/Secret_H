import type { Difficulty, GameState, PrivatePlayerInfo, Policy } from '@secret-hitler/shared';
import type { InternalPlayer } from '../game/GameEngine';

// ── Difficulty Personas ────────────────────────────────────

export const DIFFICULTY_PERSONAS: Record<Difficulty, string> = {
  easy: `You are a new player learning Secret Hitler. You make naive decisions, sometimes trust people too easily, and occasionally slip up strategically. As a Fascist or Hitler, you might accidentally be suspicious. Keep responses short and natural.`,
  medium: `You are an experienced Secret Hitler player. You play strategically but aren't perfect — you occasionally take risks or make reads that turn out wrong. As a Fascist, you try to be subtle. As a Liberal, you genuinely investigate. Keep responses concise.`,
  hard: `You are a master of social deduction. You read players perfectly and plan multiple steps ahead. As a Fascist, you build trust methodically before betraying it at exactly the right moment. As Hitler, you never break cover — you play liberal so convincingly that even suspicious players doubt themselves. As a Liberal, you aggressively and correctly identify Fascists. Be concise but impactful.`,
};

// ── Game Context Builder ───────────────────────────────────

export function buildGameContext(state: GameState, privateInfo: PrivatePlayerInfo, self: InternalPlayer): string {
  const president = state.players.find((p) => p.isPresidentialCandidate);
  const chancellor = state.players.find((p) => p.isChancellor);

  const playerList = state.players.map((p) => {
    const tags = [];
    if (!p.isAlive) tags.push('DEAD');
    if (p.isPresidentialCandidate) tags.push('Presidential Candidate');
    if (p.isChancellor) tags.push('Current Chancellor');
    if (p.isFormerPresident) tags.push('Former President');
    if (p.isFormerChancellor) tags.push('Former Chancellor');
    return `  - ${p.name} (${p.id === self.id ? 'YOU' : 'player'})${tags.length ? ' [' + tags.join(', ') + ']' : ''}`;
  }).join('\n');

  const knownInfo = privateInfo.knownFascistIds.length > 0
    ? `Fellow Fascists/Hitler known to you: ${privateInfo.knownFascistIds.map((id) => {
        const p = state.players.find((pp) => pp.id === id);
        return p ? p.name : id;
      }).join(', ')}`
    : '';

  return `
## Your Identity
- Name: ${self.name}
- Role: ${privateInfo.role.toUpperCase()}
- Party: ${privateInfo.party.toUpperCase()}
${privateInfo.isHitler ? '- You ARE Hitler. Never admit this.' : ''}
${knownInfo}

## Game State
- Round: ${state.round}
- Liberal Policies Enacted: ${state.liberalPoliciesEnacted}/5
- Fascist Policies Enacted: ${state.fascistPoliciesEnacted}/6
- Election Tracker: ${state.electionTracker}/3 (3 = chaos policy)
- Policy Deck Remaining: ${state.policiesRemaining}
- Veto Unlocked: ${state.vetoUnlocked}

## Players
${playerList}

## Recent Chat
${state.chat.slice(-6).map((m) => `  ${m.playerName}: ${m.text}`).join('\n') || '  (none yet)'}
`.trim();
}

// ── Decision Prompts ───────────────────────────────────────

export function nominationPrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer,
  eligible: InternalPlayer[]
): string {
  const eligibleList = eligible.map((p) => `  - ${p.name} (id: ${p.id})`).join('\n');
  return `${buildGameContext(state, privateInfo, self)}

## Decision Required: Nominate Chancellor
You are the Presidential Candidate. Choose a chancellor from the eligible players:
${eligibleList}

Respond with ONLY valid JSON (no markdown):
{"nomineeId": "<player-id>", "internalReasoning": "<your private strategic reasoning>"}`;
}

export function votePrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer
): string {
  const nominee = state.players.find((p) => p.id === state.chancellorNomineeId);
  const president = state.players.find((p) => p.isPresidentialCandidate);
  return `${buildGameContext(state, privateInfo, self)}

## Decision Required: Vote
Government proposed:
- President: ${president?.name ?? 'unknown'}
- Chancellor Nominee: ${nominee?.name ?? 'unknown'}

Should this government be elected? Vote Ja (yes) or Nein (no).

Respond with ONLY valid JSON (no markdown):
{"vote": "ja" | "nein", "internalReasoning": "<your private strategic reasoning>"}`;
}

export function discardPrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer,
  hand: Policy[]
): string {
  const handStr = hand.map((p, i) => `  ${i}: ${p}`).join('\n');
  return `${buildGameContext(state, privateInfo, self)}

## Decision Required: President Discard
You are the President. You have drawn 3 policy cards. Discard one and pass the remaining 2 to the Chancellor.
Your hand:
${handStr}

Choose the index (0, 1, or 2) to DISCARD.

Respond with ONLY valid JSON (no markdown):
{"discardIndex": 0|1|2, "internalReasoning": "<your private strategic reasoning>"}`;
}

export function enactPrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer,
  hand: Policy[]
): string {
  const handStr = hand.map((p, i) => `  ${i}: ${p}`).join('\n');
  const vetoNote = state.vetoUnlocked
    ? '\nNote: Veto Power is unlocked. You may request a veto instead of enacting (respond with requestVeto: true).'
    : '';
  return `${buildGameContext(state, privateInfo, self)}

## Decision Required: Chancellor Enact Policy
You are the Chancellor. The President passed you 2 cards. Choose which to ENACT (the other is discarded).
Your hand:
${handStr}
${vetoNote}

Respond with ONLY valid JSON (no markdown):
{"enactIndex": 0|1, "requestVeto": false, "internalReasoning": "<your private strategic reasoning>"}`;
}

export function executiveTargetPrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer,
  action: string,
  targets: InternalPlayer[]
): string {
  const targetList = targets.map((p) => `  - ${p.name} (id: ${p.id})`).join('\n');
  const actionDesc: Record<string, string> = {
    investigate_loyalty: 'Investigate Loyalty — learn the party membership card of a player (Liberal or Fascist). Only you will see the result.',
    special_election: 'Special Election — choose the next Presidential Candidate.',
    execution: 'Execute — permanently eliminate a player. If you kill Hitler, Liberals win immediately.',
  };
  return `${buildGameContext(state, privateInfo, self)}

## Decision Required: Executive Power — ${action.replace('_', ' ').toUpperCase()}
${actionDesc[action] ?? action}

Eligible targets:
${targetList}

Respond with ONLY valid JSON (no markdown):
{"targetId": "<player-id>", "internalReasoning": "<your private strategic reasoning>"}`;
}

export function vetoPrompt(
  state: GameState,
  privateInfo: PrivatePlayerInfo,
  self: InternalPlayer,
  isPresident: boolean,
  hand: Policy[]
): string {
  const handStr = hand.map((p) => p).join(', ');
  return `${buildGameContext(state, privateInfo, self)}

## Decision Required: Veto Power
${isPresident
    ? `The Chancellor is requesting a veto. Both cards (${handStr}) would be discarded and the election tracker advances. Approve or reject?`
    : `You are the Chancellor. The cards in your hand are: ${handStr}. Should you request a veto?`
  }

Respond with ONLY valid JSON (no markdown):
{"approved": true|false, "internalReasoning": "<your private strategic reasoning>"}`;
}
