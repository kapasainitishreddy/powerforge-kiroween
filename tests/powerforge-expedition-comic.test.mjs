import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {replayExpedition,createBattle,act,carryAfter} from '../powerforge/model.js';
import {buildExpeditionComic,expeditionComicHtml,EXPEDITION_COMIC_SCHEMA} from '../powerforge/expedition-comic.js';
import {SCENES} from '../powerforge/comic-art.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/expedition-full.json',import.meta.url),'utf8'));

test('the full expedition fixture is a strict three-encounter replay',()=>{
 const result=replayExpedition(fixture);
 assert.equal(result.status,'won');
 assert.equal(result.battles.length,3);
 assert.deepEqual(fixture.plan.map(l=>l.foe),['colossus','warden','leech']);
 assert.equal(fixture.actions.filter(a=>a==='@rest').length,2);
});

test('the comic covers every encounter, turn, health total and rest choice from strict replay',()=>{
 const comic=buildExpeditionComic(fixture);
 assert.equal(comic.schema,EXPEDITION_COMIC_SCHEMA);
 assert.equal(comic.status,'won');
 assert.equal(comic.encounters.length,3);
 assert.deepEqual(comic.encounters.map(e=>e.foe),['colossus','warden','leech']);
 assert.ok(comic.encounters.every(e=>e.played&&e.result==='won'));
 assert.deepEqual(comic.choices.map(c=>c.marker),['@rest','@rest']);
 assert.ok(comic.choices.every(c=>c.hp===108&&c.mana===84&&c.shield===0));
 assert.ok(comic.frames.length>20);
 assert.equal(new Set(comic.frames.map(f=>f.id)).size,comic.frames.length,'frame anchors are unique');
 // Independent state check for encounter 1 turn 1.
 const first=comic.encounters[0].turns[1];
 let state=createBattle('created','revenant','graveyard','colossus',3,null,'ashen');
 state=act(state,fixture.actions[0]);
 assert.deepEqual(first.state,{turn:state.turn,hp:state.hp,maxHp:state.maxHp,mana:state.mana,shield:state.shield,enemyHp:state.enemyHp,enemyMax:state.enemyMax,status:state.status});
 // Rest choice is computed from the strict replay, not stored text.
 const firstBattle=replayExpedition(fixture).battles[0];
 const carry=carryAfter(firstBattle,'@rest');
 assert.deepEqual(comic.choices[0],{afterLeg:1,marker:'@rest',label:'Bind the ember',hp:carry.hp,mana:carry.mana,shield:carry.shield});
});

test('a tampered expedition is rejected before a comic exists',()=>{
 const bad=structuredClone(fixture);bad.actions[0]='__tampered__';
 assert.throws(()=>buildExpeditionComic(bad),/Invalid action/);
 const short=structuredClone(fixture);short.actions=short.actions.slice(0,3);
 const comic=buildExpeditionComic(short);
 assert.notEqual(comic.status,'won');
 assert.ok(comic.encounters.some(e=>!e.played),'unreached encounters are marked, not invented');
});

test('the offline export has jump anchors, health, rest choices and attribution',()=>{
 const comic=buildExpeditionComic(fixture);
 const html=expeditionComicHtml(comic);
 for(const name of ['Ashbound Colossus','Mirror Warden','Hollow Leech'])assert.ok(html.includes(name),name);
 assert.ok(html.includes('Bind the ember'));
 assert.ok(html.includes('After this turn:'));
 assert.ok(html.includes('id="leg-1-turn-1"'));
 assert.ok(html.includes('href="#leg-1-turn-1"'));
 assert.ok(html.includes('id="leg-3-turn-'));
 assert.ok(html.includes('id="powerforge-expedition"'));
 assert.ok(html.includes('Adobe Firefly Image 5'));
 assert.ok(html.includes('MIT'));
 assert.ok(html.includes('public domain'));
 assert.ok(html.includes('https://github.com/kapasainitishreddy/powerforge-kiroween'));
 assert.ok(!/<script[^>]+src=/.test(html),'offline export has no external script');
 assert.ok(!/<link[^>]+href="https?:/.test(html),'offline export has no external stylesheet');
});

test('embedded art keeps event-kind alt text and attribution in the offline file',()=>{
 const comic=buildExpeditionComic(fixture);
 const art=Object.fromEntries(Object.keys(SCENES).map(key=>[key,'data:image/png;base64,AA==']));
 const html=expeditionComicHtml(comic,{art});
 assert.ok(html.includes('<img class="art" src="data:image/png;base64,AA=="'));
 assert.ok(html.includes('alt="The colossus rises from the crypt as the creator watches."'));
 assert.ok(html.includes('not depictions of this battle'));
});

test('the battle page exposes the expedition comic and jump controls',()=>{
 const html=readFileSync(new URL('../powerforge/index.html',import.meta.url),'utf8');
 for(const id of ['expeditionComicBlock','expeditionComicHeading','exportExpeditionComic','expeditionJump','expeditionJumpGo','expeditionLive','expeditionScrub','expeditionComic'])assert.ok(html.includes(`id="${id}"`),id);
 const js=readFileSync(new URL('../powerforge/app.js',import.meta.url),'utf8');
 for(const token of ['buildExpeditionComic(','expeditionComicHtml(','renderExpeditionComic()','expeditionScrub'])assert.ok(js.includes(token),token);
 assert.ok(existsSync(new URL('../powerforge/expedition-comic.js',import.meta.url)));
});