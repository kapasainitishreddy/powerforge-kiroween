// Soul rack: tap two creatures to fuse. Drives the existing selects, which stay as the keyboard and screen-reader fallback.
import {forms} from './model.js';
const A=document.querySelector('#formA'),B=document.querySelector('#formB');
const P={
 created:'<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
 revenant:'<path d="M12 3a7 7 0 0 0-4 12.7V19h8v-3.7A7 7 0 0 0 12 3z"/><circle cx="9.5" cy="11" r="1.4"/><circle cx="14.5" cy="11" r="1.4"/><path d="M10 19v-2.5M12 19v-2.5M14 19v-2.5"/>',
 dracula:'<path d="M2 7c3 0 5 1 6 3l1.5-1.2L12 11l2.5-2.2L16 10c1-2 3-3 6-3-.6 3.4-1.8 6.2-5 8l-2.6-1.8L12 20l-1.4-6.8L8 15C4.8 13.2 2.6 10.400 2 7z"/>',
 banshee:'<circle cx="7" cy="12" r="2"/><path d="M12 7.5a6 6 0 0 1 0 9M15.500 4.5a10.5 10.5 0 0 1 0 15M19 2a14.5 14.5 0 0 1 0 20"/>',
 golem:'<path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M12 7v10M7.5 9.5 12 12l4.5-2.500"/>',
 dullahan:'<circle cx="12" cy="12" r="9"/><path d="M12 6.500V12l3.500 2"/><path d="M9 2h6"/>',
 jiangshi:'<path d="M7 2h10v20H7z"/><path d="M10 7h4M10 11h4M12 7v10M10 17h4"/>',
 sword:'<path d="M5 19 19 5M14 4h6v6M7 14l3 3M4 20l3-3"/>',
 shield:'<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
 star:'<path d="M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z"/>',
 wraith:'<path d="M5 21V11a7 7 0 0 1 14 0v10l-3-2-2 2-2-2-2 2-2-2z"/><circle cx="9.5" cy="11" r="1.2"/><circle cx="14.5" cy="11" r="1.2"/>'
};
export const icon=id=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${P[id]||'<circle cx="12" cy="12" r="8"/>'}</svg>`;
if(A&&B&&A.options.length){
  const opts=forms.map((f,i)=>({value:f.id,name:f.name,title:f.title,hue:(i*47+20)%360}));
  const get=v=>opts.find(o=>o.value===v);
  const rack=document.createElement('div');rack.className='soul-rack';
  rack.innerHTML=`<div class="rack-head"><strong>Choose two souls</strong><span id="rackHint" class="muted"></span></div><div class="rack-fuse"><button type="button" class="slot" id="slotA" aria-label="Soul 1: tap to replace"></button><span class="plus">+</span><button type="button" class="slot" id="slotB" aria-label="Soul 2: tap to replace"></button><span class="arrow">&rarr;</span><div class="result" aria-live="polite"><small>Your fusion</small><strong id="rackName"></strong><em id="rackAb"></em></div></div><div class="rack-grid" role="group" aria-label="Source creatures"></div><p class="rack-note muted">Tap one creature twice to fuse it with itself.</p>`;
  const grid=rack.querySelector('.rack-grid');let next='A';
  const sa=rack.querySelector('#slotA'),sb=rack.querySelector('#slotB');
  sa.onclick=()=>{next='A';paint(true)};sb.onclick=()=>{next='B';paint(true)};
  const tiles=opts.map(o=>{const b=document.createElement('button');b.type='button';b.className='tile';b.style.setProperty('--h',o.hue);b.dataset.value=o.value;b.innerHTML=`${icon(o.value)}<span class="nm"></span><i class="badge"></i>`;b.querySelector('.nm').textContent=o.name;b.setAttribute('aria-label','Choose '+o.name);grid.append(b);b.onclick=()=>{const t=next==='A'?A:B;t.value=o.value;t.dispatchEvent(new Event('change',{bubbles:true}));next=next==='A'?'B':'A';paint();};return b});
  function slot(el,v,active){const o=get(v);el.innerHTML=o?`${icon(v)}<small></small>`:'';if(o)el.querySelector('small').textContent=o.name;el.style.setProperty('--h',o?o.hue:0);el.classList.toggle('active',active)}
  function cards(){document.querySelectorAll('#sourceCards .source').forEach((c,i)=>{const s=c.querySelector('.symbol');const id=(i?B:A).value;if(s&&s.dataset.i!==id){s.dataset.i=id;s.innerHTML=icon(id)}})}
  function paint(quiet){slot(sa,A.value,next==='A');slot(sb,B.value,next==='B');
    tiles.forEach(t=>{const a=t.dataset.value===A.value,b=t.dataset.value===B.value;t.classList.toggle('on',a||b);t.setAttribute('aria-pressed',a||b);t.querySelector('.badge').textContent=a&&b?'1+2':a?'1':b?'2':''});
    rack.querySelector('#rackName').textContent=document.querySelector('#fusionTitle')?.textContent||'';
    const a=get(A.value),b=get(B.value);rack.querySelector('#rackAb').textContent=a&&b?`${a.title} + ${b.title}`:'';
    rack.querySelector('#rackHint').textContent='Next tap sets soul '+(next==='A'?'1':'2');
    cards();if(!quiet){const f=rack.querySelector('.rack-fuse');f.classList.remove('pop');void rack.offsetWidth;f.classList.add('pop');}}
  const ft=document.querySelector('#fusionTitle');if(ft)new MutationObserver(()=>paint(true)).observe(ft,{childList:true,characterData:true,subtree:true});
  const sc=document.querySelector('#sourceCards');if(sc)new MutationObserver(cards).observe(sc,{childList:true});
  A.addEventListener('change',()=>paint(true));B.addEventListener('change',()=>paint(true));
  const g2=A.closest('.grid2');const det=document.createElement('details');det.className='pf-alt';det.innerHTML='<summary>Use dropdowns instead</summary>';g2.before(rack);g2.before(det);det.append(g2);
  paint(true);
}

// Replace emoji and glyph prefixes on the action buttons with the same drawn icon set.
const actions=document.querySelector('.actions');
if(actions){
  const G={'⚔':'sword','⬡':'shield','✦':'star','⚡':'created','☠':'revenant','🦇':'dracula','♫':'banshee','♞':'dullahan','僵':'jiangshi','◌':'wraith'};
  const fix=()=>{mo.disconnect();actions.querySelectorAll('.btn').forEach(b=>{const n=b.firstChild;if(!n||n.nodeType!==3)return;const m=n.textContent.match(/^\s*(\S)\s?/u)||n.textContent.match(/^\s*(\p{Extended_Pictographic}|\S)\s?/u);const g=m&&G[m[1]];if(!g)return;n.textContent=n.textContent.slice(m[0].length);const s=document.createElement('span');s.className='btn-ico';s.innerHTML=icon(g);b.prepend(s)});mo.observe(actions,{childList:true,subtree:true,characterData:true});};
  const mo=new MutationObserver(fix);fix();
}
