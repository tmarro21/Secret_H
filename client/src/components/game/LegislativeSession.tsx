import { useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';
import { clsx } from 'clsx';
import type { Policy } from '@secret-hitler/shared';
// NOTE: This file was rewritten to fix hook import issues

function PolicyCardUI({ policy, index, selected, onSelect, label }: {
  policy: Policy;
  index: number;
  selected: boolean;
  onSelect: (i: number) => void;
  label?: string;
}) {
  return (
    <div
      onClick={() => onSelect(index)}
      className={clsx('policy-card', policy, selected && 'selected')}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-md">
        <div className="text-3xl">{policy === 'liberal' ? '🦅' : '🔥'}</div>
        <div className={clsx(
          'font-cinzel font-bold text-sm uppercase',
          policy === 'liberal' ? 'text-liberal-bright' : 'text-fascist-bright'
        )}>
          {policy}
        </div>
        {label && (
          <div className="text-xs text-cream-dark font-cinzel mt-1">{label}</div>
        )}
      </div>
    </div>
  );
}

export function LegislativeSession() {
  const { gameState, amPresident, amChancellor, amChancellorNominee, presidentCandidate, chancellorNominee } = useGame();
  const { roomCode, myHand } = useGameStore();
  const phase = gameState?.phase;
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [vetoRequested, setVetoRequested] = useState(false);

  if (!gameState) return null;

  const isPresidentTurn = phase === 'legislative_president' && amPresident;
  const isChancellorTurn = phase === 'legislative_chancellor' && (amChancellor || amChancellorNominee);
  const isVetoResponse = phase === 'veto_response' && amPresident;

  function confirmDiscard() {
    if (selectedIndex === null || !roomCode) return;
    getSocket().emit('president_discard', { roomCode, policyIndex: selectedIndex });
    setSelectedIndex(null);
    useGameStore.getState().setMyHand(null);
  }

  function confirmEnact() {
    if (selectedIndex === null || !roomCode) return;
    getSocket().emit('chancellor_enact', { roomCode, policyIndex: selectedIndex });
    setSelectedIndex(null);
    useGameStore.getState().setMyHand(null);
  }

  function requestVeto() {
    if (!roomCode) return;
    setVetoRequested(true);
    getSocket().emit('request_veto', { roomCode });
    useGameStore.getState().setMyHand(null);
  }

  function approveVeto(approved: boolean) {
    if (!roomCode) return;
    getSocket().emit('approve_veto', { roomCode, approved });
  }

  // Veto response screen (president)
  if (isVetoResponse) {
    return (
      <div className="flex flex-col items-center gap-6 w-full">
        <div className="text-center">
          <div className="section-title text-gold mb-1">Veto Power</div>
          <h2 className="font-cinzel font-bold text-2xl text-cream">
            The Chancellor requests a Veto
          </h2>
          <p className="text-cream-dark font-body text-sm mt-2">
            Both policy cards will be discarded. The election tracker advances.
            <br />Do you approve the veto?
          </p>
        </div>
        <div className="flex gap-6">
          <button onClick={() => approveVeto(true)} className="btn-liberal px-8">
            Approve Veto
          </button>
          <button onClick={() => approveVeto(false)} className="btn-fascist px-8">
            Reject Veto
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      {/* Header */}
      <div className="text-center">
        <div className="section-title text-gold mb-1">Legislative Session</div>
        {isPresidentTurn && (
          <>
            <h2 className="font-cinzel font-bold text-2xl text-cream">
              Choose a policy to discard
            </h2>
            <p className="text-cream-dark font-body text-sm mt-1">
              Select one card to discard. The other two go to the Chancellor.
            </p>
          </>
        )}
        {isChancellorTurn && !vetoRequested && (
          <>
            <h2 className="font-cinzel font-bold text-2xl text-cream">
              Choose a policy to enact
            </h2>
            <p className="text-cream-dark font-body text-sm mt-1">
              {presidentCandidate?.name} passed you these two cards. Enact one.
              {gameState.vetoUnlocked && ' You may also request a Veto.'}
            </p>
          </>
        )}
        {!isPresidentTurn && !isChancellorTurn && !isVetoResponse && (
          <h2 className="font-cinzel font-bold text-xl text-cream-dark animate-pulse">
            {phase === 'legislative_president'
              ? `${presidentCandidate?.name ?? 'President'} is reviewing policy cards...`
              : `${chancellorNominee?.name ?? 'Chancellor'} is selecting a policy...`}
          </h2>
        )}
      </div>

      {/* Cards */}
      {(isPresidentTurn || isChancellorTurn) && myHand && (
        <div className="flex gap-6 mt-2">
          {myHand.map((policy, i) => (
            <PolicyCardUI
              key={i}
              policy={policy}
              index={i}
              selected={selectedIndex === i}
              onSelect={setSelectedIndex}
              label={isPresidentTurn ? 'Discard?' : 'Enact?'}
            />
          ))}
        </div>
      )}

      {/* Confirm buttons */}
      {isPresidentTurn && selectedIndex !== null && (
        <div className="animate-slide-up text-center">
          <div className="text-cream font-body mb-3">
            Discarding:{' '}
            <span className={clsx(
              'font-cinzel font-bold',
              myHand?.[selectedIndex] === 'liberal' ? 'text-liberal-bright' : 'text-fascist-bright'
            )}>
              {myHand?.[selectedIndex]?.toUpperCase()}
            </span>
          </div>
          <button onClick={confirmDiscard} className="btn-primary px-10">
            Confirm Discard
          </button>
        </div>
      )}

      {isChancellorTurn && !vetoRequested && (
        <div className="flex flex-col items-center gap-3">
          {selectedIndex !== null && (
            <div className="animate-slide-up text-center">
              <div className="text-cream font-body mb-3">
                Enacting:{' '}
                <span className={clsx(
                  'font-cinzel font-bold',
                  myHand?.[selectedIndex] === 'liberal' ? 'text-liberal-bright' : 'text-fascist-bright'
                )}>
                  {myHand?.[selectedIndex]?.toUpperCase()}
                </span>
              </div>
              <button onClick={confirmEnact} className="btn-primary px-10">
                Enact Policy
              </button>
            </div>
          )}
          {gameState.vetoUnlocked && (
            <button onClick={requestVeto} className="btn-ghost text-sm">
              Request Veto (discard both)
            </button>
          )}
        </div>
      )}

      {/* Waiting */}
      {!isPresidentTurn && !isChancellorTurn && !isVetoResponse && (
        <div className="text-cream-dark font-body italic text-sm animate-pulse">
          Waiting for legislative session to complete...
        </div>
      )}
    </div>
  );
}
