# srv.sh start|stop : 試し写真用のサーバーを動かしたままにする (dev の写し)
S=/tmp/echo-paint; cd $S/w6; P=$S/fsc/srv.pid
case $1 in start) (GROOT=$S/dev/ setsid bash -c 'echo $$ > '$P'; exec node server.cjs > server.log 2>&1' >/dev/null 2>&1 &); for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:8174/ && break; sleep .25; done;; stop) p=$(cat $P); kill -- -$p 2>/dev/null || kill $p; for i in $(seq 1 20); do kill -0 $p 2>/dev/null || break; sleep .2; done; rm -f $P;; open) ./op.sh a ${2:-900} ${3:-900} ${4:-high}; for f in look sv; do node ev.cjs a $f.js >/dev/null; done;; esac
