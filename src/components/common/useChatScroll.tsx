import { useEffect, useRef, useState } from 'react';
import { telegramService } from '../../services/telegram';

export function useChatScroll(latest: string | undefined, onSeen: () => void) {
  const bottom = useRef<HTMLDivElement>(null);
  const seen = useRef(onSeen);
  seen.current = onSeen;
  const known = useRef<string>();
  const follow = useRef(true);
  const [unseen, setUnseen] = useState(false);
  const measure = () => {
    const box = bottom.current?.closest('.overflow-y-auto');
    follow.current = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 75;
    return follow.current;
  };
  useEffect(() => {
    if (latest && latest !== known.current) {
      if (!known.current || follow.current) bottom.current?.scrollIntoView({ block: 'end' });
      else setUnseen(true);
    }
    known.current = latest;
    if (!latest) setUnseen(false);
  }, [latest]);
  useEffect(() => {
    if (!unseen) return;
    const box = bottom.current?.closest('.overflow-y-auto');
    const onScroll = () => {
      measure();
      if (follow.current) {
        setUnseen(false);
        seen.current();
      }
    };
    box?.addEventListener('scroll', onScroll);
    return () => box?.removeEventListener('scroll', onScroll);
  }, [unseen]);
  const jump = () => {
    follow.current = true;
    setUnseen(false);
    bottom.current?.scrollIntoView({ block: 'end' });
  };
  const shortcut = unseen && (
    <button
      type="button"
      className="mx-auto mb-2 block min-h-[44px] rounded-full bg-zine-terracotta/10 px-4 text-sm2 font-bold text-zine-terracotta active:scale-[0.98] transition-transform"
      onClick={() => {
        telegramService.haptic('light');
        jump();
        seen.current();
      }}
    >
      ↓ Новые сообщения
    </button>
  );
  return { bottom, measure, jump, shortcut };
}
