# いま調べていること (ここを書きかえて push すると、GitHub の Mac で走る)
cd "$(dirname "$0")/../.."; F='plan=field,solo,swap,solo&sec=30&dyn=1&q=mid'
bash tools/iphone/wk.sh "old|old/index.html?$F" "new|game/index.html?$F"
bash tools/iphone/sim.sh "old|old/index.html?$F" "new|game/index.html?$F"; true
