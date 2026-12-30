# Pixel frames for the badger outfits. The body comes from the vector art (base.mjs, pix.py),
# is dressed once per direction in standing pose, and then animated, so clothes follow every frame.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pix import pix, outline
from PIL import Image, ImageDraw
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'out')
W,H,AX,AY=58,68,29,64
C=lambda h:(*[int(h[i:i+2],16) for i in(0,2,4)],255)
LET={'D':['110','101','101','101','110'],'E':['111','100','110','100','111'],'L':['100','100','100','100','111']}
R=44;SG=['aaa39c','f6f3ee','e5484d','7d7771','d8d2c8'];WH=['fffaf2','f6f3ee','d8d2c8']
DARK=['25232d','17151c'];LIGHT=['403c4c']

def strip(im,x0,y0,x1,y1,cols):
    p=im.load();S={C(c) for c in cols}
    for y in range(y0,min(y1,im.height)):
        for x in range(x0,min(x1,im.width)):
            if p[x,y] in S:p[x,y]=(0,0,0,0)
def largest(im):
    a=np.array(im);m=a[:,:,3]>0;seen=np.zeros_like(m,int);n=0;best=(0,0)
    for y0,x0 in zip(*m.nonzero()):
        if seen[y0,x0]:continue
        n+=1;st=[(y0,x0)];seen[y0,x0]=n;c=0
        while st:
            y,x=st.pop();c+=1
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    q=(y+dy,x+dx)
                    if 0<=q[0]<m.shape[0] and 0<=q[1]<m.shape[1] and m[q] and not seen[q]:seen[q]=n;st.append(q)
        best=max(best,(c,n))
    a[seen!=best[1]]=0;return Image.fromarray(a)
def bodies():
    f=pix('front',R);strip(f,20,0,40,15,SG);strip(f,0,14,4,26,WH)
    s=pix('side',R);strip(s,0,0,13,16,SG)
    b=pix('back',R);strip(b,0,0,16,16,SG)
    out={}
    for n,im,foot in(('down',f,19),('right',s,22),('up',b,19)):
        im=largest(im);cv=Image.new('RGBA',(W,H));cv.alpha_composite(im,(AX-foot,AY-im.height))
        out[n]=(cv,30 if n=='right' else AX-foot+im.width//2)
    return out

def hammer(st,back=False):
    im=Image.new('RGBA',(15,12),C(st['back'] if back else st['edge']));p=im.load()
    for y in range(1,9):
        for x in range(1,14):p[x,y]=C(st['back2'] if back else st['face'])
    if not back:
        for i,ch in enumerate('DEL'):
            for r,row in enumerate(LET[ch]):
                for c,b in enumerate(row):
                    if b=='1':p[2+i*4+c,2+r]=C(st['text'])
        for (x,y),c in st.get('extra',{}).items():p[x,y]=C(c)
    for x in range(15):p[x,11]=C(st['back3'] if back else st['low'])
    return im

def legs(im,k,mid,side):
    if k==0:return im
    y=AY-5;o=im.crop((0,0,W,H));o.paste((0,0,0,0),(0,y,W,H))
    L=im.crop((0,y,mid,H));Rr=im.crop((mid,y,W,H))
    if side:
        o.alpha_composite(L,(2 if k==1 else 0,y-(0 if k==1 else 1)));o.alpha_composite(Rr,(mid-(2 if k==1 else -1),y-(1 if k==1 else 0)))
    else:
        o.alpha_composite(L,(0,y-(2 if k==1 else 0)));o.alpha_composite(Rr,(mid,y-(2 if k==2 else 0)))
    return o
def mirror(im): # about the foot point, x -> 2*AX - x
    o=Image.new('RGBA',(W,H));m=im.transpose(Image.FLIP_LEFT_RIGHT);o.paste(m,(2*AX+1-W,0));return o
def frame(body,hx,hy,ham,st,behind=False,k=0,handle=None):
    B=body.copy();bob=1 if k else 0
    if bob:
        t=B.crop((0,0,W,AY-5));B.paste((0,0,0,0),(0,0,W,AY-5));B.paste(t.crop((0,1,W,AY-5)),(0,0))
        row=B.crop((0,AY-7,W,AY-6));B.paste(row,(0,AY-6))
    HM=Image.new('RGBA',(W,H))
    if handle:
        x0,y0,x1,y1=handle;n=max(abs(x1-x0),abs(y1-y0))
        for i in range(n+1):
            x=round(x0+(x1-x0)*i/n);y=round(y0+(y1-y0)*i/n)
            HM.putpixel((x,y),C(st['grip'][0]));HM.putpixel((x+1,y),C(st['grip'][1]))
    HM.alpha_composite(ham,(hx,hy-bob));cv=Image.new('RGBA',(W,H))
    for L in((HM,B) if behind else (B,HM)):cv.alpha_composite(outline(L).crop((1,1,W+1,H+1)))
    return cv
def frames(bod,st):
    z,zb=hammer(st),hammer(st,True);f,fm=bod['down'];s,sm=bod['right'];b,bm=bod['up'];o={}
    for k in(0,1,2):
        o[f'down-{k}']=frame(legs(f,k,fm,0),36,18,z,st,k=k)
        o[f'right-{k}']=frame(legs(s,k,sm,1),4,28,z,st,k=k)
        o[f'left-{k}']=frame(mirror(legs(s,k,sm,1)),39,28,z,st,k=k)
        o[f'up-{k}']=frame(legs(b,k,bm,0),7,17,zb,st,k=k)
    o['down-hit']=frame(f,35,48,z,st,handle=(40,46,41,50))
    o['right-hit']=frame(s,42,38,z,st,handle=(31,52,43,47))
    o['left-hit']=frame(mirror(s),2,38,z,st,handle=(26,52,14,47))
    o['up-hit']=frame(b,22,6,zb,st,behind=True,handle=(29,14,29,24))
    return o
PLAIN=dict(edge='aaa39c',face='f6f3ee',text='e5484d',low='7d7771',back='8f8880',back2='7d7771',back3='6a645e',grip=('c98f63','8a5a35'))

# ---- dressing ------------------------------------------------------------------
class Dress:
    def __init__(s,im):s.im=im.copy();s.p=s.im.load();s.d=ImageDraw.Draw(s.im)
    def dye(s,box,dark,light=None,only=None):
        x0,y0,x1,y1=box;D={C(c) for c in(only or DARK)};L={C(c) for c in LIGHT}
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                if s.p[x,y] in D:s.p[x,y]=C(dark)
                elif light and not only and s.p[x,y] in L:s.p[x,y]=C(light)
    def px(s,c,*pts):
        for x,y in pts:s.p[x,y]=C(c)
    def box(s,c,x0,y0,x1,y1):s.d.rectangle((x0,y0,x1,y1),fill=C(c))
    def on(s,c,x0,y0,x1,y1): # only where there is body already
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                if s.p[x,y][3]:s.p[x,y]=C(c)
    def shoes(s,top,toe,y=61,gap=(26,29)):
        for yy in range(y,64):
            for x in range(18,39):
                if s.p[x,yy][3] and not gap[0]<=x<=gap[1]:s.p[x,yy]=C(toe if yy==63 else top)
    def glass(s,c,x0,y0,x1,y1,edge):
        k=C(c)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                q=s.p[x,y]
                if x in(x0,x1) or y in(y0,y1):s.p[x,y]=C(edge)
                elif q[3]:
                    v=sum(q[:3])//3;s.p[x,y]=C('c9fbff' if v>200 else '7fe6c0' if v>110 else '1d7f95')
    def under(s,c,rows): # drawn behind the body
        u=Image.new('RGBA',(W,H));q=u.load()
        for y,(a,b) in rows.items():
            for x in range(a,b+1):q[x,y]=C(c)
        u.alpha_composite(s.im);s.im.paste(u,(0,0));s.p=s.im.load()
def front(d,st): # the drawn handle behind the raised fist
    d.px('fffaf2',(39,34));d.box(st[1],37,47,38,50)
def clean_back(d,g): # leftovers of the drawn hammer handle
    d.box(g[1],17,47,18,49)
    d.px('fffaf2',(16,33),(16,34),(17,34),(23,35))
def arc(d,c,pts):
    for a,b in zip(pts,pts[1:]):d.d.line((*a,*b),fill=C(c),width=2)

def crime(B):
    M,D,Y,K='7d2436','571524','ffcf3f','17151c'
    d=Dress(B['down']);front(d,('7b8494','5b6472'));d.dye((15,51,39,60),M,'94304a');d.dye((36,51,39,54),'403c4c')
    d.box('fffaf2',26,51,29,58);d.box(D,25,51,25,58);d.box(D,30,51,30,58)
    d.px(Y,(24,51),(25,52),(26,53),(29,53),(30,52),(31,51));d.box(Y,27,54,28,55);d.shoes('e5484d','fffaf2')
    d.box(K,18,32,25,32);d.box(K,19,33,25,35);d.box(K,20,36,24,36);d.box(K,28,32,36,32);d.box(K,29,33,35,35);d.box(K,30,36,34,36);d.box(K,25,32,28,32);d.px('5b6472',(20,33),(21,33),(20,34),(30,33),(31,33),(30,34));f=d.im
    d=Dress(B['right']);d.dye((20,52,34,60),M,'94304a');d.dye((29,56,33,58),'403c4c');d.on('403c4c',29,56,32,58);d.px('fffaf2',(31,56));d.px(M,(26,53))
    d.box('fffaf2',32,52,33,55);d.px(Y,(31,52),(32,53),(33,54));d.shoes('e5484d','fffaf2',gap=(27,27))
    d.box(K,22,33,31,33);d.box(K,30,33,36,34);d.box(K,30,35,36,36);d.box(K,31,37,35,37);d.px('5b6472',(31,34),(32,34),(31,35));s=d.im
    d=Dress(B['up']);clean_back(d,('7b8494','5b6472'));d.dye((15,47,42,60),M,'94304a');d.on('403c4c',39,46,43,49);d.px('fffaf2',(41,47));d.shoes('e5484d','fffaf2',60,gap=(27,30))
    d.box(K,16,33,20,33);d.box(K,38,33,42,33);b=d.im
    st=dict(edge='25232d',face=Y,text='25232d',low='17151c',back='25232d',back2='3a3745',back3='17151c',grip=('7b8494','5b6472'),extra={(x,y):Y for y in(9,10) for x in range(1,14) if (x+y)%4<2})
    return dict(down=f,right=s,up=b),st

def cyber(B):
    N,N2,CY,PK,BD='1b1a4a','2b2670','33e0ec','ff4f9a','4a3fb0'
    d=Dress(B['down']);front(d,('33e0ec','1c9fb0'));d.dye((15,51,39,60),N,N2);d.dye((36,51,39,54),'403c4c')
    d.box(CY,28,51,28,59);d.px(CY,(22,53),(23,53),(24,54),(34,53),(33,53),(32,54),(20,58),(21,58),(22,58),(33,58),(34,58),(32,58));d.shoes(PK,CY)
    d.glass(CY,30,39,38,46,CY);d.px(CY,(39,41),(40,41))
    arc(d,BD,[(13,35),(15,30),(20,26),(26,24),(31,24),(36,26),(40,30),(42,35)])
    for x in(11,40):d.box(PK,x,34,x+3,41);d.box(CY,x+1,36,x+2,39)
    f=d.im
    d=Dress(B['right']);d.dye((20,52,34,60),N,N2);d.on('403c4c',29,56,32,58);d.px('fffaf2',(31,56));d.px(N,(26,53));d.box(CY,33,52,33,59);d.px(CY,(26,59),(27,59),(28,59),(29,59),(27,54),(28,54));d.shoes(PK,CY,gap=(27,27))
    d.glass(CY,29,40,37,46,CY);d.box(CY,28,42,28,42)
    arc(d,BD,[(26,43),(26,36),(26,28)]);d.box(PK,23,41,28,47);d.box(CY,25,43,26,45);s=d.im
    d=Dress(B['up']);clean_back(d,('33e0ec','1c9fb0'));d.dye((15,47,42,60),N,N2);d.on('403c4c',39,46,43,49);d.px('fffaf2',(41,47));d.px(CY,(22,57),(23,57),(32,57),(33,57),(18,53),(19,53),(38,52),(37,52));d.shoes(PK,CY,60,gap=(27,30))
    arc(d,BD,[(14,35),(17,30),(22,26),(28,24),(32,24),(37,26),(41,30),(44,35)])
    for x in(12,42):d.box(PK,x,34,x+3,41);d.box(CY,x+(0 if x<20 else 3),36,x+(0 if x<20 else 3),39)
    b=d.im
    st=dict(edge='3a2a86',face='1b1a3d',text=CY,low='2a1f66',back='3a2a86',back2='2a1f66',back3='1b1a3d',grip=(CY,'1c9fb0'),extra={**{(1,y):PK for y in range(1,9)},**{(13,y):PK for y in range(1,9)}})
    return dict(down=f,right=s,up=b),st

def helmet(d,cx,face):
    S,S1,S2,Rr='c3cbd9','eef2f8','8691a8','e5484d'
    for i,w in enumerate((4,6,7,8,9,9,9)):d.box(S,cx-w,22+i,cx+w-1,22+i)
    for i,(a,b) in enumerate(((-3,-1),(-5,-3),(-6,-4),(-7,-5),(-7,-6))):d.box(S1,cx+a,22+i,cx+b,22+i)
    d.box(S2,cx-11,29,cx+10,30);d.box('6f7990',cx-11,31,cx+10,31)
    for x in range(cx-9,cx+10,4):d.px('fffaf2',(x,29))
    # plume
    k=1 if face>=0 else -1
    for (a,b,y) in((-1,1,21),(-1,1,20),(0,3,19),(0,6,18),(1,9,17),(2,9,16),(4,7,15)):
        x0,x1=sorted((cx+k*a,cx+k*b));d.box(Rr,x0,y,x1,y)
    d.px('b3172f',(cx,20),(cx,21),(cx+k*3,18),(cx+k*5,17))
def knight(B):
    A,A2,Rr,Wt,BR,Y='aeb8ca','c9d1df','e5484d','fffaf2','8a5a32','ffcf3f'
    d=Dress(B['down']);front(d,('a8683a','6e4526'));d.dye((15,51,39,60),'8691a8',A);d.dye((36,51,39,54),'403c4c')
    d.box(Rr,24,51,27,61);d.box(Wt,28,51,31,61);d.box(A2,19,51,22,53);d.box('8691a8',19,54,22,54);d.box(A2,33,51,35,53);d.box('8691a8',33,54,35,54)
    d.on(BR,19,57,34,57);d.box(Y,27,57,28,58);y=61
    d.shoes(A,'6f7990',62);d.box(Rr,26,61,27,61);d.box(Wt,28,61,29,61);helmet(d,27,-1);f=d.im
    d=Dress(B['right']);d.dye((20,52,34,60),'8691a8',A);d.on('403c4c',29,56,32,58);d.px('fffaf2',(31,56));d.px(A,(26,53))
    d.on(Rr,31,52,33,54);d.on(Rr,33,55,33,60);d.on(Rr,30,59,32,61);d.box(A2,25,52,29,54);d.box('8691a8',25,55,29,55);d.on(BR,25,58,28,58);d.on(BR,33,58,33,58);d.shoes(A,'6f7990',62,gap=(27,27));helmet(d,27,-1);s=d.im
    d=Dress(B['up']);clean_back(d,('a8683a','6e4526'));d.dye((15,47,42,60),'8691a8',A);d.on('403c4c',39,46,43,49);d.px('fffaf2',(41,47));d.on(BR,20,57,24,57);d.on(BR,32,57,34,57);d.shoes(A,'6f7990',61,gap=(27,30));helmet(d,29,1);b=d.im
    st=dict(edge='6f7990',face='c3cbd9',text='46506a',low='59627a',back='6f7990',back2='8691a8',back3='59627a',grip=('a8683a','6e4526'),extra={(1,1):'6f7990',(13,1):'6f7990',(1,8):'6f7990',(13,8):'6f7990'})
    return dict(down=f,right=s,up=b),st

def leaf(d,x,y,k): # k: -1 leans left, 1 right
    Y,O='ffcf3f','d9962e'
    d.px(Y,(x,y),(x,y-1),(x+k,y-1),(x+k,y-2),(x+k,y),(x+2*k,y-2));d.px(O,(x,y+1))
def odyssey(B):
    G,G2,O,Rr,Wt='e0a03a','f0bd5a','a96d18','d8394a','fffaf2'
    cape={y:(17-(y-53)//3,37+(y-53)//3) for y in range(53,62)}
    def laurel(d,L,Rg):
        for (x,y) in L:leaf(d,x,y,-1)
        for (x,y) in Rg:leaf(d,x,y,1)
    d=Dress(B['down']);front(d,('d9962e','a96d18'));d.dye((18,51,35,60),G,G2);d.on(Rr,20,51,34,52);d.on(O,21,56,34,56);d.px(O,(27,54),(27,55),(28,54),(23,54),(32,54))
    d.box(Wt,20,57,34,60)
    for x in range(22,34,3):d.box('d9cdc0',x,57,x,60)
    d.shoes('b9793a','7d4c1d',61);d.px('ffcf3f',(20,51),(21,51),(20,52),(21,52));d.under(Rr,cape)
    laurel(d,[(14,36),(15,33),(17,30),(20,28),(23,26)],[(41,36),(40,33),(38,31),(35,28),(32,26)]);f=d.im
    d=Dress(B['right']);d.dye((20,52,34,60),G,G2);d.on('403c4c',29,56,32,58);d.px('fffaf2',(31,56));d.px(G,(26,53))
    for y in range(51,61):d.box(Rr,21-(y-51)//3,y,25,y)
    d.on(Rr,25,51,33,52);d.on(O,26,57,28,57);d.on(O,33,57,33,57);d.on(Wt,26,58,34,60);d.px('d9cdc0',(28,59),(28,60),(31,59),(31,60));d.on('403c4c',30,58,32,58);d.shoes('b9793a','7d4c1d',61,gap=(27,27));d.px('ffcf3f',(26,52),(27,52),(26,53),(27,53))
    laurel(d,[(20,40),(21,37),(23,34),(26,31)],[(36,36),(34,33),(31,31)]);d.on('d9962e',20,41,24,41);s=d.im
    d=Dress(B['up']);clean_back(d,('d9962e','a96d18'));d.dye((15,47,42,55),G,G2);d.on('403c4c',39,46,43,49);d.px('fffaf2',(41,47));d.shoes('b9793a','7d4c1d',61,gap=(27,30))
    for y in range(52,62):
        for x in range(20-(y-52)//3,36+(y-52)//3):
            if d.p[x,y]!=C('fffaf2'):d.p[x,y]=C(Rr)
    for y in range(55,62):
        for x in(20,36-1):d.px('b02a3a',(x,y))
    laurel(d,[(15,36),(16,33),(18,30),(21,28),(24,26)],[(43,36),(42,33),(40,31),(37,29),(34,27)]);b=d.im
    st=dict(edge=O,face='fff4dc',text='c4472f',low='7d4c1d',back=O,back2='d9962e',back3='7d4c1d',grip=('d9962e','a96d18'),extra={(x,8):'d9962e' for x in range(1,14) if x%3})
    return dict(down=f,right=s,up=b),st

ORDER=['down-0','down-1','down-2','down-hit','right-0','right-1','right-2','right-hit','left-0','left-1','left-2','left-hit','up-0','up-1','up-2','up-hit']
def sheet(fr,out,Z=5):
    S=Image.new('RGBA',(W*Z*4,H*Z*4),(225,228,235,255))
    for i,n in enumerate(ORDER):S.alpha_composite(fr[n].resize((W*Z,H*Z),0),((i%4)*W*Z,(i//4)*H*Z))
    S.save(out)
if __name__=='__main__':
    B=bodies();ref=os.path.join(HERE,'../../../../shared/assets/player/')
    fr=frames(B,PLAIN)
    for n in ORDER:
        r=np.array(Image.open(ref+n+'.png').convert('RGBA'));q=np.array(fr[n]);print(n,'same' if (r==q).all() else f'{(r!=q).any(-1).sum()} px differ')
    base={k:v[0] for k,v in B.items()}
    for name,fn in(('crime',crime),('cyber',cyber),('knight',knight),('odyssey',odyssey)):
        im,st=fn(base);fr=frames({k:(im[k],B[k][1]) for k in im},st)
        os.makedirs(OUT+f'/{name}',exist_ok=True)
        for n in ORDER:fr[n].save(OUT+f'/{name}/{n}.png')
        sheet(fr,OUT+f'/{name}.png')
    S=Image.new('RGBA',(W*8*4,56*8*2),(225,228,235,255))
    for i,n in enumerate(('crime','cyber','knight','odyssey')):
        for j,f in enumerate(('down-0','right-0')):
            S.alpha_composite(Image.open(OUT+f'/{n}/{f}.png').crop((0,12,W,H)).resize((W*8,56*8),0),(i*W*8,j*56*8))
    S.save(OUT+'/all.png')
