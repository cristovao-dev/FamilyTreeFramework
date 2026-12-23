// @ts-nocheck
// Operações sobre a árvore (adicionar, editar, remover pessoas). Um só sítio para os dois modos:
// o Worker importa este ficheiro e scripts/build-page.mjs copia-o para dentro da página.
export const lshort=n=>{const w=n.trim().split(/\s+/);return(w.length>2?w[0]+' '+w[w.length-1]:n.trim()).slice(0,40)};
// Ids aleatórios: o de uma pessoa removida nunca volta a ser usado (fotografias e links antigos não passam para outra).
const lnid=d=>{const u=new Set(d.people.map(p=>p.id));let id;do id='n'+[...crypto.getRandomValues(new Uint8Array(4))].map(b=>b.toString(16).padStart(2,'0')).join('');while(u.has(id));return id};
const lfree=(d,r,x0)=>{const row=d.people.filter(p=>p.r===r).map(p=>p.x),ok=x=>row.every(y=>Math.abs(y-x)>=.99);for(let k=0;k<400;k++)for(const x of[x0+k,x0-k])if(ok(x))return x;return Math.max(...row)+1};
const lget=(d,id)=>d.people.find(p=>p.id===id);
const lnew=(d,r,x,s,v)=>{if(!v.n)throw new Error('Escreve o nome.');if(v.b&&v.d&&v.b>v.d)throw new Error('A data de nascimento é depois da de falecimento.');const p={id:lnid(d),r,x,s,rel:'Pessoa',n:v.n,sh:lshort(v.n)};if(v.g)p.g=v.g;if(v.b)p.b=v.b;d.people.push(p);return p};
export const LOPS={
 child(d,id,v){const P=lget(d,id);let c=d.couples.find(c=>c[0]===id||c[1]===id);if(!c){c=[id,null,[]];d.couples.push(c)}
  const o=lget(d,c[0]===id?c[1]:c[0]),k=lnew(d,P.r+1,lfree(d,P.r+1,o?(o.x+P.x)/2:P.x),P.s,v);c[2].push(k.id);return k.id},
 partner(d,id,v){const P=lget(d,id),k=lnew(d,P.r,lfree(d,P.r,P.x+1),P.s,v);
  const c=d.couples.find(c=>c[0]===id&&!c[1]);if(c)c[1]=k.id;else d.couples.push([id,k.id,[]]);return k.id},
 parent(d,id,v){const P=lget(d,id),c=d.couples.find(c=>c[2].includes(id));
  if(!c){const k=lnew(d,P.r-1,lfree(d,P.r-1,P.x),P.s,v);d.couples.push([k.id,null,[id]]);return k.id}
  if(c[1])throw new Error('Esta pessoa já tem os dois pais na árvore.');
  const o=lget(d,c[0]),k=lnew(d,P.r-1,lfree(d,P.r-1,o.x+1),P.s,v);c[1]=k.id;return k.id},
 edit(d,id,v){const P=lget(d,id);if('n' in v&&!v.n&&P.n)throw new Error('O nome não pode ficar vazio.');
  for(const k of['n','sh','b','bd','pl','d','note','g'])if(k in v){if(v[k])P[k]=v[k];else if(k!=='n')delete P[k]}
  if(P.n&&!P.sh)P.sh=lshort(P.n);
  if(P.b&&P.d&&P.b>P.d)throw new Error('A data de nascimento é depois da de falecimento.');return id},
 remove(d,id){if((d.config.egos||[]).slice(0,2).some(e=>(e.key||e.id)===id))throw new Error('A pessoa central não se remove; edita os dados dela.');
  if(d.couples.some(c=>(c[0]===id||c[1]===id)&&c[2].length&&!(c[0]===id?c[1]:c[0])))throw new Error('Remove primeiro os filhos desta pessoa.');
  d.people=d.people.filter(p=>p.id!==id);
  d.couples.forEach(c=>{c[2]=c[2].filter(x=>x!==id);if(c[0]===id){c[0]=c[1];c[1]=null}else if(c[1]===id)c[1]=null});
  d.couples=d.couples.filter(c=>c[0]);d.sibl=(d.sibl||[]).filter(s=>!s.includes(id));
  d.casn=d.casn||{};for(const m of[d.cas,d.casn])for(const k of Object.keys(m))if(k.split('|').includes(id))delete m[k];
  d.jump=(d.jump||[]).filter(j=>j[0]!==id);d.config.egos=(d.config.egos||[]).filter(e=>(e.key||e.id)!==id);
  const link=new RegExp('\\[\\['+id+'\\|([^\\]]*)\\]\\]','g');
  d.people.forEach(p=>{for(const k in p)if(typeof p[k]==='string')p[k]=p[k].replace(link,'$1')});
  for(const k in d.casn)d.casn[k]=d.casn[k].replace(link,'$1')}};
