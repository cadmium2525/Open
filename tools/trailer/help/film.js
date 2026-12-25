// 試合を細かいコマで並べる
window.filmC=async(n=12,dt=1/12,w=560,sub=5)=>{const g=game,e=g.eng,R=e.render;shotsC=[];for(let i=0;i<n;i++){for(let k=0;k<sub;k++){if(k<sub-1)e.render=()=>{};else e.render=R;g.frame(dt/sub,false);}grab(w);await new Promise(r=>setTimeout(r,0));}e.render=R;return sheet(4);};
'ok'
