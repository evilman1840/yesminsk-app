import { CardSession } from './cardSession';
import React, { useMemo, useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { api, type NewsItem, type UpdateTarget } from '../services/api';
import { telegramService } from '../services/telegram';

export const actionLabels = {
  contact: 'Открыть чат',
  feed: 'Перейти к людям',
  events: 'Смотреть сходки',
  places: 'Посмотреть места',
  news: 'Читать новость'
};
export type Post = NewsItem & {
  session?: CardSession;
  finishPreview?: () => void;
  announcement: NonNullable<NewsItem['announcement']>;
};
type Open = (target: UpdateTarget) => void;

export function useUpdate(news: NewsItem[], account: number | undefined, target?: string) {
  const post = news.find(
    (n): n is Post =>
      !!n.announcement &&
      Object.hasOwnProperty.call(actionLabels, n.announcement.target) &&
      Date.parse(n.announcement.until) > Date.now()
  );
  const id = post?.id;
  const [status, setStatus] = useState<{ key: string; show: boolean; opened: boolean }>();
  const key = account && id ? account + ':' + id : '';
  const session = useMemo(() => new CardSession(), [key]);
  const opened = useRef('');
  const [minute, tick] = useState(0);
  useEffect(() => {
    if (!key || !id || !post) return;
    let active = true;
    const timer = window.setTimeout(
      () => tick((x) => x + 1),
      Math.min(2147483647, Math.max(1, Date.parse(post.announcement.until) - Date.now()))
    );
    const load = () => {
      if (document.hidden || opened.current === key) return;
      api
        .announcement(id, 'state')
        .then((data) => {
          if (active && opened.current !== key)
            setStatus({ key, ...data, show: data.show || (!data.opened && session.pendingOrClaimed) });
        })
        .catch(() => {});
    };
    load();
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [key, id, minute, session]);
  useEffect(() => {
    if (!id || !key || target !== post?.announcement.target || opened.current === key) return;
    session.finish();
    opened.current = key;
    setStatus({ key, show: false, opened: true });
    void api.announcement(id, 'open').catch(() => {
      if (opened.current === key) opened.current = '';
    });
  }, [target, id, key, session]);
  const eligible = status?.key === key && !status.opened && post;
  return {
    post: eligible && status?.show ? { ...post, session } : undefined,
    contactNew: !!eligible && post?.announcement.target === 'contact'
  };
}

export function useMapCard(post?: Post) {
  const [visible, set] = useState<string>();
  const id = post?.id;
  const finishPreview = post?.finishPreview;
  const session = useMemo(() => post?.session ?? new CardSession(), [post?.session, finishPreview, id]);
  const dismiss = () => {
    session.finish();
    set(undefined);
    finishPreview?.();
  };
  useEffect(() => {
    set(undefined);
    if (!id) return;
    let alive = true,
      timer: number,
      timeout: number,
      started = Date.now(),
      busy = false;
    const covered = () =>
      document.hidden ||
      Array.from(
        document.querySelectorAll(
          '[data-gulyai-sheet], [role="dialog"], [aria-modal="true"], input:focus, textarea:focus'
        )
      ).some(
        (el) =>
          el.getClientRects().length &&
          getComputedStyle(el).opacity !== '0' &&
          getComputedStyle(el).visibility !== 'hidden'
      );
    const reset = () => {
      started = Date.now();
    };
    const pause = () => {
      reset();
      if (!busy) return;
      clearTimeout(timeout);
      session.pause(performance.now());
      busy = false;
      set(undefined);
    };
    async function check() {
      if (!alive) return;
      if (covered()) {
        pause();
      } else if (!busy && Date.now() - started >= 4000) {
        const allowed = await session.claim(async () =>
          finishPreview ? true : (await api.announcement(id!, 'claim')).show
        );
        if (!alive || !allowed) return;
        // A gesture or another window can arrive while the server is responding.
        if (covered()) reset();
        else if (Date.now() - started >= 4000) {
          busy = true;
          set(id);
          timeout = window.setTimeout(() => {
            alive = false;
            dismiss();
          }, session.start(performance.now()));
        }
      }
      timer = window.setTimeout(check, 450);
    }
    document.addEventListener('pointerdown', reset);
    document.addEventListener('visibilitychange', pause);
    void check();
    return () => {
      alive = false;
      session.pause(performance.now());
      clearTimeout(timer);
      clearTimeout(timeout);
      document.removeEventListener('pointerdown', reset);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [id, finishPreview, session]);
  return { visible: !!id && id === visible, dismiss };
}

// Ink and paper envelope with a small heart seal.
export function Letter() {
  return (
    <svg
      viewBox="0 0 72 64"
      aria-hidden="true"
      className="w-[66px] shrink-0 text-zine-ink"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g transform="rotate(-11 36 32)">
        <path d="M10 26 35 9 61 26v28H10z" className="fill-zine-mustard/70" />
        <rect x="17" y="12" width="37" height="33" rx="3" className="fill-zine-paper" />
        <path d="M24 19h23M24 24h15" opacity=".48" />
        <path d="M10 26 36 42 61 26v28H10z" className="fill-zine-cardElevated" />
        <path d="M10 54 35 35 61 54Z" className="fill-zine-blush" />
        <path
          d="M35 44c-3-3-10-7-7-11 2-3 6-2 7 1 4-6 10-2 8 2-1 3-5 6-8 8Z"
          className="fill-zine-terracotta stroke-zine-terracotta"
        />
      </g>
      <path
        d="M58 6v10m-5-5h10M65 19h4m-2-2v4M4 20l5 2m-2-9 5 5"
        className="stroke-zine-terracotta"
        strokeWidth="2.3"
      />
    </svg>
  );
}

export function UpdateButton({ target, open }: { target: UpdateTarget; open: Open }) {
  return (
    <button
      type="button"
      className="w-full min-h-[46px] rounded-full bg-zine-ink text-zine-paper text-sm2 font-bold flex items-center justify-center gap-2 px-4 transition-transform active:scale-[0.98]"
      onClick={() => {
        telegramService.haptic('light');
        open(target);
      }}
    >
      {actionLabels[target]}
      <ArrowRight size={17} aria-hidden="true" />
    </button>
  );
}

export function UpdateCard({ post, open, dismiss }: { post: Post; open: Open; dismiss: () => void }) {
  const { title, summary, target } = post.announcement;
  return (
    <aside
      aria-label="Новое в ГУЛЯЙ!"
      className="relative mx-auto max-w-[390px] rounded-[23px] border border-zine-terracotta/30 bg-zine-cardElevated text-zine-ink shadow-zine-float p-4 pointer-events-auto motion-safe:animate-in motion-safe:slide-in-from-top-2 motion-safe:fade-in duration-300"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Скрыть объявление"
        className="absolute right-0 top-0 h-11 w-11 grid place-items-center text-zine-inkMuted active:scale-95"
      >
        <X size={19} />
      </button>
      <div className="flex items-center gap-3 pr-4">
        <Letter />
        <div className="min-w-0">
          <span className="font-hand text-[21px] leading-none font-bold text-zine-terracotta">
            {target === 'contact' ? 'Мы на связи!' : 'Новое в ГУЛЯЙ!'}
          </span>
          <h2 className="font-serif font-bold text-[19px] leading-[1.13] mt-1 break-words">{title}</h2>
        </div>
      </div>
      <p className="my-3 text-sm2 leading-snug break-words">{summary}</p>
      <UpdateButton
        target={target}
        open={(t) => {
          dismiss();
          open(t);
        }}
      />
    </aside>
  );
}
