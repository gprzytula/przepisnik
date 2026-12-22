# Przepisnik: roadmap

Proposed on 2026-12-22, after going through the app at phone size (390×844) and reading all 33 recipes.
Not tested on a real Android phone. When something is built, tick it here and describe it in [DESIGN.md](DESIGN.md).

The app is already strong as a recipe book. The goal is to make it as good at the stove, and at deciding what to cook.

Size: S = small, M = medium, L = large.

## Stage 1: make cooking reliable

- [x] **Scale the amounts in step text (M).** 20 steps in 10 recipes have amounts in their text that do not follow the
      servings. A step should also be able to use part of an ingredient: Shanghai noodles for 4 say "Heat 1 tbsp oil",
      while the step's Amounts list shows 4 tbsp, the oil for the whole recipe. The right amount is 2.
- [x] **Number the steps, and restore the arrow on "Amounts" (S).** It looks like a heading, because
      `display: flex` on the `summary` removes the arrow.
- [x] **Tick off ingredients and steps (S)**, remembered until cooking is finished.
- [x] **Jump buttons for Ingredients and Method that stay on screen (S).** The method of Shanghai noodles starts about
      two screens down, on a page almost five screens long.
- [x] **Time on every card (S).** Every recipe has one.

## Stage 2: cooking mode

- [x] **One step per screen (M)**: large text, its amounts already open, big Next and Back buttons.
- [x] **Timers in the steps (M)**: several at once, with sound and vibration. Reliable only while the app is open;
      without a server there is no dependable alarm in the background.
- [x] **"Continue cooking" on the home screen (S)** after leaving halfway.

## Stage 3: "what do we eat today?"

- [x] **Favourites, "cooked on" dates and private notes (M)**, saved on the phone, with a backup file.
- [x] **Better "Ingredients I have" (M)**: sort by the fewest missing ("you need 2 more things"). Now a recipe must use
      every chosen ingredient, so choosing more finds less.
- [x] **Smarter search and tags (S)**: author, quick, spicy, vegetarian, soup, noodles. Now "mom", "Aaron", "quick" and
      "spicy" find nothing.
- [x] **Smarter surprise (S)**: show a suggestion with "another one", and skip recent meals.
- [x] **Simple week plan (L)** that fills the shopping list.
- [x] **Calmer home screen (S)**: language, dark mode and kcal behind one settings button.

## Stage 4: shopping and sharing

- [x] **Liquids in ml on the shopping list (S)**: "83 ml", not "5½ tbsp Worcestershire sauce", so the size of the
      bottle is easy to choose. Whole bottles are not worked out, on purpose.
- [x] **Change servings on the shopping list itself (S).**
- [x] **Share a recipe button (S).**

## Content, alongside every stage

Only from the notebooks or the cook's own experience; nothing invented.

- [x] Katsu curry: how to make the cutlets and rice.
- [ ] Katsu curry: how much flour, egg, breadcrumbs and oil the cutlets need.
- [x] Miso garlic butter noodles: no step says to mix the sauce.
- [x] Pierogi: the total amount of water for the dough.
- [x] Shanghai noodles: check the 15 minutes (now 30). The steps have 10 minutes of chilling and about 7 of frying, before any
      chopping.
- [ ] Photos: no recipe has one. Start with the ten dishes cooked most often.
- [ ] Notes: no recipe has any. Add how to tell it is done, how to store it, and swaps.
- [ ] Balance: 13 of the 21 main dishes are from Aaron and Claire. Add more family recipes. There are no salads or
      snacks, and no soups beyond ramen and kimchi jjigae.

## Left out on purpose

Accounts, ratings, comments, AI chat and automatic sync between phones. They need a server or add clutter, and work
against a private, offline app.
