import { api } from '../services/api';
import { letterProgress, type LetterProgress } from './progress';
import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { telegramService } from '../services/telegram';
import markup from './story.html?raw';
import style from './story.css?inline';
import gates from './minsk.webp';
import posts from './posts.json';

export type StoryPreview = {
  first: string;
  second: string;
  wish: string;
  avatar: string;
  progress?: LetterProgress;
};
export default function NewYearStory({
  preview,
  onClose,
}: {
  preview: StoryPreview;
  onClose: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root =
      host.current.shadowRoot || host.current.attachShadow({ mode: 'open' });
    // Only static project markup goes into the shadow root. The server supplies plain text.
    root.innerHTML = '<style>' + style + '</style>' + markup;
    const $ = (selector: string) => root.querySelector<HTMLElement>(selector)!;
    const main = $('main'),
      back = $('#prev'),
      forward = $('#next'),
      share = root.querySelector<HTMLAnchorElement>('#share')!,
      again = $('#again'),
      reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stats = letterProgress(preview.progress, (progress) => api.saveLetterProgress(progress));
    const close = () => {
      stats?.flush();
      onClose();
    };
    root
      .querySelectorAll<HTMLImageElement>('.avatar')
      .forEach((img) => (img.src = preview.avatar));
    root.querySelector<HTMLImageElement>('#plaza img')!.src = gates;
    $('#letter p').textContent = preview.first;
    $('#second p').textContent = preview.second;
    $('#personal div').textContent = preview.wish;
    const messages = posts.slice();
    for (let j = messages.length - 1; j > 0; j--) {
      let r = Math.floor(Math.random() * (j + 1));
      [messages[j], messages[r]] = [messages[r], messages[j]];
    }
    let at = 0;
    function draft(step: number) {
      if (step) stats?.mark(5, 'changed');
      if (step) telegramService.haptic('selection');
      at = (at + step + messages.length) % messages.length;
      const post = $('#post');
      post.textContent = messages[at];
      $('#num').textContent = at + 1 + ' / ' + messages.length;
      share.href =
        'https://www.threads.net/intent/post?text=' +
        encodeURIComponent(post.textContent + '\n\n' + $('#tag').textContent);
      if (step && !reduced && post.animate)
        post.animate(
          [
            { opacity: 0.1, transform: 'translateX(' + step * 12 + 'px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 225 },
        );
    }
    draft(0);
    $('#change').onclick = () => draft(1);
    $('#undo').onclick = () => draft(-1);
    const repeat = (id, count, fn) =>
      ($(id).innerHTML = Array.from({ length: count }, (_, i) => fn(i)).join(
        '',
      ));
    repeat(
      '#petals',
      10,
      (i) =>
        '<path transform="rotate(' +
        i * 36 +
        ' 54 43)" fill="' +
        (i % 2 ? '#3b729e' : '#639bca') +
        '" d="M54 46L42 11L50 15L54 3L59 14L67 9Z"/>',
    );
    let n = 0,
      timer: number;
    function show(k: number) {
      clearTimeout(timer);
      main.classList.remove('opening');
      n = Math.max(0, k % 5);
      main.dataset.n = String(n);
      stats?.mark(n + 1);
      root
        .querySelectorAll('section')
        .forEach((el, j) => (el.hidden = j !== n));
      root
        .querySelectorAll('i')
        .forEach((el, j) => el.classList.toggle('on', j <= n));
      back.hidden = !n;
      forward.hidden = n === 4;
      share.hidden = again.hidden = n !== 4;
      forward.textContent = [
        'Открыть письмо　↗',
        'Вторая записка　→',
        'А теперь от меня　→',
        'К открытке　→',
        '',
      ][n];
      fit();
      if (reduced) draw(0);
    }
    function fit() {
      let a = $('section:not([hidden]) article');
      if (!a) return;
      let p = a.querySelector('p');
      p.style.fontSize = '';
      let px = parseFloat(getComputedStyle(p).fontSize);
      while (a.offsetHeight > main.clientHeight - 245 && px > 17) {
        p.style.fontSize = --px + 'px';
      }
    }
    document.fonts.ready.then(() => {
      if (main.isConnected) fit();
    });
    function next() {
      if (n === 0 && !reduced) {
        if (main.classList.contains('opening')) return;
        main.classList.add('opening');
        timer = window.setTimeout(() => show(1), 1470);
      } else if (n < 4) show(n + 1);
    }
    main.onclick = (e) => {
      const el = e.target as Element;
      if (el.closest('#close')) return close();
      if (el.closest('a')) {
        e.preventDefault();
        telegramService.haptic('light');
        stats?.mark(5, 'threads');
        telegramService.openLink(share.href);
        return;
      }
      if (el.closest('#paper')) return;
      telegramService.haptic('light');
      if ((e.target as Element).closest('#again')) return show(0);
      if (
        (e.target as Element).closest('#prev') ||
        (n &&
          !(e.target as Element).closest('button') &&
          e.clientX - main.getBoundingClientRect().left <
            main.clientWidth * 0.3)
      )
        show(n - 1);
      else next();
    };
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') show(n - 1);
    };
    const cv = root.querySelector('canvas')!,
      ctx = cv.getContext('2d');
    let w: number,
      h: number,
      frame = 0;
    function size() {
      w = main.clientWidth;
      h = main.clientHeight;
      cv.width = w * 2;
      cv.height = h * 2;
      ctx.scale(2, 2);
      if (reduced) draw(0);
    }
    function draw(t: number) {
      ctx.clearRect(0, 0, w, h);
      for (let i = 1; i < 93; i++) {
        let x = ((i * 97.57) % w) + 12 * Math.sin(i + t / 2600),
          y = ((i * 127.3 + t * (0.012 + (i % 6) * 0.006)) % (h + 20)) - 10,
          r = 0.6 + (i % 5) * 0.37;
        if (
          y < 78 ||
          (n === 0 && y < h * 0.4 && Math.abs(x - w / 2) < w * 0.32) ||
          ((n === 1 || n === 2) && y > h * 0.13 && y < h * 0.87) ||
          (n === 3 && Math.abs(x - w / 2) < w * 0.36 && y < h * 0.82) ||
          (n === 4 && y < h * 0.47 && Math.abs(x - w / 2) < w * 0.34)
        )
          continue;
        ctx.globalAlpha = 0.32 + 0.27 * Math.sin(t / 750 + i);
        ctx.fillStyle = n === 1 ? '#c64f30' : '#fffdf9';
        if (i % 11 === 0) {
          ctx.font = '19px serif';
          ctx.fillText('❄', x, y);
        } else if (i % 7 === 0) {
          ctx.fillStyle = '#ffdc87';
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#ffba4d';
          ctx.font = '21px serif';
          ctx.fillText('✦', x, y);
          ctx.shadowBlur = 0;
        } else {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, 7);
          ctx.fill();
        }
      }
      if (!reduced) frame = requestAnimationFrame(draw);
    }
    size();
    const observer = new ResizeObserver(() => {
      size();
      fit();
    });
    observer.observe(main);
    if (!reduced) frame = requestAnimationFrame(draw);

    stats?.mark(1);
    const pop = telegramService.pushBackHandler(() =>
      n ? show(n - 1) : close(),
    );
    window.addEventListener('keydown', keydown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      stats?.dispose();
      pop();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('keydown', keydown);
      document.body.style.overflow = overflow;
      root.replaceChildren();
    };
  }, [preview, onClose]);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Новогоднее письмо"
      ref={host}
    />,
    document.body,
  );
}
