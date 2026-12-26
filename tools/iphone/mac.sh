# Mac の WebKit (Playwright 版) で、自動で遊ばせる: mac.sh '名前|アドレス' …
O=/tmp/iphone; mkdir -p $O; cd "$(dirname "$0")/../.."; L=$O/mac.txt; : > $L; node tools/iphone/serve.cjs 8123 $L "$PWD/_old" > /dev/null & S=$!; bash tools/iphone/${MEM:-mem.sh} $L & M=$!; trap "kill $S $M" EXIT
mkdir -p /tmp/pw && (cd /tmp/pw && npm init -y >/dev/null && npm i playwright >/dev/null 2>&1 && npx playwright install webkit 2>&1 | tail -1)
cat > /tmp/pw/r.cjs <<'J'
const { webkit } = require('playwright'), fs = require('fs'); const [, , url, name, max] = process.argv, L = '/tmp/iphone/mac.txt'; (async () => { const b = await webkit.launch({ headless: false }); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const n0 = fs.statSync(L).size; p.on('crash', () => fs.appendFileSync(L, 'ページが落ちた ' + name + '\n')); await p.goto(url); for (let i = 0; i < max; i++) { await new Promise((r) => setTimeout(r, 1000)); if (i === 40) await p.screenshot({ path: `/tmp/iphone/${name}.png` }).catch(() => {}); if (/おわり/.test(fs.readFileSync(L).subarray(n0).toString())) break; } await b.close(); })().catch((e) => { fs.appendFileSync(L, 'FAIL ' + e.message + '\n'); process.exit(0); });
J
for v in "$@"; do n=${v%%|*}; echo "==== $n" >> $L; node /tmp/pw/r.cjs "http://127.0.0.1:8123/${v#*|}&tag=$n&debug" $n 200; sleep 2; done; cut -c1-420 $L
