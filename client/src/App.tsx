import { useGameStore } from './store/gameStore';
import { useSocket } from './hooks/useSocket';
import { HomeScreen } from './components/lobby/HomeScreen';
import { LobbyRoom } from './components/lobby/LobbyRoom';
import { GameBoard } from './components/game/GameBoard';
import { RoleReveal } from './components/game/RoleReveal';
import { GameOver } from './components/game/GameOver';

export default function App() {
  useSocket(); // Initialize socket connection

  const { gameState, error, setError } = useGameStore();
  const phase = gameState?.phase;

  return (
    <div className="min-h-screen">
      {/* Global error toast */}
      {error && (
        <div
          className="fixed top-4 right-4 z-50 bg-fascist border border-fascist-bright text-cream px-4 py-3 rounded-lg shadow-lg font-body cursor-pointer max-w-xs"
          onClick={() => setError(null)}
        >
          <div className="font-cinzel font-bold text-fascist-bright text-sm mb-1">Error</div>
          <div className="text-sm">{error}</div>
          <div className="text-xs text-cream-dark mt-1">Click to dismiss</div>
        </div>
      )}

      {!gameState && <HomeScreen />}
      {gameState && phase === 'lobby' && <LobbyRoom />}
      {gameState && phase === 'role_reveal' && <RoleReveal />}
      {gameState && phase === 'game_over' && <GameOver />}
      {gameState && phase !== 'lobby' && phase !== 'role_reveal' && phase !== 'game_over' && (
        <GameBoard />
      )}
    </div>
  );
}
