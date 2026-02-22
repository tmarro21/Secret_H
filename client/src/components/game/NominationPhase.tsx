import { useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';
import { PlayerCircle } from './PlayerCircle';

export function NominationPhase() {
  const { gameState, myPlayerId, amPresident, presidentCandidate, eligibleChancellors } = useGame();
  const { roomCode } = useGameStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!gameState) return null;

  function nominate() {
    if (!selectedId || !roomCode) return;
    getSocket().emit('nominate_chancellor', { roomCode, nomineeId: selectedId });
    setSelectedId(null);
  }

  const eligibleIds = eligibleChancellors.map((p) => p.id);

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      {/* Header */}
      <div className="text-center">
        <div className="section-title text-gold mb-1">Nomination Phase</div>
        <h2 className="font-cinzel font-bold text-2xl text-cream">
          {amPresident
            ? 'Choose your Chancellor'
            : `${presidentCandidate?.name ?? 'The President'} is nominating a Chancellor...`}
        </h2>
        {amPresident && (
          <p className="text-cream-dark font-body text-sm mt-1">
            Select an eligible player to nominate as Chancellor
          </p>
        )}
      </div>

      {/* Player Grid */}
      <PlayerCircle
        players={gameState.players}
        myPlayerId={myPlayerId}
        onSelectPlayer={amPresident ? setSelectedId : undefined}
        selectableIds={amPresident ? eligibleIds : []}
        selectedId={selectedId}
      />

      {/* Ineligible note */}
      {amPresident && (
        <div className="text-xs text-cream-dark font-body text-center max-w-xs">
          {gameState.players.find((p) => p.isFormerChancellor) && (
            <span>Former Chancellor ineligible. </span>
          )}
          {gameState.players.filter((p) => p.isAlive).length > 5 &&
            gameState.players.find((p) => p.isFormerPresident) && (
              <span>Former President ineligible.</span>
            )}
        </div>
      )}

      {/* Nominate button */}
      {amPresident && selectedId && (
        <div className="animate-slide-up">
          <div className="text-center text-cream font-body mb-3">
            Nominating: <span className="text-gold font-cinzel font-bold">
              {gameState.players.find((p) => p.id === selectedId)?.name}
            </span>
          </div>
          <button onClick={nominate} className="btn-primary px-10">
            Nominate as Chancellor
          </button>
        </div>
      )}

      {!amPresident && (
        <div className="text-cream-dark font-body italic text-sm animate-pulse">
          Waiting for nomination...
        </div>
      )}
    </div>
  );
}
