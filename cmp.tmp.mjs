import { build } from 'esbuild';
const load=async (d)=>{const r=await build({stdin:{contents:`export * from './games/xiangqi/src/search'; export * from './games/xiangqi/src/rules';`,resolveDir:d,loader:'ts'},bundle:true,format:'esm',write:false});return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'))};
const o=await load('/tmp/old'),n=await load(process.cwd());
for(const [name,h] of Object.entries({usual:{},swim:{swim:true,retreat:true},slow:{slow:20}})){
 for(const x of [o,n]){Object.assign(x.HOUSE,{swim:false,retreat:false,slow:120},h);x.table()}
 const t=[0,0,0];let bad=[0,0],tot=0,lead=0,levels=0;
 for(let i=0;i<(+process.argv[2]||16);i++){const g=new o.Game(),g2=new n.Game();let d=(i+1)*7919;const len=4+(i*11)%110;
  while(!g.end&&g.log.length<len){const m=o.think(g,0,d++,0.4);g.play(m);g2.play(m)} if(g.end)continue;
  const all=g.moves(),N=60000;tot++;let c=i;const rnd=()=>{let k=7;return ()=>((k=k*31%101)/10)};
  let q=performance.now();const s=new o.Search(g),r=s.best(all,N,40,rnd());t[0]+=performance.now()-q;const x=JSON.stringify([r.m,r.v,r.depth,s.nodes]);
  for(const p of [1,0]){n.mind.plainly=!!p;n.mind.f;q=performance.now();const r2=n.best(g2,all,N,40,rnd());t[1+ +!p]+=performance.now()-q;const y=JSON.stringify([r2.m,r2.v,r2.depth,r2.nodes]);if(x!==y){bad[p]++;if(bad[p]<3)console.log(i,x,y)}}
  for(const side of [0,1])if(o.ahead(g,side)!==n.ahead(g2,side))lead++;
  for(const k of [0,1])if(o.think(g,k,i,1)!==n.think(g2,k,i,1))levels++}
 console.log(name,tot,'different wasm,js',bad,'lead',lead,'levels',levels,'ms old,js,wasm',t.map(v=>Math.round(v/tot)))}
