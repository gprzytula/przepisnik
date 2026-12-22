export interface Text {
  pl?: string;
  en?: string;
}

/** A number, or a string holding a fraction ("3/4") or a range ("3-4"). */
export type Qty = number | string;

export interface Ingredient {
  id: string;
  /** A line as typed, for something not in the catalog. It stands in for `id`. */
  text?: Text;
  qty?: Qty;
  unit?: string;
  optional?: boolean;
  note?: Text;
}

export interface Part {
  type?: string;
  name?: Text;
  ingredients?: Ingredient[];
}

/** An ingredient or group a step uses whole, or a part of one ingredient. */
export type Use = string | { id: string; qty: Qty; unit: string };

export interface Step {
  /** May hold amounts that follow the servings, written {1/2 tbsp}. */
  text: Text;
  phase: string;
  equipment?: string[];
  minutes?: number;
  /** What the amounts under the step show. Without it the ingredients are found in the text. */
  uses?: Use[];
}

export interface Recipe {
  id: string;
  title: Text;
  /** One category, or several: `[sauce, preserve]`. */
  category: string | string[];
  tags?: string[];
  icon?: string;
  /** A key of `colors` in labels.yaml; replaces the main colour of the icon. */
  color?: string;
  image?: string;
  servings?: number;
  makes?: Text & { qty?: Qty };
  time?: { active?: number; total?: number };
  kcal_per_serving?: number;
  /** A name, or { pl, en } when it reads differently in each language. */
  source?: string | Text;
  /** The GitHub issue a recipe was added from. */
  issue?: number;
  goes_with?: string[];
  equipment?: string[];
  parts: Part[];
  steps?: Step[];
  /** The cook's own remarks, shown under the method. */
  notes?: Text;
  review?: Text[];
}

export interface CatalogEntry {
  name: Text;
  /** Per 100 g. Only an ingredient added in the form may lack it. */
  kcal?: number;
  /** Grams per 100 g. All three or none; an ingredient added in the form may lack them. */
  protein?: number;
  carbs?: number;
  fat?: number;
  grams: Record<string, number>;
  aisle: string;
  staple?: boolean;
  negligible?: boolean;
  shop?: boolean;
  /** A tag for every recipe that cannot do without it. */
  tag?: string;
  /** False: has meat or fish in it, or usually does. */
  vegetarian?: boolean;
  /** With `shop: false`: listed all the same from this many grams. */
  buy_from?: number;
  /** Poured from a bottle or carton: the shopping list shows it in ml. */
  liquid?: boolean;
  /** Made from a typed line: calories and weights are unknown. */
  custom?: boolean;
  /** The issue that added it through the form: calories and weights may be unknown. */
  added?: number;
}

/** The words of a unit: `pl` and `en` follow 1, the rest are its other forms. */
export type Unit = Text & { ml?: number; few?: string; many?: string; part?: string; acc?: string; en_many?: string };

/** `words`: other words the search finds a tag by. */
export type Tag = Text & { words?: string };

/** A known author. `tag` is a key of `tags`. */
export type Source = Text & { url?: string; tag?: string };

export interface Labels {
  sources: Record<string, Source>;
  categories: Record<string, Text>;
  tags: Record<string, Tag>;
  colors: Record<string, Text & { color: string }>;
  phases: Record<string, Text & { color: string }>;
  equipment: Record<string, Text>;
  units: Record<string, Unit>;
  aisles: Record<string, Text>;
  part_types: Record<string, Text>;
}
