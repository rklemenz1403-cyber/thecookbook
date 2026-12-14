import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { categoryOf } from '../categories';
import { go, Icon, RecipeThumb, Stepper, useRecipeImage, useToast } from '../components';
import { db, markSeedDeleted } from '../db';
import { copyText } from '../export';
import { scaleAmount } from '../ingredients';
import type { IngredientRow, Recipe } from '../types';
import AddToPlan from './AddToPlan';
import { useListOrder } from './RecipeList';

export function groupRows(rows: IngredientRow[]): { group: string | null; rows: IngredientRow[] }[] {
  const out: { group: string | null; rows: IngredientRow[] }[] = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.group === r.group) last.rows.push(r);
    else out.push({ group: r.group, rows: [r] });
  }
  return out;
}

export function ingredientsText(r: Recipe, factor: number, servings: number): string {
  const lines = [`Zutaten ${r.title} (${servings} ${r.servingsUnit})`];
  for (const g of groupRows(r.ingredients)) {
    if (g.group) lines.push('', g.group + ':');
    for (const row of g.rows) lines.push([scaleAmount(row.amount, factor), row.name].filter(Boolean).join(' '));
  }
  return lines.join('\n');
}

export default function RecipeDetail({ id }: { id: string }) {
  const recipe = useLiveQuery(() => db.recipes.get(id), [id]);
  if (recipe === undefined) return <div className="page" />;
  if (!recipe) {
    return (
      <div className="page empty">
        <p>Rezept nicht gefunden.</p>
        <a className="btn btn-secondary" href="#/">Zur Übersicht</a>
      </div>
    );
  }
  return <Detail key={recipe.id} r={recipe} />;
}

function Detail({ r }: { r: Recipe }) {
  const [servings, setServings] = useState(r.servings);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [planOpen, setPlanOpen] = useState(false);
  const [awake, setAwake] = useState(false);
  const img = useRecipeImage(r);
  const toast = useToast();
  const factor = servings / r.servings;
  // „Dazu passt“ (eigene Verknüpfungen) und „Passt zu“ (Rezepte, die auf dieses verweisen)
  const links = useLiveQuery(async () => {
    const all = await db.recipes.toArray();
    const ids = r.related ?? [];
    return {
      to: ids.map((id) => all.find((x) => x.id === id)).filter((x): x is Recipe => !!x),
      from: all.filter((x) => x.id !== r.id && x.related?.includes(r.id) && !ids.includes(x.id)),
    };
  }, [r.id, (r.related ?? []).join()]);

  // Vor / Zurück in der Reihenfolge der Rezeptliste (mit Umlauf am Ende)
  const order = useListOrder(r.id);
  const pos = order.findIndex((x) => x.id === r.id);
  const prev = pos >= 0 && order.length > 1 ? order[(pos - 1 + order.length) % order.length] : null;
  const next = pos >= 0 && order.length > 1 ? order[(pos + 1) % order.length] : null;
  const open = (x: Recipe | null) => x && location.replace('#/rezept/' + encodeURIComponent(x.id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (planOpen || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === 'ArrowLeft') open(prev);
      if (e.key === 'ArrowRight') open(next);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!awake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => setAwake(false));
    return () => {
      lock?.release();
    };
  }, [awake]);

  const toggle = (i: number) => {
    const n = new Set(checked);
    n.has(i) ? n.delete(i) : n.add(i);
    setChecked(n);
  };

  const copy = async () => {
    await copyText(ingredientsText(r, factor, servings));
    toast('Zutaten kopiert');
  };

  const remove = async () => {
    if (!confirm(`„${r.title}“ wirklich löschen? Das lässt sich nicht rückgängig machen.`)) return;
    await db.transaction('rw', db.recipes, db.plan, async () => {
      await db.recipes.delete(r.id);
      await db.plan.where('recipeId').equals(r.id).delete();
    });
    await markSeedDeleted(r.id);
    toast('Rezept gelöscht');
    go('');
  };

  let idx = -1;
  return (
    <article className="page detail">
      <div className="detail-top">
        <button className="btn btn-tertiary" onClick={() => history.length > 1 ? history.back() : go('')}>
          <Icon name="back" size={18} /> Zurück
        </button>
        <div className="row gap">
          <a className="btn btn-icon btn-icon-outline btn-s" href={`#/rezept/${encodeURIComponent(r.id)}/bearbeiten`} title="Bearbeiten" aria-label="Rezept bearbeiten">
            <Icon name="edit" />
          </a>
          <button className="btn btn-icon btn-icon-outline btn-s" onClick={remove} title="Löschen" aria-label="Rezept löschen">
            <Icon name="trash" />
          </button>
        </div>
      </div>

      <div className="detail-hero">
        {img ? <img src={img} alt={r.title} /> : <div className="placeholder"><Icon name="chef" size={48} /></div>}
        {prev && (
          <button className="btn btn-icon hero-nav left" onClick={() => open(prev)} title={`Zurück: ${prev.title}`} aria-label={`Vorheriges Rezept: ${prev.title}`}>
            <Icon name="left" size={26} />
          </button>
        )}
        {next && (
          <button className="btn btn-icon hero-nav right" onClick={() => open(next)} title={`Weiter: ${next.title}`} aria-label={`Nächstes Rezept: ${next.title}`}>
            <Icon name="right" size={26} />
          </button>
        )}
        {pos >= 0 && order.length > 1 && <span className="hero-count">{pos + 1} / {order.length}</span>}
      </div>

      <header className="detail-head">
        <p className="type-eyebrow">{categoryOf(r)}</p>
        <h1>{r.title}</h1>
        {r.subtitle && <p className="lede">{r.subtitle}</p>}
        <div className="facts">
          {r.time && (
            <div><small>Zeit</small><strong>{r.time}</strong></div>
          )}
          {r.difficulty && (
            <div><small>Schwierigkeit</small><strong>{r.difficulty}</strong></div>
          )}
          <div><small>{r.servingsUnit === 'Portionen' ? 'Portionen' : 'Ergibt'}</small><strong>{r.servings} {r.servingsUnit === 'Portionen' ? '' : r.servingsUnit}</strong></div>
        </div>
        {r.tags.length > 0 && (
          <div className="tags">
            {r.tags.map((t) => (
              <span key={t} className="tag">{t}</span>
            ))}
          </div>
        )}
        <div className="row gap wrap">
          <button className="btn btn-primary" onClick={() => setPlanOpen(true)}>
            <Icon name="calendar" size={18} /> Zum Wochenplan
          </button>
          {'wakeLock' in navigator && (
            <button className={'btn btn-secondary' + (awake ? ' on' : '')} onClick={() => setAwake(!awake)} aria-pressed={awake}>
              <Icon name="sun" size={18} /> {awake ? 'Bildschirm bleibt an' : 'Kochmodus'}
            </button>
          )}
        </div>
      </header>

      <div className="detail-cols">
        <section className="ingredients">
          <div className="ing-head">
            <h2>Zutaten</h2>
            <button className="btn btn-icon btn-icon-outline btn-s" onClick={copy} title="Zutaten kopieren" aria-label="Zutaten kopieren">
              <Icon name="copy" size={18} />
            </button>
          </div>
          <div className="ing-serv">
            <span className="type-label">{r.servingsUnit}</span>
            <Stepper value={servings} onChange={setServings} />
          </div>
          {groupRows(r.ingredients).map((g, gi) => (
            <div key={gi} className="ing-group">
              {g.group && <h3>{g.group}</h3>}
              <ul>
                {g.rows.map((row) => {
                  idx++;
                  const i = idx;
                  return (
                    <li key={i} className={checked.has(i) ? 'done' : ''} onClick={() => toggle(i)}>
                      <span className="amt">{scaleAmount(row.amount, factor)}</span>
                      <span>{row.name}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <section className="steps">
          <h2>Zubereitung</h2>
          <ol>
            {r.steps.map((s, i) => (
              <li key={i}>
                <span className="step-n">{i + 1}</span>
                <p>{s}</p>
              </li>
            ))}
          </ol>
          {r.notes.map((n, i) => (
            <aside key={i} className="note">
              <strong>{n.label}</strong>
              <p>{n.text}</p>
            </aside>
          ))}
          {links && links.to.length + links.from.length > 0 && (
            <div className="related">
              {links.to.length > 0 && <RelatedList title="Dazu passt" items={links.to} />}
              {links.from.length > 0 && <RelatedList title="Passt zu" items={links.from} />}
            </div>
          )}
          {r.source && (
            <p className="muted small">
              Quelle: {/^https?:/.test(r.source) ? <a href={r.source} target="_blank" rel="noreferrer">{new URL(r.source).hostname}</a> : r.source}
            </p>
          )}
        </section>
      </div>

      {planOpen && <AddToPlan recipe={r} servings={servings} onClose={() => setPlanOpen(false)} />}
    </article>
  );
}

function RelatedList({ title, items }: { title: string; items: Recipe[] }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((x) => (
          <li key={x.id}>
            <a href={'#/rezept/' + encodeURIComponent(x.id)}>
              <RecipeThumb recipe={x} className="thumb" />
              <span>{x.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
