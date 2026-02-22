import { useGame } from '../../hooks/useGame';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';
import { clsx } from 'clsx';
import type { Vote } from '@secret-hitler/shared';

export function VotingPhase() {
  const { gameState, myPlayerId, myPlayer, presidentCandidate, chancellorNominee } = useGame();
  const { roomCode, myVote, setMyVote } = useGameStore();

  if (!gameState) return null;

  const hasVoted = myPlayer?.hasVoted ?? false;
  const aliveCount = gameState.players.filter((p) => p.isAlive).length;
  const votedCount = gameState.players.filter((p) => p.hasVoted && p.isAlive).length;

  function castVote(vote: Vote) {
    if (hasVoted || !roomCode) return;
    setMyVote(vote);
    getSocket().emit('cast_vote', { roomCode, vote });
  }

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      {/* Header */}
      <div className="text-center">
        <div className="section-title text-gold mb-1">Election Vote</div>
        <h2 className="font-cinzel font-bold text-2xl text-cream mb-1">
          Should this government be elected?
        </h2>
        <div className="flex gap-6 justify-center mt-3">
          <div className="text-center">
            <div className="text-xs section-title text-cream-dark">President</div>
            <div className="font-cinzel text-liberal-bright font-semibold">
              {presidentCandidate?.name ?? '—'}
            </div>
          </div>
          <div className="text-cream-dark font-cinzel text-lg">+</div>
          <div className="text-center">
            <div className="text-xs section-title text-cream-dark">Chancellor</div>
            <div className="font-cinzel text-liberal-bright font-semibold">
              {chancellorNominee?.name ?? '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Vote Progress */}
      <div className="text-cream-dark font-body text-sm">
        {votedCount}/{aliveCount} players have voted
        {hasVoted && (
          <span className="ml-2 text-gold font-cinzel">
            · Your vote: {myVote?.toUpperCase() ?? '?'}
          </span>
        )}
      </div>

      {/* Voted indicators */}
      <div className="flex gap-2 flex-wrap justify-center">
        {gameState.players.filter((p) => p.isAlive).map((p) => (
          <div
            key={p.id}
            className={clsx(
              'px-3 py-1 rounded font-cinzel text-xs border transition-all',
              p.hasVoted
                ? 'border-gold bg-parchment-mid text-gold'
                : 'border-parchment-mid text-cream-dark'
            )}
          >
            {p.hasVoted ? '✓' : '…'} {p.name}
          </div>
        ))}
      </div>

      {/* Ballot */}
      {!hasVoted && myPlayer?.isAlive && (
        <div className="flex gap-8 mt-2 animate-slide-up">
          {(['ja', 'nein'] as Vote[]).map((v) => (
            <button
              key={v}
              onClick={() => castVote(v)}
              className={clsx(
                'vote-card',
                v,
                myVote === v && 'selected'
              )}
            >
              <span className="text-4xl">{v === 'ja' ? '✓' : '✗'}</span>
              <span className="font-cinzel font-black text-2xl uppercase">{v}</span>
              <span className="font-body text-xs opacity-70 capitalize">
                {v === 'ja' ? 'Yes' : 'No'}
              </span>
            </button>
          ))}
        </div>
      )}

      {hasVoted && (
        <div className="font-body text-cream-dark italic animate-fade-in">
          Waiting for all players to vote...
        </div>
      )}
    </div>
  );
}
