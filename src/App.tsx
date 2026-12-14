import { useEffect, useState } from 'react';
import { ChefMark, useRoute } from './components';
import ImportView from './views/ImportView';
import PlanView from './views/PlanView';
import RecipeDetail from './views/RecipeDetail';
import RecipeEdit from './views/RecipeEdit';
import RecipeList from './views/RecipeList';
import SettingsView from './views/SettingsView';
import ShoppingView from './views/ShoppingView';

const TABS = [
  { path: '', label: 'Rezepte' },
  { path: 'plan', label: 'Wochenplan' },
  { path: 'einkauf', label: 'Einkauf' },
  { path: 'einstellungen', label: 'Einstellungen' },
];

export default function App() {
  const route = useRoute();
  const [head, a, b] = route;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.join('/')]);

  let view;
  if (head === 'rezept' && a && b === 'bearbeiten') view = <RecipeEdit id={a} />;
  else if (head === 'rezept' && a) view = <RecipeDetail id={a} />;
  else if (head === 'neu') view = <RecipeEdit />;
  else if (head === 'import') view = <ImportView />;
  else if (head === 'plan') view = <PlanView />;
  else if (head === 'einkauf') view = <ShoppingView />;
  else if (head === 'einstellungen') view = <SettingsView />;
  else view = <RecipeList />;

  const active = head === 'rezept' || head === 'neu' || head === 'import' ? '' : head ?? '';

  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const compact = useMedia('(max-width: 640px)');
  useEffect(() => setOpen(false), [route.join('/')]);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 4);
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [open]);

  const links = (
    <ul>
      {TABS.map((t) => (
        <li key={t.path}>
          <a href={'#/' + t.path} data-t={t.label} aria-current={active === t.path ? 'true' : undefined}>
            {t.label}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="app">
      <header
        className={'nav nav-schlicht' + (compact ? ' is-compact' : '') + (open && compact ? ' is-open' : '') + (scrolled ? ' is-scrolled' : '')}
      >
        <div className="nav-bar">
          <a className="nav-brand" href="#/">
            <ChefMark />
            the cookbook
          </a>
          <nav className="nav-links" aria-label="Bereiche">{links}</nav>
          <span className="nav-current" aria-hidden="true">{TABS.find((t) => t.path === active)?.label}</span>
          <button
            className="btn btn-icon btn-icon-outline btn-s nav-toggle"
            type="button"
            aria-controls="nav-menu"
            aria-expanded={open}
            aria-label="Bereiche"
            onClick={() => setOpen(!open)}
          >
            <span className="icon icon-menue" aria-hidden="true" />
          </button>
        </div>
        <nav className="nav-menu" id="nav-menu" aria-label="Bereiche" onClick={() => setOpen(false)}>
          {links}
        </nav>
      </header>
      <main className={'main' + (view.type === RecipeList ? ' main-start' : '')}>{view}</main>
    </div>
  );
}

function useMedia(q: string) {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}
