// Draws the app icon into public/. Run after changing it: node scripts/app-icon.mjs
import sharp from 'sharp';

// A smiling noodle bowl with a heart, on a 64 x 64 grid.
const art = `<g fill="none" stroke="#3B3340" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M39 28L52 8M46 28L58 13"/>
  <path d="M14 31q0-10 7-10t7 10q0-12 7-12t7 12" fill="#FFEFB8"/>
  <path d="M7 31h50c0 15-11 25-25 25S7 46 7 31z" fill="#FFF9F3"/>
  <path d="M20 14c-9-5-10-12-5-13 3-.6 5 2 5 3 0-1 2-3.600 5-3 5 1 4 8-5 13z" fill="#FF9FA8"/>
  <path d="M25 41h.01M39 41h.01" stroke-width="5"/>
  <path d="M29 45q3 3 6 0"/>
  <path d="M18 46h3M43 46h3" stroke="#FF9FA8" stroke-width="3.5"/>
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
  ['icon-192.png', 192, 0.8, 110],
  ['icon-512.png', 512, 0.8, 110],
  ['icon-maskable-512.png', 512, 0.64, 0],
]) {
  await sharp(svg(size, share, corner)).png().toFile(`public/${file}`);
}
