// Arena feedback: floating damage and heal numbers plus a hit flash, driven by the health readouts the page already shows.
const arena=document.querySelector('.arena-art');
const spec=[['#playerHealth','.hero-visual'],['#enemyHealth','.enemy-visual']];
if(arena){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st=document.createElement('style');st.textContent=`.arena-art .dmg{position:absolute;z-index:3;bottom:150px;font:800 24px var(--heading-font,system-ui);padding:2px 10px;border-radius:999px;background:#0b1216d9;border:1px solid #ffffff2e;pointer-events:none;animation:dmgup 1.1s ease-out forwards}.arena-art .dmg.hurt{color:#ff8a8a}.arena-art .dmg.heal{color:#7ee2b8}@keyframes dmgup{from{opacity:0;transform:translateY(8px) scale(.8)}15%{opacity:1;transform:translateY(0) scale(1.15)}to{opacity:0;transform:translateY(-46px) scale(1)}}.hero-visual.hit,.enemy-visual.hit{animation:hitshake .35s}@keyframes hitshake{20%{transform:translateX(-6px);filter:brightness(2) saturate(.4)}50%{transform:translateX(5px)}80%{transform:translateX(-2px)}}@media(prefers-reduced-motion:reduce){.arena-art .dmg{animation:none;opacity:1}.hero-visual.hit,.enemy-visual.hit{animation:none}}`;document.head.append(st);
  const num=s=>parseInt((s||'').split('/')[0],10);
  spec.forEach(([sel,vis])=>{const el=document.querySelector(sel),v=arena.querySelector(vis);if(!el||!v)return;let prev=num(el.textContent);
    new MutationObserver(()=>{const cur=num(el.textContent);if(Number.isNaN(cur)||Number.isNaN(prev)){prev=cur;return}const d=cur-prev;prev=cur;if(!d||Math.abs(d)>400)return;
      const f=document.createElement('span');f.className='dmg '+(d<0?'hurt':'heal');f.textContent=(d>0?'+':'')+d;f.setAttribute('aria-hidden','true');
      const r=v.getBoundingClientRect(),a=arena.getBoundingClientRect();f.style.left=(r.left-a.left+r.width/2-14)+'px';arena.append(f);setTimeout(()=>f.remove(),1200);
      if(d<0&&!reduce){v.classList.remove('hit');void v.offsetWidth;v.classList.add('hit')}
    }).observe(el,{childList:true,characterData:true,subtree:true});});
}
