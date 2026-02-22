import { useGame } from '../../hooks/useGame';
import { useGameStore } from '../../store/gameStore';
import { PlayerCircle } from './PlayerCircle';

export function GameOver() {
  const { gameState } = useGame();
  const { allRoles, reset } = useGameStore();

  if (!gameState) return null;

  const isLiberalWin = gameState.winner === 'liberal';

  function playAgain() {
    reset();
    window.location.reload();
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      {/* Winner Banner */}
      <div className={`text-center mb-8 p-8 rounded-2xl border-2 ${
        isLiberalWin
          ? 'border-liberal-bright bg-liberal bg-opacity-10'
          : 'border-fascist-bright bg-fascist bg-opacity-10'
      }`}>
        <div className="text-6xl mb-4">{isLiberalWin ? '🦅' : '🔥'}</div>
        <h1 className={`font-cinzel font-black text-5xl mb-2 ${
          isLiberalWin ? 'text-liberal-bright' : 'text-fascist-bright'
        }`}>
          {isLiberalWin ? 'LIBERALS WIN!' : 'FASCISTS WIN!'}
        </h1>
        <p className="font-body text-cream text-lg">{gameState.winReason}</p>
      </div>

      {/* Final Policy Count */}
      <div className="flex gap-8 mb-8">
        <div className="text-center panel px-6 py-4">
          <div className="font-cinzel font-black text-4xl text-liberal-bright">
            {gameState.liberalPoliciesEnacted}
          </div>
          <div className="section-title text-liberal-bright mt-1">Liberal</div>
        </div>
        <div className="text-center panel px-6 py-4">
          <div className="font-cinzel font-black text-4xl text-fascist-bright">
            {gameState.fascistPoliciesEnacted}
          </div>
          <div className="section-title text-fascist-bright mt-1">Fascist</div>
        </div>
      </div>

      {/* Role Reveal */}
      <div className="panel p-6 w-full max-w-3xl mb-8">
        <div className="section-title mb-4 text-center">All Roles Revealed</div>
        <PlayerCircle
          players={gameState.players}
          myPlayerId={null}
          allRoles={allRoles}
        />
      </div>

      <button onClick={playAgain} className="btn-primary px-12 py-4 text-lg">
        Play Again
      </button>
    </div>
  );
}
