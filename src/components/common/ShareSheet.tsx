import React, { useMemo, useRef, useState } from 'react';
import { Send, Copy, Check, AtSign, Sparkles, RefreshCw, ImageDown, MessageSquarePlus } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService, ShareData, withBridgeUtm } from '../../services/telegram';
import { api, ThreadsPostMood } from '../../services/api';
import { CityStatus } from '../../types';
import { BELARUS_TEXTS as BT } from '../../texts/belarus';
import { getSavedUserCity, inCityPhrase } from '../../config/belarusCities';
import { renderCityPostcardDataUrl } from '../../utils/cityPostcard';

const MOODS: Array<{ id: ThreadsPostMood; label: string }> = [
  { id: 'ignite', label: '🔥 Зажигаем' },
  { id: 'interests', label: '☕ Интересы' },
  { id: 'humor', label: '😂 С юмором' },
  { id: 'question', label: '💬 Вопрос' },
];

function stripLongDash(s: string): string {
  return s.replace(/\s*—\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
}

function buildLocalThreadsFallback(opts: {
  mood: ThreadsPostMood;
  cityName: string;
  inCity: string;
  count: number;
  goal: number;
  ignited: boolean;
  goals: string[];
  meetup?: ShareData['meetup'];
  index: number;
}): { post: string; firstComment: string } {
  const { mood, cityName, inCity, count, goal, ignited, goals, meetup, index } = opts;
  const left = Math.max(1, goal - count);
  const hobby = goals[0] ? goals[0].toLowerCase() : 'кофе, прогулки и настолки';

  if (meetup) {
    const whenPart = meetup.when ? ` (${meetup.when})` : '';
    const locPart = meetup.location ? ` в месте «${meetup.location}»` : '';
    const list = [
      `Кто ${inCity} свободен на «${meetup.title}»${whenPart}? Ищу живую компанию без пафоса, просто погулять и познакомиться. Пошли вместе!`,
      `Решил(а) выбраться на «${meetup.title}»${locPart}${whenPart}. Одному идти скучновато, так что зову 2-3 человек из ${cityName}. Кто со мной?`,
    ];
    return {
      post: stripLongDash(list[index % list.length]),
      firstComment: 'Ссылка на встречу в ГУЛЯЙ!, заходи:',
    };
  }

  const byMood: Record<ThreadsPostMood, string[]> = {
    ignite: ignited
      ? [
          `${cityName} уже вовсю гуляет в приложении ГУЛЯЙ! Тут находят живые знакомства и компании для прогулок, кофе и настолок. Кто ещё из наших здесь?`,
          `Оказывается, ${inCity} столько классных людей, с кем можно просто выйти на кофе! Собираемся в ГУЛЯЙ!, подтягивайся к своим.`,
        ]
      : [
          `Зажигаем ${cityName} в приложении ГУЛЯЙ! Нас уже ${count}, нужно ещё ${left} человек, чтобы карта города ожила и пошли первые встречи. Кто с нами?`,
          `Ребят, кто живёт ${inCity} и устал сидеть дома? В ГУЛЯЙ! собираем своих для прогулок и кофе. Осталось всего ${left} земляков до старта города!`,
        ],
    interests: [
      `Есть кто ${inCity}, кто любит ${hobby}? Недавно заглянул(а) в ГУЛЯЙ!, там находят живые знакомства и компании рядом. Отзовитесь, земляки!`,
      `Поймал(а) себя на мысли, что ${inCity} сложно просто найти компанию на вечер. Пробую ГУЛЯЙ! для живых встреч по интересам. Кто ещё любит ${hobby}?`,
    ],
    humor: [
      `Взрослая жизнь ${inCity}: найти стоматолога проще, чем компанию просто попить кофе в субботу. Пошёл(а) тестировать ГУЛЯЙ!, кто со мной спасать выходные?`,
      `Официально объявляю перекличку людей ${inCity}, у которых в пятницу вечером главный план это не уснуть в 21:00. Собираю компанию в ГУЛЯЙ!`,
    ],
    question: [
      `Вопрос к тем, кто живёт ${inCity}: где вы вообще знакомитесь с новыми друзьями во взрослом возрасте? Я сейчас пробую ГУЛЯЙ!, любопытно, есть ли там наши.`,
      `А кто-нибудь ${inCity} ходит на живые встречи с незнакомцами в кофейни или на настолки? Хочу собрать тёплую компанию в ГУЛЯЙ!, кто за?`,
    ],
  };

  const pool = byMood[mood] || byMood.ignite;
  const comments = [
    'Кому интересно, вот ссылка на ГУЛЯЙ! в Telegram:',
    'Оставлю ссылку на наш город в ГУЛЯЙ! тут:',
    'Если хочешь к нам, заходи по ссылке:',
  ];
  return {
    post: stripLongDash(pool[index % pool.length]),
    firstComment: comments[index % comments.length],
  };
}

async function copyToClipboard(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
}

interface ShareSheetProps {
  data: ShareData;
  cityStatus?: CityStatus | null;
  userGoals?: string[];
  onClose: () => void;
}

/**
 * Окно «Поделиться»: ИИ-посты от Ани для Threads (без повторов + лайфхак 1-го комментария),
 * открытка города, отправка в Telegram и копирование ссылки.
 */
export const ShareSheet: React.FC<ShareSheetProps> = ({ data, cityStatus, userGoals, onClose }) => {
  const saved = useMemo(() => getSavedUserCity(), []);
  const cityId = data.cityId || cityStatus?.cityId || saved.cityId;
  const cityName = data.cityName || cityStatus?.cityName || saved.cityName;
  const inCity = inCityPhrase(cityId, cityName);
  const cityCount = data.cityCount ?? cityStatus?.cityCount ?? 1;
  const cityGoal = data.cityGoal ?? cityStatus?.cityGoal ?? 10;
  const ignited = data.ignited ?? cityStatus?.ignited ?? cityId === 'minsk';
  const goals = useMemo(() => (userGoals || []).filter(Boolean), [userGoals]);

  const isMeetup = Boolean(data.meetup);
  const showThreadsTools = isMeetup || Boolean(data.threadsVariants?.length || cityName);

  const defaultMood: ThreadsPostMood = !ignited && cityId !== 'minsk' ? 'ignite' : 'interests';
  const [mood, setMood] = useState<ThreadsPostMood>(defaultMood);
  const [postText, setPostText] = useState<string>(() =>
    stripLongDash((data.threadsVariants && data.threadsVariants[0]) || data.text)
  );
  const [firstComment, setFirstComment] = useState<string>('Кому интересно, вот ссылка на ГУЛЯЙ! в Telegram:');
  const [keepLinkForComment, setKeepLinkForComment] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [generatedOnce, setGeneratedOnce] = useState<boolean>(false);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [copiedComment, setCopiedComment] = useState<boolean>(false);
  const [postcardState, setPostcardState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [postcardError, setPostcardError] = useState<string | null>(null);

  const usedTextsRef = useRef<string[]>([postText]);
  const fallbackCounterRef = useRef<number>(0);

  const postcardOptions = useMemo(
    () => ({
      cityId,
      cityName,
      count: cityCount,
      goal: cityGoal,
      ignited,
      goals,
      meetup: data.meetup,
    }),
    [cityId, cityName, cityCount, cityGoal, ignited, goals, data.meetup]
  );

  const postcardPreviewUrl = useMemo(() => renderCityPostcardDataUrl(postcardOptions), [postcardOptions]);

  const handleGeneratePost = async (targetMood: ThreadsPostMood) => {
    setMood(targetMood);
    setGenerating(true);
    telegramService.haptic('selection');
    try {
      const res = await api.generateThreadsPost({
        mood: targetMood,
        eventTitle: data.meetup?.title,
        eventWhen: data.meetup?.when,
        eventLocation: data.meetup?.location,
        avoidTexts: usedTextsRef.current.slice(-6),
      });
      const cleanPost = stripLongDash(res.post || '');
      if (cleanPost) {
        setPostText(cleanPost);
        if (res.firstComment) setFirstComment(stripLongDash(res.firstComment));
        usedTextsRef.current = [...usedTextsRef.current.slice(-5), cleanPost];
        setGeneratedOnce(true);
        telegramService.haptic('success');
        return;
      }
      throw new Error('empty');
    } catch {
      const idx = fallbackCounterRef.current++;
      const local = buildLocalThreadsFallback({
        mood: targetMood,
        cityName,
        inCity,
        count: cityCount,
        goal: cityGoal,
        ignited,
        goals,
        meetup: data.meetup,
        index: idx,
      });
      setPostText(local.post);
      setFirstComment(local.firstComment);
      usedTextsRef.current = [...usedTextsRef.current.slice(-5), local.post];
      setGeneratedOnce(true);
    } finally {
      setGenerating(false);
    }
  };

  const basePostId = data.postId === 'city_share' ? `city_${mood}` : (data.postId || 'app_share');

  const handleOpenThreads = () => {
    telegramService.haptic('medium');
    const clean = postText.trim() || data.text;
    const trackedLink = withBridgeUtm(data.link, { src: 'threads', post: basePostId });
    const payload = keepLinkForComment ? clean : `${clean}\n\n${trackedLink}`;
    telegramService.openLink(`https://www.threads.net/intent/post?text=${encodeURIComponent(payload)}`);
  };

  const handleCopyFirstComment = async () => {
    const trackedLink = withBridgeUtm(data.link, { src: 'threads', post: `${basePostId}_comment` });
    const value = `${firstComment.trim()}\n${trackedLink}`;
    await copyToClipboard(value);
    telegramService.haptic('success');
    setCopiedComment(true);
    setTimeout(() => setCopiedComment(false), 3000);
  };

  const handleCopyAll = async () => {
    const clean = postText.trim() || data.text;
    const trackedLink = withBridgeUtm(data.link, { src: 'copy', post: basePostId });
    await copyToClipboard(`${clean}\n\n${trackedLink}`);
    telegramService.haptic('success');
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  const handleSavePostcard = async () => {
    if (postcardState === 'saving') return;
    const imageDataUrl = postcardPreviewUrl || renderCityPostcardDataUrl(postcardOptions);
    if (!imageDataUrl) {
      setPostcardError('Не получилось подготовить картинку, попробуй ещё раз');
      return;
    }
    setPostcardState('saving');
    setPostcardError(null);
    telegramService.haptic('medium');
    try {
      await api.sendPostcardToBot({
        imageDataUrl,
        cityName,
        meetupTitle: data.meetup?.title,
      });
      telegramService.haptic('success');
      setPostcardState('saved');
    } catch (err: any) {
      telegramService.haptic('error');
      setPostcardState('idle');
      setPostcardError(err?.message || 'Не получилось прислать открытку в бота, попробуй ещё раз');
    }
  };

  return (
    <BottomSheet title={data.title} onClose={onClose}>
      <div className="space-y-4">
        {showThreadsTools && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm2 font-bold text-zine-ink">
                {isMeetup ? 'Пост про встречу для Threads' : 'Пост от Ани для Threads'}
              </span>
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGeneratePost(mood)}
                className="min-h-[36px] px-3 rounded-full bg-zine-terracotta/12 text-zine-terracotta text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
              >
                {generatedOnce ? <RefreshCw size={14} className={generating ? 'animate-spin' : ''} /> : <Sparkles size={14} />}
                <span>{generating ? 'Пишу...' : generatedOnce ? 'Переписать иначе' : 'Придумать пост'}</span>
              </button>
            </div>

            {!isMeetup && (
              <div className="grid grid-cols-2 gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={generating}
                    onClick={() => handleGeneratePost(m.id)}
                    className={`min-h-[40px] px-3 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer active:scale-[0.98] transition-all ${
                      mood === m.id
                        ? 'bg-zine-terracotta text-white shadow-sm'
                        : 'bg-zine-card border border-zine-border text-zine-inkMuted'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Текст поста (редактируемый, со скелетоном во время генерации) */}
        <div className="p-4 rounded-zine-sm bg-zine-card border border-zine-border space-y-2">
          {generating ? (
            <div className="space-y-2.5 py-1 animate-pulse" aria-label="Аня придумывает текст">
              <div className="h-3.5 rounded-full bg-zine-border/70 w-11/12" />
              <div className="h-3.5 rounded-full bg-zine-border/70 w-full" />
              <div className="h-3.5 rounded-full bg-zine-border/70 w-3/4" />
            </div>
          ) : (
            <textarea
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              rows={4}
              aria-label="Текст поста"
              className="w-full bg-transparent text-body text-zine-ink leading-relaxed resize-none focus:outline-none"
            />
          )}
          <div className="pt-1 border-t border-zine-border/60 flex items-center justify-between gap-2">
            <span className="text-xs text-zine-inkMuted">Можно подправить текст под себя</span>
            <span className="text-xs font-semibold text-zine-terracotta truncate max-w-[160px]">{data.link.replace(/^https?:\/\//, '')}</span>
          </div>
        </div>

        {/* Лайфхак Threads: пост без ссылки + 1-й коммент со ссылкой */}
        {showThreadsTools && (
          <div className="p-3.5 rounded-zine-sm bg-zine-paper border border-zine-border space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepLinkForComment}
                onChange={(e) => {
                  telegramService.haptic('selection');
                  setKeepLinkForComment(e.target.checked);
                }}
                className="mt-0.5 h-5 w-5 accent-[#D95C3C] rounded cursor-pointer shrink-0"
              />
              <span className="text-xs text-zine-ink leading-snug">
                <strong className="font-bold">Секрет охватов в Threads:</strong> в пост без ссылки, а ссылку кинуть 1-м комментарием. Так пост увидят больше земляков.
              </span>
            </label>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleOpenThreads}
                className="w-full min-h-[48px] rounded-zine-sm bg-zine-ink text-zine-paper text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <AtSign size={20} />
                <span>{keepLinkForComment ? '1. Открыть Threads с постом' : BT.threadsBtn}</span>
              </button>

              {keepLinkForComment && (
                <button
                  type="button"
                  onClick={handleCopyFirstComment}
                  className={`w-full min-h-[46px] rounded-zine-sm text-sm2 font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all ${
                    copiedComment
                      ? 'bg-zine-sage text-white'
                      : 'bg-zine-card text-zine-ink border border-zine-border'
                  }`}
                >
                  {copiedComment ? <Check size={18} strokeWidth={3} /> : <MessageSquarePlus size={18} />}
                  <span>{copiedComment ? 'Скопировано! Вставь в 1-й коммент' : '2. Скопировать 1-й коммент со ссылкой'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Открытка города или сходки (картинка 4:5 для Threads или сторис) */}
        {postcardPreviewUrl && (
          <div className="p-3.5 rounded-zine-sm bg-zine-card border border-zine-border space-y-3">
            <div className="flex items-center gap-3.5">
              <img
                src={postcardPreviewUrl}
                alt={`Открытка ${cityName}`}
                className="w-16 aspect-[4/5] rounded-lg border border-zine-border object-cover shrink-0 shadow-sm"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-sm2 font-bold text-zine-ink leading-tight">
                    {isMeetup ? 'Открытка сходки' : `Открытка «${cityName}»`}
                  </p>
                  <p className="text-xs text-zine-inkMuted leading-snug mt-0.5">
                    Тёплая картинка для Threads или сторис. Пришлём её прямо в чат с ботом!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSavePostcard}
                  disabled={postcardState === 'saving'}
                  className={`min-h-[44px] w-full px-3 rounded-zine-sm text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60 ${
                    postcardState === 'saved'
                      ? 'bg-zine-sage text-white'
                      : 'bg-zine-paper border border-zine-border text-zine-ink'
                  }`}
                >
                  {postcardState === 'saved' ? <Check size={16} strokeWidth={3} /> : <ImageDown size={16} />}
                  <span>
                    {postcardState === 'saving'
                      ? 'Отправляю в бота...'
                      : postcardState === 'saved'
                        ? 'Отправлено в бота!'
                        : 'Прислать открытку в бота'}
                  </span>
                </button>
              </div>
            </div>

            {postcardState === 'saved' && (
              <div className="p-3 rounded-xl bg-zine-sage/12 border border-zine-sage/30 text-xs text-zine-ink leading-snug">
                📩 <strong className="font-bold">Открытка уже в чате с ботом!</strong> Сверни приложение: там ждёт готовая картинка, которую можно сохранить в галерею.
              </div>
            )}

            {postcardError && (
              <div className="p-3 rounded-xl bg-zine-danger/10 border border-zine-danger/25 text-xs text-zine-ink leading-snug">
                {postcardError}
              </div>
            )}
          </div>
        )}

        {/* Привычные способы поделиться */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              telegramService.shareToTelegram(
                withBridgeUtm(data.link, { src: 'telegram', post: basePostId }),
                postText.trim() || data.text
              );
            }}
            className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <Send size={20} />
            <span>Отправить в Telegram</span>
          </button>

          <button
            type="button"
            onClick={handleCopyAll}
            className={`w-full min-h-[48px] rounded-zine-sm text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all ${
              copiedAll ? 'bg-zine-sage text-white' : 'bg-zine-card text-zine-ink border border-zine-border'
            }`}
          >
            {copiedAll ? <Check size={20} strokeWidth={3} /> : <Copy size={20} />}
            <span>{copiedAll ? 'Скопировано, вставь куда удобно' : 'Скопировать текст и ссылку'}</span>
          </button>
        </div>

        <p className="text-cap text-zine-inkMuted text-center pb-1">
          Позови 1 друга и открой значок {BT.badgeFriend}, а за 3 друзей значок {BT.badgeSoul}
        </p>
      </div>
    </BottomSheet>
  );
};
