import type { Recipe } from './types';

/** Feste Gänge, in der Reihenfolge der Rezeptliste. Jedes Rezept gehört zu genau einem. */
export const CATEGORIES = ['Vorspeise', 'Hauptgang', 'Beilage', 'Soßen & Dips', 'Dessert'] as const;

export const DEFAULT_CATEGORY = 'Hauptgang';

/** Frühere Kategorien und Tags → Gang, für selbst bearbeitete Rezepte aus älteren Versionen */
const OLD: Record<string, string> = {
  // Kategorien der Version 3
  'Hauptgerichte': 'Hauptgang',
  'Suppen und Eintöpfe': 'Hauptgang',
  'Salate': 'Vorspeise',
  'Snacks und Vorspeisen': 'Vorspeise',
  'Frühstück': 'Hauptgang',
  'Süßes und Gebäck': 'Dessert',
  'Beilagen und Soßen': 'Beilage',
  // Tags der Versionen 1 und 2
  'Pasta und Nudeln': 'Hauptgang',
  'Wraps, Burger und Sandwiches': 'Hauptgang',
  'Suppen': 'Hauptgang',
  'Vorspeisen und Snacks': 'Vorspeise',
  'Süßes und Backen': 'Dessert',
  'Soßen und Dips': 'Soßen & Dips',
};

/** Tags, die Kategorien sind oder früher waren – werden nicht als Tag-Filter angezeigt */
export const CATEGORY_TAGS = new Set<string>([...Object.keys(OLD), ...CATEGORIES]);

export function categoryOf(r: Recipe): string {
  if (r.category && CATEGORIES.includes(r.category as never)) return r.category;
  if (r.category && OLD[r.category]) return OLD[r.category];
  for (const t of r.tags) if (OLD[t]) return OLD[t];
  return guessCategory([r.title, r.subtitle ?? '', ...r.tags].join(' '));
}

export const categoryIndex = (r: Recipe) => CATEGORIES.indexOf(categoryOf(r) as never);

/** Gang aus freiem Text raten (Import) */
export function guessCategory(text: string): string {
  const t = text.toLowerCase();
  if (/soße|sauce|dip|dressing|pesto|aioli|salsa\b/.test(t)) return 'Soßen & Dips';
  if (/kuchen|torte|keks|cookie|plätzchen|dessert|nachtisch|nachspeise|muffin|brownie|gebäck|pudding|eis\b/.test(t)) return 'Dessert';
  if (/beilage/.test(t)) return 'Beilage';
  if (/vorspeise|snack|fingerfood|häppchen|tapas|antipasti|salat/.test(t)) return 'Vorspeise';
  return DEFAULT_CATEGORY;
}
