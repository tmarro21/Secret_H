import type { ExecutiveAction, Policy } from '@secret-hitler/shared';

// ── Policy Deck ───────────────────────────────────────────

export const INITIAL_DECK: Policy[] = [
  ...Array(6).fill('liberal' as Policy),
  ...Array(11).fill('fascist' as Policy),
];

export const LIBERAL_POLICIES_TO_WIN = 5;
export const FASCIST_POLICIES_TO_WIN = 6;

// ── Role Distribution ─────────────────────────────────────
// Hitler is always +1 on top of fascists count

export const ROLE_DISTRIBUTION: Record<number, { liberals: number; fascists: number }> = {
  5: { liberals: 3, fascists: 1 },
  6: { liberals: 4, fascists: 1 },
  7: { liberals: 4, fascists: 2 },
  8: { liberals: 5, fascists: 2 },
  9: { liberals: 5, fascists: 3 },
  10: { liberals: 6, fascists: 3 },
};

// ── Executive Action Table ────────────────────────────────
// EXECUTIVE_ACTIONS[playerCount][fascistPoliciesJustEnacted] → action or null

export const EXECUTIVE_ACTIONS: Record<number, Record<number, ExecutiveAction | null>> = {
  5: {
    1: null,
    2: null,
    3: 'policy_peek',
    4: 'execution',
    5: 'execution',
  },
  6: {
    1: null,
    2: null,
    3: 'policy_peek',
    4: 'execution',
    5: 'execution',
  },
  7: {
    1: null,
    2: 'investigate_loyalty',
    3: 'special_election',
    4: 'execution',
    5: 'execution',
  },
  8: {
    1: null,
    2: 'investigate_loyalty',
    3: 'special_election',
    4: 'execution',
    5: 'execution',
  },
  9: {
    1: 'investigate_loyalty',
    2: 'investigate_loyalty',
    3: 'execution',
    4: 'execution',
    5: 'execution',
  },
  10: {
    1: 'investigate_loyalty',
    2: 'investigate_loyalty',
    3: 'execution',
    4: 'execution',
    5: 'execution',
  },
};

export function getExecutiveAction(
  playerCount: number,
  fascistPoliciesEnacted: number
): ExecutiveAction | null {
  const table = EXECUTIVE_ACTIONS[playerCount];
  if (!table) return null;
  return table[fascistPoliciesEnacted] ?? null;
}
