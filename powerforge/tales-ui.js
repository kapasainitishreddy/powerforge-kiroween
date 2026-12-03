import {forms, getForm, getFoe, enemyIntent, fusionName} from './model.js';
import {parseTale, startTale, step, replayTale, taleFrames, applyLabReplay, TALE_SCHEMA} from './tales.js';
import {chronicleTale} from './chronicle.js';
import {validateEvidenceEffect,CASE_EFFECT_KEY} from './case-effect.js';
import {inquestFromTaleRecord,bellInquestReceipt} from './bell-inquest.js';
import {$, escapeHtml, download, toast, load, save} from '../shared/common.js';

const KEY = 'kiroween.powerforge.tale.v1';
let tale, record, state;
let caseEffect = null;
try { const raw = localStorage.getItem(CASE_EFFECT_KEY); if (raw) caseEffect = validateEvidenceEffect(JSON.parse(raw)); }
catch { caseEffect = null; try { localStorage.removeItem(CASE_EFFECT_KEY); } catch {} }
const label = {strike: 'Strike', guard: 'Guard', a: 'First power', b: 'Second power', fuse: 'Fuse'};
async function boot() {
  const html = await (await fetch('tales/bell-crypt.html')).text();
  begin(parseTale(html), null);
}
function begin(t, saved) {
  tale = t;
  record = {schema: TALE_SCHEMA, steps: []};
  try { if (saved) { replayTale(t, saved); record = saved; } } catch { toast('Saved tale did not match this story and was discarded.'); }
  state = replayTale(tale, record);
  $('#taleTitle').textContent = tale.title;
  render();
}
function push(input) {
  try { state = step(tale, state, input); record.steps.push(input); } catch (e) { toast(e.message); return; }
  render();
}
function renderInquest(){
 const panel=$('#inquestPanel');
 const inquest=inquestFromTaleRecord(tale,record);
 if(inquest.hidden){panel.hidden=true;return;}
 panel.hidden=false;
 $('#inquestCompare').disabled=!inquest.available;
 $('#inquestReceipt').hidden=true;
 $('#inquestResult').replaceChildren();
 $('#inquestStatus').textContent=inquest.available?'The same first Guard can be heard twice. Compare when ready.':inquest.reason;
}
function render() {
  const p = tale.passages[state.passage], s = state;
  $('#taleHp').textContent = 'Health ' + s.hp;
  $('#taleParty').textContent = 'Party: ' + (s.party.map(id => getForm(id).name).join(', ') || 'none yet');
  $('#taleText').textContent = p.text.replace(/\[\[([^\]]+)\]\]/g, '').trim();
  const ch = $('#taleChoices'); ch.innerHTML = '';
  const fight = $('#taleFight');
  if (s.mode === 'reading') {
    for (const l of p.links) { const b = document.createElement('button'); b.className = 'btn secondary'; b.textContent = l.label; b.addEventListener('click', e => { if (e.detail > 1) return; push({type: 'go', to: l.to}); }); ch.append(b); }
  } else if (s.mode === 'setup') {
    const opts = s.party.map(id => `<option value="${id}">${escapeHtml(getForm(id).symbol + ' ' + getForm(id).name)}</option>`).join('');
    const foe = getFoe(p.battle.foe);
    ch.innerHTML = `<p class="muted">Fight: ${escapeHtml(foe.name)} in the ${p.battle.arena}. ${escapeHtml(foe.brief)} You start at ${s.hp} health.</p><div class="tales-pair"><div class="field"><label for="pa">First soul</label><select id="pa">${opts}</select></div><div class="field"><label for="pb">Second soul</label><select id="pb">${opts}</select></div></div><button class="btn" id="pgo">Begin the fight</button>`;
    $('#pb').selectedIndex = Math.min(1, s.party.length - 1);
    $('#pgo').addEventListener('click', e => { if (e.detail > 1) return; const evidence = $('#useCaseEvidence')?.checked ? caseEffect : null; push({type: 'pair', a: $('#pa').value, b: $('#pb').value, ...(evidence ? {evidence} : {})}); });
    if (p.battle.foe === 'warden' && p.battle.arena === 'crypt') {
      ch.insertAdjacentHTML('beforeend', caseEffect
        ? `<label class="case-evidence-toggle"><input type="checkbox" id="useCaseEvidence" checked> Apply the Thirteenth Bell conclusion (${escapeHtml(caseEffect.evidenceIds.join(', '))}): ${escapeHtml(caseEffect.mechanic)}</label>`
        : '<p class="muted">The Thirteenth Bell’s second conclusion can ward this encounter. <a href="case.html">Solve the case</a> to unlock the validated first-Guard ward.</p>');
    }
    ch.insertAdjacentHTML('beforeend', '<div class="field"><label for="labReplay">Or use a replay found in the Forge Lab (SQL results, Download replay)</label><input type="file" id="labReplay" accept=".json,application/json"></div>');
    $('#labReplay').addEventListener('change', async ev => {
      try {
        const f = ev.target.files[0]; if (!f) return; if (f.size > 200000) throw new Error('Replay is too large.');
        const out = applyLabReplay(tale, state, JSON.parse(await f.text()));
        state = out.state; record.steps.push(...out.steps); render();
        toast(out.note || 'Lab replay applied: the story ran it through its own rules.');
      } catch (err) { toast('Lab replay rejected: ' + err.message); } finally { ev.target.value = ''; }
    });
  } else if (s.mode === 'ended') {
    ch.innerHTML = '<p class="muted">The tale has ended. Export it, or restart and choose differently.</p>';
  }
  fight.hidden = s.mode !== 'fighting';
  if (s.mode === 'fighting') renderFight();
  const proof = s.fights.map(f => `${getFoe(f.foe).short}: ${f.result}, ${f.hp} health left`).join(' · ');
  $('#taleProof').textContent = record.steps.length + ' steps replay-verified through the story graph and the combat rules.' + (proof ? ' ' + proof + '.' : '');
  $('#talePath').innerHTML = s.visited.map(n => `<li>${escapeHtml(n)}</li>`).join('');
  renderInquest();
  save(KEY, {title: tale.title, record});
}
function renderFight() {
  const b = state.battle, a = getForm(b.formA), c = getForm(b.formB), foe = getFoe(b.foe);
  $('#fightTitle').textContent = fusionName(b.formA, b.formB) + ' vs ' + foe.name;
  $('#fHp').textContent = `${b.hp} / ${b.maxHp}`; $('#fHpBar').style.width = (100 * b.hp / b.maxHp) + '%';
  $('#fMana').textContent = `${b.mana} / ${b.maxMana}`; $('#fManaBar').style.width = (100 * b.mana / b.maxMana) + '%';
  $('#fFoe').textContent = foe.short; $('#fFoeHp').textContent = `${b.enemyHp} / ${b.enemyMax}`; $('#fFoeBar').style.width = (100 * b.enemyHp / b.enemyMax) + '%';
  const i = enemyIntent(b); $('#fIntent').textContent = `Next: ${i.label} · ${i.damage} damage`; $('#fShield').textContent = 'Shield ' + b.shield;
  $('#fEvidence').textContent = b.evidence ? `Case ward (${b.evidence.evidenceIds.join(', ')}): first Guard +${b.evidence.shieldBonus} shield — ${b.evidenceWardUsed ? 'used' : 'ready'}.` : 'No case evidence applied to this fight.';
  const cost = {a: a.cost, b: c.cost, fuse: 31};
  const names = {strike: 'Strike (free)', guard: 'Guard (+energy)', a: `${a.symbol} ${a.title} (${a.cost})`, b: `${c.symbol} ${c.title} (${c.cost})`, fuse: `Fuse (31)`};
  $('#fActions').innerHTML = ['strike', 'guard', 'a', 'b', 'fuse'].map(x => `<button class="btn secondary" data-act="${x}" ${cost[x] && b.mana < cost[x] ? 'disabled' : ''}>${escapeHtml(names[x])}</button>`).join('');
  $('#fActions').querySelectorAll('[data-act]').forEach(x => x.addEventListener('click', e => { if (e.detail > 1) return; push({type: 'act', action: x.dataset.act}); }));
  $('#fLog').innerHTML = b.logs.map(m => `<li>${escapeHtml(m)}</li>`).join('');
}
$('#taleReset').addEventListener('click', () => { record = {schema: TALE_SCHEMA, steps: []}; state = startTale(tale); render(); });
$('#taleUndo').addEventListener('click', () => {
  if (!record.steps.length) return toast('Nothing to undo.');
  record.steps.pop(); try { state = replayTale(tale, record); } catch { record.steps = []; state = startTale(tale); } render();
});
$('#taleExport').addEventListener('click', () => download('powerforge-tale.json', {...record, title: tale.title}));
$('#taleImport').addEventListener('change', async e => {
  try { const f = e.target.files[0]; if (!f) return; if (f.size > 200000) throw new Error('Record is too large.'); const r = JSON.parse(await f.text()); state = replayTale(tale, r); record = {schema: TALE_SCHEMA, steps: r.steps}; render(); toast('Tale verified by replaying the story and the fights.'); }
  catch (err) { toast('Record rejected: ' + err.message); } finally { e.target.value = ''; }
});
$('#taleFile').addEventListener('change', async e => {
  try { const f = e.target.files[0]; if (!f) return; const t = parseTale(await f.text()); begin(t, null); toast('Tale loaded as plain text.' + (t.warnings.length ? ' ' + t.warnings.length + ' unknown macros ignored.' : '')); }
  catch (err) { toast('Tale rejected: ' + err.message); } finally { e.target.value = ''; }
});
$('#taleComic').addEventListener('click', () => {
  const {frames} = taleFrames(tale, record);
  const body = frames.map(f => `<section class="${f.kind}"><h2>${escapeHtml(f.title)}</h2><p>${escapeHtml(f.text.replace(/\[\[([^\]]+)\]\]/g, '').trim())}</p></section>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(tale.title)}: a PowerForge tale</title><style>body{font-family:system-ui;background:#0d0b16;color:#f4edf1;margin:0}main{max-width:650px;margin:auto;padding:24px}section{border:1px solid #7f769a;margin:10px 0;padding:18px;border-radius:12px}section.battle{border-color:#c98a4b}h2{margin:0 0 8px;font-size:1rem}p{white-space:pre-wrap;line-height:1.6;margin:0}</style></head><body><main><small>POWERFORGE FORGE TALES</small><h1>${escapeHtml(tale.title)}</h1>${body}</main></body></html>`;
  download('powerforge-tale-comic.html', html, 'text/html'); toast('Tale exported as a comic strip.');
});
$('#taleChronicle').addEventListener('click', () => {
  try { const project = chronicleTale(tale, record); download('powerforge-tale-chronicle.json', project); toast('Verified tale chronicle exported with exact evidence and turn citations.'); }
  catch (err) { toast('Chronicle export failed: ' + err.message); }
});

$('#inquestCompare').addEventListener('click', () => {
  const inquest=inquestFromTaleRecord(tale,record);
  if(!inquest.available){
    $('#inquestStatus').textContent=inquest.reason;
    $('#inquestReceipt').hidden=true;
    $('#inquestResult').replaceChildren();
    return;
  }
  const loadout=`${getForm(inquest.config.formA).name} × ${getForm(inquest.config.formB).name}`;
  const rows=[
    {label:'With validated conclusion',grant:inquest.wardGrant,...inquest.withEvidence},
    {label:'Without conclusion',grant:0,...inquest.withoutEvidence}
  ];
  $('#inquestResult').innerHTML=`<div class="inquest-delta"><div><span>Ward grant</span><strong>+${inquest.wardGrant} shield</strong></div><div><span>Post-strike shield</span><strong>${inquest.withEvidence.shield} vs ${inquest.withoutEvidence.shield}</strong></div><div><span>Post-strike health</span><strong>${inquest.withEvidence.hp} vs ${inquest.withoutEvidence.hp}</strong></div></div>
   <div class="lab-table-wrap inquest-table-wrap" role="region" aria-label="Paired testimony details" tabindex="0"><table class="inquest-table"><caption>Same ${escapeHtml(loadout)} in ${escapeHtml(inquest.config.arena)} against ${escapeHtml(getFoe(inquest.config.foe).name)}; actions ${inquest.actions.map(escapeHtml).join(', ')} through turn ${inquest.turn}.</caption><thead><tr><th scope="col">Testimony</th><th scope="col">Ward grant</th><th scope="col">Post-strike shield</th><th scope="col">Post-strike health</th><th scope="col">Energy</th><th scope="col">Foe health</th><th scope="col">Outcome</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${r.label}</th><td>${r.grant?'+'+r.grant+' shield':'none'}</td><td>${r.shield}</td><td>${r.hp} / ${r.maxHp}</td><td>${r.mana}</td><td>${r.enemyHp} / ${r.enemyMax}</td><td>${escapeHtml(r.status)}</td></tr>`).join('')}</tbody></table></div>
   <p>Post-strike difference: shield ${inquest.delta.shield>=0?'+':''}${inquest.delta.shield}, health ${inquest.delta.hp>=0?'+':''}${inquest.delta.hp}. The +${inquest.wardGrant} is the ward grant before the strike; it is not the post-strike shield.</p>
   <p class="muted">Evidence ${inquest.evidenceIds.join(', ')} · affected turn ${inquest.turn} · action ${inquest.guardIndex+1} of the paired prefix.</p>`;
  $('#inquestReceipt').hidden=false;
  $('#inquestStatus').textContent='Paired replay verified: identical loadout and actions, two testimonies.';
});

$('#inquestReceipt').addEventListener('click', () => {
  try {
    const inquest=inquestFromTaleRecord(tale,record);
    const receipt=bellInquestReceipt(inquest);
    download('powerforge-bell-inquest.json',receipt);
    toast('Comparison receipt exported with both replay inputs, outcomes and evidence.');
  } catch (err) { toast('Receipt unavailable: '+err.message); }
});
const saved = (() => { try { return load(KEY, null); } catch { return null; } })();
boot().then(() => { if (saved && saved.title === tale.title && saved.record) begin(tale, saved.record); }).catch(err => toast('Could not load the tale: ' + err.message));
