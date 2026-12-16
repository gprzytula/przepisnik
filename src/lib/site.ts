// Links must work under /<repo-name>/.
const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

export const homeUrl = base;
export const shoppingUrl = `${base}shopping/`;
export const recipeUrl = (id: string) => `${base}recipe/${id}/`;

const icons = import.meta.glob<string>('../../icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The SVG source of an icon, or undefined for a recipe without one. */
export const iconSvg = (name: string | undefined) =>
  name ? icons[`../../icons/${name}.svg`] : undefined;
