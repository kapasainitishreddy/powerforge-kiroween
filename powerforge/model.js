/** Deterministic combat. No generative fiction is passed off as a simulation. */
import {validateEvidenceEffect} from './case-effect.js';
export const forms=[
 {id:'created',name:'Galvanic Creation',symbol:'⚡',origin:'Frankenstein’s Creature',title:'Electric revival',description:'Reanimate and reinforce. Strength is paid for in strain.',cost:16,type:'shock'},
 {id:'revenant',name:'Bone Revenant',symbol:'☠',origin:'Skeleton legends',title:'Bone oath',description:'Summon a guardian to absorb an attack.',cost:14,type:'bone'},
 {id:'dracula',name:'Crimson Count',symbol:'🦇',origin:'Dracula',title:'Blood debt',description:'Steal life, then face lingering hunger.',cost:17,type:'vampire'},
 {id:'banshee',name:'Keening Herald',symbol:'♫',origin:'Banshee',title:'Omen',description:'Foresee the enemy’s next action and interrupt its attack.',cost:18,type:'omen'},
 {id:'golem',name:'Clay Protector',symbol:'⬡',origin:'Golem traditions',title:'Ward',description:'Absorb damage; keep the guardian under player control.',cost:13,type:'ward'},
 {id:'dullahan',name:'Headless Rider',symbol:'♞',origin:'Dullahan',title:'Deadline',description:'Force an urgent countdown that punishes delay.',cost:20,type:'deadline'},
 {id:'jiangshi',name:'Night Hopper',symbol:'僵',origin:'Jiangshi',title:'Talisman leap',description:'Strike, then throw your opponent off rhythm.',cost:16,type:'hop'},
 {id:'wraith',name:'Echo Wraith',symbol:'◌',origin:'Spectral archetype',title:'Phase',description:'Step around the next physical attack.',cost:15,type:'phase'},
];
export const getForm=id=>forms.find(f=>f.id===id);
export const fusionNames={
 'created|revenant':'GRAVE DYNAMO','revenant|created':'GRAVE DYNAMO',
 'dracula|wraith':'MIDNIGHT PACT','wraith|dracula':'MIDNIGHT PACT',
 'banshee|dullahan':'FINAL WARNING','dullahan|banshee':'FINAL WARNING',
 'jiangshi|golem':'SEALED TITAN','golem|jiangshi':'SEALED TITAN',
 'created|golem':'LIVING CIRCUIT','golem|created':'LIVING CIRCUIT',
 'revenant|banshee':'FUNERAL CHOIR','banshee|revenant':'FUNERAL CHOIR'
};
export const fusionName=(a,b)=>a===b?'MIRROR OVERLOAD':fusionNames[`${a}|${b}`]||'FORBIDDEN CHIMERA';
/** What each named fusion changes about the rules, not just its damage total. */
export const fusionDescriptions={
 'GRAVE DYNAMO':'Dynamo ward: while your ward stands, each turn channels +6 extra soul energy.',
 'MIDNIGHT PACT':'Midnight pact: phasing through an attack now feeds you 8 health.',
 'FINAL WARNING':'Final warning: the marked deadline strikes for double damage.',
 'SEALED TITAN':'Sealed titan: +25 extra ward, but the seal permits no further fusion this battle.',
 'LIVING CIRCUIT':'Living circuit: your ward repairs +6 at the end of every turn, up to 45.',
 'FUNERAL CHOIR':'Funeral choir: once, your guardian dies in your place, leaving you at 1 health and interrupting the next attack.',
 'MIRROR OVERLOAD':'Mirror overload: identical sources burn their maker for 9 health.',
 'FORBIDDEN CHIMERA':'An unstable pairing: raw layered damage and a ward, no special rule.'
};
function fusionRule(s,name){
 switch(name){
  case 'GRAVE DYNAMO':s.dynamo=1;log(s,'Rule change: dynamo ward channels +6 energy each turn while your ward stands.');break;
  case 'MIDNIGHT PACT':s.pact=1;log(s,'Rule change: phasing through an attack now feeds you 8 health.');break;
  case 'FINAL WARNING':s.finalWarning=1;log(s,'Rule change: the marked deadline now strikes for double damage.');break;
  case 'SEALED TITAN':s.sealed=1;s.shield+=25;s.shieldAge=0;log(s,'Rule change: +25 extra ward, but the seal permits no further fusion this battle.');break;
  case 'LIVING CIRCUIT':s.circuit=1;log(s,'Rule change: your ward repairs +6 at the end of every turn, up to 45.');break;
  case 'FUNERAL CHOIR':s.choir=1;log(s,'Rule change: once, your guardian will die in your place, leaving you at 1 health.');break;
  case 'MIRROR OVERLOAD':s.hp=clamp(s.hp-9,s.rules>=2?1:0,s.maxHp);log(s,'Rule change: identical sources burn their maker for 9 health.');break;
  default:break;
 }
}
export const intents=[{label:'Ash cleave',damage:17},{label:'Ember storm',damage:23},{label:'Crushing charge',damage:19},{label:'Recovering breath',damage:10}];
/** Opponents differ in the decisions they force, not only in numbers. Each rule is telegraphed in the next-move line. */
export const foes={
 colossus:{id:'colossus',name:'Ashbound Colossus',short:'Colossus',hp:132,intents,brief:'Steady heavy hits. Learn the cycle and guard before Ember storm.'},
 warden:{id:'warden',name:'Mirror Warden',short:'Warden',hp:150,brief:'On Mirror stance turns, 60% of the direct damage you deal is reflected onto you (delayed deadline damage is not, and a Mirror Overload of two identical sources cannot be reflected). Defend then, strike on the others.',
  intents:[{label:'Glass lash',damage:20},{label:'Mirror stance',damage:28,reflect:0.6,note:'reflects 60% of the direct damage you deal this turn'},{label:'Shard volley',damage:24},{label:'Mirror stance',damage:28,reflect:0.6,note:'reflects 60% of the direct damage you deal this turn'}]},
 leech:{id:'leech',name:'Hollow Leech',short:'Leech',hp:140,brief:'Siphon turns drain half your soul energy (at least 14) and heal the Leech by the same amount. Spend energy before it is taken instead of hoarding it.',
  intents:[{label:'Siphon',damage:12,drainPct:0.5,drain:14,heal:true,note:'drains half your soul energy (at least 14) and heals the Leech by that much'},{label:'Gnaw',damage:22},{label:'Siphon',damage:12,drainPct:0.5,drain:14,heal:true,note:'drains half your soul energy (at least 14) and heals the Leech by that much'},{label:'Rupture',damage:30}]}
};
export const getFoe=id=>foes[id]||foes.colossus;
/** Expedition difficulty tiers. They scale only endurance and incoming damage;
 * foe cycles, reflections, drains and every other rule stay identical, so a
 * recorded expedition still replays exactly under the tier it was played on. */
export const DIFFICULTIES={
 ember:{id:'ember',label:'Ember road',tone:'forgiving',enemyHp:0.85,enemyDamage:0.85,brief:'A forgiving first walk: foes endure less and strike softer.'},
 ashen:{id:'ashen',label:'Ashen road',tone:'standard',enemyHp:1,enemyDamage:1,brief:'The road as it was written.'},
 relentless:{id:'relentless',label:'Relentless road',tone:'hard',enemyHp:1.15,enemyDamage:1.1,brief:'A harder crossing for a proven creature: foes endure longer and strike harder.'}
};
export const getDifficulty=id=>DIFFICULTIES[id]||DIFFICULTIES.ashen;
/** The Ashbound Road: a fixed three-encounter expedition, hardest cycle last.
 * The plan is part of the portable record so replay is the full authority. */
export const EXPEDITION_PLAN=[{foe:'colossus',arena:'graveyard'},{foe:'warden',arena:'storm'},{foe:'leech',arena:'crypt'}];
export function createExpedition(formA='created',formB='revenant',rules=RULES_VERSION,difficulty='ashen'){
  if(!DIFFICULTIES[difficulty])throw new Error('Unknown road difficulty: '+difficulty);
  return {schema:'powerforge-expedition-v1',rules,config:{formA,formB,difficulty},plan:EXPEDITION_PLAN.map(leg=>({...leg})),actions:[]};
}
/** Carry-over between encounters, chosen by the player after each victory:
 * 'rest' binds the ember (full health, energy steady at 84); 'press' keeps
 * momentum (health and energy unchanged, +20 shield at the next awakening).
 * Rest returns the next battle to the proven-winnable opening state; press
 * trades that safety for a shield head start. */
export function carryAfter(battle,choice){
  if(choice==='@rest')return {hp:battle.maxHp,mana:84,shield:0};
  if(choice==='@press')return {hp:battle.hp,mana:battle.mana,shield:20};
  throw new Error('An expedition continues with @rest or @press, not ' + choice);
}
/** Replay a whole expedition from its portable action list. Battle actions
 * fill each encounter until it is won; a won non-final encounter must be
 * followed by an intermission choice. Never trusts imported stats. */
export function replayExpedition(record){
  if(!record||record.schema!=='powerforge-expedition-v1'||!record.config||!Array.isArray(record.plan)||!record.plan.length||record.plan.length>9||!Array.isArray(record.actions)||record.actions.length>1500||![undefined,1,2,3].includes(record.rules))throw new Error('Invalid or unsupported expedition replay.');
  if(record.config.difficulty!==undefined&&!DIFFICULTIES[record.config.difficulty])throw new Error('Invalid or unsupported expedition replay.');
  for(const leg of record.plan)if(!foes[leg.foe]||typeof leg.arena!=='string')throw new Error('Invalid expedition plan.');
  const battles=[];let carry=null;let i=0;
  for(let leg=0;leg<record.plan.length;leg++){
    const acts=[];
    while(i<record.actions.length&&!String(record.actions[i]).startsWith('@'))acts.push(record.actions[i++]);
    let state=createBattle(record.config.formA,record.config.formB,record.plan[leg].arena,record.plan[leg].foe,record.rules??2,carry,record.config.difficulty);
    if(carry)state.logs[0]+=` You carry ${state.hp} health, ${state.mana} energy${state.shield?` and ${state.shield} shield`:''} from the road.`;
    for(const a of acts){
      if(!['strike','guard','a','b','fuse'].includes(a)||state.status!=='fighting')throw new Error('Invalid action in replay.');
      const next=act(state,a);
      if(next.turn===state.turn&&next.status==='fighting')throw new Error('Replay attempts an unaffordable action.');
      state=next;
    }
    battles.push(state);
    if(state.status==='fighting')return {battles,stage:leg,status:'fighting',carry,pendingChoice:null};
    if(state.status==='lost')return {battles,stage:leg,status:'lost',carry,pendingChoice:null};
    if(leg===record.plan.length-1)return {battles,stage:leg,status:'won',carry,pendingChoice:null};
    const marker=record.actions[i];
    if(marker==='@rest'||marker==='@press'){i++;carry=carryAfter(state,marker);}
    else return {battles,stage:leg,status:'intermission',carry:{hp:state.hp,mana:state.mana,shield:0},pendingChoice:true};
  }
  throw new Error('Invalid expedition plan.');
}
/** rules 2: the Mirror Warden cannot reflect a Mirror Overload (identical sources), and the Overload's 9-health backlash can no longer be the thing that kills you (it leaves 1 health). Rules 1 is kept so replays recorded before this fix still verify exactly. */
export const RULES_VERSION=3;
export function createBattle(formA='created',formB='revenant',arena='graveyard',foe='colossus',rules=RULES_VERSION,carry=null,difficulty='ashen',evidence=null){
  if(!getForm(formA)||!getForm(formB))throw new Error('Unknown source creature');
  if(!['graveyard','storm','crypt'].includes(arena))throw new Error('Unknown arena');
  if(!foes[foe])throw new Error('Unknown opponent');
  const d=getDifficulty(difficulty);const ehp=Math.round(foes[foe].hp*d.enemyHp);const s={rules,formA,formB,arena,foe,turn:1,hp:108,maxHp:108,mana:84,maxMana:100,shield:0,enemyHp:ehp,enemyMax:ehp,dmgMul:d.enemyDamage,enemyStun:0,phase:0,hunger:0,shieldAge:0,boneCount:0,deadline:0,status:'fighting',evidenceWard:0,evidenceWardUsed:false,evidence:null,logs:[foe==='colossus'?'The Ashbound Colossus awakens. Combine two powers or defend while gathering energy.':`The ${foes[foe].name} awakens. ${foes[foe].brief}`]};
  if(carry){s.hp=clamp(Math.round(carry.hp??s.hp),1,s.maxHp);s.mana=clamp(Math.round(carry.mana??s.mana),0,s.maxMana);s.shield=Math.max(0,Math.round(carry.shield??0));}
  if(evidence){const valid=validateEvidenceEffect(evidence);s.evidence=valid;s.evidenceWard=valid.shieldBonus;}
  return s;
}
export const enemyIntent=state=>{const list=getFoe(state.foe).intents;return list[(state.turn-1)%list.length];};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function log(s,msg){s.logs.unshift(`T${s.turn}: ${msg}`);s.logs=s.logs.slice(0,28);}
function damageEnemy(s,value,direct=true){const environment=s.arena==='storm'?3:0,amount=Math.max(0,value+environment);s.enemyHp=clamp(s.enemyHp-amount,0,s.enemyMax);const r=direct&&!(s.rules>=2&&s.formA===s.formB)?enemyIntent(s).reflect:0;if(r&&amount>0){const back=Math.round(amount*r);s.hp=clamp(s.hp-back,0,s.maxHp);log(s,`${getFoe(s.foe).short} reflects ${back} damage back at you.`);}return amount;}
function cast(s,id){const form=getForm(id);if(!form)return false;if(s.mana<form.cost){log(s,`Not enough soul energy for ${form.name}.`);return false;}s.mana-=form.cost;switch(id){
 case 'created':{const hit=damageEnemy(s,21);s.shield+=7;s.shieldAge=0;log(s,`Galvanic spark deals ${hit} and creates a 7-point ward.`);break;}
 case 'revenant':s.shield+=22;s.shieldAge=0;s.boneCount++;log(s,'A bone guardian takes its oath. +22 shield.');break;
 case 'dracula':{const hit=damageEnemy(s,16);s.hp=clamp(s.hp+11,0,s.maxHp);s.hunger=5;log(s,`Crimson pact drains ${hit} and heals 11. Hunger costs 5 later.`);break;}
 case 'banshee':s.enemyStun=1;log(s,`The omen interrupts ${enemyIntent(s).label}.`);break;
 case 'golem':s.shield+=27;s.shieldAge=0;log(s,'A guardian absorbs 27 future damage.');break;
 case 'dullahan':{const hit=damageEnemy(s,23);s.deadline=2;log(s,`The Rider deals ${hit} and marks a two-turn deadline.`);break;}
 case 'jiangshi':{const hit=damageEnemy(s,19);s.enemyStun=1;log(s,`The talisman leap deals ${hit} and interrupts the next attack.`);break;}
 case 'wraith':{const hit=damageEnemy(s,12);s.phase=1;log(s,`Phase strike deals ${hit}; the next attack passes through.`);break;}
 default:return false;
}return true;}
export function act(current,action){
 const s=JSON.parse(JSON.stringify(current));if(s.status!=='fighting')return s;
 let performed=true;
 if(action==='strike'){const hit=damageEnemy(s,18);log(s,`You strike for ${hit} damage.`);}
 else if(action==='guard'){s.shield+=19;s.shieldAge=0;s.mana=clamp(s.mana+17,0,s.maxMana);log(s,'You guard (+19 shield) and recover 17 energy.');
   if(s.evidenceWard>0&&!s.evidenceWardUsed){s.evidenceWardUsed=true;s.shield+=s.evidenceWard;log(s,`Case evidence ${s.evidence.evidenceIds.join(', ')}: the cut-rope timing adds ${s.evidenceWard} shield to this first Guard.`);}}
 else if(action==='a'||action==='b')performed=cast(s,action==='a'?s.formA:s.formB);
 else if(action==='fuse'){
   if(s.sealed){log(s,'The Sealed Titan permits no further fusion this battle.');performed=false;}
   else if(s.mana<31){log(s,'Fusion requires 31 soul energy.');performed=false;}
   else{ s.mana-=31; const name=fusionName(s.formA,s.formB);let hit=damageEnemy(s,s.formA===s.formB?28:37);s.shield+=8;s.shieldAge=0;
     if([s.formA,s.formB].includes('banshee'))s.enemyStun=1;
     if([s.formA,s.formB].includes('dracula'))s.hp=clamp(s.hp+8,0,s.maxHp);
     if([s.formA,s.formB].includes('revenant')){s.shield+=9;s.shieldAge=0;}
     if([s.formA,s.formB].includes('wraith'))s.phase=1;
     log(s,`${name} deals ${hit} and generates a layered ward.`);
     fusionRule(s,name);
   }
 } else performed=false;
 if(!performed)return s;
 if(s.enemyHp<=0){s.status='won';log(s,`Victory. The ${getFoe(s.foe).short} is sealed.`);return s;}
 if(s.enemyStun){s.enemyStun=0;log(s,'The enemy is interrupted; no counterattack.');}
 else if(s.phase){s.phase=0;if(s.pact){s.hp=clamp(s.hp+8,0,s.maxHp);log(s,'You phase through the counterattack and feed on the miss (+8 health).');}else log(s,'You phase through the enemy counterattack.');}
 else {if(s.rules>=3&&s.shield>0&&s.shieldAge>3){const decayed=s.shield-Math.floor(s.shield*0.75);s.shield=Math.floor(s.shield*0.75);s.shieldAge=0;log(s,`The ward grows brittle with age: -${decayed} shield.`);}const intent=enemyIntent(s);const dmg=Math.round(intent.damage*(s.dmgMul||1));const absorbed=Math.min(s.shield,dmg);s.shield-=absorbed;s.hp=clamp(s.hp-(dmg-absorbed),0,s.maxHp);log(s,`${intent.label} hits for ${dmg-absorbed} (${absorbed} blocked).`);
  if(intent.drain){const take=Math.max(intent.drain,Math.round(s.mana*(intent.drainPct||0)));const lost=Math.min(s.mana,take);s.mana=clamp(s.mana-take,0,s.maxMana);if(lost){if(intent.heal)s.enemyHp=clamp(s.enemyHp+lost,0,s.enemyMax);log(s,`${intent.label} drains ${lost} soul energy${intent.heal?` and heals the ${getFoe(s.foe).short} for ${lost}`:''}.`);}}
  if(s.hp<=0&&s.choir){s.choir=0;s.hp=1;s.enemyStun=1;log(s,'The choir sings: your guardian dies in your place. You survive at 1 health, and the enemy is interrupted.');}}
 if(s.hunger){s.hp=clamp(s.hp-s.hunger,0,s.maxHp);log(s,`The blood debt takes ${s.hunger} health.`);s.hunger=0;}
 if(s.deadline){s.deadline--;if(s.deadline===0){const d=damageEnemy(s,s.finalWarning?34:17,false);log(s,`The Rider's deadline deals ${d} bonus damage.`);}}
 if(s.dynamo&&s.shield>0){s.mana=clamp(s.mana+6,0,s.maxMana);log(s,'The dynamo ward channels +6 energy.');}
 if(s.circuit){const before=s.shield;s.shield=Math.min(45,s.shield+6);if(s.shield>before)s.shieldAge=0;if(s.shield>before)log(s,'The living circuit repairs +6 ward.');}
 if(s.enemyHp<=0){s.status='won';log(s,`Victory. The ${getFoe(s.foe).short} is sealed.`);}
 else if(s.hp<=0){s.status='lost';log(s,'Defeat. Choose a new hybrid and try again.');}
 s.mana=clamp(s.mana+11,0,s.maxMana);if(s.rules>=3)s.shieldAge=(s.shieldAge||0)+1;s.turn++;return s;
}

/** Portable inputs, not trusted combat state. Replay is the authority. */
export function replayBattle(record) {
  if (!record || record.schema !== 'powerforge-replay-v1' || !record.config || !Array.isArray(record.actions) || ![undefined, 1, 2, 3].includes(record.rules) || record.actions.length > 500) throw new Error('Invalid or unsupported battle replay.');
  let state = createBattle(record.config.formA, record.config.formB, record.config.arena, record.config.foe || 'colossus', record.rules ?? 1);
  for (const action of record.actions) {
    if (!['strike', 'guard', 'a', 'b', 'fuse'].includes(action) || state.status !== 'fighting') throw new Error('Invalid action in replay.');
    const next = act(state, action);
    if (next.turn === state.turn && next.status === 'fighting') throw new Error('Replay attempts an unaffordable action.');
    state = next;
  }
  return state;
}
/** Every verified intermediate state of a recorded battle, opening first.
 * Same replay authority and validation as replayBattle; the scrubber never
 * trusts imported stats, it replays the action list. */
export function battleTimeline(record) {
  if (!record || record.schema !== 'powerforge-replay-v1' || !record.config || !Array.isArray(record.actions) || ![undefined, 1, 2, 3].includes(record.rules) || record.actions.length > 500) throw new Error('Invalid or unsupported battle replay.');
  let state = createBattle(record.config.formA, record.config.formB, record.config.arena, record.config.foe || 'colossus', record.rules ?? 1);
  const timeline = [state];
  for (const action of record.actions) {
    if (!['strike', 'guard', 'a', 'b', 'fuse'].includes(action) || state.status !== 'fighting') throw new Error('Invalid action in replay.');
    const next = act(state, action);
    if (next.turn === state.turn && next.status === 'fighting') throw new Error('Replay attempts an unaffordable action.');
    state = next;
    timeline.push(state);
  }
  return timeline;
}
export function runExperiment(formA, formB, arena = 'graveyard', foe = 'colossus') {
  let state = createBattle(formA, formB, arena, foe);
  const actions = []; let blocked = false;
  while (state.status === 'fighting' && actions.length < 60) {
    const action = state.mana >= 31 ? 'fuse' : 'guard';
    const next = act(state, action);
    if (next.turn === state.turn && next.status === 'fighting') { blocked = true; break; }
    actions.push(action); state = next;
  }
  return { formA, formB, arena, foe, policy: 'Fuse when affordable, otherwise guard', actions, result: blocked ? 'blocked' : state.status === 'fighting' ? 'timeout' : state.status, hp: state.hp, enemyHp: state.enemyHp, energy: state.mana, turns: actions.length };
}


/** Under rules 1, these pairings could not be won by any sequence of moves (found by exhaustive search; tests re-run it). Rules 2 fixed them. Kept so old replays stay explainable. */
export const UNWINNABLE_RULES_1 = [
  ['created', 'created', 'graveyard', 'warden'], ['created', 'created', 'storm', 'warden'], ['created', 'created', 'crypt', 'warden'],
  ['dracula', 'dracula', 'graveyard', 'warden'], ['dracula', 'dracula', 'crypt', 'warden'],
  ['dullahan', 'dullahan', 'graveyard', 'warden'], ['dullahan', 'dullahan', 'crypt', 'warden'],
];
