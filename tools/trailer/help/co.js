// コロシアム用の道具: 画面を進めながら待つ。描画は最後の 2 枚だけ (影の遅れを合わせるため)
window.spin=async(f,max=30,dt=1/30,ui=true)=>{const g=game,e=g.eng,R=e.render;const t0=performance.now();let n=0,T=0,r='timeout';e.render=()=>{};try{while(performance.now()-t0<max*1000){if(f?await f():T>=spin.len){r='ok';break;}const a=performance.now();g.frame(dt,!ui);n++;T+=dt;const w=dt*1000-(performance.now()-a);await new Promise(q=>setTimeout(q,Math.max(0,w)));}}finally{e.render=R;}return r+' '+n;};
window.sec=async(t,dt=1/30)=>{spin.len=t;const r=await spin(null,t*6+4,dt);draw3();return r;};
window.draw3=()=>{const g=game;for(let i=0;i<3;i++)g.frame(1/240,false);};
window.till=async(f,max=30)=>{const r=await spin(f,max);draw3();return r;};
window.pump=async(p,max=30)=>{let d=0;p.then(()=>d=1,e=>{d=2;window.__pe=e;});const r=await spin(()=>d,max);return d===2?'ERR '+(window.__pe.stack||window.__pe).slice(0,600):r;};
window.quick=(s,dt=1/60)=>{const g=game,e=g.eng,r=e.render;e.render=()=>{};for(let t=0;t<s;t+=dt)g.frame(dt,false);e.render=r;};
window.nodlg=()=>{document.querySelectorAll('#ov .dlg').forEach(e=>e.remove());game.ui.dlg=null;};
'ok'
