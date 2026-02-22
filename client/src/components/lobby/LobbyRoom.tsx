import { useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';

export function LobbyRoom() {
  const { gameState, myPlayerId } = useGame();
  const { roomCode } = useGameStore();
  const [copied, setCopied] = useState(false);

  if (!gameState || !roomCode) return null;

  const players = gameState.players;
  const isHost = players.findIndex((p) => !p.isAI) === 0 &&
    players.find((p) => !p.isAI)?.id === myPlayerId;
  const canStart = players.length >= 5;

  function copyCode() {
    navigator.clipboard.writeText(roomCode ?? '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function startGame() {
    getSocket().emit('start_game', { roomCode });
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <h1 className="font-cinzel font-black text-4xl text-gold mb-2">SECRET HITLER</h1>
      <p className="text-cream-dark font-body italic mb-8">Waiting for players...</p>

      {/* Room Code */}
      <div className="panel p-6 w-full max-w-md mb-6 text-center">
        <div className="section-title mb-2">Room Code</div>
        <div className="font-cinzel font-black text-5xl text-gold tracking-widest mb-4">
          {roomCode}
        </div>
        <button onClick={copyCode} className="btn-ghost text-sm px-4 py-2">
          {copied ? '✓ Copied!' : 'Copy Code'}
        </button>
      </div>

      {/* Player List */}
      <div className="panel p-6 w-full max-w-md mb-6">
        <div className="section-title mb-4">Players ({players.length}/10)</div>
        <div className="space-y-2">
          {players.map((p, i) => (
            <div
              key={p.id}
              className="flex items-center gap-3 py-2 px-3 rounded bg-parchment border border-parchment-mid"
            >
              <div className="w-8 h-8 rounded-full bg-parchment-mid border border-gold flex items-center justify-center text-gold font-cinzel font-bold text-sm">
                {p.name[0]}
              </div>
              <span className="font-body text-cream flex-1">{p.name}</span>
              {i === 0 && (
                <span className="text-xs font-cinzel text-gold border border-gold rounded px-2 py-0.5">
                  HOST
                </span>
              )}
              {p.isAI && (
                <span className="text-xs font-cinzel text-cream-dark border border-parchment-mid rounded px-2 py-0.5">
                  AI · {p.difficulty}
                </span>
              )}
              {p.id === myPlayerId && (
                <span className="text-xs font-cinzel text-liberal-bright">You</span>
              )}
            </div>
          ))}
        </div>

        {players.length < 5 && (
          <p className="text-cream-dark text-sm font-body italic mt-4 text-center">
            Need {5 - players.length} more player{5 - players.length !== 1 ? 's' : ''} to start
          </p>
        )}
      </div>

      {/* Start Button */}
      {isHost && (
        <button
          onClick={startGame}
          disabled={!canStart}
          className={`btn-primary px-12 py-4 text-lg ${!canStart ? 'opacity-40 cursor-not-allowed' : 'animate-pulse-glow'}`}
        >
          Start Game
        </button>
      )}
      {!isHost && (
        <p className="text-cream-dark font-body italic">Waiting for the host to start...</p>
      )}
    </div>
  );
}
