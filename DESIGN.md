# Przepisnik: design

A personal recipe app that replaces paper notebooks. It is searchable, can suggest a random meal, and works offline on an Android phone.

Status: all tasks of the build plan are built.

## Decisions

| Topic | Decision |
|---|---|
| Form | One website, installed on the phone as an offline app (PWA). No separate Android app. |
| Data | YAML files in a public GitHub repo. No server, database or login. |
| Build | Astro static site, published to GitHub Pages by GitHub Actions on every push. |
| Author | The owner, and approved GitHub accounts through issues, which are added automatically (see `CONTRIBUTING.md`). Others send a message. |
| Household | Two people. One meal = 2 servings. |
| Languages | PL/EN switch. Ingredients, units, equipment and phases are always translated. Text that exists in only one language is shown in that language. |
| Calories | Calculated from the ingredient catalog. A number typed in the recipe overrides the calculation. |
| Look | Cute, pastel, very readable. It does not have to be perfect. |

## Files

```
data/ingredients.yaml    ingredient catalog: names, calories, weights, shop section
data/labels.yaml         translations of phases, equipment, units, shop sections
data/recipes/*.yaml      one file per recipe; the file name is its id
icons/*.svg              minimal icons for recipes without a photo
photos/*.jpg             recipe photos, without metadata, at most 500 KB
```

## Recipe format

Required: `title`, `category`, `parts`. Everything else is optional.

| Field | Meaning |
|---|---|
| `title` | `{ pl, en }` |
| `category` | What kind of dish: `main`, `side`, `sauce`, `preserve`, `snack` or `dessert`. Exactly one. |
| `tags` | Any number of own groups, e.g. `od-mamy` (from mum), `nasze` (ours). New ones are added in `labels.yaml`. |
| `icon` / `image` | Icon name (the add form shows them to pick from), or a photo that replaces it: a file name in `photos/`, added with `scripts/add-photo.ps1` |
| `servings` | Number of servings the amounts are for. Usually 2. |
| `makes` | Extra description of the result, e.g. 2 pancakes |
| `time` | `{ active, total }` in minutes |
| `kcal_per_serving` | Overrides the calculation |
| `source` | Where the recipe comes from: a name, or `{ pl, en }`. No surnames, the repo is public. |
| `goes_with` | Ids of matching recipes, e.g. the sauce for a pancake |
| `equipment` | For recipes without steps. Otherwise collected from the steps. |
| `parts` | Ingredient groups, see below |
| `steps` | Each has `text` and `phase`, and optionally `equipment` and `minutes` |
| `review` | Open questions, `{ pl, en }` each. Printed during the build and shown in the app under "To fill in". |

**Ingredient:** `{ id, qty, unit, optional, note }`. `qty` is a number, a fraction (`3/4`) or a range (`3-4`). Without `qty` it means "to taste". One cup is 240 ml, as in the notebook.

**Part:** has `ingredients` and an optional `name: { pl, en }`.

**Frying oil** always has its own part, never mixed with the other ingredients:

```yaml
  - type: frying            # shown as "Do smażenia / For frying"; means 1 tbsp of oil
```

If a recipe needs a different amount, the part lists its own `ingredients`, which replace the default (see katsu curry). Oil that is not for frying, such as in a brine or sauce, stays in its normal part.

**Build checks.** Stop with a clear error (file and field) for an unknown ingredient, unit, phase, equipment, category, tag, icon or `goes_with` id, or a unit that has no weight in the catalog. `g` and `kg` never need a catalog weight. Warn if a recipe has a `fry` step or uses a `frying-pan` but has no frying part.

## Screens

There are four screens. The PL/EN switch is in the header of each.

**1. Recipe list** (`/`)

```
 Przepisnik                 PL | EN
 [ search...                      ]
 (main) (sauce) (preserve)  [filters]
 [        Surprise me!            ]
 +-------------+  +-------------+
 |   (icon)    |  |   (icon)    |
 | Bibimguksu  |  | Kimchi      |
 | 577 kcal    |  | pancake     |
 +-------------+  +-------------+
```

- Search covers titles and ingredients in both languages and ignores Polish accents ("ogorki" finds "ogórki", "zolty" finds "żółty"; note that `ł` needs explicit handling).
- Filters: category and tags (one tap each), maximum time, equipment I don't want to use, ingredients I have.
- "Surprise me" opens a random recipe from the current filters. With no category chosen it picks only main dishes. It does not pick the same recipe twice in a row unless it is the only match.

**2. Recipe** (`/recipe/<id>/`)

```
 <- back                    PL | EN
            (icon)
         Kimchi pancake
  355 kcal / serving   2 pancakes
  Servings:  [-]  2  [+]   = 1 meal
 ----------------------------------
  You need:  board  bowl  frying pan
 ----------------------------------
  Ingredients
   wheat flour        3/4 cup
   ...
  For frying
   oil                1 tbsp
 ----------------------------------
  Goes with: Dipping sauce
  [ Add to shopping list ]
```

- Steps come after the ingredients, each on the background color of its phase with the phase name. No steps: the section is hidden.
- Changing servings scales all amounts. The meal count is servings / 2 and is shown only for main dishes. Without `servings`, scale with ×½, ×1, ×2 instead.
- Show amounts as fractions (¼, ½, ¾) for spoons, cups and pieces. Ranges scale at both ends.
- Amounts come after the ingredient name ("cebula: 4 szt."), which avoids Polish grammar cases.

**3. Shopping list** (`/shopping/`)

- Chosen recipes with their servings, then ingredients grouped by shop section.
- The same ingredient from several recipes is one line. Equal units are added. Different units are converted to grams using catalog weights.
- Items marked `staple` go into a separate "check at home" group. Items with `shop: false` are left out.
- Items without an amount are listed by name only. Optional ingredients are marked as optional.
- Adding a recipe also offers its `goes_with` recipes, scaled to the same servings.
- Items can be ticked. There is a "clear list" button.

**4. Add a recipe** (`/add/`), for family and friends

- A form with free text fields. "Add through GitHub" opens the filled-in issue form; a photo is attached there. Without an account, the form sends the recipe (and photo) through the phone's share sheet.
- `.github/workflows/add-recipe.yml` turns an issue from an account in `.github/recipe-authors.txt` into a recipe, tests and builds it, commits it and publishes. No review. Editing the issue rewrites the recipe.
- Lines that do not match the catalog exactly are kept as typed. The recipe then shows no calories and lists them under "To fill in". Step phases are guessed from words.
- The photo is redrawn on the phone before sharing, so it carries no location. The typed text stays on the phone until cleared.
- The GitHub issue form (`CONTRIBUTING.md`) remains for people with a GitHub account.

## Rules

**Time.** Use `time` if given. Otherwise add up the minutes in the steps and show "at least 1 h 21 min". With neither, show nothing; a time filter lists the recipe under "time unknown".

**Calories.** `sum(amount in grams × kcal / 100)`. Ranges use the middle value. Frying oil counts in full. Show per serving, or for the whole recipe if `servings` is missing. Optional ingredients and those without an amount are not counted; those not marked `negligible` are named: "about 577 kcal, without kimchi".

Expected results with the current data, to use as tests:

| Recipe | Total kcal | Servings | Per serving | Named as missing |
|---|---|---|---|---|
| bibimguksu | 1153 | 2 | 577 | kimchi |
| japonskie-katsu-curry | 2916 | 12 | 243 | rice, chicken cutlet |
| ogorki-z-chilli | 3897 | none | none | none |
| peanut-butter-noodles | 1162 | 2 | 581 | none |
| placek-z-kimchi | 709 | 2 | 355 | none |
| sos-do-placka-z-kimchi | 84 | 1 | 84 | none |

**Missing information** is shown on the recipe under "To fill in", and marked on its card: no time, no servings for a main dish, an ingredient amount that calories need, and every `review` question.

**Saved on the phone** (local storage): language, shopping list, ticks, last surprise. Nothing is sent anywhere. The first language follows the phone, with Polish as the fallback.

## Look

- Background `#FFF9F3`, text and outlines `#3B3340`. Phase colors are in `labels.yaml`.
- Text at least 18 px on recipe pages, contrast at least 7:1, touch targets at least 48 px.
- Rounded cards (16 px), soft shadows, simple outline icons with pastel fills.
- One rounded font, e.g. Nunito, included in the app so it works offline. It must support Polish letters.
- Color is never the only signal: every phase also has its name.
- Phone first. On wide screens, only the number of card columns changes.

## Updates and security

- A push rebuilds the site. The phone checks for a new version when the app is opened online, downloads changed files and shows "New recipes available, refresh". Without internet the saved version keeps working.
- The app asks for no phone permissions and runs in the browser's sandbox.
- Two-factor login on GitHub, few libraries with locked versions, no third-party scripts.
- The repo is public. Photos must have location data removed **before** they are committed, because git history keeps the original. Notebook photos stay out of the repo. The build refuses a photo with metadata, but only the script keeps one out of git history.
- Dependency warnings (checked 2026-12-16): they concern Astro server and image features, its dev server and build tools. The published site is static files and uses none of them on a server. The fix needs Astro 7, which this PC blocks. Look again when that changes; do not leave the dev server running while browsing.

## Build plan

Written so each task can be done on its own by a smaller model. Do one task at a time, in order, and check "done when" before moving on.

General rules: Astro with TypeScript (stay on Astro 6: Windows Smart App Control on the dev PC blocks native parts of Astro 7), plain CSS, small plain scripts for interaction. No React or other UI framework. Both languages are in each page and the switch only shows or hides them. All links must work under `/<repo-name>/`, because GitHub Pages serves the site from a subfolder. Do not change recipe data to make a test pass.

| # | Task | Done when |
|---|---|---|
| 1 | Recipe data and catalog | Done |
| 2 | Install Node.js, create the Astro project, load the YAML and run the build checks | The build passes, and a misspelled ingredient id stops it with a clear message |
| 3 | Calorie and amount calculations, with tests | The table above passes, and `3/4`, `3-4` and scaling are tested |
| 4 | Recipe list and recipe page, with PL/EN switch | All six recipes are readable at 375 px width in both languages |
| 5 | Search, filters, surprise me | "ogorki" finds the pickles, and surprise me returns only main dishes |
| 6 | Offline app and GitHub Pages | Installed on the phone, it opens every recipe in airplane mode and picks up a pushed change |
| 7 | Shopping list | Done |
| 8 | "Add recipe" form | Done |

## Open questions

None of these block the build.

- **Time:** four recipes have no time in the notebook (both noodle dishes, kimchi pancake and its sauce).
- **Katsu curry:** how much rice and how many cutlets per serving? Are they cooked fresh for each meal? If so, the shopping list should count them per meal, not for all 12 servings.
- **Chilli cucumbers:** how many jars, and how long to pasteurize?
- **Catalog:** calories and weights are mostly typical values and should be checked against the labels of products used often.
