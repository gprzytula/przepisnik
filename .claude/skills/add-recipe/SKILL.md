---
name: add-recipe
description: Add a recipe to Przepisnik and draw its cute icon. Use whenever someone gives a recipe to add (typed or pasted notes, a notebook photo, ingredients and steps in Polish or English, even rough or with typos), asks for a new or better recipe icon, or says "dodaj przepis", even if they do not mention the skill.
---

# Add a recipe

For work in this repository by the owner or the owner's agent. Someone without the repo opens a GitHub
issue instead (see `CONTRIBUTING.md`).

## 1. Prepare

- `git pull --ff-only`: the "Add recipe" workflow commits to `main` by itself.
- Read the "Recipe format" section of `DESIGN.md`. Take keys for categories, tags, units, phases and
  equipment from `data/labels.yaml`, and ingredient ids from `data/ingredients.yaml`.
- Check that the recipe is not already in `data/recipes/`.

## 2. Write `data/recipes/<id>.yaml`

The id is the Polish name in lowercase, without Polish letters, with hyphens (`nalesniki`).

- Write Polish and English. Fix typos, keep the meaning.
- Do not invent amounts, times or steps. Leave them out and add a `review` note where one is needed.
- Frying oil goes in its own part, `- type: frying` (1 tbsp unless the notes say otherwise). Oil used in
  a batter or sauce stays in the normal part.
- Every step gets `uses: [...]`: the ingredients whose amounts show under it (ids, a group such as `sauce`,
  or `id@group`; `[]` for none). When a step takes only a part, such as half of the frying oil, write
  `{ id: oil@frying, qty: 1, unit: tbsp }`. See "Step amounts" in DESIGN.md.
- An amount in a step's text is written `{1/2 tbsp}` in both languages, so it follows the servings. See "Amounts
  in a step's text" in DESIGN.md. Put such a text in quotes.
- A new ingredient goes into `data/ingredients.yaml` with a typical calorie value, a shop section and
  weights for the units used. Add `tag: spicy` or `tag: noodles` if it makes a dish so, `vegetarian: false` if
  it has meat or fish in it but is not in the meat section, and `liquid: true` if it is poured from a bottle or carton.
- A soup gets `tags: [soup]`. Quick, spicy, vegetarian and noodles are worked out by the app.
- The repo is public. Leave out surnames and remarks about the family (such as who eats how much).
  Sources are written like `{ pl: Mama An, en: Mom An }`.
  Every recipe needs a source. Use a name from `sources` in `data/labels.yaml`; add a new author there, with their
  page as `url` if it is public and checked.
- A recipe with an `issue:` field is rewritten when that issue is edited. Tell the user if you change one.

## Ask about what is missing

Notebook pages often skip things. Before writing the file (or when completing an existing recipe), ask the
user about each gap: a step that is not described, amounts, servings, time, which fruit or flavour, the
source and the tag, and anything you could not read.

- Ask in Polish, unless the user asks for another language.
- One question at a time, so each answer can shape the next one. Start with what changes how the dish is
  made, and leave labels (source, tag) for last.
- Offer up to four likely answers, lettered a, b, c, d, and always room for an own answer. Use the
  question tool (`AskUserQuestion`) if there is one. It adds the own-answer choice itself.
- Make one of the answers "nie wiem / pomiń" when the user may well not know.
- The suggestions are guesses to choose from, not facts: write only what the user picked or typed. A
  skipped question stays out of the recipe, with a `review` note if the cook needs it.
- When an answer settles a `review` note, remove the note.

## 3. Picture

With a photo: run `scripts/add-photo.ps1 -Photo <file> -RecipeId <id>`, which removes the location data,
and set `image: <id>.jpg`. Never copy a photo in by hand.

Without one: set `icon:`. Reuse an icon only if it really looks like this dish. Otherwise draw
`icons/<name>.svg`. A shared generic icon makes different dishes look the same, so leave the generic one
as it is and add a new one.

### Icon style

Start from this and look at `icons/crepes.svg` and `icons/kimchi-stew.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#3B3340" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">...<path d="M27 40 h.01M37 40 h.01" stroke-width="4"/><path d="M30 43 q2 2 4 0"/></svg>
```

- Dark outline and a small face (light `#FFF9F3` on a dark fill).
- **The food must be recognisable as food**, in its real colour: a spicy dish is clearly red, peanut
  dishes are peanut brown. Draw what tells it apart (thin noodles, rice grains, egg, chunks in a jar),
  spilling above the bowl or plate. An empty-looking bowl with a shape on top is not enough.
- Fill the dish (bowl, plate, lid) with `style="fill:var(--tint,#CFE6F5)"` so a recipe can recolour it.
  Food keeps fixed colours.
- Compare with icons of similar dishes. Two pancakes need a different shape or viewpoint, not only
  another colour.
- It must still read at 48 px, so prefer a few big shapes.

## 4. Check

```
npm run build   # validates every recipe
npm test
npm run check
```

In Bash on the owner's PC, if `npm` is missing: `export PATH="$PATH:/c/Program Files/nodejs"`.

Look at a new icon before showing it: run `npm run preview`, open `/przepisnik/add/`, which contains
every icon (`input[name=icon][value="<name>"]`), and take a screenshot of it large and at 48 px. The
offline cache can show the previous build, so unregister the service worker and clear the caches first.

## 5. Publish

Show the user the result and say what you left out or had to decide. A push to `main` publishes the
public site, so commit and push only after they agree. Then check that the "Publish" run succeeds
(`https://api.github.com/repos/gprzytula/przepisnik/actions/runs?head_sha=<sha>` works without `gh`) and
that `/przepisnik/recipe/<id>/` loads.
