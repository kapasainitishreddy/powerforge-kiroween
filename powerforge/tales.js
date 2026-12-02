import {createBattle, act, forms, foes, getForm, fusionName, replayBattle, RULES_VERSION} from './model.js';
import {validateEvidenceEffect} from './case-effect.js';

/** Forge Tales: a Twine 1 story graph (legacy hypertext) and the deterministic
 * battle rules each decide part of what happens next.
 *   story -> combat: <<grant form>> sets which souls you may pair; a battle
 *     passage names the foe and arena; health carries from fight to fight.
 *   combat -> story: the battle result chooses the next passage, and the
 *     health you finish with can open a different route.
 * Neither side simulates the other. Story state comes only from the story
 * graph, combat state only from the rules in model.js. A tale record is a flat
 * list of inputs that replayTale re-runs through both; anything the story graph
 * or the rules would not allow is rejected.
 * Macros are read as inert text, never executed. */

export const TALE_SCHEMA = 'powerforge-tale-v1';
export const MAX_PASSAGES = 60;
export const MAX_STEPS = 1500;
const HP_MAX = 108, LOSS_HP = 40, ARENAS = ['graveyard', 'storm', 'crypt'], ACTIONS = ['strike', 'guard', 'a', 'b', 'fuse'];

const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/\\([nst])/g, (_, c) => ({n: '\n', s: '\\', t: '\t'})[c]);

/** Read Twine 1 output as text. No DOM and no script execution. */
export function parseTwine1Store(html) {
  if (typeof html !== 'string' || html.length > 2_000_000) throw new Error('Use a Twine 1 HTML file under 2 MB.');
  if (!/id=["']storeArea["']|id=["']store-area["']/.test(html)) throw new Error('No Twine 1 storeArea found.');
  const out = [];
  for (const m of html.matchAll(/<div\s+([^>]*?\btiddler="[^"]*"[^>]*)>([\s\S]*?)<\/div>/g)) {
    const name = /\btiddler="([^"]*)"/.exec(m[1])[1];
    const tags = (/\btags="([^"]*)"/.exec(m[1]) || [])[1] || '';
    out.push({name: decode(name), tags, text: decode(m[2])});
  }
  return out;
}

const kv = s => Object.fromEntries([...s.matchAll(/(\w+)=([^\s>]+)/g)].map(m => [m[1], m[2]]));

export function parseTale(source) {
  const records = typeof source === 'string' ? parseTwine1Store(source) : source;
  const warnings = [];
  const skip = new Set(['StoryTitle', 'StoryAuthor', 'StorySubtitle', 'StorySettings', 'StoryMenu', 'StoryInit']);
  const passages = {};
  let title = 'Untitled tale';
  for (const r of records) {
    if (r.name === 'StoryTitle') { title = r.text.trim() || title; continue; }
    if (skip.has(r.name) || /(^|\s)(script|stylesheet|Twine\.private|Twine\.image)(\s|$)/i.test(r.tags || '')) continue;
    if (passages[r.name]) throw new Error('Duplicate passage: ' + r.name);
    const p = {name: r.name, grants: [], rests: 0, routes: [], battle: null, links: []};
    p.text = r.text.replace(/<<\s*(\w+)([^>]*)>>/g, (all, cmd, rest) => {
      const args = rest.trim();
      if (cmd === 'grant') { if (!getForm(args)) throw new Error(`${r.name}: unknown creature "${args}"`); p.grants.push(args); }
      else if (cmd === 'rest') { const n = Number(args); if (!Number.isInteger(n) || n < 1 || n > HP_MAX) throw new Error(`${r.name}: rest needs 1-${HP_MAX}`); p.rests += n; }
      else if (cmd === 'battle') {
        const a = kv(args);
        if (!foes[a.foe]) throw new Error(`${r.name}: unknown foe "${a.foe}"`);
        if (!ARENAS.includes(a.arena)) throw new Error(`${r.name}: unknown arena "${a.arena}"`);
        if (!a.win || !a.lose) throw new Error(`${r.name}: battle needs win= and lose=`);
        if (p.battle) throw new Error(`${r.name}: one battle per passage`);
        p.battle = {foe: a.foe, arena: a.arena, win: a.win, lose: a.lose};
      } else if (cmd === 'route') {
        const m = /^hp\s+(\d+)\s+(\S+)$/.exec(args);
        if (!m || Number(m[1]) < 1 || Number(m[1]) > HP_MAX) throw new Error(`${r.name}: route is "<<route hp N Passage>>"`);
        p.routes.push({minHp: Number(m[1]), to: m[2]});
      } else warnings.push(`${r.name}: macro "${cmd}" ignored`);
      return '';
    }).trim();
    if (p.routes.length && !p.battle) throw new Error(`${r.name}: route needs a battle in the same passage`);
    for (const m of p.text.matchAll(/\[\[([^\]]+)\]\]/g)) {
      const raw = m[1], parts = raw.includes('->') ? raw.split('->') : raw.includes('|') ? raw.split('|') : [raw, raw];
      p.links.push({label: parts[0].trim(), to: parts[parts.length - 1].trim()});
    }
    if (p.battle && p.links.length) throw new Error(`${r.name}: a battle passage routes by result, not by links`);
    passages[r.name] = p;
  }
  if (Object.keys(passages).length > MAX_PASSAGES) throw new Error(`Tales are limited to ${MAX_PASSAGES} passages.`);
  if (!passages.Start) throw new Error('A tale needs a Start passage.');
  const exists = n => Object.prototype.hasOwnProperty.call(passages, n);
  for (const p of Object.values(passages)) {
    const targets = [...p.links.map(l => l.to), ...(p.battle ? [p.battle.win, p.battle.lose] : []), ...p.routes.map(r => r.to)];
    for (const t of targets) if (!exists(t)) throw new Error(`${p.name}: leads to missing passage "${t}"`);
    p.routes.sort((x, y) => y.minHp - x.minHp);
  }
  return {schema: TALE_SCHEMA, title, passages, warnings};
}

const enter = (tale, s, name) => {
  const p = tale.passages[name];
  s.passage = name;
  for (const g of p.grants) if (!s.party.includes(g)) s.party.push(g);
  if (p.rests) s.hp = Math.min(HP_MAX, s.hp + p.rests);
  s.visited.push(name);
  s.mode = p.battle ? 'setup' : p.links.length ? 'reading' : 'ended';
  s.battle = null;
};

export function startTale(tale) {
  const s = {passage: null, party: [], hp: HP_MAX, mode: 'reading', battle: null, visited: [], fights: []};
  enter(tale, s, 'Start');
  return s;
}

/** One input -> next state. Throws on anything the story or the rules disallow. */
export function step(tale, state, input) {
  const s = JSON.parse(JSON.stringify(state)), p = tale.passages[s.passage];
  delete s.lastBattle;
  if (input.type === 'go') {
    if (s.mode !== 'reading' || !p.links.some(l => l.to === input.to)) throw new Error('That passage is not reachable from here.');
    enter(tale, s, input.to);
  } else if (input.type === 'pair') {
    if (s.mode !== 'setup') throw new Error('No battle is waiting.');
    for (const f of [input.a, input.b]) if (!s.party.includes(f)) throw new Error(`${f} has not joined your party in this tale.`);
    const evidence = input.evidence == null ? null : validateEvidenceEffect(input.evidence);
    if (evidence && (p.battle.foe !== 'warden' || p.battle.arena !== 'crypt')) throw new Error('The cut-rope conclusion only applies to the Mirror Warden encounter in the crypt.');
    const b = createBattle(input.a, input.b, p.battle.arena, p.battle.foe, RULES_VERSION, null, 'ashen', evidence);
    b.hp = s.hp;
    b.logs = [`${fusionName(input.a, input.b)} enters the ${p.battle.arena}. ${b.logs[0]}${evidence ? ` Case evidence ${evidence.evidenceIds.join(', ')}: ${evidence.conclusion}` : ''}`];
    s.battle = b; s.mode = 'fighting';
  } else if (input.type === 'act') {
    if (s.mode !== 'fighting' || !ACTIONS.includes(input.action)) throw new Error('No fight is in progress.');
    const next = act(s.battle, input.action);
    if (next.turn === s.battle.turn && next.status === 'fighting') throw new Error('That action is not affordable.');
    s.battle = next;
    if (next.status !== 'fighting') {
      const won = next.status === 'won';
      s.fights.push({passage: s.passage, foe: p.battle.foe, result: next.status, hp: next.hp, turns: next.turn - 1, evidence: next.evidence ? {id: next.evidence.id, evidenceIds: [...next.evidence.evidenceIds], shieldBonus: next.evidence.shieldBonus, wardUsed: next.evidenceWardUsed} : null});
      s.hp = won ? Math.max(1, next.hp) : LOSS_HP;
      const route = won ? p.routes.find(r => s.hp >= r.minHp) : null;
      const target = route ? route.to : won ? p.battle.win : p.battle.lose;
      const finished = next;
      enter(tale, s, target);
      s.lastBattle = {status: finished.status, hp: finished.hp, logs: finished.logs.slice(0, 6), evidence: finished.evidence ? {id: finished.evidence.id, evidenceIds: [...finished.evidence.evidenceIds], shieldBonus: finished.evidence.shieldBonus, wardUsed: finished.evidenceWardUsed} : null};
    }
  } else throw new Error('Unknown step.');
  return s;
}

export function replayTale(tale, record) {
  if (!record || record.schema !== TALE_SCHEMA || !Array.isArray(record.steps) || record.steps.length > MAX_STEPS) throw new Error('Invalid or unsupported tale record.');
  let s = startTale(tale);
  for (const input of record.steps) s = step(tale, s, input);
  return s;
}

/** Plain frames for the exported strip: story passages and battle outcomes in order. */
export function taleFrames(tale, record) {
  let s = startTale(tale);
  const frames = [{kind: 'story', title: s.passage, text: tale.passages[s.passage].text}];
  for (const input of record.steps) {
    const before = s.passage;
    s = step(tale, s, input);
    if (s.passage !== before) {
      if (s.lastBattle && tale.passages[before].battle) frames.push({kind: 'battle', title: `${tale.passages[before].battle.foe} fight`, text: `${s.lastBattle.status === 'won' ? 'Won' : 'Lost'} at ${s.lastBattle.hp} health. ${s.lastBattle.logs[0]}`});
      frames.push({kind: 'story', title: s.passage, text: tale.passages[s.passage].text});
      delete s.lastBattle;
    }
  }
  return {frames, state: s};
}

/** Fusion seam: a replay found by a Forge Lab SQL query becomes this tale's fight.
 *  The replay is only a plan. Every action goes through step(), so the story's own rules,
 *  health and party checks decide the outcome and the result lands in the normal tale record.
 *  Returns {steps, state, note}. Throws if the replay is invalid or does not fit this fight. */
export function applyLabReplay(tale, state, replay) {
  if (!replay || !replay.config) throw new Error('Invalid or unsupported replay.');
  const p = tale.passages[state.passage];
  if (state.mode !== 'setup' || !p.battle) throw new Error('This passage has no fight waiting.');
  const cfg = replay.config;
  if (replay.rules !== undefined && replay.rules !== RULES_VERSION) throw new Error('This replay was made under other combat rules.');
  if (cfg.arena !== p.battle.arena || (cfg.foe || 'colossus') !== p.battle.foe) throw new Error(`This replay is for another fight (${cfg.foe || 'colossus'} in the ${cfg.arena}); this one is ${p.battle.foe} in the ${p.battle.arena}.`);
  replayBattle(replay); // strict validation by the combat rules, after the fight matches
  const steps = [{type: 'pair', a: cfg.formA, b: cfg.formB}];
  let s = step(tale, state, steps[0]), note = '';
  for (const action of replay.actions) {
    if (s.mode !== 'fighting') break;
    try { s = step(tale, s, {type: 'act', action}); steps.push({type: 'act', action}); }
    catch (e) { note = `The lab line stopped at move ${steps.length}: ${e.message} Finish the fight yourself.`; break; }
  }
  return {steps, state: s, note};
}
