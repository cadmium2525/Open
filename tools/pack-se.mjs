// 効果音 (tools/se/se_*.mp3) を 1 つの束 assets/audio/se.bin にまとめる。形: [索引の長さ u32][索引 JSON {名前: [位置, 長さ]}][mp3 を並べたもの]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const S = new URL('./se/', import.meta.url), ix = {}, B = []; let o = 0; for (const f of readdirSync(S).filter((x) => x.endsWith('.mp3')).sort()) { const b = readFileSync(new URL(f, S)); ix[f.slice(0, -4)] = [o, b.length]; B.push(b); o += b.length; }
const h = Buffer.from(JSON.stringify(ix)), n = Buffer.alloc(4); n.writeUInt32LE(h.length); writeFileSync(new URL('../assets/audio/se.bin', import.meta.url), Buffer.concat([n, h, ...B])); console.log(B.length + ' 個', (o / 1048576).toFixed(2) + 'MB');
