export interface Text {
  pl?: string;
  en?: string;
}

/** A number, or a string holding a fraction ("3/4") or a range ("3-4"). */
export type Qty = number | string;

export interface Ingredient {
  id: string;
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

export interface Step {
  text: Text;
  phase: string;
  equipment?: string[];
  minutes?: number;
}

export interface Recipe {
  id: string;
  title: Text;
  category: string;
  tags?: string[];
  icon?: string;
  image?: string;
  servings?: number;
  makes?: Text & { qty?: Qty };
  time?: { active?: number; total?: number };
  kcal_per_serving?: number;
  source?: string;
  goes_with?: string[];
  equipment?: string[];
  parts: Part[];
  steps?: Step[];
  review?: string[];
}

export interface CatalogEntry {
  name: Text;
  kcal: number;
  grams: Record<string, number>;
  aisle: string;
  staple?: boolean;
  negligible?: boolean;
  shop?: boolean;
}

export interface Labels {
  categories: Record<string, Text>;
  tags: Record<string, Text>;
  phases: Record<string, Text & { color: string }>;
  equipment: Record<string, Text>;
  units: Record<string, Text & { ml?: number }>;
  aisles: Record<string, Text>;
  part_types: Record<string, Text>;
}
