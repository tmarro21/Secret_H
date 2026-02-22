import { useState } from 'react';
import type { Difficulty, GameMode } from '@secret-hitler/shared';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';

export function HomeScreen() {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<GameMode>('multiplayer');
  const [aiCount, setAiCount] = useState(4);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const { setError } = useGameStore();

  function handleCreate() {
    const name = playerName.trim();
    if (!name) { setError('Enter your name'); return; }
    // All socket response handling is done by useSocket hook
    getSocket().emit('create_room', {
      playerName: name,
      mode,
      aiCount: mode === 'singleplayer' ? aiCount : 0,
      difficulty,
    });
  }

  function handleJoin() {
    const name = playerName.trim();
    const code = roomCode.trim().toUpperCase();
    if (!name) { setError('Enter your name'); return; }
    if (!code || code.length !== 6) { setError('Enter a valid 6-character room code'); return; }
    getSocket().emit('join_room', { roomCode: code, playerName: name });
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      {/* Title */}
      <div className="text-center mb-10">
        <h1 className="font-cinzel font-black text-6xl text-gold tracking-wider mb-2">
          SECRET HITLER
        </h1>
        <p className="text-cream-dark font-body italic text-lg">
          A social deduction game of power, deception, and democracy
        </p>
        <div className="mt-3 h-px w-48 bg-gold mx-auto opacity-40" />
      </div>

      {/* Card */}
      <div className="panel p-8 w-full max-w-md">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            className={`flex-1 py-2 font-cinzel font-semibold rounded border transition-all ${
              tab === 'create'
                ? 'bg-gold text-parchment border-gold-light'
                : 'bg-transparent text-cream-dark border-parchment-mid hover:border-gold'
            }`}
            onClick={() => setTab('create')}
          >
            Create Game
          </button>
          <button
            className={`flex-1 py-2 font-cinzel font-semibold rounded border transition-all ${
              tab === 'join'
                ? 'bg-gold text-parchment border-gold-light'
                : 'bg-transparent text-cream-dark border-parchment-mid hover:border-gold'
            }`}
            onClick={() => setTab('join')}
          >
            Join Game
          </button>
        </div>

        {/* Player Name */}
        <div className="mb-4">
          <label className="section-title block mb-2">Your Name</label>
          <input
            type="text"
            maxLength={20}
            placeholder="Enter your name..."
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (tab === 'create' ? handleCreate() : handleJoin())}
            className="w-full bg-parchment border border-parchment-mid rounded px-4 py-2 text-cream font-body focus:outline-none focus:border-gold transition-colors"
          />
        </div>

        {tab === 'create' && (
          <>
            {/* Mode Selection */}
            <div className="mb-4">
              <label className="section-title block mb-2">Game Mode</label>
              <div className="flex gap-2">
                <button
                  className={`flex-1 py-2 rounded border font-cinzel text-sm transition-all ${
                    mode === 'multiplayer'
                      ? 'border-liberal-bright bg-liberal text-cream'
                      : 'border-parchment-mid text-cream-dark hover:border-liberal-bright'
                  }`}
                  onClick={() => setMode('multiplayer')}
                >
                  Multiplayer
                </button>
                <button
                  className={`flex-1 py-2 rounded border font-cinzel text-sm transition-all ${
                    mode === 'singleplayer'
                      ? 'border-gold bg-parchment-mid text-gold'
                      : 'border-parchment-mid text-cream-dark hover:border-gold'
                  }`}
                  onClick={() => setMode('singleplayer')}
                >
                  vs AI
                </button>
              </div>
            </div>

            {mode === 'singleplayer' && (
              <>
                {/* AI Count */}
                <div className="mb-4">
                  <label className="section-title block mb-2">
                    AI Opponents:{' '}
                    <span className="text-gold">{aiCount}</span>
                    <span className="text-cream-dark font-body normal-case ml-2">
                      ({aiCount + 1} total players)
                    </span>
                  </label>
                  <input
                    type="range" min={4} max={9} value={aiCount}
                    onChange={(e) => setAiCount(parseInt(e.target.value))}
                    className="w-full accent-gold"
                  />
                  <div className="flex justify-between text-xs text-cream-dark mt-1">
                    <span>4 AIs (5p)</span>
                    <span>9 AIs (10p)</span>
                  </div>
                </div>

                {/* Difficulty */}
                <div className="mb-4">
                  <label className="section-title block mb-2">AI Difficulty</label>
                  <div className="flex gap-2">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        className={`flex-1 py-2 rounded border font-cinzel text-sm capitalize transition-all ${
                          difficulty === d
                            ? d === 'hard'
                              ? 'border-fascist-bright bg-fascist text-cream'
                              : d === 'easy'
                              ? 'border-liberal-bright bg-liberal text-cream'
                              : 'border-gold bg-parchment-mid text-gold'
                            : 'border-parchment-mid text-cream-dark hover:border-gold'
                        }`}
                        onClick={() => setDifficulty(d)}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-cream-dark mt-2 font-body italic">
                    {difficulty === 'easy' && 'AIs make naive moves and simple chat.'}
                    {difficulty === 'medium' && 'AIs play solid strategy with convincing chat.'}
                    {difficulty === 'hard' && 'AIs are master deceivers — they will outplay you.'}
                  </p>
                </div>
              </>
            )}

            <button onClick={handleCreate} className="btn-primary w-full mt-2">
              Create Game
            </button>
          </>
        )}

        {tab === 'join' && (
          <>
            <div className="mb-4">
              <label className="section-title block mb-2">Room Code</label>
              <input
                type="text"
                maxLength={6}
                placeholder="ABC123"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
                className="w-full bg-parchment border border-parchment-mid rounded px-4 py-2 text-cream font-cinzel tracking-widest text-xl text-center focus:outline-none focus:border-gold transition-colors"
              />
            </div>
            <button onClick={handleJoin} className="btn-primary w-full">
              Join Game
            </button>
          </>
        )}
      </div>

      <p className="mt-8 text-cream-dark text-sm font-body opacity-60">
        5–10 players · Social deduction · ~45 min
      </p>
    </div>
  );
}
