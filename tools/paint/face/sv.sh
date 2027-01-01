# sv.sh 出力名 'js の配列' '設定' : 開いている頁で撮る → g_sv_名.jpg
S=/tmp/echo-paint; cd $S/w6; timeout 100 node ev.cjs a "sv($2,{w:700,h:700,cols:3,t:1,head:1.5,dy:-.5,${3:-}})" $S/fsc/g_sv_$1.jpg | tail -3 | cut -c1-600
