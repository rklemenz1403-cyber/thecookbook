import { categoryOf } from '../categories';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Icon, Modal, RecipeThumb, Stepper } from '../components';
import { addDays, fmtDay, fmtWeek, fromIso, mondayOf, today, WEEKDAYS, weekDays, weekNumber } from '../dates';
import { db, setSetting, useSetting } from '../db';
import { normalizeText } from '../ingredients';
import type { PlanEntry, Recipe } from '../types';
import { addToPlan } from './AddToPlan';

export function useWeek(): [string, (w: string) => void] {
  const week = useSetting<string>('week', mondayOf(new Date()));
  return [week, (w) => setSetting('week', w)];
}

export function usePlanWeek(week: string) {
  return useLiveQuery(() => db.plan.where('date').between(week, addDays(week, 6), true, true).toArray(), [week]) ?? [];
}

export function WeekSwitch({ week, setWeek }: { week: string; setWeek: (w: string) => void }) {
  const current = mondayOf(new Date());
  return (
    <div className="week-switch">
      <button className="btn btn-icon btn-icon-outline btn-s" onClick={() => setWeek(addDays(week, -7))} aria-label="Vorige Woche">
        <Icon name="left" />
      </button>
      <div className="week-label">
        <strong>KW {weekNumber(week)}</strong>
        <span>{fmtWeek(week)}</span>
      </div>
      <button className="btn btn-icon btn-icon-outline btn-s" onClick={() => setWeek(addDays(week, 7))} aria-label="Nächste Woche">
        <Icon name="right" />
      </button>
      {week !== current && (
        <button className="btn btn-tertiary btn-s" onClick={() => setWeek(current)}>Heute</button>
      )}
    </div>
  );
}

async function moveEntry(id: number, date: string) {
  const count = await db.plan.where('date').equals(date).count();
  await db.plan.update(id, { date, order: count });
}

export default function PlanView() {
  const [week, setWeek] = useWeek();
  const entries = usePlanWeek(week);
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [sideQuery, setSideQuery] = useState('');
  const t = today();

  const onDrop = async (e: React.DragEvent, date: string) => {
    e.preventDefault();
    setOver(null);
    const rid = e.dataTransfer.getData('text/recipe');
    const eid = e.dataTransfer.getData('text/entry');
    if (rid) {
      const r = byId.get(rid);
      await addToPlan(date, rid, r?.servings ?? 4);
    } else if (eid) await moveEntry(Number(eid), date);
  };

  const sideList = useMemo(() => {
    const w = normalizeText(sideQuery);
    return recipes
      .filter((r) => !w || normalizeText(r.title + ' ' + categoryOf(r) + ' ' + r.tags.join(' ')).includes(w))
      .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  }, [recipes, sideQuery]);

  const count = entries.filter((e) => e.recipeId).length;

  return (
    <div className="page plan">
      <header className="page-head">
        <div>
          <h1>Wochenplan</h1>
          <p className="muted">{count ? `${count} ${count === 1 ? 'Gericht' : 'Gerichte'} geplant` : 'Noch nichts geplant'}</p>
        </div>
        <div className="head-actions">
          <a className="btn btn-primary" href="#/einkauf">
            <Icon name="cart" size={18} /> Einkaufsliste
          </a>
        </div>
      </header>
      <WeekSwitch week={week} setWeek={setWeek} />

      <div className="plan-layout">
        <div className="days">
          {weekDays(week).map((d, i) => {
            const list = entries.filter((e) => e.date === d).sort((a, b) => a.order - b.order);
            return (
              <section
                key={d}
                className={'day' + (d === t ? ' today' : '') + (over === d ? ' over' : '')}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(d);
                }}
                onDragLeave={() => setOver((o) => (o === d ? null : o))}
                onDrop={(e) => onDrop(e, d)}
              >
                <div className="day-head">
                  <h2>{WEEKDAYS[i]}</h2>
                  <span className="muted">{fmtDay(d)}</span>
                </div>
                <div className="day-entries">
                  {list.map((e) => (
                    <EntryRow key={e.id} e={e} r={e.recipeId ? byId.get(e.recipeId) : undefined} week={week} />
                  ))}
                  <button className="add-entry" onClick={() => setPickFor(d)}>
                    <Icon name="plus" size={16} /> Gericht
                  </button>
                </div>
              </section>
            );
          })}
        </div>

        <aside className="plan-side">
          <h2>Rezepte</h2>
          <p className="muted small">In einen Tag ziehen</p>
          <div className="search sm">
            <Icon name="search" size={16} />
            <input type="search" placeholder="Suchen …" value={sideQuery} onChange={(e) => setSideQuery(e.target.value)} />
          </div>
          <div className="side-list">
            {sideList.map((r) => (
              <div
                key={r.id}
                className="side-item"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/recipe', r.id);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
              >
                <RecipeThumb recipe={r} className="thumb" />
                <span>{r.title}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {pickFor && <Picker date={pickFor} recipes={recipes} onClose={() => setPickFor(null)} />}
    </div>
  );
}

function EntryRow({ e, r, week }: { e: PlanEntry; r?: Recipe; week: string }) {
  const [menu, setMenu] = useState(false);
  return (
    <div
      className="entry"
      draggable
      onDragStart={(ev) => {
        ev.dataTransfer.setData('text/entry', String(e.id));
        ev.dataTransfer.effectAllowed = 'move';
      }}
    >
      {r ? <RecipeThumb recipe={r} className="thumb" /> : <div className="thumb placeholder"><Icon name="edit" size={16} /></div>}
      <div className="entry-main">
        {r ? <a href={'#/rezept/' + encodeURIComponent(r.id)}>{r.title}</a> : <span>{e.text ?? 'Gelöschtes Rezept'}</span>}
        {r && (
          <Stepper
            value={e.servings}
            onChange={(n) => db.plan.update(e.id!, { servings: n })}
            label={r.servingsUnit === 'Portionen' ? 'Port.' : r.servingsUnit}
          />
        )}
      </div>
      <div className="menu-wrap">
        <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => setMenu(!menu)} aria-label="Optionen">
          <Icon name="more" size={18} />
        </button>
        {menu && (
          <div className="menu right" onMouseLeave={() => setMenu(false)}>
            <div className="menu-label">Verschieben auf</div>
            <div className="menu-days">
              {weekDays(week).map((d, i) => (
                <button key={d} disabled={d === e.date} onClick={() => { moveEntry(e.id!, d); setMenu(false); }}>
                  {WEEKDAYS[i].slice(0, 2)}
                </button>
              ))}
            </div>
            <button onClick={() => { addToPlan(e.date, e.recipeId, e.servings, e.text); setMenu(false); }}>
              <Icon name="copy" size={16} /> Duplizieren
            </button>
            <button className="danger" onClick={() => db.plan.delete(e.id!)}>
              <Icon name="trash" size={16} /> Entfernen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Picker({ date, recipes, onClose }: { date: string; recipes: Recipe[]; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [free, setFree] = useState('');
  const list = useMemo(() => {
    const w = normalizeText(q).split(/\s+/).filter(Boolean);
    return recipes
      .filter((r) => {
        const hay = normalizeText(r.title + ' ' + categoryOf(r) + ' ' + r.tags.join(' ') + ' ' + r.ingredients.map((i) => i.name).join(' '));
        return w.every((x) => hay.includes(x));
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  }, [recipes, q]);
  const d = fromIso(date);
  const label = `${WEEKDAYS[(d.getDay() + 6) % 7]}, ${fmtDay(date)}`;

  const add = async (r: Recipe) => {
    await addToPlan(date, r.id, r.servings);
    onClose();
  };

  return (
    <Modal title={`Gericht für ${label}`} onClose={onClose}>
      <div className="search">
        <Icon name="search" size={18} />
        <input type="search" autoFocus placeholder="Rezept suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="pick-list">
        {list.map((r) => (
          <button key={r.id} className="pick-item" onClick={() => add(r)}>
            <RecipeThumb recipe={r} className="thumb" />
            <span>{r.title}</span>
          </button>
        ))}
        {!list.length && <p className="muted">Nichts gefunden.</p>}
      </div>
      <div className="row gap free">
        <input
          className="grow"
          placeholder="Oder Freitext, z. B. „Essen gehen“"
          value={free}
          onChange={(e) => setFree(e.target.value)}
          onKeyDown={async (e) => {
            if (e.key === 'Enter' && free.trim()) {
              await addToPlan(date, null, 1, free.trim());
              onClose();
            }
          }}
        />
        <button
          className="btn btn-secondary"
          disabled={!free.trim()}
          onClick={async () => {
            await addToPlan(date, null, 1, free.trim());
            onClose();
          }}
        >
          Eintragen
        </button>
      </div>
    </Modal>
  );
}
