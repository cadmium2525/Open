// 人の前・横・後ろ・顔・T ポーズの絵を、同じ大きさ・同じ高さで撮る (設定画を描くときや、設定画と重ねて比べるときの元にする)。武器は外し、縁線は細くする
// 使い方: リポジトリを http で配り、 node tools/shoot-sheet.cjs http://127.0.0.1:8123/game/ 出力先フォルダ [id…] → <id>_{sf,ss,sb = 立ち姿の前・横・後ろ, tf,ts,tb = T ポーズ, cf,cs = 顔}.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [url, out, ...only] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 640 } }); p.setDefaultTimeout(300000); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(url + 'index.html?manual&debug&q=high'); await p.waitForFunction(() => window.ready, null, { timeout: 180000 }); await p.evaluate(() => window.ready);
  const ids = await p.evaluate(async () => {
    const g = game; g.playing = false; g.busy = true; g.noSave = true; document.querySelectorAll('#hud,#ov,#load').forEach((e) => (e.style.display = 'none')); const E = g.eng, sky = g.sky, I = (f) => import(new URL(f, location.href));
    const T = await I('lib/three.min.js'), { Actor } = await I('js/game/player.js'), { CHARS, CID } = await I('js/game/data.js'), { G } = await I('js/render/engine.js');
    const T3 = T, snap = [...E.scene.children], V = (x, y, z) => new T.Vector3(x, y, z); sky.setTime(9.5); G.uTime.value = 3; let cur = null;
    /* 画面と同じ色の調子 (Uchimura) */ const gt = (x) => { const P = 1, a = 1, m = 0.22, l = 0.4, c = 1.33, l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / (P - S1), CP = -C2 / P; const s = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }; const w0 = 1 - s(0, m, x), w2 = x >= S0 ? 1 : 0, w1 = 1 - w0 - w2; return m * Math.pow(x / m, c) * w0 + (m + a * (x - m)) * w1 + (P - (P - S1) * Math.exp(CP * (x - S0))) * w2; };
    const shot = (cam, look, fov, W, H, SS) => {
      E.W = W * SS / (devicePixelRatio || 1); E.H = H * SS / (devicePixelRatio || 1); E.resize(); if (E.rt.samples) { E.rt.samples = 0; E.rt.dispose(); } const c = E.camera; c.aspect = W / H; c.fov = fov; c.position.copy(cam); c.lookAt(look); E.render(0.016, look);
      const rw = E.rw, rh = E.rh, gl = E.r.getContext(); E.r.setRenderTarget(E.rt); const px = new Float32Array(rw * rh * 4); gl.readPixels(0, 0, rw, rh, gl.RGBA, gl.FLOAT, px); const o2 = new ImageData(W, H), ex = G.uExposure.value * 1.12, sx = rw / W, sy = rh / H;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, gg = 0, bb = 0, a = 0, n = 0; for (let j = 0; j < (sy | 0); j++) for (let i = 0; i < (sx | 0); i++) { const o = ((((H - 1 - y) * sy + j) | 0) * rw + ((x * sx + i) | 0)) * 4; n++; if (Math.abs(px[o + 3] - 1) < 1e-4) continue; a++; let q = [px[o] * ex, px[o + 1] * ex, px[o + 2] * ex]; const lm = q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722; q = q.map((v) => Math.max(0, lm + (v - lm) * 1.1)).map(gt).map((v) => Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2)).map((v) => v + (v * v * (3 - 2 * v) - v) * 0.13); r += q[0]; gg += q[1]; bb += q[2]; } const o = (y * W + x) * 4; if (a) { o2.data[o] = (r / a) * 255; o2.data[o + 1] = (gg / a) * 255; o2.data[o + 2] = (bb / a) * 255; o2.data[o + 3] = (a / n) * 255; } }
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(o2, 0, 0); return cv; };
    const settle = (a, clip, t, face, hand) => { a.an.stop(0.01); a.c.root.position.set(0, 0, 0); a.c.root.rotation.y = 0; if (clip) a.an.play(clip, { fade: 0.01 }); a.c.setFace(face, 30); a.c.blinkT = 99; a.c.blink = 0; a.c.resetSprings(); for (let k = 0; k < Math.round(t * 60); k++) { a.tick(1 / 60, { speed: 0, vy: 0, mode: 'ground', yaw: 0, combat: false }, () => 0, { hand, glow: 0.2, draw: 0 }, false, [0, 0]); a.c.root.rotation.y = a.an.spin; } };
    /* 前・横・後ろ: 人の方を回す。long = 立ち姿 / T ポーズ */
    window.shoot = async (id) => {
      for (const o of snap) E.scene.remove(o); if (cur) cur.visible = false; const a = (cur = await Actor.make(E, id)); a.visible = true; E.casters.length = 0; G.uSunDir.value.set(0.30, 0.55, 0.78).normalize();
      const B = a.c.bones, rest = B.map((b) => [b.quaternion.clone(), b.position.clone()]), hs = a.h / 1.55, out = {}; const arm = new Set(); for (const sd of ['left', 'right']) a.c.b[sd + 'UpperArm'].traverse((o) => arm.add(o)); a.c.root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.uniforms?.uW && !m.__w) { m.__w = 1; m.uniforms.uW = { value: m.uniforms.uW.value * 0.40 }; } });
      const put = (ang, T) => { a.an.stop(0.01); a.c.root.position.set(0, 0, 0); a.c.setFace({}, 30); a.c.root.rotation.y = ang; a.c.resetSprings();
        for (let k = 0; k < 110; k++) { a.c.blinkT = 99; a.c.blink = 0; a.tick(1 / 60, { speed: 0, vy: 0, mode: 'ground', yaw: ang, combat: false }, () => 0, { hand: false, glow: 0, draw: 0, hide: true }, false, [0, 0]); a.c.root.rotation.y = ang; }
        if (!T) for (const sd of ['left', 'right']) a.c.b[sd + 'UpperArm'].quaternion.premultiply(new T3.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.20));
        { for (let k = 0; k < 130; k++) { B.forEach((b, i) => { if (!a.c.sp.some((q) => q.b === b) && (T || !arm.has(b))) { b.quaternion.copy(window.RQ?.[id]?.[i] || rest[i][0]); } }); const h = a.c.b.hips; h.position.copy(rest[B.indexOf(h)][1]); a.c.root.rotation.y = ang; a.c.root.updateMatrixWorld(true); a.c.update(1 / 60); } }
        const cp = id === 'akane' && a.c.cape?.mesh.geometry.attributes.position; if (cp) { for (let q = 0; q < cp.count; q++) { const k = 0.05 * Math.min(1, Math.max(0, (1.12 - cp.getY(q)) / 0.3)); cp.setX(q, cp.getX(q) - Math.sin(ang) * k); cp.setZ(q, cp.getZ(q) - Math.cos(ang) * k); } cp.needsUpdate = true; } };
      const H = 2.02, cy = 0.93, D = 9, fv = (Math.atan(H / 2 / D) * 360) / Math.PI; const ang = { f: 0, s: Math.PI / 2, b: Math.PI };
      for (const T of [0, 1]) for (const k of 'fsb') { put(ang[k], T); out[(T ? 't' : 's') + k] = shot(V(0, cy, D), V(0, cy, 0), fv, T && k !== 's' ? 1150 : 620, 1240, 2).toDataURL('image/png'); }
      for (const k of 'fs') { put(ang[k], 0); const h = a.c.wp('head'); out['c' + k] = shot(V(h.x, h.y + 0.05, h.z + 3), V(h.x, h.y + 0.05, h.z), 9.4, 620, 620, 2).toDataURL('image/png'); }
      return out; };
    return CID; });
  fs.mkdirSync(out, { recursive: true }); for (const id of only.length ? only : ids) { const r = await p.evaluate((k) => shoot(k), id); Object.entries(r).forEach(([k, d]) => fs.writeFileSync(path.join(out, id + '_' + k + '.png'), Buffer.from(d.split(',')[1], 'base64'))); console.log(id); }
  await b.close(); console.log('done');
})().catch((e) => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
