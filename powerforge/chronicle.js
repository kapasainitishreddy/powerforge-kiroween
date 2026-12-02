import {createBattle,act,replayBattle,replayExpedition,carryAfter,fusionName,getForm,getFoe,getDifficulty} from './model.js';
import {validateProject} from '../panelmancer/rebirth/model.js';
import {startTale,step,replayTale} from './tales.js';
/** Cross-system contract: a replay-verified PowerForge battle becomes a
 * Panelmancer Rebirth preservation project (panelmancer-rebirth-v1).
 * Each turn's rule-engine log lines are the quotable source blocks; panels are
 * extractive quotations linked to exact character offsets. Neither system
 * simulates the other: combat truth comes only from replaying actions, and
 * publication truth comes only from Rebirth's own validation. */

const MAX_PANELS = 12;

export function excerpt(text) {
  if (text.length <= 440) return text;
  const stop = text.lastIndexOf(' ', 440);
  return text.slice(0, stop > 250 ? stop : 440);
}

/** Replay the record action by action, capturing each turn's new log lines. */
export function chronicleTurns(record) {
  if (!record || record.schema !== 'powerforge-replay-v1' || !record.config || !Array.isArray(record.actions) || ![undefined, 1, 2, 3].includes(record.rules) || record.actions.length > 500) throw new Error('Invalid or unsupported battle replay.');
  const state = createBattle(record.config.formA, record.config.formB, record.config.arena, record.config.foe || 'colossus', record.rules ?? 1);
  return captureTurns(state, record.actions);
}

/** Shared turn capture: every quotation comes from the rule engine's own log lines. */
export function captureTurns(state, actions) {
  const opening = state.logs[0];
  const turns = [{ turn: 0, lines: [opening] }];
  for (const action of actions) {
    if (!['strike', 'guard', 'a', 'b', 'fuse'].includes(action) || state.status !== 'fighting') throw new Error('Invalid action in replay.');
    const previous = state.logs;
    const next = act(state, action);
    if (next.turn === state.turn && next.status === 'fighting') throw new Error('Replay attempts an unaffordable action.');
    // New entries were unshifted ahead of the previous head line.
    const head = next.logs.indexOf(previous[0]);
    const added = (head < 0 ? next.logs : next.logs.slice(0, head)).reverse();
    turns.push({ turn: state.turn, lines: added.length ? added : [`T${state.turn}: The turn passes without a recordable event.`] });
    state = next;
  }
  return { turns, final: state };
}

export function panelTitle(turn, foeShort = 'Colossus') {
  if (turn.turn === 0) return 'the awakening';
  const text = turn.lines.join(' ');
  if (/Victory/.test(text)) return `Turn ${turn.turn}: the ${foeShort} is sealed`;
  if (/Defeat/.test(text)) return `Turn ${turn.turn}: the creation falls`;
  if (/layered ward/.test(text)) return `Turn ${turn.turn}: the fusion`;
  if (/dies in your place/.test(text)) return `Turn ${turn.turn}: the guardian's price`;
  return `Turn ${turn.turn}: the encounter`;
}

export function chronicleProject(record, { maxPanels = MAX_PANELS } = {}) {
  const { turns, final } = chronicleTurns(record);
  const name = fusionName(record.config.formA, record.config.formB);
  const foeShort = getFoe(record.config.foe || 'colossus').short;
  const blocks = turns.map((t, i) => ({ id: 'b' + (i + 1), page: null, text: t.lines.join('\n') }));
  // Key beats: the opening, every fusion turn, any death-save, and the final turn.
  const key = new Set([0, turns.length - 1]);
  turns.forEach((t, i) => { const text = t.lines.join(' '); if (/layered ward|dies in your place/.test(text)) key.add(i); });
  // The opening and the decisive final turn are never dropped to the cap.
  const ordered = [...key].sort((a, b) => a - b);
  const picked = ordered.length > maxPanels ? [ordered[0], ...ordered.slice(1, -1).slice(0, Math.max(0, maxPanels - 2)), ordered[ordered.length - 1]] : ordered;
  const panels = picked.map((turnIndex, i) => {
    const block = blocks[turnIndex];
    const quote = excerpt(block.text);
    return {
      id: 'p' + (i + 1),
      title: panelTitle(turns[turnIndex], foeShort),
      caption: quote,
      captionKind: 'quotation',
      note: 'Recorded by the deterministic PowerForge engine and replay-verified. Not generated narration.',
      image: '',
      artCredit: 'Original schematic template, not a factual reconstruction',
      reviewed: false,
      evidence: { blockId: block.id, start: 0, end: quote.length, quote }
    };
  });
  const arena = record.config.arena;
  const outcome = final.status === 'won' ? 'Victory' : final.status === 'lost' ? 'Defeat' : 'Unresolved';
  const project = {
    schema: 'panelmancer-rebirth-v1',
    mode: 'archive', theme: 'parchment', layout: 'webtoon', rights: 'owned',
    source: {
      title: `${name} vs the ${getFoe(record.config.foe || 'colossus').name}`,
      author: `PowerForge deterministic replay (${getForm(record.config.formA).name} × ${getForm(record.config.formB).name}, ${arena})`,
      url: '',
      note: `${outcome} in ${record.actions.length} verified actions. Every panel quotes the rule engine's own turn log; replaying the exported action list in PowerForge reproduces this exact battle. No AI narration was invented.`,
      blocks
    },
    panels
  };
  // Prove contract compliance at creation time, not at publish time.
  return validateProject(project);
}


/** Every recorded line of the battle in true chronological order, rebuilt from the verified action list.
 * The live log keeps only the newest 28 lines, so long battles must be rebuilt from the replay. */
export function comicFrames(record) {
  const {turns} = chronicleTurns(record);
  const frames = [];
  turns.forEach(t => t.lines.forEach(text => frames.push({n: frames.length + 1, turn: t.turn, text})));
  return frames;
}

/** A replay-verified expedition (powerforge-expedition-v1) becomes one Rebirth project:
 * per-encounter quotations from each leg's replayed log, plus a deterministic run header
 * (tier, route, carry-over choices, result) that intermission and outcome panels quote.
 * The header text is computed from the verified replay state, never authored by hand. */
export function chronicleExpedition(record, { maxPanelsPerLeg = 5 } = {}) {
  const result = replayExpedition(record);
  const name = fusionName(record.config.formA, record.config.formB);
  const difficulty = getDifficulty(record.config.difficulty);
  // Segment the flat action list exactly the way replayExpedition does.
  const legs = []; const markers = []; let i = 0;
  for (let leg = 0; leg < record.plan.length; leg++) {
    const acts = [];
    while (i < record.actions.length && !String(record.actions[i]).startsWith('@')) acts.push(record.actions[i++]);
    legs.push(acts);
    if (i < record.actions.length && String(record.actions[i]).startsWith('@')) markers.push(record.actions[i++]);
    if (result.status !== 'won' && result.stage === leg) break;
  }
  // Header block: deterministic run facts, one quotable line each.
  const route = record.plan.map(leg => `${getFoe(leg.foe).name} (${leg.arena})`).join(', ');
  const headerLines = [`${name} takes the ${difficulty.label}. The road: ${route}.`];
  let carry = null;
  markers.forEach((marker, index) => {
    carry = carryAfter(result.battles[index], marker);
    headerLines.push(marker === '@rest'
      ? `After encounter ${index + 1}, the ember is bound: full health, 84 energy.`
      : `After encounter ${index + 1}, the traveller presses on with ${carry.hp} health, ${carry.mana} energy and 20 shield.`);
  });
  const resultLine = result.status === 'won' ? 'The road is sealed. Three encounters, one survivor.'
    : result.status === 'lost' ? `The road ends at encounter ${result.stage + 1}. The creation falls.`
    : `The road is unfinished. The record stands at encounter ${result.stage + 1}.`;
  headerLines.push(resultLine);
  const blocks = [];
  const addBlock = text => { const id = 'b' + (blocks.length + 1); blocks.push({ id, page: null, text }); return id; };
  const headerId = addBlock(headerLines.join('\n'));
  const headerQuote = line => { const start = blocks[0].text.indexOf(line); return { blockId: headerId, start, end: start + line.length, quote: line }; };

  const panels = [];
  const addPanel = (title, evidence, note) => panels.push({
    id: 'p' + (panels.length + 1), title, caption: evidence.quote, captionKind: 'quotation',
    note, image: '', artCredit: 'Original schematic template, not a factual reconstruction',
    reviewed: false, evidence
  });
  addPanel(`The expedition: ${difficulty.label}`, headerQuote(headerLines[0]),
    'Tier and route recorded by the deterministic engine and replay-verified. Not generated narration.');

  carry = null;
  for (let leg = 0; leg < legs.length; leg++) {
    const acts = legs[leg];
    const legPlan = record.plan[leg];
    const battle = createBattle(record.config.formA, record.config.formB, legPlan.arena, legPlan.foe, record.rules ?? 2, carry, record.config.difficulty);
    if (carry) battle.logs[0] += ` You carry ${battle.hp} health, ${battle.mana} energy${battle.shield ? ` and ${battle.shield} shield` : ''} from the road.`;
    const { turns, final } = captureTurns(battle, acts);
    const foeName = getFoe(legPlan.foe).name;
    const legBlocks = turns.map(t => { const text = t.lines.join('\n'); return { id: addBlock(text), page: null, text }; });
    const key = new Set([0, turns.length - 1]);
    turns.forEach((t, k) => { const text = t.lines.join(' '); if (/layered ward|dies in your place/.test(text)) key.add(k); });
    // The opening and the decisive final turn are never dropped to the cap.
    const ordered = [...key].sort((x, y) => x - y);
    const picked = ordered.length > maxPanelsPerLeg ? [ordered[0], ...ordered.slice(1, -1).slice(0, Math.max(0, maxPanelsPerLeg - 2)), ordered[ordered.length - 1]] : ordered;
    for (const turnIndex of picked) {
      const quote = excerpt(legBlocks[turnIndex].text);
      addPanel(`${foeName} - ${panelTitle(turns[turnIndex], getFoe(legPlan.foe).short)}`,
        { blockId: legBlocks[turnIndex].id, start: 0, end: quote.length, quote },
        'Recorded by the deterministic PowerForge engine and replay-verified. Not generated narration.');
    }
    if (markers[leg]) addPanel(`The road between encounters ${leg + 1} and ${leg + 2}`, headerQuote(headerLines[1 + leg]),
      'Carry-over state computed by the expedition rules from the verified replay.');
    if (final.status !== 'won' || !markers[leg]) break;
    carry = carryAfter(final, markers[leg]);
  }
  addPanel(result.status === 'won' ? 'The road is sealed' : result.status === 'lost' ? 'The creation falls' : 'The road so far',
    headerQuote(resultLine), 'Expedition outcome recomputed from the verified action list.');

  const project = {
    schema: 'panelmancer-rebirth-v1',
    mode: 'archive', theme: 'parchment', layout: 'webtoon', rights: 'owned',
    source: {
      title: `${name} on the Ashbound Road (${difficulty.label})`,
      author: `PowerForge deterministic expedition replay (${getForm(record.config.formA).name} x ${getForm(record.config.formB).name}, ${difficulty.label})`,
      url: '',
      note: `${result.status === 'won' ? 'Sealed' : result.status === 'lost' ? 'Fell' : 'Unfinished'} in ${record.actions.length} verified actions across ${result.battles.length} encounter(s). Every panel quotes the rule engine's own logs or the run header computed from the verified replay; replaying the exported action list in PowerForge reproduces this exact expedition. No AI narration was invented.`,
      blocks
    },
    panels
  };
  // Prove contract compliance at creation time, not at publish time.
  return validateProject(project);
}

/** A replay-verified Forge Tale becomes a Panelmancer chronicle. Case-evidence
 * citations are the exact rows from The Thirteenth Bell; fight panels quote the
 * rule-engine log for the exact turn, including the first-Guard ward. */
export function chronicleTale(tale, record) {
  const verified = replayTale(tale, record);
  let s = startTale(tale);
  const blocks = [];
  const panels = [];
  const addBlock = text => { const id = 'b' + (blocks.length + 1); blocks.push({ id, page: null, text }); return id; };
  const addPanel = (title, blockId, start, end, note) => {
    const block = blocks.find(b => b.id === blockId);
    const quote = block.text.slice(start, end);
    panels.push({ id: 'p' + (panels.length + 1), title, caption: quote, captionKind: 'quotation', note, image: '', artCredit: 'Original schematic template, not a factual reconstruction', reviewed: false, evidence: { blockId, start, end, quote } });
  };
  let fight = null, fightCount = 0;
  const wardTurns = [];
  for (const input of record.steps) {
    const before = s;
    s = step(tale, s, input);
    if (input.type === 'pair') {
      fightCount++;
      const b = s.battle;
      if (b.evidence) {
        const text = b.evidence.evidence.map(e => `${e.id} · ${e.witness} · ${e.place} · ${e.hour}:00 · ${e.claim}`).join('\n');
        const blockId = addBlock(text);
        addPanel(`Case evidence for encounter ${fightCount}: ${b.evidence.title}`, blockId, 0, text.length,
          `Validated from the local SQLite case file (${b.evidence.evidenceIds.join(', ')}). ${b.evidence.mechanic}`);
      }
      const opening = b.logs[0];
      const openingId = addBlock(opening);
      addPanel(`Encounter ${fightCount}: ${getFoe(b.foe).name} — opening`, openingId, 0, opening.length,
        `Replay-verified opening${b.evidence ? ' with case evidence ' + b.evidence.evidenceIds.join(', ') : ''}.`);
      fight = { index: fightCount, foe: b.foe, arena: b.arena, wardTurn: null, evidenceIds: b.evidence ? [...b.evidence.evidenceIds] : [] };
    } else if (input.type === 'act' && fight) {
      const afterLogs = s.mode === 'fighting' ? s.battle.logs : s.lastBattle.logs;
      const previous = before.battle.logs;
      const head = afterLogs.indexOf(previous[0]);
      const added = (head < 0 ? afterLogs : afterLogs.slice(0, head)).reverse();
      const text = added.length ? added.join('\n') : `T${before.battle.turn}: The turn passes without a recordable event.`;
      const blockId = addBlock(text);
      const ward = /cut-rope timing adds/.test(text);
      if (ward) { fight.wardTurn = before.battle.turn; wardTurns.push({ fight: fight.index, turn: fight.wardTurn }); }
      if (ward || s.mode !== 'fighting') {
        const title = s.mode !== 'fighting'
          ? `Encounter ${fight.index}: ${getFoe(fight.foe).name} — ${s.lastBattle.status === 'won' ? 'victory' : 'defeat'} at ${s.lastBattle.hp} health`
          : `Encounter ${fight.index}: turn ${before.battle.turn} — the cut-rope guard`;
        addPanel(title, blockId, 0, text.length,
          `Exact ${ward ? 'case-evidence ' : ''}turn ${before.battle.turn} from the verified tale replay${fight.evidenceIds.length ? ' · ' + fight.evidenceIds.join(', ') : ''}.`);
      }
    }
  }
  const resultLine = verified.fights.length
    ? `Verified fights: ${verified.fights.map(f => `${getFoe(f.foe).short} ${f.result} at ${f.hp} health${f.evidence ? ` with ${f.evidence.evidenceIds.join('/')} (ward ${f.evidence.wardUsed ? 'used' : 'not used'})` : ''}`).join('; ')}.`
    : 'No fight was recorded in this tale.';
  const resultId = addBlock(resultLine);
  addPanel('The verified tale outcome', resultId, 0, resultLine.length, 'Outcome recomputed by replaying the tale and every fight.');
  const evidenceNote = wardTurns.length
    ? ` Case ward used on ${wardTurns.map(w => `encounter ${w.fight} turn ${w.turn}`).join(', ')}.`
    : ' No case ward was used.';
  const project = {
    schema: 'panelmancer-rebirth-v1',
    mode: 'archive', theme: 'parchment', layout: 'webtoon', rights: 'owned',
    source: {
      title: `${tale.title}: verified fight chronicle`,
      author: 'PowerForge deterministic tale replay + The Thirteenth Bell case evidence',
      url: '',
      note: `Replayed ${record.steps.length} story steps and ${verified.fights.length} fight(s).${evidenceNote} Every panel quotes the story, the case file or the rule-engine log; no narration was generated.`,
      blocks
    },
    panels
  };
  return validateProject(project);
}