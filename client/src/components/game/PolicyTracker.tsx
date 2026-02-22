interface Props {
  liberalCount: number;
  fascistCount: number;
  playerCount: number;
  electionTracker: number;
  vetoUnlocked: boolean;
}

// Executive power slot labels by player count and policy count
function getFascistSlotLabel(playerCount: number, slotIndex: number): string {
  // slotIndex is 1-based policy number (1-6)
  if (playerCount <= 6) {
    const labels = ['', '', 'Peek', 'Execute', 'Execute', 'VETO'];
    return labels[slotIndex] ?? '';
  } else if (playerCount <= 8) {
    const labels = ['', 'Investigate', 'Special Election', 'Execute', 'Execute', 'VETO'];
    return labels[slotIndex] ?? '';
  } else {
    const labels = ['Investigate', 'Investigate', 'Execute', 'Execute', 'Execute', 'VETO'];
    return labels[slotIndex] ?? '';
  }
}

export function PolicyTracker({ liberalCount, fascistCount, playerCount, electionTracker, vetoUnlocked }: Props) {
  return (
    <div className="w-full px-4 py-3">
      <div className="flex gap-4 items-start justify-center flex-wrap">
        {/* Liberal Track */}
        <div className="flex flex-col items-center gap-2">
          <div className="section-title text-liberal-bright">Liberal Policies</div>
          <div className="flex gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div
                key={i}
                className={`w-12 h-16 rounded border-2 flex flex-col items-center justify-end pb-1 transition-all duration-500 ${
                  i < liberalCount
                    ? 'bg-liberal border-liberal-bright shadow-[0_0_10px_rgba(59,130,246,0.4)]'
                    : 'bg-parchment-mid border-parchment-mid opacity-60'
                }`}
              >
                {i < liberalCount && (
                  <div className="text-liberal-bright text-lg">🦅</div>
                )}
                <div className="text-xs text-cream-dark font-cinzel">{i + 1}</div>
              </div>
            ))}
          </div>
          <div className="text-xs text-cream-dark font-body">
            {liberalCount}/5 enacted
          </div>
        </div>

        {/* Election Tracker */}
        <div className="flex flex-col items-center gap-2 mx-2">
          <div className="section-title text-gold">Election Tracker</div>
          <div className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                  i < electionTracker
                    ? 'bg-fascist border-fascist-bright shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                    : 'bg-parchment-mid border-parchment-mid'
                }`}
              >
                {i < electionTracker && <span className="text-cream text-xs">✗</span>}
              </div>
            ))}
          </div>
          <div className="text-xs text-cream-dark font-body">
            Failed elections
          </div>
        </div>

        {/* Fascist Track */}
        <div className="flex flex-col items-center gap-2">
          <div className="section-title text-fascist-bright">Fascist Policies</div>
          <div className="flex gap-2">
            {Array.from({ length: 6 }, (_, i) => {
              const slotNum = i + 1;
              const label = getFascistSlotLabel(playerCount, slotNum);
              const enacted = i < fascistCount;
              const isVeto = slotNum === 6;
              return (
                <div
                  key={i}
                  className={`w-12 h-16 rounded border-2 flex flex-col items-center justify-between py-1 px-0.5 transition-all duration-500 relative ${
                    enacted
                      ? 'bg-fascist border-fascist-bright shadow-[0_0_10px_rgba(239,68,68,0.4)]'
                      : 'bg-parchment-mid border-parchment-mid opacity-60'
                  } ${isVeto && vetoUnlocked ? 'border-gold shadow-[0_0_10px_rgba(212,168,67,0.5)]' : ''}`}
                >
                  {label && (
                    <div className={`text-center leading-tight px-0.5 ${
                      enacted ? 'text-cream' : 'text-cream-dark'
                    }`} style={{ fontSize: '0.55rem' }}>
                      {label}
                    </div>
                  )}
                  {enacted && !label && (
                    <div className="text-fascist-bright text-lg">🔥</div>
                  )}
                  <div className="text-xs text-cream-dark font-cinzel">{slotNum}</div>
                </div>
              );
            })}
          </div>
          <div className="text-xs text-cream-dark font-body">
            {fascistCount}/6 enacted{vetoUnlocked ? ' · Veto unlocked!' : ''}
          </div>
        </div>
      </div>
    </div>
  );
}
