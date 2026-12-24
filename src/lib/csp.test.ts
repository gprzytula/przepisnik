import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { withPolicy } from './csp.ts';

const hash = (code: string) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`;

test('allows the inline scripts of the page and no others', () => {
  const page = withPolicy(
    '<head><meta charset="utf-8"><script>a("$&")</script><script type="module">b()</script><script type="module" src="/c.js"></script></head>',
  );
  const scripts = page.match(/script-src ([^;]*)/)![1];
  assert.equal(scripts, `'self' ${hash('a("$&")')} ${hash('b()')}`);
  assert.ok(page.indexOf('Content-Security-Policy') < page.indexOf('<script'));
});

test('a page without a charset line stops the build', () => {
  assert.throws(() => withPolicy('<head></head>'));
});
