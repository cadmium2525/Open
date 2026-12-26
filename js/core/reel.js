// 長い曲を、半分のメモリ (16 ビット) で持ち、2.5 秒ずつ広げて切れ目なく鳴らす (スマホ用)。使い方は AudioBufferSourceNode と同じ
const SEC = 2.5, AHEAD = 12;
const rest = () => new Promise((r) => setTimeout(r, 0));
/** 広げた曲 (小数 32 ビット) → 16 ビット。画面が止まらないよう、休みながら */
export async function pack16(b) { const n = b.length, C = []; for (let c = 0; c < b.numberOfChannels; c++) { const f = b.getChannelData(c), o = new Int16Array(n); for (let i = 0; i < n; ) { const e = Math.min(n, i + 4e5); for (; i < e; i++) { const v = f[i] * 32768; o[i] = v > 32767 ? 32767 : v < -32768 ? -32768 : Math.round(v); } await rest(); } C.push(o); } return { C, n, sr: b.sampleRate, reel: 1 }; }
export class Reel {
  constructor(ctx, b, ahead = AHEAD) { this.c = ctx; this.b = b; this.ah = ahead; this.loopStart = 0; this.loopEnd = b.n / b.sr; this.l = new Set(); }
  connect(o) { this.o = o; return o; }
  start(when = 0, off = 0) { const r = this.b.sr; this.a = Math.round(this.loopStart * r); this.z = Math.min(this.b.n, Math.round(this.loopEnd * r)); this.i = this.a + ((Math.round(off * r) - this.a) % (this.z - this.a)); this.f = Math.ceil(Math.max(when, this.c.currentTime + 0.02) * r); this.fill(); }
  /** 先の分まで並べておく。時刻は標本の数で数えるので、つなぎ目にすきまも重なりもできない */
  fill() { if (this.off) return; const { C, sr } = this.b, now = Math.ceil((this.c.currentTime + 0.05) * sr), N = Math.round(SEC * sr), len = this.z - this.a; if (this.f < now && this.l0) { /* 長く止まっていた: 抜けた分だけ曲も進める */ this.i = this.a + ((this.i - this.a + now - this.f) % len); this.f = now; } this.l0 = 1;
    while (this.f < (this.c.currentTime + this.ah) * sr) { const q = this.c.createBuffer(C.length, N, sr); C.forEach((s, c) => { const d = q.getChannelData(c); let j = this.i; for (let k = 0; k < N; k++) { d[k] = s[j] / 32768; if (++j >= this.z) j = this.a; } }); const n = this.c.createBufferSource(); n.buffer = q; n.connect(this.o); n.start(this.f / sr); this.l.add(n); n.onended = () => { this.l.delete(n); n.disconnect(); }; this.f += N; this.i = this.a + ((this.i - this.a + N) % len); }
    this.t = setTimeout(() => this.fill(), 1500); }
  stop() { this.off = 1; clearTimeout(this.t); for (const n of this.l) { try { n.stop(); } catch { /* まだ始まっていない */ } n.onended = null; n.disconnect(); } this.l.clear(); }
  disconnect() { this.stop(); }
}
