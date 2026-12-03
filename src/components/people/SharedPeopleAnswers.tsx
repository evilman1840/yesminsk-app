import type { UserProfile } from '../../types';

const groups = [
  { key: 'topics', label: 'Темы для разговора', short: 'Темы' },
  { key: 'companySizes', label: 'Размер компании', short: 'Компания' },
  { key: 'budget', label: 'Бюджет встречи', short: 'Бюджет' }
] as const;

export function SharedPeopleAnswers({ answers, compact = false }: {
  answers?: UserProfile['sharedAnswers'];
  compact?: boolean;
}) {
  const matched = groups.flatMap(group => {
    const values = answers?.[group.key];
    return values?.length ? [{ ...group, values }] : [];
  });
  if (!matched.length) return null;

  if (compact) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Совпавшие ответы анкеты" role="group">
        <span className="text-cap font-semibold text-zine-inkMuted">Совпало</span>
        {matched.map(group => (
          <span key={group.key} className="rounded-full border border-zine-mustard/40 bg-zine-mustard/15 px-2 py-0.5 text-cap font-semibold text-zine-ink">
            {group.short}
          </span>
        ))}
      </div>
    );
  }

  return (
    <section className="mt-3 rounded-zine-sm border border-zine-mustard/40 bg-zine-mustard/10 p-4">
      <h3 className="text-sm2 font-bold text-zine-ink">Совпало в анкетах</h3>
      <dl className="mt-2 space-y-2 text-sm2 text-zine-ink">
        {matched.map(group => (
          <div key={group.key}>
            <dt className="font-semibold">{group.label}</dt>
            <dd>{group.values.join(' · ')}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
