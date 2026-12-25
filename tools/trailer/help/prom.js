// 昇格戦: rk から次へ。勝って式典・報酬まで
window.prom=async(rk,k,lv,win=1)=>{const g=game,C=g.colo,M=await import('/game/js/game/mons.js');const a=C.all()[0].m;Object.assign(a,{rk,rt:M.RANKS[rk+1].at,k:k||a.k,lv:lv||a.lv});C.clear();C.lobby();g.ui.open('colo');window.__m=a;return JSON.stringify({p:M.promo(a),c:C.champ(a).m.nm})};
window.goP=async()=>{const C=game.colo;C.match(C.champ(__m));await till(()=>C.ph==='intro',30);return C.ph};
window.winP=async(w=1)=>{const C=game.colo;document.querySelector('.vso .sk')?.click();await till(()=>C.ph==='fight',40);const D=C.duel;(w?D.op:D.me).hp=1;const q=w?D.me:D.op,t=w?D.op:D.me;t.pos.set(q.pos.x,0,q.pos.z-2);if(w){D.bot=1;D.me.think=(dt)=>D.brain(D.me,D.op,1,dt);}await till(()=>C.ph==='after',60);return C.ph};
'ok'
