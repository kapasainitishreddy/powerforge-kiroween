import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const want = [['Experiment'], ['Forge Tales', 'tales.html'], ['Forge Lab', 'forge-lab.html'], ['Stitch Proof', 'stitch-proof.html'], ['Chronicle Studio', 'chronicle-studio.html']];
const pages = ['index.html', 'tales.html', 'forge-lab.html', 'stitch-proof.html', 'chronicle-studio.html'];
function nav(file) {
  const html = readFileSync(new URL('../powerforge/' + file, import.meta.url), 'utf8');
  const m = html.match(/<nav[^>]*product-nav[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(m, file + ' has a product nav');
  return [...m[1].matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].map(a => ({ attrs: a[1], label: a[2].trim(), href: (a[1].match(/href="([^"]*)"/) || [])[1] }));
}
for (const file of pages) {
  test(file + ' uses the same five primary labels in the same order', () => {
    assert.deepEqual(nav(file).slice(0, 5).map(l => l.label), want.map(w => w[0]));
  });
  test(file + ' links the other pages by the same file names', () => {
    const links = nav(file).slice(0, 5);
    want.slice(1).forEach((w, i) => assert.equal(links[i + 1].href, w[1]));
  });
}
for (const [file, label] of [['tales.html', 'Forge Tales'], ['forge-lab.html', 'Forge Lab'], ['stitch-proof.html', 'Stitch Proof'], ['chronicle-studio.html', 'Chronicle Studio']]) {
  test(file + ' marks its own link as the current page', () => {
    const cur = nav(file).filter(l => /aria-current="page"/.test(l.attrs));
    assert.equal(cur.length, 1);
    assert.equal(cur[0].label, label);
  });
}
test('the two experiment pages link back to the main page as Experiment', () => {
  for (const f of ['tales.html', 'forge-lab.html', 'stitch-proof.html']) assert.equal(nav(f)[0].href, './');
});
