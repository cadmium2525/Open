// 会話の舞台: 3 人がどこに、どちらを向いて立つかを決める。足もとが平らで、3 人の顔も、引きの絵も、地面・柱・木・話し相手にさえぎられない所をさがす
const TAU = Math.PI * 2, hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** となりの 2 人の位置 (横, 前) と、引きの絵の距離 */
export const SPOT = (port) => (port ? { rx: 0.66, fz: -0.3, tw: 0.3, dd: 6.3, d: 2.6 } : { rx: 1.15, fz: 0.42, tw: 0.55, dd: 3.9, d: 2 });
/** to: 話し相手 { pos, H, R } (いなければ、日のさす向きを選ぶ)。戻り値 { x, y, z, yaw } */
export function stageAt(g, to, sun) {
  const p = g.player, W = g.world, S = SPOT(g.cam.c.aspect < 1), y0 = p.pos.y, here = { x: p.pos.x, y: y0, z: p.pos.z, yaw: p.yaw }, gd = (x, z) => W.ground(x, z, y0 + 1.6); if (W.dun) return here;
  const R = to ? (to.R ?? to.H * 0.34 + 0.5) : 0, L = [], spots = [[0, 0]]; for (const r of [1.3, 2.6, 4]) for (let i = 0; i < 8; i++) spots.push([Math.sin((i / 8) * TAU + r) * r, Math.cos((i / 8) * TAU + r) * r]);
  for (const [dx, dz] of spots) {
    const x = p.pos.x + dx, z = p.pos.z + dz, y = gd(x, z), mv = hyp(dx, dz); if (y < -1e8 || Math.abs(y - y0) > 1.5 + mv * 0.3 || W.waterAt(x, z) > y + 0.12) continue; const td = to ? hyp(to.pos.x - x, to.pos.z - z) : 0, ta = to ? Math.atan2(to.pos.x - x, to.pos.z - z) : 0; if (to && td < R + 1.3) continue;
    for (let i = 0; i < 16; i++) { const a = p.yaw + (i / 16) * TAU, s = Math.sin(a), c = Math.cos(a), at = (r, f) => gd(x + c * r + s * f, z - s * r + c * f), h1 = at(S.rx, S.fz), h2 = at(-S.rx, S.fz), up = at(0.3, 3.4) - y; /* 前が上り坂だと、カメラが地面にもぐる */ let k = Math.abs(h1 - h2) * 1.4 + Math.abs(h1 - y) * 1.6 + Math.abs(h2 - y) * 1.6 + Math.max(0, up - 0.25) * 3 + mv * 0.16; if (h1 < -1e8 || h2 < -1e8) continue;
      if (sun !== null && !to) k += 0.55 * Math.abs(Math.abs(wrap(a - sun)) - 0.55) / Math.PI; else k += 0.1 * Math.abs(wrap(a - p.yaw)); if (to) { const d = Math.abs(wrap(a - ta)), far = td > S.dd + R + 0.8; /* 相手が遠ければ、まっすぐ向きあう。近ければ、カメラが相手のわきを通るだけ、ななめに */ k += far ? 0.9 * d : 1.1 * Math.abs(d - 0.95); } L.push([k, x, y, z, a]); }
  }
  L.sort((a, b) => a[0] - b[0]); let best = null, bs = 1e9, n = 0; const T = g.tale, seen = (cx, cy, cz, q) => T.open(cx, cy, cz, q, 1.9) && !(to && near(cx, cz, q.x, q.z, to.pos, R));
  for (const [k, x, y, z, a] of L) {
    if (k >= bs || n++ > 90) break; const s = Math.sin(a), c = Math.cos(a), at = (r, f) => ({ x: x + c * r + s * f, z: z - s * r + c * f }), P3 = [[0, 0, 0], [S.rx, S.fz, -S.tw], [-S.rx, S.fz, S.tw]].map(([r, f, w]) => { const q = at(r, f); return { ...q, y: gd(q.x, q.z), w: a + w }; }); let t = k;
    { const e = at(S.dd < 5 ? 0.9 : 0.35, S.dd); for (const q of P3) if (!seen(e.x, y + 1.35, e.z, q)) t += 1.3; } P3.forEach((q, i) => { const sd = i === 1 ? -0.5 : i === 2 ? 0.5 : 0.42, u = Math.sin(q.w), w = Math.cos(q.w); if (!seen(q.x + w * sd + u * S.d, q.y + 1.45, q.z - u * sd + w * S.d, q)) t += 2.2; });
    if (t < bs) { bs = t; best = { x, y, z, yaw: a }; }
  }
  return best || here;
}
/** 点 q が、線分 (ax,az)-(bx,bz) から r より近いか */
function near(ax, az, bx, bz, q, r) { const x = bx - ax, z = bz - az, t = Math.max(0, Math.min(1, ((q.x - ax) * x + (q.z - az) * z) / (x * x + z * z || 1))); return hyp(ax + x * t - q.x, az + z * t - q.z) < r; }
