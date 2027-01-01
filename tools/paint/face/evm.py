# evm.py ID : 自動の合わせ (fvfit / evf2) のあとに、手で決めた所を書きもどす
import sys,json
ID=sys.argv[1]
if ID=='lilia':
    e=json.load(open('evc_lilia.json'))
    for i in (4,5,6): e[i][3]=-1 # 向こう側の目はかくす
    for i in (18,19): e[i][7]=-1
    for i,v in ((17,.19),(18,.19),(19,.17),(20,.10)): e[i][14]=v # 横顔の瞳は、まっすぐ立てる
    e[20][10]=.35 # 300 度の奥の目: 瞳の外がわは、すぐ髪
    json.dump(e,open('evc_lilia.json','w')); f=json.load(open('fvc_lilia.json'))
    for i in (4,5,6,18,19): f[i][12:21]=[0.]*len(f[i][12:21]) # 横顔の輪郭の線は、必ず描く
    json.dump(f,open('fvc_lilia.json','w')); print('手の値をもどした')
if ID=='chrono':
    f=json.load(open('fvc_chrono.json')) # あごの線がまっすぐ続くように、剣の柄に引かれた測りまちがいをならす
    f[23][:7]=[-.0031,-.0033,-.0030,-.0018,.0005,.0042,.0068]; f[1][:7]=[-.0042,-.0036,-.0027,-.0020,-.0006,.0031,.0085]
    json.dump(f,open('fvc_chrono.json','w')); print('あごの線をならした')
