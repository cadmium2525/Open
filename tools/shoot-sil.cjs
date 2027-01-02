// 図鑑で「まだ会っていない」モンスターに使う影絵 (assets/ui/sil.webp) のもとを、ゲームの 3D モデルから撮る
// 使い方: node tools/shoot-sil.cjs http://127.0.0.1:8123/game/ 出力先フォルダ [id…]  → 1 種につき 2 枚 (黒い背景と、明るい背景)。差を取って影にするのは tools/build-sil.py
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [url, out, ...only] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 400, height: 400 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(url + 'index.html?manual&debug&q=low'); await p.waitForFunction(() => window.ready, null, { timeout: 180000 }); await p.evaluate(() => window.ready);
  const FIX = { gakufucho: { t: 1.42, e: 0.75 }, hanauta: { t: 1.3, e: 0.35 }, mandoriei: { e: 0.95 }, sopurari: { t: 1.3 }, altonodon: { e: 0.4 } }; // 羽が水平に重なって、形が分からなくなる種類: 撮る瞬間 t と、見おろす強さ e
  const ids = await p.evaluate(async () => {
    const g = game; g.noSave = true; g.noTime = true; document.querySelectorAll('#hud,#ov,#load').forEach((e) => (e.style.display = 'none')); g.starting = false; g.playing = false; g.busy = true;
    const I = (f) => import(new URL(f, location.href)); const T = await I('lib/three.min.js'), { mat } = await I('js/render/engine.js'), { DEX, isZoo } = await I('js/zoo/data.js'), { preload } = await I('js/zoo/body.js'), { makeMon, homeOf } = await I('js/game/mons.js');
    g.fx.emit = () => {}; /* 光の粒は形に入れない */ g.sky.setTime(12); g.sky.need = true; g.foes.clear(); g.foes.camps.clear(); g.player.party.forEach((m) => (m.a.visible = false)); for (const c of g.world.out.children) c.visible = false;
    const u = { uA: { value: new T.Vector3() } }, bd = new T.Mesh(new T.PlaneGeometry(1, 1), mat({ u, vs: 'in vec3 position; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fs: 'uniform vec3 uA; void main(){ oC=vec4(uA/max(uExposure,.4),30.); }' })); bd.frustumCulled = false; g.eng.scene.add(bd);
    window.shoot = async (id, F = {}) => {
      const X = 40, Y = 60, Z = 430; if (isZoo(id)) await preload([id]); window._c?.dispose(); const c = (window._c = g.pals.make(makeMon(homeOf(id), 1, -1), X, Z, {}));
      if (c.bk) await c.bk.p; /* はじめからいる 6 種の体も、届くまで待つ */ c.pos.y = Y; c.yaw = 0.62; c.show = true; c.born = 1; c.think = (dt) => { c.st = 'chase'; c.still(dt); }; for (let t = 0; t < (F.t || 1.2); t += 1 / 60) { c.pos.set(X, Y, Z); c.yaw = 0.62; c.update(1 / 60); }
      const H = Math.max(c.h, c.mid * 2, c.r * 2) * 1.7 + 0.5, D = H / 2 / Math.tan((15 * Math.PI) / 180), y = Y + c.mid; g.player.pos.set(X, Y, Z); g.focus.set(X, Y, Z); g.focusLock = true;
      g.cam.play([{ t: 0, p: [X, y + D * (F.e || 0.06), Z + D], l: [X, y, Z], f: 30 }], { abs: true, len: 1e6, blend: 0 }); bd.position.set(X, y, Z - H * 1.2); bd.scale.setScalar(H * 14); g.eng.look.dof = 0; const o = [];
      for (const k of [0, 0.9]) { u.uA.value.setScalar(k); for (let i = 0; i < 3; i++) g.frame(0.0002, true); o.push(g.eng.r.domElement.toDataURL('image/png')); } return o; };
    return DEX; });
  fs.mkdirSync(out, { recursive: true });
  for (const id of only.length ? only : ids) { const d = await p.evaluate(([a, f]) => shoot(a, f), [id, FIX[id] || {}]); d.forEach((s, i) => fs.writeFileSync(path.join(out, `${id}.${i}.png`), Buffer.from(s.split(',')[1], 'base64'))); }
  console.log('done'); await b.close();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
