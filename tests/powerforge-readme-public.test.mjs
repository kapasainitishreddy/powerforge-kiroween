import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root = new URL('../powerforge/', import.meta.url);
const md = readFileSync(new URL('README.md', root), 'utf8');
test('README has no dated progress log or internal status wording', () => {
  assert.ok(!/\b(November|December)\s+\d{1,2}\b/.test(md));
  assert.ok(!/Private working prototype|Unfinished:|Next:|we should|remains to be verified/i.test(md));
});
test('README names no AI vendor or model', () => {
  assert.ok(!/openai|anthropic|claude|gpt|gemini|midjourney/i.test(md));
});
test('README has the sections a visitor needs', () => {
  for (const h of ['## What does it do?', '## Try it', '## Limits', '## Tests', '## Licenses and credits']) assert.ok(md.includes(h), h);
});
test('local files the README points to exist', () => {
  for (const f of ['SQLJS-LICENSE.txt', 'stitch-proof.html', 'forge-lab.html', 'tales.html', 'model.js', 'app.js']) assert.ok(existsSync(new URL(f, root)), f);
});
