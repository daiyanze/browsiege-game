import os, sys
HERE=os.path.dirname(os.path.abspath(__file__))
from PIL import Image
import numpy as np
PAL=['17151c','25232d','403c4c','aaa39c','b3172f','c98f63','f3c7a0','f6f3ee','ff8f8a','ffb01f','fffaf2','8a5a35','e5484d','7d7771','d8d2c8']
P=np.array([[int(h[i:i+2],16) for i in(0,2,4)] for h in PAL],int)
W={0:1.5,4:1.2,8:1.5,9:1.15}
def pix(n,rows,dx=0,dy=0):
    im=np.array(Image.open(f'{HERE}/out/s/{n}.png').convert('RGBA')).astype(int)
    u=1106/rows  # source px per art px (front height)
    H=int(np.ceil(im.shape[0]/u))+1;Wd=int(np.ceil(im.shape[1]/u))+1
    idx=((im[:,:,None,:3]-P)**2).sum(-1).argmin(-1); a=im[:,:,3]>128
    out=np.zeros((H,Wd,4),np.uint8)
    for y in range(H):
        for x in range(Wd):
            y0=int(y*u+dy*u);x0=int(x*u+dx*u)
            y0c,x0c=max(0,y0),max(0,x0)
            A=a[y0c:int(y0+u),x0c:int(x0+u)];I=idx[y0c:int(y0+u),x0c:int(x0+u)]
            if A.size==0 or A.mean()<.45: continue
            c=np.bincount(I[A],minlength=len(PAL)).astype(float)
            for k,v in W.items(): c[k]*=v
            k=c.argmax(); out[y,x]=(*P[k],255)
    b=out[:,:,3].nonzero(); return Image.fromarray(out).crop((b[1].min(),b[0].min(),b[1].max()+1,b[0].max()+1))
def outline(im):
    w,h=im.size;o=Image.new('RGBA',(w+2,h+2));a=im.split()[3];d=Image.new('RGBA',im.size,(11,15,26,255))
    for q in((0,1),(2,1),(1,0),(1,2)):o.paste(d,q,a)
    o.paste(im,(1,1),a);return o
