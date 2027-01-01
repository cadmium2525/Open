# full.sh : 顔の面 (fe_) を変えたあと、リリアの絵も体も全部作り直して dev に入れる
cd /tmp/echo-paint/fsc; P=../pyv/bin/python; $P vb2.py lilia > vb_lilia.txt 2>&1; $P vt8.py lilia 2>&1 | tail -1; $P tcl.py; $P vb2.py lilia > vb_lilia.txt 2>&1 && $P lt.py lilia 2>&1 | grep -v WARN; $P la.py lilia; ./vput.sh lilia | tail -1; ./srv.sh open
