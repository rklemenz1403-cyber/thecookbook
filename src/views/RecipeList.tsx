import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { ChefMark, Icon, RecipeThumb } from '../components';
import { db, setSetting, useSetting } from '../db';
import { categoryIndex, categoryOf, CATEGORIES, CATEGORY_TAGS } from '../categories';
import { addDays, mondayOf, weekNumber } from '../dates';
import { normalizeText } from '../ingredients';
import type { Recipe } from '../types';

export interface ListFilter {
  query: string;
  tags: string[];
}

/** Suche + Filter + Sortierung der Rezeptliste (auch für Vor/Zurück in der Detailansicht):
 *  nach Gang in fester Reihenfolge, darin alphabetisch. */
export function filterRecipes(recipes: Recipe[], f: ListFilter): Recipe[] {
  const words = normalizeText(f.query).split(/\s+/).filter(Boolean);
  return recipes
    .filter((r) => f.tags.every((t) => r.tags.includes(t)))
    .filter((r) => {
      if (!words.length) return true;
      const hay = normalizeText(
        [r.title, r.subtitle ?? '', categoryOf(r), r.tags.join(' '), r.ingredients.map((i) => i.name).join(' ')].join(' '),
      );
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => categoryIndex(a) - categoryIndex(b) || a.title.localeCompare(b.title, 'de'));
}

const NO_FILTER: ListFilter = { query: '', tags: [] };

function useListFilter(): ListFilter {
  return {
    query: useSetting<string>('list.query', ''),
    tags: useSetting<string[]>('list.tags', []),
  };
}

function resetFilter() {
  setSetting('list.tags', []);
  setSetting('list.query', '');
}

/**
 * Reihenfolge, in der die Rezeptliste gerade angezeigt wird. Ist das aktuelle Rezept
 * durch einen Filter nicht enthalten (z. B. vom Wochenplan aus geöffnet), gilt die ganze Liste.
 */
export function useListOrder(currentId: string): Recipe[] {
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const f = useListFilter();
  const key = JSON.stringify(f);
  return useMemo(() => {
    const filtered = filterRecipes(recipes, f);
    return filtered.some((r) => r.id === currentId) ? filtered : filterRecipes(recipes, NO_FILTER);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, key, currentId]);
}

const sectionId = (cat: string) => 'gang-' + CATEGORIES.indexOf(cat as never);

export default function RecipeList() {
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const f = useListFilter();
  const key = JSON.stringify(f);

  // Tag-Filter: freie Tags (z. B. Küche), ohne die alten Kategorie-Tags
  const tags = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of recipes) for (const t of r.tags) if (!CATEGORY_TAGS.has(t)) count.set(t, (count.get(t) ?? 0) + 1);
    return [...count].sort((a, b) => a[0].localeCompare(b[0], 'de'));
  }, [recipes]);

  const catCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of recipes) m.set(categoryOf(r), (m.get(categoryOf(r)) ?? 0) + 1);
    return m;
  }, [recipes]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => filterRecipes(recipes, f), [recipes, key]);
  const sections = useMemo(() => {
    const out: { cat: string; items: Recipe[] }[] = [];
    for (const r of filtered) {
      const c = categoryOf(r);
      if (out[out.length - 1]?.cat !== c) out.push({ cat: c, items: [] });
      out[out.length - 1].items.push(r);
    }
    return out;
  }, [filtered]);

  const toggleTag = (t: string) => setSetting('list.tags', f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t]);
  const filtering = f.tags.length > 0 || f.query;

  const jump = (cat: string) => {
    if (filtering && !filtered.some((r) => categoryOf(r) === cat)) resetFilter();
    requestAnimationFrame(() => document.getElementById(sectionId(cat))?.scrollIntoView({ behavior: 'smooth' }));
  };

  return (
    <>
      <Header recipes={recipes.length} catCount={catCount} onJump={jump} />

      <div className="page list-page">
        <div className="search">
          <Icon name="search" size={18} />
          <input
            type="search"
            placeholder="Suche nach Gericht, Zutat oder Küche …"
            value={f.query}
            onChange={(e) => setSetting('list.query', e.target.value)}
            aria-label="Rezepte durchsuchen"
          />
          {f.query && (
            <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => setSetting('list.query', '')} aria-label="Suche leeren">
              <Icon name="x" size={16} />
            </button>
          )}
        </div>

        <div className="chips">
          {tags.map(([t, n]) => (
            <button key={t} className={'chip' + (f.tags.includes(t) ? ' on' : '')} aria-pressed={f.tags.includes(t)} onClick={() => toggleTag(t)}>
              {t} <span className="chip-n">{n}</span>
            </button>
          ))}
          {filtering && (
            <button className="chip ghost" onClick={resetFilter}>
              Filter zurücksetzen
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="empty">
            <p>Keine Rezepte gefunden.</p>
          </div>
        ) : (
          sections.map((sec) => (
            <section key={sec.cat} id={sectionId(sec.cat)} className="list-section" aria-labelledby={sectionId(sec.cat) + '-h'}>
              <h2 id={sectionId(sec.cat) + '-h'}>
                {sec.cat} <span className="sec-n">{sec.items.length}</span>
              </h2>
              <div className="recipe-grid">
                {sec.items.map((r) => (
                  <Card key={r.id} r={r} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </>
  );
}

/** Kopf der Startseite im Kachel-Layout des Style Guides */
function Header({ recipes, catCount, onJump }: { recipes: number; catCount: Map<string, number>; onJump: (cat: string) => void }) {
  const monday = mondayOf(new Date());
  const planned = useLiveQuery(() => db.plan.where('date').between(monday, addDays(monday, 6), true, true).count(), [monday]) ?? 0;
  return (
    <section className="kacheln" aria-label="the cookbook">
      <div className="kacheln-raster">
        <div className="kachel kachel-menue">
          <a className="kachel-marke" href="#/">
            <ChefMark />
            the cookbook
          </a>
          <nav className="nav-kachel" aria-label="Gänge">
            <span className="nav-kachel-titel">Gänge</span>
            <div className="nav-links">
              <ul>
                {CATEGORIES.filter((c) => catCount.get(c)).map((c) => (
                  <li key={c}>
                    <a
                      href={'#/'}
                      onClick={(e) => {
                        e.preventDefault();
                        onJump(c);
                      }}
                    >
                      {c} <span className="nav-kachel-n">{catCount.get(c)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
          <a className="kachel-notiz link" href="#/import">Rezept aus dem Internet importieren</a>
        </div>

        <div className="kachel kachel-bild" data-theme="dark">
          <div className="element element-steine-turm" aria-hidden="true" />
          <p className="kachel-eyebrow">Rezepte, Wochenplan, Einkaufsliste</p>
          <h1 className="kachel-titel">the cookbook.</h1>
        </div>

        <div className="kachel kachel-papier" data-theme="light">
          <div className="element element-steine-mond" aria-hidden="true" />
        </div>

        <a className="kachel kachel-aktion" href="#/neu">
          <b>
            Neues Rezept <Icon name="right" />
          </b>
        </a>

        <div className="kachel kachel-text" data-theme="dark">
          <p>Kochen planen: Rezepte in die Woche ziehen, die Einkaufsliste entsteht von selbst.</p>
          <div className="kachel-fuss">
            <span>{recipes} Rezepte</span>
            <a href="#/plan">
              KW {weekNumber(monday)}: {planned} {planned === 1 ? 'Gericht' : 'Gerichte'} geplant
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Card({ r }: { r: Recipe }) {
  return (
    <a
      className="card"
      href={'#/rezept/' + encodeURIComponent(r.id)}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/recipe', r.id)}
    >
      <div className="card-img">
        <RecipeThumb recipe={r} />
      </div>
      <div className="card-body">
        <h3>{r.title}</h3>
        <div className="card-meta">
          {r.time && (
            <span>
              <Icon name="clock" size={14} /> {r.time.replace(/ (plus|inkl\.).*$/, '')}
            </span>
          )}
          {r.tags.slice(0, 2).map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      </div>
    </a>
  );
}
