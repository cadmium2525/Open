# skd.sh : スカートのメッシュと絵の位置を書き出す (リポジトリの素材は元に戻す)
# face_sk.mjs は、tools/people/face.mjs に face_sk.diff を当てたもの (スカートの点を書き出す 2 行だけ足してある)
S=/tmp/echo-paint; cd /home/user/Open; mkdir -p $S/tmpa; cp assets/chars/lilia* $S/tmpa/; cp tools/people/face.mjs $S/face_keep.mjs; cp $S/face_sk.mjs tools/people/face.mjs; LDUMP=$S/cvt/lsk NOAS=1 IDS=lilia $S/face/bn.sh 2>&1 | tail -1 | cut -c1-200; cp $S/face_keep.mjs tools/people/face.mjs; cp $S/tmpa/* assets/chars/; cp $S/tmpa/* $S/dev/assets/chars/
