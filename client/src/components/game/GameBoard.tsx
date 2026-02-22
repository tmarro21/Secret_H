import { useGame } from '../../hooks/useGame';
import { useGameStore } from '../../store/gameStore';
import { PolicyTracker } from './PolicyTracker';
import { PlayerCircle } from './PlayerCircle';
import { ChatPanel } from './ChatPanel';
import { NominationPhase } from './NominationPhase';
import { VotingPhase } from './VotingPhase';
import { VoteReveal } from './VoteReveal';
import { LegislativeSession } from './LegislativeSession';
import { ExecutiveAction } from './ExecutiveAction';

const PHASE_LABELS: Record<string, string> = {
  nomination: 'Nomination',
  voting: 'Vote',
  vote_reveal: 'Vote Results',
  legislative_president: 'Legislative — President',
  legislative_chancellor: 'Legislative — Chancellor',
  executive_peek: 'Policy Peek',
  executive_investigate: 'Investigate Loyalty',
  executive_special_election: 'Special Election',
  executive_execution: 'Execution',
  veto_request: 'Veto Requested',
  veto_response: 'Veto Response',
};

function ActionArea() {
  const { phase } = useGame();

  switch (phase) {
    case 'nomination':
      return <NominationPhase />;
    case 'voting':
      return <VotingPhase />;
    case 'vote_reveal':
      return <VoteReveal />;
    case 'legislative_president':
    case 'legislative_chancellor':
    case 'veto_request':
    case 'veto_response':
      return <LegislativeSession />;
    case 'executive_peek':
    case 'executive_investigate':
    case 'executive_special_election':
    case 'executive_execution':
      return <ExecutiveAction />;
    default:
      return (
        <div className="text-cream-dark font-body italic animate-pulse">
          Waiting...
        </div>
      );
  }
}

export function GameBoard() {
  const { gameState, myPlayerId, privateInfo, phase, allChat } = useGame();
  const { revealedVotes } = useGameStore();

  if (!gameState) return null;

  const phaseLabel = PHASE_LABELS[phase] ?? phase;

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Policy Tracker — top bar */}
      <div className="border-b border-parchment-mid bg-parchment-light flex-shrink-0">
        <PolicyTracker
          liberalCount={gameState.liberalPoliciesEnacted}
          fascistCount={gameState.fascistPoliciesEnacted}
          playerCount={gameState.players.length}
          electionTracker={gameState.electionTracker}
          vetoUnlocked={gameState.vetoUnlocked}
        />
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left — players + action */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Players */}
          <div className="border-b border-parchment-mid bg-parchment bg-opacity-40 flex-shrink-0">
            <PlayerCircle
              players={gameState.players}
              myPlayerId={myPlayerId}
              revealedVotes={revealedVotes}
            />
          </div>

          {/* My role strip */}
          {privateInfo && (
            <div className={`flex-shrink-0 px-4 py-2 border-b border-parchment-mid text-xs font-cinzel flex gap-4 items-center ${
              privateInfo.party === 'liberal' ? 'bg-liberal bg-opacity-10' : 'bg-fascist bg-opacity-10'
            }`}>
              <span className="text-cream-dark">Your role:</span>
              <span className={`font-bold uppercase ${
                privateInfo.party === 'liberal' ? 'text-liberal-bright' : 'text-fascist-bright'
              }`}>
                {privateInfo.role === 'hitler' ? '🎩 HITLER' : privateInfo.role === 'fascist' ? '🔥 Fascist' : '🦅 Liberal'}
              </span>
              {privateInfo.knownFascistIds.length > 0 && (
                <span className="text-cream-dark">
                  · Allies:{' '}
                  {privateInfo.knownFascistIds
                    .map((id) => gameState.players.find((p) => p.id === id)?.name ?? id)
                    .join(', ')}
                </span>
              )}
              <span className="ml-auto text-cream-dark">
                Phase: <span className="text-gold">{phaseLabel}</span>
                {' '}· Round {gameState.round}
              </span>
            </div>
          )}

          {/* Action area */}
          <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-6">
            <ActionArea />
          </div>
        </div>

        {/* Right — Chat */}
        <div className="w-72 border-l border-parchment-mid flex flex-col bg-parchment-light overflow-hidden flex-shrink-0">
          <ChatPanel />
        </div>
      </div>
    </div>
  );
}
