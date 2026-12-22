// Draws the app icon into public/. Run after changing it: node scripts/app-icon.mjs
// When the drawing changes, change the file names too (here, in the manifest and in src/):
// Chrome updates the icon of an installed app only when its address changes.
import sharp from 'sharp';

// A smiling cookbook in a chef's hat, on a 64 x 64 grid.
const art = `<g fill="none" stroke="#3B3340" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M17 22h32a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H17a5 5 0 0 1-5-5V27a5 5 0 0 1 5-5z" fill="#CDB8F0"/>
  <path d="M53 51H17a4 4 0 0 0 0 8h32a4 4 0 0 0 4-4z" fill="#FFF9F3"/>
  <path d="M42 51v11l3.5-3 3.5 3V51z" fill="#FF9FA8"/>
  <path d="M26 35h.01M40 35h.01" stroke-width="5"/>
  <path d="M30 38q1.5 2.5 3 0q1.5 2.5 3 0" stroke-width="2.2"/>
  <path d="M20 40h2.5M43.5 40h2.5" stroke="#FF9FA8" stroke-width="4"/>
  <g transform="translate(32 22) rotate(-6)">
    <path d="M-9 0V-6C-16-7-15-17-7-16-5-22 5-22 7-16 15-17 16-7 9-6V0z" fill="#FFFFFF"/>
    <path d="M-9-1Q0 2 9-1"/>
    <path d="M-3-6v-3M3-6v-3" stroke-width="2"/>
  </g>
</g>`;

// `share` is how much of the icon the drawing fills.
const svg = (size, share, corner) => {
  const scale = (512 * share) / 64;
  const offset = (512 - 64 * scale) / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${corner}" fill="#FFCFD2"/>
    <g transform="translate(${offset} ${offset}) scale(${scale})">${art}</g></svg>`,
  );
};

// Android crops the maskable one to a circle or squircle, so its drawing is smaller.
for (const [file, size, share, corner] of [
  ['icon-book-192.png', 192, 0.8, 110],
  ['icon-book-512.png', 512, 0.8, 110],
  ['icon-book-maskable-512.png', 512, 0.64, 0],
]) {
  await sharp(svg(size, share, corner)).png().toFile(`public/${file}`);
}
