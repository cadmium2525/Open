// 紙芝居の絵 (語り部コトネの昔話)。3 枚の切り絵: ①日がくれると、みっつの塔が鳴った ②しめくくりの音が、ひとつ足りない ③春の晩、空から低い声がおりてきた (絵は assets/ui/kami_0〜2.webp)
const W = 720, H = 492, M = 22, cache = [];
export const kami = (i) => `assets/ui/kami_${i}.webp`;
/** i 枚目を、紙のふちをつけて描いた canvas。絵は読みこめしだい入り、then で知らせる */
export function pic(i, then) {
  let q = cache[i]; if (!q) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#f4ead6'; x.fillRect(0, 0, W, H); x.fillStyle = '#4a2a6b'; x.fillRect(M, M, W - M * 2, H - M * 2); q = cache[i] = { c, ok: 0, l: [] }; const m = new Image(); m.onload = () => { x.drawImage(m, M, M, W - M * 2, H - M * 2); q.ok = 1; for (const f of q.l.splice(0)) f(c); }; m.src = kami(i); }
  if (then) q.ok ? then(q.c) : q.l.push(then); return q.c;
}
export const freePics = () => { cache.length = 0; };
