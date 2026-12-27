import cv2,numpy as np
def shock(im,it=12,sig=1.6,rho=2.5,dt=.35,mix=1.):
    """ぼやけた絵のふちを、線の向きにそって立てる (coherence-enhancing shock filter)"""
    q=im.astype(np.float32); 
    for k in range(it):
        g=cv2.GaussianBlur(q@np.array([.3,.59,.11],np.float32),(0,0),sig); gx=cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)/8
        J=[cv2.GaussianBlur(a,(0,0),rho) for a in (gx*gx,gx*gy,gy*gy)]; th=.5*np.arctan2(2*J[1],J[0]-J[2]); wx,wy=np.cos(th),np.sin(th)
        gxx=cv2.Sobel(g,cv2.CV_32F,2,0,ksize=3)/4; gyy=cv2.Sobel(g,cv2.CV_32F,0,2,ksize=3)/4; gxy=cv2.Sobel(g,cv2.CV_32F,1,1,ksize=3)/4
        v=wx*wx*gxx+2*wx*wy*gxy+wy*wy*gyy; s=np.clip(v/.6,-1,1)[...,None]
        K=np.ones((3,3),np.uint8); d,e=cv2.dilate(q,K),cv2.erode(q,K); q=q+dt*np.where(s<0,(d-q)*-s,(e-q)*s)
        q=cv2.bilateralFilter(q,5,10,1.2) if k%4==3 else q
    return q
if __name__=='__main__':
    S='/tmp/echo-paint/'; o=[]
    for k,b in (('b',(575,150,705,250)),('a',(575,130,705,230)),('b',(590,250,690,327))):
        a=cv2.imread(S+f'tt/{k}/001.png')[b[1]:b[3],b[0]:b[2]]; u=cv2.resize(a,None,fx=6,fy=6,interpolation=cv2.INTER_CUBIC); o.append(cv2.resize(np.hstack([u,np.clip(shock(u,16,2.4,4.),0,255).astype('uint8')]),(1560,600)))
    cv2.imwrite(S+'cvt/w_z.jpg',np.vstack(o))
