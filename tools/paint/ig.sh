# ig.sh ID TAG "角度(30°の番号)…" [hr]
S=/tmp/echo-paint; ID=$1; P='{}'; L='{leftUpperLeg:[-.055,0,.047],rightUpperLeg:[-.055,0,-.047],leftLowerLeg:[.085,0,0],rightLowerLeg:[.085,0,0],leftFoot:[-.03,0,-.047],rightFoot:[-.03,0,.047]}'; [ $ID = lilia ] && P=$L
$S/lilia/with.sh "drv.js igt.js" 1400 1440 high -- "igt('$ID',[$(for a in $3; do echo -n "{a:$a*Math.PI/6,pose:$P,box:[0,.86,1.80],w:1400,h:1440},"; done)],{hr:${4:-10}})" $S/cvt/g_${ID}_$2.png | tail -1
