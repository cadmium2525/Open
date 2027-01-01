import json,cv2,numpy as np
J=json.load(open('vta_lilia.json')); T=cv2.imread('vta_lilia.png',-1); R=[]
Y=lambda y:int((J['y1']-y)*J['sc']+J['M'])
for i in (0,1,2,3,4,5,23,22,21,20,19,18):
    r,c=divmod(i,J['col']); t=T[r*J['TH']:(r+1)*J['TH'],c*J['TW']:(c+1)*J['TW']]; t=t[Y(1.56):Y(1.40)]; a=t[...,3:]/255.; o=(t[...,:3]*a+np.array([200,150,110])*(1-a)).astype(np.uint8)[:,90:330]; o=cv2.resize(o,None,fx=2.6,fy=2.6); cv2.putText(o,str(i*15),(8,30),0,.9,(0,0,0),2); R.append(o)
cv2.imwrite('g_z.jpg',np.vstack([np.hstack(R[k:k+4]) for k in range(0,12,4)])); print(R[0].shape)
