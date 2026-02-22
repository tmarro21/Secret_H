import { useEffect, useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { useGameStore } from '../../store/gameStore';
import { clsx } from 'clsx';

export function VoteReveal() {
  const { gameState } = useGame();
  const { revealedVotes, votePassed } = useGameStore();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (revealedVotes) {
      const t = setTimeout(() => setRevealed(true), 400);
      return () => clearTimeout(t);
    }
  }, [revealedVotes]);

  if (!gameState || !revealedVotes) return null;

  const jaVotes = Object.values(revealedVotes).filter((v) => v === 'ja').length;
  const neinVotes = Object.values(revealedVotes).filter((v) => v === 'nein').length;

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      {/* Header */}
      <div className="text-center">
        <div className="section-title text-gold mb-1">Vote Results</div>
        {revealed && (
          <h2 className={clsx(
            'font-cinzel font-black text-4xl animate-slide-up',
            votePassed ? 'text-liberal-bright' : 'text-fascist-bright'
          )}>
            {votePassed ? 'ELECTION PASSED' : 'ELECTION FAILED'}
          </h2>
        )}
      </div>

      {/* Tally */}
      {revealed && (
        <div className="flex gap-8 animate-fade-in">
          <div className="text-center panel px-8 py-4">
            <div className="font-cinzel font-black text-5xl text-liberal-bright">{jaVotes}</div>
            <div className="section-title text-liberal-bright mt-1">JA</div>
          </div>
          <div className="text-center panel px-8 py-4">
            <div className="font-cinzel font-black text-5xl text-fascist-bright">{neinVotes}</div>
            <div className="section-title text-fascist-bright mt-1">NEIN</div>
          </div>
        </div>
      )}

      {/* Individual votes */}
      {revealed && (
        <div className="flex flex-wrap gap-3 justify-center animate-slide-up">
          {gameState.players.filter((p) => p.isAlive).map((p) => {
            const vote = revealedVotes[p.id];
            if (!vote) return null;
            return (
              <div
                key={p.id}
                className={clsx(
                  'flex flex-col items-center gap-1 px-3 py-2 rounded border',
                  vote === 'ja'
                    ? 'border-liberal-bright bg-liberal bg-opacity-20'
                    : 'border-fascist-bright bg-fascist bg-opacity-20'
                )}
              >
                <div className={clsx(
                  'font-cinzel font-black text-xl',
                  vote === 'ja' ? 'text-liberal-bright' : 'text-fascist-bright'
                )}>
                  {vote.toUpperCase()}
                </div>
                <div className="font-body text-xs text-cream-dark">{p.name}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Election tracker warning */}
      {!votePassed && revealed && gameState.electionTracker > 0 && (
        <div className={clsx(
          'panel px-6 py-3 border text-center animate-slide-up',
          gameState.electionTracker >= 2 ? 'border-fascist-bright' : 'border-gold'
        )}>
          <div className="font-cinzel font-bold text-gold">
            Election Tracker: {gameState.electionTracker}/3
          </div>
          {gameState.electionTracker === 2 && (
            <div className="text-fascist-bright text-sm font-body mt-1">
              ⚠ One more failed election — a policy will be forced!
            </div>
          )}
        </div>
      )}

      <div className="text-cream-dark font-body italic text-sm animate-pulse mt-2">
        Continuing...
      </div>
    </div>
  );
}
