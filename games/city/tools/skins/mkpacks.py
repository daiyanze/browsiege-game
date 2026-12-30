import json,os,shutil,sys
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from PIL import Image,ImageDraw
from pix import outline
OUT=os.path.join(HERE,'../../packs')
D={k:dict(idle=f'{k}-0.png',walk=[f'{k}-1.png',f'{k}-0.png',f'{k}-2.png',f'{k}-0.png'],attack=f'{k}-hit.png') for k in('down','right','left','up')}
D={k:{a:(['player/'+x for x in b] if isinstance(b,list) else 'player/'+b) for a,b in v.items()} for k,v in D.items()}
def man(id,name,about,author='Browsiege'):
    d=f'{OUT}/{id}';shutil.rmtree(d,ignore_errors=True);os.makedirs(d+'/player')
    s=json.dumps(dict(format=1,id=id,name=name,author=author,version='1.0.0',about=about,player=dict(scale=1.5,anchor=[29,64],**D)),ensure_ascii=False,indent=2)
    open(d+'/pack.json','w').write(s+'\n');return d
LIC='''Browsiege 美术包
https://daiyanze.github.io/browsiege/packs.html

免费供个人使用，可以在直播、视频和截图里出现。
请不要转卖，也不要把图片单独拿去做商品。
'''
for src,id,name,about in (('crime','badger-crime','现代犯罪','墨镜、金链子和酒红外套，锤子贴了警示条。'),('cyber','badger-cyber','赛博朋克','霓虹耳机、单片目镜和发光的 DEL。'),('knight','badger-knight','中世纪','红羽毛头盔、罩袍和铆钉铁锤。'),('odyssey','badger-odyssey','奥德赛','金色桂冠、红披风和希腊花纹战锤。')):
    d=man(id,name,about)
    for f in os.listdir(f'{HERE}/out/{src}'):shutil.copy(f'{HERE}/out/{src}/{f}',d+'/player/')
    open(d+'/LICENSE.txt','w').write(LIC)

# ---- template: a plain figure anyone may redraw
W,H,AX,AY=58,68,29,64
d=man('my-pack','我的美术包','在这里写一句介绍。','你的名字')
C=dict(skin='#f4d3b0',shirt='#8fb7ff',arm='#6f97e6',leg='#5a6480',shoe='#39415c',face='#2a2f42',stick='#a8683a',head='#ffd75e')
def fig(k,step,hit):
    im=Image.new('RGBA',(W,H));q=ImageDraw.Draw(im);b=1 if step else 0
    side=k in('right','left');R=lambda c,x0,y0,x1,y1:q.rectangle((x0,y0,x1,y1),fill=C[c])
    for i,x in enumerate((AX-6,AX+2) if not side else (AX-4,AX)):
        up=2 if step==i+1 else 0;dx=(2 if step==i+1 else 0) if side else 0
        R('leg',x+dx,56,x+4+dx,61-up);R('shoe',x+dx,62-up,x+4+dx,63-up)
    R('shirt',AX-8,42-b,AX+8,56-b)
    q.ellipse((AX-12,20-b,AX+12,43-b),fill=C['skin'])
    if k=='down':
        for x in(AX-6,AX+4):R('face',x,31-b,x+2,34-b)
        R('face',AX-2,38-b,AX+2,38-b)
    if side:R('face',AX+6,31-b,AX+8,34-b);R('face',AX+7,38-b,AX+10,38-b)
    # hand and stick
    if k=='up' and hit:
        R('stick',AX+9,16,AX+10,42);R('head',AX+5,8,AX+15,15);R('arm',AX+8,40,AX+12,48)
    elif hit and k=='down':R('arm',AX+8,44,AX+12,50);R('stick',AX+10,48,AX+11,56);R('head',AX+6,54,AX+16,61)
    elif hit:R('arm',AX+4,46,AX+14,49);R('stick',AX+12,47,AX+19,48);R('head',AX+18,42,AX+25,53)
    else:
        R('stick',AX+11,20-b,AX+12,50-b);R('head',AX+7,12-b,AX+17,20-b);R('arm',AX+8,44-b,AX+13,50-b)
        if not side:R('arm',AX-12,44-b,AX-9,51-b)
    if k=='left':
        m=im.transpose(Image.FLIP_LEFT_RIGHT);im=Image.new('RGBA',(W,H));im.paste(m,(2*AX+1-W,0))
    return outline(im).crop((1,1,W+1,H+1))
fr={}
for k in('down','right','left','up'):
    for n,s,h in(('0',0,0),('1',1,0),('2',2,0),('hit',0,1)):
        im=fig(k,s,h);fr[f'{k}-{n}']=im;im.save(f'{d}/player/{k}-{n}.png')
open(d+'/README.txt','w').write('''Browsiege 空白模板包
====================

1. 把 player 文件夹里的 16 张图换成你画的。文件名不变，就不用改别的。
2. 打开 pack.json，改 id（只能用小写字母、数字和连字符）、name、author 和 about。
   id 不能和别的包一样，不然会互相覆盖。
3. 把整个文件夹压缩成 zip。
4. 在 Browsiege 的设置页点“导入美术包”，选这个 zip。

图片要求
--------
- PNG，背景透明，所有图片尺寸相同。模板是 58×68 像素，每边最多 128。
- 所有图片加起来最多 62 种颜色。关掉抗锯齿，不要用渐变和半透明。
- 两脚之间的落地点在 (29, 64)，也就是 pack.json 里的 anchor。
- scale 是放大倍数。模板的 1.5 表示图里 1 个像素在屏幕上占 1.5 个像素。
- 放大以后，角色从落地点算起，左右各不超过 46，往上不超过 100，往下不超过 16。

文件名
------
down 朝下、right 朝右、left 朝左、up 朝上
-0 站着    -1 和 -2 走路的两步    -hit 挥锤

行走顺序是 1、0、2、0。想多画几帧，就在 pack.json 的 walk 里多写几个文件名，
最多 16 个。所有图片加起来最多 40 张。

包里只能放 pack.json、PNG 图片、README.txt 和 LICENSE.txt。
美术包只换样子，不能改碰撞范围、速度和伤害。

这个模板可以随意修改、发布和售卖，不用署名。请只用你有权使用的图。
''')
for f in os.listdir(OUT):
    if os.path.isdir(f'{OUT}/{f}'):
        n=len(os.listdir(f'{OUT}/{f}/player'));assert n==16,(f,n)
S=Image.new('RGBA',(W*5*4,H*5*4),(225,228,235,255))
for i,(n,im) in enumerate(fr.items()):S.alpha_composite(im.resize((W*5,H*5),0),((i%4)*W*5,(i//4)*H*5))
S.save(f'{HERE}/out/template.png')
