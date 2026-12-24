import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The page with a rule for the browser: run only our own files and the inline
 * scripts the build put there (known by their hash), and send nothing elsewhere.
 */
export function withPolicy(html: string): string {
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  );
  const policy = [
    "default-src 'self'",
    ["script-src 'self'", ...new Set(inline)].join(' '),
    // Colours of recipes and steps are written in style attributes.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  const head = /<meta charset="utf-8"\s*\/?>/i;
  if (!head.test(html)) throw new Error('A page has no charset line to put the policy after.');
  return html.replace(head, (tag) => `${tag}<meta http-equiv="Content-Security-Policy" content="${policy}">`);
}

/** Adds the rule to every page of the built site. */
export function writePolicies(dir: string): number {
  const pages = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
  for (const page of pages) {
    const file = join(dir, page);
    writeFileSync(file, withPolicy(readFileSync(file, 'utf8')));
  }
  return pages.length;
}
