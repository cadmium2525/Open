# igf.sh ID TAG "角度…" : 顔を大きく撮る (高さ 30cm ぶん)
S=/tmp/echo-paint; ID=$1; Y=1.47; [ $ID = lilia ] && Y=1.49
$S/lilia/with.sh "drv.js igt.js" 1200 1200 high -- "igt('$ID',[$(for a in $3; do echo -n "{a:$a*Math.PI/6,pose:{},box:[0,$Y,.32],w:700,h:700,D:${D:-3}},"; done)],{hr:${4:-10}})" $S/cvt/f_${ID}_$2.png | tail -1
