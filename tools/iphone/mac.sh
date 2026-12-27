# Mac の WebKit (Playwright 版) で、自動で遊ばせる: mac.sh '名前|アドレス' …
O=/tmp/iphone; mkdir -p $O; cd "$(dirname "$0")/../.."; L=$O/mac.txt; : > $L; node tools/iphone/serve.cjs 8123 $L "$PWD/_old" > /dev/null & S=$!; bash tools/iphone/${MEM:-mem.sh} $L & M=$!; trap "kill $S $M" EXIT
# VAL=1: Metal の検査 (範囲の外を読む・使えない物を使う、を見つける) をつけて動かす。XPC の係には __XPC_ をつけた名前で渡る
[ -n "$VAL" ] && for k in MTL_DEBUG_LAYER=1 MTL_DEBUG_LAYER_ERROR_MODE=nslog MTL_DEBUG_LAYER_WARNING_MODE=nslog MTL_SHADER_VALIDATION=1 MTL_SHADER_VALIDATION_REPORT_TO_STDERR=1 METAL_DEVICE_WRAPPER_TYPE=1; do export "$k" "__XPC_$k"; launchctl setenv "${k%%=*}" "${k#*=}"; done
mkdir -p /tmp/pw && (cd /tmp/pw && npm init -y >/dev/null && npm i playwright >/dev/null 2>&1 && npx playwright install webkit 2>&1 | tail -1)
cat > /tmp/pw/r.cjs <<'J'
const { webkit } = require('playwright'), fs = require('fs'); const [, , url, name, max] = process.argv, L = '/tmp/iphone/mac.txt'; (async () => { const b = await webkit.launch({ headless: false }); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const n0 = fs.statSync(L).size; p.on('crash', () => fs.appendFileSync(L, 'ページが落ちた ' + name + '\n')); await p.goto(url); for (let i = 0; i < max; i++) { await new Promise((r) => setTimeout(r, 1000)); if (i === 40) await p.screenshot({ path: `/tmp/iphone/${name}.png` }).catch(() => {}); if (/おわり/.test(fs.readFileSync(L).subarray(n0).toString())) break; } await b.close(); })().catch((e) => { fs.appendFileSync(L, 'FAIL ' + e.message + '\n'); process.exit(0); });
J
for v in "$@"; do n=${v%%|*}; echo "==== $n" >> $L; node /tmp/pw/r.cjs "http://127.0.0.1:8123/${v#*|}&tag=$n&debug" $n 200; sleep 2; done; cut -c1-420 $L
# GPU の係が OS の記録に残した、描画の失敗や警告
echo '==== OS の記録'; log show --last 7m --style compact --predicate 'process CONTAINS "GPU" OR subsystem CONTAINS "Metal" OR subsystem CONTAINS "IOGPU"' 2>/dev/null | grep -iE 'metal|mtl|angle|iogpu|fault|validat|command buffer|invalid|webgl|reset' | sed -E 's/^[0-9-]+ [0-9:.]+ //' | cut -c1-320 | sort | uniq -c | sort -rn | head -50
