# いま調べていること (ここを書きかえて push すると、GitHub の Mac で走る)
cd "$(dirname "$0")/../.."; F='plan=field,fight,solo,free&sec=10&dyn=1'
bash tools/iphone/mac.sh "old-mid|old/index.html?q=mid&$F" "new-mid|game/index.html?q=mid&$F" "new-low|game/index.html?q=low&$F"
[ -n "$SIM" ] && bash tools/iphone/sim.sh; true
