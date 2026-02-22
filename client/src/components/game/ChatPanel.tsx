import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { getSocket } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';
import { clsx } from 'clsx';
import type { ChatMessage } from '@secret-hitler/shared';

export function ChatPanel() {
  const { allChat, myPlayerId } = useGame();
  const { roomCode } = useGameStore();
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [allChat.length]);

  function sendMessage() {
    const text = input.trim();
    if (!text || !roomCode) return;
    getSocket().emit('send_chat', { roomCode, text });
    setInput('');
  }

  return (
    <div className="flex flex-col h-full">
      <div className="section-title px-3 pt-3 pb-2 border-b border-parchment-mid">
        Discussion
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {allChat.length === 0 && (
          <div className="text-cream-dark font-body italic text-xs text-center pt-4">
            Discussion will appear here...
          </div>
        )}
        {allChat.map((msg) => (
          <MessageBubble
            key={msg.id}
            msg={msg}
            isMe={msg.playerId === myPlayerId}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-parchment-mid p-2 flex gap-2">
        <input
          type="text"
          maxLength={300}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Say something..."
          className="flex-1 bg-parchment border border-parchment-mid rounded px-3 py-1.5 text-cream text-sm font-body focus:outline-none focus:border-gold transition-colors"
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim()}
          className="px-3 py-1.5 bg-gold text-parchment font-cinzel font-semibold text-sm rounded disabled:opacity-40 hover:bg-gold-light transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}

function MessageBubble({ msg, isMe }: { msg: ChatMessage; isMe: boolean }) {
  return (
    <div className={clsx('flex flex-col gap-0.5', isMe && 'items-end')}>
      <div className={clsx(
        'text-xs font-cinzel',
        isMe ? 'text-gold' : msg.isAI ? 'text-cream-dark' : 'text-liberal-bright'
      )}>
        {msg.playerName}
        {msg.isAI && <span className="ml-1 opacity-50 text-xs">(AI)</span>}
      </div>
      <div className={clsx(
        'px-3 py-1.5 rounded-lg text-sm font-body max-w-[90%] break-words leading-relaxed',
        isMe
          ? 'bg-liberal bg-opacity-30 border border-liberal text-cream'
          : msg.isAI
          ? 'bg-parchment-mid border border-parchment-mid text-cream'
          : 'bg-parchment border border-parchment-mid text-cream'
      )}>
        {msg.text}
      </div>
      <div className="text-xs text-cream-dark opacity-40">
        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </div>
    </div>
  );
}
