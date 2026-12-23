# Przepisnik: design

A personal recipe app that replaces paper notebooks. It is searchable, can suggest a random meal, and works offline on an Android phone.

Status: everything described here is built, except the recipe work under "Still open". What is missing in a recipe is shown in the app under "To fill in".

## Decisions

| Topic | Decision |
|---|---|
| Form | One website, installed on the phone as an offline app (PWA). No separate Android app. |
| Data | YAML files in a public GitHub repo. No server, database or login. |
| Build | Astro static site, published to GitHub Pages by GitHub Actions on every push. |
| Author | The owner, and approved GitHub accounts through issues, which are added automatically (see `CONTRIBUTING.md`). Others send a message. |
| Household | Two people. One meal = 2 servings. |
| Languages | PL/EN switch. Ingredients, units, equipment and phases are always translated. Text that exists in only one language is shown in that language. |
| Calories | Calculated from the ingredient catalog. A number typed in the recipe overrides the calculation. Hidden until switched on in the settings. |
| Light and dark | Follows the phone until dark mode is switched on or off in the settings. |
| Look | Cute, pastel, very readable. It does not have to be perfect. |

## Files

```
data/ingredients.yaml    ingredient catalog: names, calories, weights, shop section
data/labels.yaml         translations of phases, equipment, units, shop sections; icon colours; recipe authors
data/recipes/*.yaml      one file per recipe; the file name is its id
icons/*.svg              minimal icons for recipes without a photo
photos/*.jpg             recipe photos, without metadata, at most 500 KB
```

## Recipe format

Required: `title`, `category`, `parts`. Everything else is optional.

| Field | Meaning |
|---|---|
| `title` | `{ pl, en }` |
| `category` | What kind of dish: `main`, `sauce`, `preserve`, `snack` or `dessert`. One, or a list such as `[sauce, preserve]`. |
| `tags` | Any number of own groups, e.g. `od-mamy` (from mom), `aaron` (Aaron and Claire). New ones are added in `labels.yaml`, with `words` the search should also find them by. `quick`, `spicy`, `vegetarian` and `noodles` are worked out (see "Kinds of dish" under Rules); `soup` is written by hand. |
| `icon` / `image` | Icon name (the add form shows them to pick from), or a photo that replaces it: a file name in `photos/`, added with `scripts/add-photo.ps1` |
| `color` | Replaces the main colour of the icon: a key of `colors` in `labels.yaml`. Without it the icon keeps its own. |
| `servings` | Number of servings the amounts are for. Usually 2. |
| `makes` | Extra description of the result, e.g. 2 pancakes |
| `time` | `{ active, total }` in minutes |
| `kcal_per_serving` | Overrides the calculation |
| `source` | Who the recipe is from: a name, or `{ pl, en }`. Every recipe should have one. A name listed under `sources` in `labels.yaml` (either language, any capitals) gets its link and its tag, e.g. Mama Ag counts as "from mom". Other names are shown as written. No surnames, the repo is public. |
| `goes_with` | Ids of matching recipes, e.g. the sauce for a pancake |
| `equipment` | For recipes without steps. Otherwise collected from the steps. |
| `parts` | Ingredient groups, see below |
| `steps` | Each has `text` and `phase`, and optionally `equipment`, `minutes` and `uses` (the amounts shown under it, see below) |
| `notes` | `{ pl, en }`: the cook's own remarks, shown under the method. |
| `review` | Open questions, `{ pl, en }` each. Printed during the build and shown in the app under "To fill in". |

**Ingredient:** `{ id, qty, unit, optional, note }`. `qty` is a number, a fraction (`3/4`) or a range (`3-4`). Without `qty` it means "to taste". One cup is 240 ml, as in the notebook.

**Part:** has `ingredients` and an optional `name: { pl, en }`.

**Step amounts.** Under each step, a folded "Amounts" list shows what it uses, scaled with the servings. `uses` lists it: ingredient ids (every line with that id), a whole group by its name in English (`sauce`, `peanut-sauce`; the frying part is `frying`, the group without a name `main`), or `id@group` for one line when an ingredient is in several groups (`soy-sauce@marinade`). `{ id: oil@frying, qty: 1, unit: tbsp }` is only a part of an ingredient: 1 tbsp now, the rest in a later step. `uses: []` shows nothing. Without `uses` the names are looked for in the step's text in each language (endings allowed; "soy sauce" is not "the sauce"; a group counts when its whole name is there), which is a guess: all recipes in the repo list `uses`, and recipes added through an issue rely on the guess. The build refuses a `uses` item the recipe does not have, and a part larger than the whole.

**Amounts in a step's text** are written `{1/2 tbsp}`: a `qty` and a `unit` as in an ingredient, the same in both languages. They follow the servings and get the right word: `rozgrzać {1 tbsp} oleju` is "rozgrzać 1 łyżkę oleju", and "2 łyżki" for twice as much (the `acc` form in `labels.yaml`). The Polish sentence must fit "1 łyżkę", "2 łyżki" and "5 łyżek"; reword it otherwise ("nawet {1 tsp}", not "do {1 tsp}"). A text with braces must be in quotes. What does not follow the servings stays plain text: minutes, degrees, sizes, amounts per piece. The build refuses braces that hold no amount, except in recipes from an issue, where they are shown as typed.

**Frying oil** always has its own part, never mixed with the other ingredients:

```yaml
  - type: frying            # shown as "Do smażenia / For frying"; means 1 tbsp of oil
```

If a recipe needs a different amount, the part lists its own `ingredients`, which replace the default (see katsu curry). Oil that is not for frying, such as in a brine or sauce, stays in its normal part.

**Build checks.** Stop with a clear error (file and field) for an unknown ingredient, unit, phase, equipment, category, tag, icon, color or `goes_with` id, or a unit that has no weight in the catalog. `g` and `kg` never need a catalog weight. Warn if a recipe has a `fry` step or uses a `frying-pan` but has no frying part.

## Screens

There are five screens. The header of each has one settings button. The home header shows the logo (the app icon and the name), with the settings, the week plan and the shopping basket in one row under it.

**Settings** open over the page: language, dark mode, calories with an optional daily limit, and the backup. "Save to a file" downloads favourites, cooking dates, notes and the week plan as `przepisnik-<date>.json`; "Load from a file" adds them to what is on the phone. Nothing already there is lost: two different notes are put one under the other, and only days without a plan are filled. The same file can be loaded twice.

The **kcal** setting shows and hides all calorie information: numbers on cards, recipes and the week plan, "without: ...", and the "calories: ..." lines under "To fill in" (a box or card mark with only such lines is hidden too). It starts off. The calorie field of the add form is always there. The daily limit field appears with it; empty means no limit. It is not in the backup file.

**1. Recipe list** (`/`)

```
 Przepisnik
 [settings]  [week plan]  [basket]
 [ search...                      ]
 (main) (sauce) ... (Aaron)  [filters]
 [        Surprise me!            ]
 +-------------+  +-------------+
 |   (icon)    |  |   (icon)    |
 | Bibimguksu  |  | Kimchi      |
 |   20 min    |  | pancake     |
 |             |  |   30 min    |
 +-------------+  +-------------+
```

- Each card shows the recipe's time (see "Time" under Rules).
- "Continue cooking" at the top lists the recipes left halfway (see the ticks under "Recipe"), the last one first, with the step. A tap opens that step; ✕ forgets the recipe's ticks.
- "Planned for today" lists today's meals from the week plan that were not cooked yet.
- Favourites have a heart on their card and a filter button, which appears with the first favourite.
- Search covers titles, ingredients, authors, categories and tags in both languages and ignores Polish accents ("ogorki" finds "ogórki", "zolty" finds "żółty"; note that `ł` needs explicit handling).
- Filters: category and tags (one tap each), maximum time, what kind of dish (all of the chosen), from whom (any of the chosen), ingredients I have.
- "Ingredients I have" lists recipes that use at least one of the chosen, those that need the fewest other things first. Each card says how many are missing, and names up to three. Optional ingredients, those marked `staple`, and those with `shop: false` do not count as missing.
- The "Aaron" tag is on the main screen; "from mom" and single authors are under "filters", in "from whom".
- On a recipe, the source links to the author's page if `labels.yaml` has one. These are the only links to other sites.
- "Surprise me" shows a random recipe from the current filters under the button, which then says "Another one". A tap on the suggestion opens it. With no category chosen it picks only main dishes. Every match is shown once before any is repeated, and what was cooked in the last 14 days is skipped while something else is left. With "ingredients I have" it picks only from recipes that need at most two things more than the best match.
- The search, filters and place in the list are kept until the app is closed, so "back" returns to them.

**2. Recipe** (`/recipe/<id>/`)

```
 <- back                  [settings]
            (icon)
         Kimchi pancake
  2 pancakes
  source: Aaron and Claire
  [ Ingredients ]  [ Method ]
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

- The "Ingredients" and "Method" buttons stay at the top of the screen while scrolling. They are left out when there are no steps.
- Ingredients and steps can be ticked off. The ticks, and the servings they were made for, stay on the phone until cooking is finished ("Finished! Clear the ticks" under the method, or the last step of cooking mode), or until 3 days pass without a change. Several recipes can be cooked at once.
- Steps are numbered and come after the ingredients, each on the background color of its phase with the phase name. No steps: the section is hidden. A step that uses ingredients has a folded "Amounts" list under it (a tap opens it): the ingredient and its amount, scaled like the main list. An ingredient that is in two groups is told apart by the group name, e.g. "soy sauce (Marinade)".
- **Cooking mode.** "Cook step by step" at the top of the method shows one step per screen: large text, its amounts already open, and big Back and Next buttons. Next ticks the step off, Back unticks the one it returns to. It opens at the step where cooking was left, or else at the first one not ticked. "Finished!" on the last step clears the ticks. Its address ends in `#cook`, so the phone's back button returns to the recipe.
- **Timers.** A step with `minutes` (at most 3 hours) has a button that starts a timer for that time. Several run at once, also from different recipes. They are shown at the bottom of every page, the next to ring first, each with "+1" minute and ✕. A finished one beeps and vibrates for 2 minutes and then shows how long ago it ended. They ring only while the app is open on the screen, so the screen is kept on until the last one has rung; after a return to the app the time is still right. Clearing the ticks does not stop them.
- With **kcal** on: calories per serving under the title, a number beside every ingredient for the amount shown, and the whole recipe's total under the list. An optional ingredient's number is in brackets and not in the total; one that cannot be counted shows "—". A typed `kcal_per_serving` need not equal the sum of the ingredients.
- With **kcal** on, a "Protein, carbs, fat" table (grams per serving and for the whole recipe) sits at the bottom, above the shopping button. It follows the servings like the calories and is hidden with them. It always comes from the ingredients, also when `kcal_per_serving` is typed. A recipe with a line that cannot be counted shows no table.
- A "Favourite" button is under the title. "My notes", after the method, has a private note (saved while typing) and the days the recipe was cooked on. Finishing cooking mode adds today; so does "Finished! Clear the ticks" if any step was ticked. Other days can be added and removed by hand.
- "Share recipe", next to "Favourite", sends the title and the link to the recipe through the phone, or copies them where the phone cannot share. The link opens in any browser, for the recipe's usual servings.
- "Plan it for" puts the recipe, with the chosen servings, on one of the next seven days of the week plan.
- Changing servings scales all amounts. The meal count is servings / 2 and is shown only for main dishes. Without `servings`, scale with ×½, ×1, ×2 instead.
- Show amounts as fractions (¼, ⅓, ½, ⅔, ¾) for spoons, cups and pieces. Ranges scale at both ends.
- Amounts come after the ingredient name ("cebula: 4 szt."), which avoids Polish grammar cases.
- Polish unit words follow the number (1 łyżka, 2 łyżki, 5 łyżek, ½ ząbka), and English ones have a plural. The forms are in `labels.yaml`.
- The screen stays on while a recipe is open, if the phone allows it.

**3. Shopping list** (`/shopping/`)

- Chosen recipes with their servings, then ingredients grouped by shop section. − and + change the servings by one (×½, ×1, ×2, ×3... for a recipe without them), up to 100. More servings untick the recipe's ingredients; fewer keep the ticks. The week plan is not changed.
- The same ingredient from several recipes is one line. Liquids (`liquid: true` in the catalog: sauces from a bottle, oils, vinegars, milk...) are shown in ml, so the size of the bottle is easy to choose: "Worcestershire sauce 83 ml", not "5½ tbsp". Only whole cans stay cans. For the rest, equal units are added and different units are converted to grams using catalog weights. Recipes keep their spoons and cups.
- Items marked `staple` go into a separate "check at home" group. Items with `shop: false` are left out: water, and what is assumed to be always at home (salt, black pepper, sugar, oil and rapeseed oil). They can still be written on the list by hand. Sugar is listed after all when the chosen recipes need 200 g or more, and either oil from 180 g (about 200 ml): `buy_from` in the catalog.
- Items without an amount are listed by name only. Optional ingredients are marked as optional.
- Adding a recipe also offers its `goes_with` recipes, scaled to the same servings.
- Anything can be written on the list by hand, with suggestions from the catalog. A catalog name (either language) joins its ingredient's line and shop section, also when it is a staple; other text goes under "Added by us". Such items have their own remove button.
- Ticked items move to "In the basket" at the end, and a count shows how many are left.
- "Send the list" shares it through the phone as text with a link (or copies it). The list is in the link after `#`, so it never reaches the server. Opening it asks before adding it to the list on that phone; a tick there is removed if the received list needs more of that item. The two lists do not stay in step afterwards.
- "Send to Shopka" leaves what is not ticked in the phone's storage (`shopka.inbox`, plain text, one thing per line) and opens our shopping app [Shopka](https://github.com/gprzytula/shopka), which shows it and asks before adding. Both apps have the same address, so nothing goes through the internet. Spoons, cups and "check at home" go in a note. The list here stays.
- There is a "clear list" button.
- Clearing can be undone until something else is changed or the page is left.

**4. Week plan** (`/plan/`)

- Today and the next six days. Each day can have several recipes, picked from a list (favourites first, then by category), with their servings. Past days disappear by themselves.
- With **kcal** on: each day shows the calories one person eats. One serving of each meal is counted; "servings I eat" under a meal changes that (0 to 4). It is separate from the servings being cooked and does not change the shopping list. Meals with no calories per serving are not in the number and are named: "about 1168 kcal, without: Ketchup". With a daily limit set, the day shows "1407 / 2500 kcal" and how much is left, or a pink "over the limit by 130".
- "Add to the shopping list" puts on the list only what was not put there before: new meals, and extra servings of old ones, on top of what the list already has. "Add the whole plan again" is for a list that was cleared by mistake. Removing a meal from the plan does not take it off the list.

**5. Add a recipe** (`/add/`), for family and friends

- Ingredients are added one at a time: name (suggested from the catalog), amount (typed, or tapped: ¼ ⅓ ½ ¾ 1 2 3) and unit (teaspoon, tablespoon and pieces have a button each, the rest are in a drop-down; the last one stays chosen for the next ingredient). Steps too: phase, then text. Lines can be edited and removed, and steps moved up.
- Optional fields are folded away so the form stays short: English name, steps and notes, an ingredient's note and "optional", and ingredient groups. A group holds the ingredients below it in the list; lines can be moved up.
- A name the catalog does not have can be described: its name in the other language, shop section and, if known, kcal per 100 g. The issue then adds it to `data/ingredients.yaml` (marked `added: <issue>`). Such an entry has no weights, so amounts in spoons or pieces are shown and listed but give no calories until the owner adds `grams`. A name already in the catalog is never changed this way.
- Each is kept and sent as one line of text: `mąka pszenna 3/4 szkl.`, `skyr 300 g (gęsty | thick) (opcjonalnie)`, `Sos | Sauce:` (a group), `[smażenie] Smażyć z obu stron. || Fry both sides.` The GitHub page shows the same lines.
- A recipe too long for the address of the GitHub page can only be sent as a message.
- Without a photo, an icon can be picked, and one of the pastel colours for it; the pictures show the colour at once.
- "Add through GitHub" opens the filled-in issue form; a photo is attached there. Without an account, the form sends the recipe (and photo) through the phone's share sheet.
- `.github/workflows/add-recipe.yml` turns an issue from an account in `.github/recipe-authors.txt` into a recipe, tests and builds it, commits it and publishes. No review. Accounts are listed by numeric ID. The job that installs and builds can only read; a second job commits, and accepts only recipe, catalog and photo files. Editing the issue rewrites the recipe. For other accounts no runner starts (GitHub lists the run as skipped). Recipes are added one at a time; the others wait their turn.
- Lines that do not match the catalog exactly are kept as typed. The recipe then shows no calories and lists them under "To fill in". A step without a `[phase]` gets one guessed from its words.
- The photo is redrawn on the phone before sharing, so it carries no location. The typed text stays on the phone until cleared.
- The GitHub issue form (`CONTRIBUTING.md`) remains for people with a GitHub account.

## Rules

**Time.** Use `time` if given. Otherwise add up the minutes in the steps and show "at least 1 h 21 min". With neither, show nothing; a time filter lists the recipe under "time unknown".

**Kinds of dish.** `quick`: 20 minutes or less, not "at least". `spicy` and `noodles`: a required ingredient has that `tag` in the catalog. `vegetarian`: no ingredient, optional ones included, is from the meat section or has `vegetarian: false` (oyster sauce, kimchi, stock, gelatine...). An ingredient typed or added through the form proves nothing, so such a recipe is not called vegetarian. A tag can also be written in the recipe.

**Calories.** `sum(amount in grams × kcal / 100)`. Ranges use the middle value. Frying oil counts in full. Show per serving, or for the whole recipe if `servings` is missing. Optional ingredients and those without an amount are not counted; those not marked `negligible` are named: "about 577 kcal, without kimchi".

**Protein, carbs and fat.** Counted exactly like calories, from `protein`, `carbs` and `fat` (grams per 100 g, typical values) in the catalog; the same lines are left out and named. Entries added through the form have no such values until the owner adds them, and a recipe using one shows no table. A test keeps the macros within 25% of the calories (4 / 4 / 9 kcal per gram) so a typo in the catalog shows up.

Expected results with the current data, to use as tests:

| Recipe | Total kcal | Servings | Per serving | Named as missing |
|---|---|---|---|---|
| bibimguksu | 1168 | 2 | 584 | none |
| japonskie-katsu-curry | 10566 | 12 | 880 | none |
| ogorki-z-chilli | 3897 | none | none | none |
| peanut-butter-noodles | 1062 | 2 | 531 | none |
| placek-z-kimchi | 833 | 2 | 417 | none |
| sos-do-placka-z-kimchi | 92 | 4 | 23 | none |

**Missing information** is shown on the recipe under "To fill in", and marked on its card: no time, no servings for a main dish, an ingredient amount that calories need, and every `review` question.

**Saved on the phone** (local storage): language, calories on or off, daily kcal limit, light or dark, favourites, cooking dates, private notes, week plan, shopping list, ticks (shopping and cooking), the step being cooked, timers, last surprise. Nothing is sent anywhere unless the list or a new recipe is shared by hand. The first language follows the phone, with Polish as the fallback.

## Look

- Background `#FFF9F3`, text and outlines `#3B3340`. Dark: background `#2A2430`, text `#F6EEF4`; pastel areas keep dark text, and icons sit on a light patch. Phase colors are in `labels.yaml`.
- Text at least 18 px on recipe pages, contrast at least 7:1, touch targets at least 48 px.
- In every icon the main shape is filled with `style="fill:var(--tint,#XXXXXX)"`, so a recipe can recolour it.
- Rounded cards (16 px), soft shadows, simple outline icons with pastel fills.
- One rounded font, e.g. Nunito, included in the app so it works offline. It must support Polish letters.
- Color is never the only signal: every phase also has its name.
- Phone first. On wide screens, only the number of card columns changes.

## Updates and security

- A push rebuilds the site. The phone checks for a new version when the app is opened online, downloads changed files and shows "New recipes available, refresh". Without internet the saved version keeps working. The home page says whether the app is saved on the phone, and shows a warning if saving failed.
- The app asks for no phone permissions and runs in the browser's sandbox.
- Two-factor login on GitHub, few libraries with locked versions, no third-party scripts.
- The repo is public. Photos must have location data removed **before** they are committed, because git history keeps the original. Notebook photos stay out of the repo. The build refuses a photo with metadata, but only the script keeps one out of git history.
- Dependency warnings (checked 2026-12-17): none. Two libraries of Astro's SVG optimiser are held at newer versions through `overrides` in `package.json`. Do not leave the dev server running while browsing.

## Still open

Only from the notebooks or the cook's own experience; nothing invented.

- Photos: no recipe has one yet. Start with the dishes cooked most often.
- Notes: no recipe has any yet. Add how to tell it is done, how to store it, and swaps.
- More family recipes, and more salads, snacks and soups.

## Left out on purpose

Accounts, ratings, comments, AI chat and automatic sync between phones. They need a server or add clutter, and work against a private, offline app.
