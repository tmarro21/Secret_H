import { useGameStore } from '../store/gameStore';
import type { PublicPlayer, Phase } from '@secret-hitler/shared';

/** Derived selectors for common game queries */
export function useGame() {
  const store = useGameStore();
  const { gameState, myPlayerId, privateInfo } = store;

  const myPlayer: PublicPlayer | undefined = gameState?.players.find(
    (p) => p.id === myPlayerId
  );

  const phase: Phase = gameState?.phase ?? 'lobby';

  const presidentCandidate = gameState?.players.find((p) => p.isPresidentialCandidate);
  const chancellor = gameState?.players.find((p) => p.isChancellor);
  const chancellorNominee = gameState?.chancellorNomineeId
    ? gameState.players.find((p) => p.id === gameState.chancellorNomineeId)
    : undefined;

  const amPresident = myPlayer?.isPresidentialCandidate ?? false;
  const amChancellor = myPlayer?.isChancellor ?? false;
  const amChancellorNominee = gameState?.chancellorNomineeId === myPlayerId;

  const isMyTurn = (() => {
    if (!myPlayer?.isAlive) return false;
    switch (phase) {
      case 'nomination': return amPresident;
      case 'voting': return !myPlayer.hasVoted;
      case 'legislative_president': return amPresident;
      case 'legislative_chancellor': return amChancellor || amChancellorNominee;
      case 'veto_response': return amPresident;
      case 'executive_peek':
      case 'executive_investigate':
      case 'executive_special_election':
      case 'executive_execution': return amPresident;
      default: return false;
    }
  })();

  const eligibleChancellors = gameState?.players.filter((p) => {
    if (!p.isAlive) return false;
    if (p.id === myPlayerId) return false;
    if (p.isFormerChancellor) return false;
    const aliveCount = gameState.players.filter((pp) => pp.isAlive).length;
    if (aliveCount > 5 && p.isFormerPresident) return false;
    return true;
  }) ?? [];

  const eligibleTargets = gameState?.players.filter(
    (p) => p.isAlive && p.id !== myPlayerId
  ) ?? [];

  const allChat = [
    ...(gameState?.chat ?? []),
    ...store.liveChat,
  ].sort((a, b) => a.timestamp - b.timestamp)
    .filter((msg, i, arr) => arr.findIndex((m) => m.id === msg.id) === i); // dedupe

  return {
    gameState,
    myPlayer,
    myPlayerId,
    privateInfo,
    phase,
    presidentCandidate,
    chancellor,
    chancellorNominee,
    amPresident,
    amChancellor,
    amChancellorNominee,
    isMyTurn,
    eligibleChancellors,
    eligibleTargets,
    allChat,
    store,
  };
}
