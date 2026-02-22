import type { PublicPlayer } from '@secret-hitler/shared';
import { clsx } from 'clsx';

interface Props {
  players: PublicPlayer[];
  myPlayerId: string | null;
  onSelectPlayer?: (id: string) => void;
  selectableIds?: string[];
  selectedId?: string | null;
  revealedVotes?: Record<string, string> | null;
  allRoles?: Record<string, import('@secret-hitler/shared').PrivatePlayerInfo> | null;
}

const CROWN_PRESIDENT = '👑';
const CROWN_CHANCELLOR = '⚖️';

export function PlayerCircle({ players, myPlayerId, onSelectPlayer, selectableIds, selectedId, revealedVotes, allRoles }: Props) {
  return (
    <div className="flex flex-wrap gap-4 justify-center items-center p-4">
      {players.map((player) => {
        const isMe = player.id === myPlayerId;
        const isSelectable = selectableIds?.includes(player.id);
        const isSelected = selectedId === player.id;
        const vote = revealedVotes?.[player.id];
        const role = allRoles?.[player.id];

        return (
          <div
            key={player.id}
            onClick={() => isSelectable && onSelectPlayer?.(player.id)}
            className={clsx(
              'flex flex-col items-center gap-1 transition-all duration-200',
              isSelectable && 'cursor-pointer',
              !player.isAlive && 'opacity-40'
            )}
          >
            {/* Avatar */}
            <div className={clsx(
              'w-14 h-14 rounded-full border-2 flex items-center justify-center font-cinzel font-bold text-lg relative transition-all',
              isSelected && 'ring-4 ring-gold scale-110',
              isSelectable && !isSelected && 'ring-2 ring-gold ring-opacity-50 hover:ring-gold hover:scale-105',
              player.isPresidentialCandidate && !isSelected && 'border-gold shadow-[0_0_12px_rgba(212,168,67,0.5)]',
              player.isChancellor && !isSelected && 'border-liberal-bright shadow-[0_0_12px_rgba(59,130,246,0.4)]',
              !player.isPresidentialCandidate && !player.isChancellor && 'border-parchment-mid',
              isMe ? 'bg-parchment-mid text-gold' : 'bg-parchment text-cream-dark',
              !player.isAlive && 'grayscale'
            )}>
              {!player.isAlive ? '✝' : player.name[0].toUpperCase()}

              {/* Vote result badge */}
              {vote && (
                <div className={clsx(
                  'absolute -bottom-1 -right-1 w-5 h-5 rounded-full border flex items-center justify-center text-xs font-bold',
                  vote === 'ja' ? 'bg-liberal border-liberal-bright text-cream' : 'bg-fascist border-fascist-bright text-cream'
                )}>
                  {vote === 'ja' ? 'J' : 'N'}
                </div>
              )}

              {/* Voted indicator (before reveal) */}
              {player.hasVoted && !vote && (
                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-gold border border-gold-light" />
              )}
            </div>

            {/* Icons */}
            <div className="flex gap-1">
              {player.isPresidentialCandidate && (
                <span title="Presidential Candidate" className="text-sm">{CROWN_PRESIDENT}</span>
              )}
              {player.isChancellor && (
                <span title="Chancellor" className="text-sm">{CROWN_CHANCELLOR}</span>
              )}
            </div>

            {/* Name */}
            <div className={clsx(
              'font-cinzel text-xs text-center max-w-16 truncate',
              isMe ? 'text-gold' : 'text-cream',
              !player.isAlive && 'line-through text-cream-dark'
            )}>
              {player.name}
            </div>

            {/* Role reveal (game over) */}
            {role && (
              <div className={clsx(
                'text-xs font-cinzel px-1 py-0.5 rounded border capitalize',
                role.party === 'liberal'
                  ? 'text-liberal-bright border-liberal-bright bg-liberal bg-opacity-20'
                  : 'text-fascist-bright border-fascist-bright bg-fascist bg-opacity-20'
              )}>
                {role.role}
              </div>
            )}

            {player.isAI && !role && (
              <div className="text-xs text-cream-dark">AI</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
