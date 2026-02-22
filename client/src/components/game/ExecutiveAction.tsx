import { useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';
import { PlayerCircle } from './PlayerCircle';
import type { Phase } from '@secret-hitler/shared';

const ACTION_INFO: Record<string, { title: string; description: string; emoji: string }> = {
  executive_peek: {
    title: 'Policy Peek',
    emoji: '🔍',
    description: "As President, you may look at the top 3 policies in the deck. This information is yours alone.",
  },
  executive_investigate: {
    title: 'Investigate Loyalty',
    emoji: '🕵️',
    description: "As President, choose a player to investigate. You will secretly learn their party membership (Liberal or Fascist).",
  },
  executive_special_election: {
    title: 'Special Election',
    emoji: '📋',
    description: "As President, choose any player to be the next Presidential Candidate, skipping the normal rotation.",
  },
  executive_execution: {
    title: 'Execution',
    emoji: '💀',
    description: "As President, choose a player to permanently eliminate from the game. If you execute Hitler, Liberals win!",
  },
};

export function ExecutiveAction() {
  const { gameState, myPlayerId, amPresident, presidentCandidate, eligibleTargets, phase } = useGame();
  const { roomCode, peekResult, setPeekResult, investigateResult, setInvestigateResult } = useGameStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [peekAcknowledged, setPeekAcknowledged] = useState(false);
  const [investigateAcknowledged, setInvestigateAcknowledged] = useState(false);

  if (!gameState) return null;

  const info = ACTION_INFO[phase] ?? { title: phase, description: '', emoji: '⚡' };
  const needsTarget = phase !== 'executive_peek';

  function confirmAction() {
    if (!roomCode) return;
    if (needsTarget && !selectedId) return;
    getSocket().emit('executive_action', { roomCode, targetId: selectedId ?? '' });
    setSelectedId(null);
  }

  function acknowledgePeek() {
    setPeekAcknowledged(true);
    setPeekResult(null);
    if (!roomCode) return;
    getSocket().emit('executive_action', { roomCode, targetId: '' });
  }

  function acknowledgeInvestigate() {
    setInvestigateAcknowledged(true);
    setInvestigateResult(null);
  }

  // Show peek result
  if (phase === 'executive_peek' && peekResult && !peekAcknowledged) {
    return (
      <div className="flex flex-col items-center gap-6 w-full">
        <div className="text-center">
          <div className="section-title text-gold mb-1">Policy Peek Result</div>
          <h2 className="font-cinzel font-bold text-2xl text-cream">
            Top 3 policies in the deck:
          </h2>
          <p className="text-xs text-cream-dark font-body mt-1">Only you can see this</p>
        </div>
        <div className="flex gap-4">
          {peekResult.map((policy, i) => (
            <div
              key={i}
              className={`policy-card ${policy} cursor-default`}
            >
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-md">
                <div className="text-3xl">{policy === 'liberal' ? '🦅' : '🔥'}</div>
                <div className={`font-cinzel font-bold text-xs uppercase ${
                  policy === 'liberal' ? 'text-liberal-bright' : 'text-fascist-bright'
                }`}>{policy}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-cream-dark font-body text-sm text-center max-w-xs">
          Remember: you cannot show this to anyone. Use this knowledge wisely.
        </p>
        <button onClick={acknowledgePeek} className="btn-primary">
          Acknowledge
        </button>
      </div>
    );
  }

  // Show investigate result
  if (phase === 'executive_investigate' && investigateResult && !investigateAcknowledged) {
    return (
      <div className="flex flex-col items-center gap-6 w-full">
        <div className="text-center">
          <div className="section-title text-gold mb-1">Investigation Complete</div>
          <h2 className="font-cinzel font-bold text-2xl text-cream">
            {investigateResult.targetName}'s Party Card
          </h2>
          <p className="text-xs text-cream-dark font-body mt-1">Only you can see this</p>
        </div>
        <div className={`panel px-12 py-8 border-2 text-center ${
          investigateResult.party === 'liberal'
            ? 'border-liberal-bright'
            : 'border-fascist-bright'
        }`}>
          <div className="text-5xl mb-4">
            {investigateResult.party === 'liberal' ? '🦅' : '🔥'}
          </div>
          <div className={`font-cinzel font-black text-3xl ${
            investigateResult.party === 'liberal' ? 'text-liberal-bright' : 'text-fascist-bright'
          }`}>
            {investigateResult.party.toUpperCase()}
          </div>
        </div>
        <p className="text-cream-dark font-body text-sm text-center max-w-xs">
          You may share or lie about this information. Only you know the truth.
        </p>
        <button onClick={acknowledgeInvestigate} className="btn-primary">
          Acknowledge
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      {/* Header */}
      <div className="text-center">
        <div className="section-title text-gold mb-1">Presidential Power</div>
        <h2 className="font-cinzel font-bold text-2xl text-cream">
          {info.emoji} {info.title}
        </h2>
        <p className="text-cream-dark font-body text-sm mt-2 max-w-sm">
          {amPresident ? info.description : `${presidentCandidate?.name ?? 'The President'} is using ${info.title}...`}
        </p>
      </div>

      {/* Target selection */}
      {amPresident && needsTarget && (
        <>
          <PlayerCircle
            players={gameState.players}
            myPlayerId={myPlayerId}
            onSelectPlayer={setSelectedId}
            selectableIds={eligibleTargets.map((p) => p.id)}
            selectedId={selectedId}
          />

          {selectedId && (
            <div className="animate-slide-up text-center">
              <div className="text-cream font-body mb-3">
                Selected:{' '}
                <span className="text-gold font-cinzel font-bold">
                  {gameState.players.find((p) => p.id === selectedId)?.name}
                </span>
              </div>
              <button
                onClick={confirmAction}
                className={phase === 'executive_execution' ? 'btn-fascist px-10' : 'btn-primary px-10'}
              >
                {phase === 'executive_execution' ? '💀 Execute' : 'Confirm'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Peek: just a button */}
      {amPresident && phase === 'executive_peek' && (
        <button onClick={confirmAction} className="btn-primary px-10">
          {info.emoji} Peek at Policies
        </button>
      )}

      {/* Waiting */}
      {!amPresident && (
        <div className="text-cream-dark font-body italic text-sm animate-pulse">
          Waiting for the President...
        </div>
      )}
    </div>
  );
}
