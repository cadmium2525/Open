// セーブの控え: いまのデータを、写しとれる文字 (またはファイル) にして持ち出し、ほかの端末やブラウザで読みこむ
import { Save, KEY } from './save.js';
import { QUESTS } from './data.js';
import { monStats, isKind } from './mons.js';
const HEAD = 'ECHO', MAX = 4e6;
/** 写しまちがいを見つけるための検算 (CRC-32) */
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (~c >>> 0).toString(16).padStart(8, '0'); };
const b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
const unb = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const pipe = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
class Bad extends Error {}
/** いまのセーブ → 文字 */
export async function pack(d) { const raw = new TextEncoder().encode(JSON.stringify(d)); const z = typeof CompressionStream === 'function', b = z ? await pipe(raw, new CompressionStream('deflate-raw')) : raw; return `${HEAD}${z ? 1 : 0}.${crc(raw)}.${b64(b)}`; }
/** よそから来た文字は信用しない: 画面の部品として働く記号と、特別な名前の項目を取りのぞく */
const clean = (v, n = 0) => { if (n > 12) return null; if (typeof v === 'string') return v.replace(/[<>&"'`\\\u0000-\u001f]/g, '').slice(0, 80); if (typeof v === 'number') return Number.isFinite(v) ? v : 0; if (typeof v === 'boolean' || v === null) return v; if (Array.isArray(v)) return v.slice(0, 5000).map((x) => clean(x, n + 1)); if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v).slice(0, 5000)) if (/^[\w.:+@-]{1,60}$/.test(k) && !/^(__proto__|constructor|prototype)$/.test(k)) o[k] = clean(v[k], n + 1); return o; } return null; };
/** 文字 → セーブ。読めないときは、理由の言葉を投げる */
export async function unpack(s) {
  const m = String(s).replace(/\s+/g, '').match(/ECHO([01])\.([0-9a-f]{8})\.([\w-]+)/); if (!m) throw new Bad('これは、セーブの控えではないようです。'); if (m[3].length > MAX) throw new Bad('大きすぎて読めません。');
  let raw; try { raw = unb(m[3]); if (m[1] === '1') { if (typeof DecompressionStream !== 'function') throw new Bad('このブラウザでは読めません。新しい版のブラウザで試してください。'); raw = await pipe(raw, new DecompressionStream('deflate-raw')); } } catch (e) { throw e instanceof Bad ? e : new Bad('文字がとちゅうで切れているか、変わっています。もう一度、全部を写してください。'); }
  if (crc(raw) !== m[2]) throw new Bad('文字がとちゅうで切れているか、変わっています。もう一度、全部を写してください。');
  let d; try { d = clean(JSON.parse(new TextDecoder().decode(raw))); } catch { throw new Bad('中身を読めませんでした。'); } if (d?.v !== 1 || !d.chars || !Array.isArray(d.party)) throw new Bad('このゲームのセーブではありません。'); return d; }
/** 確かめるための、ひとめで分かるまとめ */
export function brief(d) { const L = Object.values(d.chars || {}).map((c) => c.lv || 1), M = d.mon || {}, t = Math.floor((d.stat?.time || 0) / 60), n = [...Object.values(M.list || {}).flat(), ...(M.box || [])].length; return [['依頼', d.quest >= QUESTS.length ? 'すべて達成' : QUESTS[d.quest || 0]?.n || '—'], ['仲間', `${L.length}人（最高 Lv.${Math.max(1, ...L)}）`], ['モンスター', `${n}体`], ['迷宮', d.dg?.best ? `地下${d.dg.best}階まで` : 'これから'], ['遊んだ時間', t >= 60 ? `${Math.floor(t / 60)}時間${t % 60}分` : `${t}分`]]; }
/** 読みこんだデータに入れかえる。うまく動かないデータなら、もとのまま残して false */
export function install(d) {
  let old = null; try { old = localStorage.getItem(KEY); const o = JSON.parse(old || 'null')?.opt; if (o) d.opt = o; /* 画質や音量は、この端末のものを使う */ localStorage.setItem(KEY, JSON.stringify(d)); const s = new Save(); if (s.lost || !s.had) throw 0; for (const k in s.d.chars) if (!Number.isFinite(s.stats(k).hp)) throw 0; for (const m of [...Object.values(s.d.mon.list).flat(), ...s.d.mon.box]) if (!isKind(m.k) || !Number.isFinite(monStats(m, s.mgWorn(m)).hp)) throw 0; if (old) keep(old); return true; } catch { try { if (old) localStorage.setItem(KEY, old); else localStorage.removeItem(KEY); } catch { /* 使えない環境 */ } return false; } }
/** 読みこむ前のデータを、新しい順に 3 つまで残す */
const BK = KEY + '.baks', N = 3;
const all = () => { try { const l = JSON.parse(localStorage.getItem(BK) || '[]'); if (Array.isArray(l) && l.length) return l.filter((x) => x && typeof x.s === 'string'); const s = localStorage.getItem(KEY + '.bak'); return s ? [{ t: 0, s }] : []; } catch { return []; } };
function keep(s) { let l = [{ t: Date.now(), s }, ...all().filter((x) => x.s !== s)].slice(0, N); for (;;) { try { localStorage.setItem(BK, JSON.stringify(l)); localStorage.removeItem(KEY + '.bak'); return true; } catch { /* 入りきらないときは、古いものから減らす */ if (l.length < 2) return false; l = l.slice(0, -1); } } }
export const backups = () => all().map((x) => { try { return { t: x.t, d: JSON.parse(x.s) }; } catch { return null; } }).filter(Boolean);
export function undo(i = 0) { try { const a = localStorage.getItem(KEY), b = all()[i]; if (!b) return false; if (a) { const l = [{ t: Date.now(), s: a }, ...all().filter((x) => x.s !== b.s && x.s !== a)].slice(0, N); localStorage.setItem(BK, JSON.stringify(l)); localStorage.removeItem(KEY + '.bak'); } localStorage.setItem(KEY, b.s); return true; } catch { return false; } }
