/* 曲を書くときに使う短い書き方 */
export * from '../orch/arr.mjs'; import { voices, lineOf, cut } from '../orch/arr.mjs';
export const T = (id, smp, lv, n, o = {}) => ({ id, smp, lv, n, ...o });
export const Pc = (id, lv, n, o = {}) => ({ id, perc: 1, lv, n, ...o });
export const Kt = (id, lv, n, o = {}) => ({ id, kit: 1, lv, n, ...o });
export const Sy = (id, inst, lv, n, o = {}) => ({ id, inst, lv, n, ...o });
/** 弦の内声をまとめて書く。parts: ['vc','va','vn2','vn'] の下から。返り値は {vc: 音符, ...} */
export const quilt = (P, a, b, v, { key, parts = ['vc', 'va', 'vn2', 'vn'], ranges, top, seed = 3, sus, pass, tie, end } = {}) => { const C = cut(P, a, b), R = { vc: [48, 62], va: [53, 69], vn2: [58, 75], vn: [62, 81] }; const V = voices(C, { ranges: ranges ?? parts.map((p) => R[p]), top }); const o = {}; parts.forEach((p, k) => (o[p] = lineOf(C, V, k, v, { key, seed: seed + a, sus, pass, tie, end, against: top?.N }))); return o; };
/** いくつもの quilt を楽器ごとに合わせる */
export const sew = (...l) => { const o = {}; for (const q of l) for (const [k, v] of Object.entries(q)) (o[k] ??= []).push(...v); return o; };
