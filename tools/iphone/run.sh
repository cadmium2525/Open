# いま調べていること (ここを書きかえて push すると、GitHub の Mac で走る)
cd "$(dirname "$0")/../.."; F='plan=field,solo,swap,solo&sec=40&dyn=1&q=mid'
case "$PART" in old) bash tools/iphone/sim.sh "old|old/index.html?$F";; new) bash tools/iphone/sim.sh "new|game/index.html?$F";; mac) bash tools/iphone/mac.sh "old-mac|old/index.html?$F" "new-mac|game/index.html?$F";; esac; true
