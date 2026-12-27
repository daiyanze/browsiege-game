import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
// usage: node base.mjs <folder with front.svg, side.svg, back.svg and swing.svg>
const src=process.argv[2],out0=new URL('out/s/',import.meta.url).pathname;fs.mkdirSync(out0,{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const p=await b.newPage({viewport:{width:1000,height:1000}});
const f=n=>'data:image/svg+xml;base64,'+fs.readFileSync(`${src}/${n}.svg`).toString('base64');
// majority-vote pixelation of vector art
const out=await p.evaluate(async(srcs)=>{const res={};for(const [n,s] of srcs){const i=new Image();i.src=s;await i.decode();const c=document.createElement('canvas');c.width=960;c.height=Math.round(960*i.height/i.width);const x=c.getContext('2d');x.drawImage(i,0,0,c.width,c.height);
const d=x.getImageData(0,0,c.width,c.height).data;let a=1e9,b=1e9,e=0,g=0;for(let y=0;y<c.height;y++)for(let q=0;q<c.width;q++)if(d[(y*c.width+q)*4+3]>128){a=Math.min(a,q);e=Math.max(e,q);b=Math.min(b,y);g=Math.max(g,y)}
res[n]={w:i.width,h:i.height,box:[a,b,e,g],url:c.toDataURL()}}return res},['front','side','back','swing'].map(n=>[n,f(n)]));
for(const n in out){fs.writeFileSync(`${out0}${n}.png`,Buffer.from(out[n].url.split(',')[1],'base64'));console.log(n,out[n].w,out[n].h,out[n].box)}
await b.close();
