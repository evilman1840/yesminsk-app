import React, { useState } from 'react';
import { useInvitationMetrics } from '../../hooks/useInvitationMetrics';
import type { InvitationOrigin, MeetupCreateRequest } from '../../types';
import type { Questionnaire } from '../../profile/questionnaire';
import { telegramService } from '../../services/telegram';
import { ideaRequest, ideasFor, type IdeaViewer, type MeetupIdea } from '../../texts/meetupIdeas';
import { BottomSheet } from '../ui/BottomSheet';
import './invitationReel.css';

export interface DraftCardUser extends IdeaViewer {
  name?: string;
  questionnaire?: Questionnaire;
}

export type InvitationProps = {
  viewer: IdeaViewer;
  screen: InvitationOrigin['screen'];
  turn: number;
  onCreate: (request: MeetupCreateRequest) => void;
};

export function IdeaBoard({ viewer, turn, onCreate, screen }: InvitationProps) {
  const { ref, click } = useInvitationMetrics(screen, 'note');
  const [offset, setOffset] = useState(0);
  const [selection, setSelection] = useState<{ idea: MeetupIdea; invitation: InvitationOrigin }>();
  const selected = selection?.idea;
  const ideas = ideasFor(viewer, turn + offset);
  const ending = viewer.gender === 'female' ? 'ты это предложила' :
    viewer.gender === 'male' ? 'ты это предложил' : 'прозвучало твоё «Пойдём?»';
  const create = (req: MeetupCreateRequest) => {
    setSelection(undefined);
    onCreate({ ...req, invitation: selection?.invitation ?? click('own') });
  };
  return <section ref={ref} className="invitation-reel" aria-label="Идеи для сходки">
    <div className="idea-board">
      <h2>А вдруг кто-то <br/>тоже хочет?</h2>
      <p className="text-xs font-bold">Нажми на записку</p>
      <div className="idea-grid" aria-live="polite">
        {ideas.map(idea => <button key={idea.id} type="button" className="idea-note"
          onClick={() => { telegramService.haptic('selection'); setSelection({ idea, invitation: click('note') }); }}>
          {idea.title}
        </button>)}
      </div>
      <p className="idea-signature font-hand">Может, кто-то только и ждёт,<br/>чтобы {ending} 🤗</p>
      <div className="invitation-actions">
        <button type="button" className="invitation-primary" onClick={() => create({ source: 'feed' })}>Своя идея</button>
        <button type="button" onClick={() => { telegramService.haptic('selection'); setOffset(v => v + 1); }}>↻ Другие записки</button>
      </div>
    </div>
    {selected && <BottomSheet title="Твоё приглашение" onClose={() => setSelection(undefined)}>
      <div className="space-y-4 pb-4 text-zine-ink">
        <p className="font-serif font-bold text-xl">{selected.title}</p>
        <p>{selected.description}</p>
        {selected.gender && selected.gender !== viewer.gender &&
          <p>Пока в анкете не указан пол, встреча будет открыта для всех полов.</p>}
        {selected.gender && selected.gender === viewer.gender &&
          <p>{selected.gender === 'female' ? 'Только девушки' : 'Только мужчины'}
            {selected.minAge && (selected.maxAge ? ` · ${selected.minAge}–${selected.maxAge} лет` : ` · от ${selected.minAge} лет`)}</p>}
        <p className="text-sm text-zine-inkMuted">Пока видишь только ты. Текст можно изменить до публикации.
          {selected.mood === 'serious' && ' Отметка в анкете видна только при совпадении. А текст увидят все, кому доступна сходка, в том числе те, кто ищет только дружбу.'}</p>
        <button className="invitation-primary w-full" type="button"
          onClick={() => create(ideaRequest(selected, viewer))}>Перейти к созданию</button>
      </div>
    </BottomSheet>}
  </section>;
}
