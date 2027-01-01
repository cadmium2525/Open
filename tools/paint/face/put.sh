# put.sh : 引きつぎだけを作り直して入れ、頁を開き直す (約 35 秒)
cd /tmp/echo-paint/fsc; NOB=1 ./vput.sh ${1:-lilia} | tail -1; ./srv.sh open
