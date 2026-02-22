import { useState, useEffect } from 'react';
import { useGame } from '../../hooks/useGame';

export function RoleReveal() {
  const { privateInfo, gameState } = useGame();
  const [flipped, setFlipped] = useState(false);
  const [showAllies, setShowAllies] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setFlipped(true), 800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (flipped) {
      const t = setTimeout(() => setShowAllies(true), 400);
      return () => clearTimeout(t);
    }
  }, [flipped]);

  if (!privateInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-cream font-cinzel text-xl animate-pulse">Dealing roles...</div>
      </div>
    );
  }

  const isLiberal = privateInfo.party === 'liberal';
  const isHitler = privateInfo.role === 'hitler';

  const roleColors = isLiberal
    ? 'from-liberal to-liberal-light border-liberal-bright'
    : 'from-fascist to-fascist-light border-fascist-bright';

  const knownAllies = (privateInfo.knownFascistIds ?? []).map((id) =>
    gameState?.players.find((p) => p.id === id)
  ).filter(Boolean);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-parchment to-parchment-light">
      <h2 className="font-cinzel font-bold text-3xl text-gold mb-2 tracking-wider">Your Secret Role</h2>
      <p className="text-cream-dark font-body italic mb-10">
        {isLiberal ? 'Protect democracy. Find the Fascists.' : 'Seize power. Elect Hitler.'}
      </p>

      {/* Card flip */}
      <div className="relative" style={{ perspective: '1000px' }}>
        <div
          className={`relative transition-all duration-700`}
          style={{
            width: 200,
            height: 300,
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(0deg)' : 'rotateY(180deg)',
          }}
        >
          {/* Card face */}
          <div
            className={`absolute inset-0 rounded-2xl border-4 bg-gradient-to-b ${roleColors} flex flex-col items-center justify-center gap-4 p-6`}
            style={{ backfaceVisibility: 'hidden' }}
          >
            <div className="text-7xl">
              {isHitler ? '🎩' : isLiberal ? '🦅' : '🔥'}
            </div>
            <div className="font-cinzel font-black text-2xl text-cream uppercase tracking-wider">
              {isHitler ? 'Hitler' : privateInfo.role === 'fascist' ? 'Fascist' : 'Liberal'}
            </div>
            <div className={`font-cinzel text-sm border rounded px-3 py-1 ${
              isLiberal ? 'border-liberal-bright text-liberal-bright' : 'border-fascist-bright text-fascist-bright'
            }`}>
              {privateInfo.party.toUpperCase()} PARTY
            </div>
          </div>

          {/* Card back */}
          <div
            className="absolute inset-0 rounded-2xl border-4 border-gold bg-parchment-mid flex items-center justify-center"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <div className="text-gold font-cinzel font-black text-4xl opacity-40">?</div>
          </div>
        </div>
      </div>

      {/* Role description */}
      {flipped && (
        <div className="mt-8 max-w-sm text-center animate-fade-in">
          {isLiberal && !isHitler && (
            <p className="text-cream font-body">
              You are a <span className="text-liberal-bright font-semibold">Liberal</span>. You don't know who anyone is.
              Enact 5 Liberal policies or find and execute Hitler to win.
            </p>
          )}
          {privateInfo.role === 'fascist' && (
            <p className="text-cream font-body">
              You are a <span className="text-fascist-bright font-semibold">Fascist</span>.
              Enact 6 Fascist policies or get Hitler elected Chancellor after 3 Fascist policies to win.
            </p>
          )}
          {isHitler && (
            <p className="text-cream font-body">
              You are <span className="text-fascist-bright font-semibold">Hitler</span>.
              Play as a convincing Liberal. <strong>Never break cover.</strong>
              Win by being elected Chancellor after 3 Fascist policies.
            </p>
          )}
        </div>
      )}

      {/* Known allies */}
      {showAllies && knownAllies.length > 0 && (
        <div className="mt-6 panel p-4 max-w-sm w-full animate-slide-up">
          <div className="section-title mb-3 text-fascist-bright">
            {isHitler ? 'Fellow Fascists (You are Hitler)' : 'Your Fascist Team'}
          </div>
          <div className="space-y-2">
            {knownAllies.map((ally) => (
              <div
                key={ally!.id}
                className="flex items-center gap-2 bg-fascist bg-opacity-20 border border-fascist rounded px-3 py-2"
              >
                <div className="w-7 h-7 rounded-full bg-fascist border border-fascist-bright flex items-center justify-center text-cream font-cinzel text-sm font-bold">
                  {ally!.name[0]}
                </div>
                <span className="font-body text-cream">{ally!.name}</span>
                {ally!.isAI && <span className="text-xs text-cream-dark ml-auto">(AI)</span>}
              </div>
            ))}
          </div>
          <p className="text-xs text-cream-dark mt-3 font-body italic">
            This information is known only to you.
          </p>
        </div>
      )}

      <p className="mt-8 text-cream-dark text-sm font-body animate-pulse">
        Game starting soon...
      </p>
    </div>
  );
}
