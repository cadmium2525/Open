# fullc.sh : クロノの絵も体も全部作り直して dev に入れる
cd /tmp/echo-paint/fsc; P=../pyv/bin/python; $P vb2.py chrono > vb_chrono.txt 2>&1; $P vt8.py chrono 2>&1 | tail -1; $P vb2.py chrono > vb_chrono.txt 2>&1; tail -1 vb_chrono.txt | cut -c1-200; ./vput.sh chrono | tail -1; ./srv.sh open
