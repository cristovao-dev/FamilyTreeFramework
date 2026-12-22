{
const TREE=/*TREE*/null;
const API=/*API*/false;
// Só no modo aberto (sem servidor): o botão "Limpar árvore" guarda neste browser a escolha da árvore em branco.
const BRANCO=!API&&(()=>{try{return localStorage.getItem('arvore-modelo')==='branco'}catch(err){return false}})();
if(BRANCO){const B=/*BLANK*/null;for(const k in TREE)delete TREE[k];Object.assign(TREE,B)}
// Edições feitas neste browser (modo aberto): a árvore inteira, guardada em localStorage.
if(!API)try{const d=JSON.parse(localStorage.getItem('arvore-dados')||'null');if(d&&Array.isArray(d.people)&&d.config){for(const k in TREE)delete TREE[k];Object.assign(TREE,d)}}catch(err){}
const BASE=JSON.parse(JSON.stringify(TREE));
// Bloqueio da edição (modo aberto): se o build levar o hash de EDIT_CODE, só se edita depois de o código ser aceite neste separador.
const EL=/*EDITLOCK*/null;
const lockedNow=()=>{if(!EL)return false;try{return sessionStorage.getItem('arvore-edit')!=='1'}catch(err){return true}};
const CONF=Object.assign({titulo:'Árvore genealógica',ficheiro:'arvore',egos:[],lados:{p:'Um lado',m:'O outro lado'},ramos:{p:'Um ramo',m:'O outro ramo'}},TREE.config||{});
const people=TREE.people,couples=TREE.couples,sibl=TREE.sibl,CAS=TREE.cas,CASN=TREE.casn||{};
const SHARE=/*SHARE*/null,WHO=/*WHO*/"",ME=/*ME*/"",EDITS=/*EDITS*/null||{},PERM=/*PERM*/null||{},CONTACT=/*CONTACT*/null||{};
{const b=document.getElementById('tpl');if(b&&!API){b.hidden=false;b.textContent=BRANCO?'Carregar exemplo':'Limpar árvore';b.onclick=()=>{if(lockedNow()){alert('Desbloqueia a edição primeiro.');return}if(!confirm(BRANCO?'Voltar à família de exemplo? As alterações feitas neste browser perdem-se.':'Limpar a árvore e começar em branco? As alterações feitas neste browser perdem-se.'))return;try{localStorage.removeItem('arvore-dados');if(BRANCO)localStorage.removeItem('arvore-modelo');else localStorage.setItem('arvore-modelo','branco');sessionStorage.removeItem('arvore-sel');sessionStorage.removeItem('arvore-col:'+WHO)}catch(err){}location.hash='';location.reload()}}}
if(!PERM.admin){document.getElementById('t-adm')?.remove();document.getElementById('p-adm')?.remove()}
people.forEach(p=>{const c=CONTACT[p.id];if(c&&c.pf)p.pf=c.pf});
people.forEach(p=>{const e=EDITS[p.id];if(e)for(const k in e){if(k[0]==='_')continue;if(e[k]===''||e[k]===null)delete p[k];else p[k]=e[k]}});
const fotoURL=p=>(SHARE?'/p/'+SHARE.t+'/foto/':'/foto/')+p.id+'?v='+p.foto;
// r em tree.json: 0 = tetravós do casal central, 5 = o casal central; gerações mais antigas têm r negativo.
// g guarda esse valor; r passa a contar a partir da geração mais antiga (0 = linha de cima).
const R0=Math.min(...people.map(p=>p.r)),GEN=['Tetravós','Trisavós','Bisavós','Avós','Pais','Vocês','Filhos','Netos'],OLD=['Pentavós','Hexavós','Heptavós','Octavós','Eneavós','Decavós','Undecavós','Dodecavós','Tridecavós','Tetradecavós','Pentadecavós','Hexadecavós','Heptadecavós','Octadecavós','Eneadecavós','Icosavós'];
const genLabel=g=>g>=0?(GEN[g]||''):(OLD[-g-1]||(5-g)+'.ª geração acima');
people.forEach(p=>{p.gen=p.r;p.r-=R0});
people.forEach(p=>{if(p.gen<=2||p.d||(CONF.falecidos||[]).includes(p.id))p.dec=true});
const rows=[...Array(Math.max(...people.map(p=>p.r))+1)].map((_,i)=>genLabel(i+R0));
function casOf(a,b){return CAS[a+'|'+b]||CAS[b+'|'+a]||null}
function casnOf(a,b){return CASN[a+'|'+b]||CASN[b+'|'+a]||null}
function WED(){return Object.entries(CAS).map(([k,t])=>{const[a,b]=k.split('|');if(!byId[a]||!byId[b])return null;const{y,m,d}=pd(t);return{A:byId[a],B:byId[b],t,x:{y,m,d}}}).filter(Boolean)}
{const S=new Set(people.map(p=>p.id));for(let i=couples.length-1;i>=0;i--){const c=couples[i];if(!S.has(c[0])){c[0]=c[1];c[1]=null}if(c[1]&&!S.has(c[1]))c[1]=null;c[2]=c[2].filter(x=>S.has(x));if(!c[0]||!S.has(c[0])||(!c[1]&&!c[2].length))couples.splice(i,1)}for(let i=sibl.length-1;i>=0;i--)if(!S.has(sibl[i][0])||!S.has(sibl[i][1]))sibl.splice(i,1);if(SHARE){const r0=Math.min(...people.map(p=>p.r));people.forEach(p=>p.r-=r0);rows.splice(0,r0);rows.length=Math.max(...people.map(p=>p.r))+1}}
const W=172,CW=156,CH=96,RH=150,PADX=96-Math.min(...people.map(p=>p.x))*W,PADY=40;
let stageW=PADX+(Math.max(...people.map(p=>p.x))+1)*W+8;const stageH=PADY+(rows.length-1)*RH+CH+20;
const byId=Object.fromEntries(people.map(p=>[p.id,p]));
const XP=p=>p.X??p.x,cx=p=>PADX+XP(p)*W+CW/2,top=p=>PADY+p.r*RH;
// Tamanho de cada geração (1 = normal): as mais antigas do que a que está no meio da vista encolhem e ficam mais juntas (ver rsUpd).
// FX (quando ativo): xc, o meio da vista na horizontal, e y(), que leva cada altura para a posição já comprimida.
// dcx/dcy: centro do cartão no ecrã; tE/bE/hw: topo, fundo e meia largura do cartão já encolhido.
let FX=null;const RS=[],fR=r=>RS[r]||1,fOf=p=>fR(p.r),xD=(x,r)=>FX?FX.xc+(x-FX.xc)*fR(r):x,yD=y=>FX?FX.y(y):y,
 dcx=p=>xD(cx(p),p.r),dcy=p=>yD(top(p)+CH/2),tE=p=>dcy(p)-CH*fOf(p)/2,bE=p=>dcy(p)+CH*fOf(p)/2,hw=p=>CW*fOf(p)/2;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return{y,m,d}};
const fmt=s=>{const{y,m,d}=pd(s);return String(d).padStart(2,'0')+'/'+String(m).padStart(2,'0')+'/'+y};
const age=s=>{const{y,m,d}=pd(s),t=new Date();let a=t.getFullYear()-y;if(t.getMonth()+1<m||(t.getMonth()+1===m&&t.getDate()<d))a--;return a};

const stage=document.getElementById('stage'),svg=document.getElementById('lines'),sizer=document.getElementById('sizer'),wrap=document.getElementById('wrap'),info=document.getElementById('info');
stage.style.width=stageW+'px';stage.style.height=stageH+'px';
svg.setAttribute('width',stageW);svg.setAttribute('height',stageH);

const known=people.filter(p=>p.n).length;
document.getElementById('prog').style.width=(known/people.length*100)+'%';
document.getElementById('progt').innerHTML='<b>'+known+' de '+people.length+'</b> pessoas preenchidas';

let html=rows.map((r,i)=>'<div class="lbl rl" role="button" tabindex="0" aria-pressed="false" title="Realçar esta geração" data-r="'+i+'" style="left:0;width:80px;top:'+(PADY+i*RH+CH/2-10)+'px">'+r+'</div>').join('');
html+='<div class="lbl" id="lsP" style="left:96px;width:'+(PADX-96+4*W-16)+'px;top:6px">'+esc(CONF.lados.p)+'<i style="background:var(--pside)"></i></div>';
html+='<div class="lbl" id="lsM" style="left:'+(PADX+4*W)+'px;width:'+(stageW-PADX-4*W-24)+'px;top:6px">'+esc(CONF.lados.m)+'<i style="background:var(--mside)"></i></div>';
html+=people.map(p=>{
 const l=PADX+p.x*W,t=top(p),e=!p.n;
 const sub=e?(p.hint?'Apelido provável: '+p.hint:'Por preencher'):([p.b&&'n. '+pd(p.b).y,p.cy&&'n. '+p.cy,p.bd&&'aniv. '+p.bd.replace(/ de (\S{3})\S*/,' $1.'),p.d&&'f. '+pd(p.d).y,p.pl].filter(Boolean).join(' · ')||'Data por saber');
 return '<button class="p'+(e?' empty':'')+(p.ex?' ex':'')+'" data-id="'+p.id+'" data-s="'+p.s+'" data-r="'+p.r+'" style="left:'+l+'px;top:'+t+'px">'+
 (p.foto?'<img class="ph" src="'+fotoURL(p)+'" alt="" loading="lazy">':'')+'<b>'+(p.dec?'† ':'')+esc(e?p.ph:p.sh)+'</b><small>'+esc(sub)+'</small><em></em></button>'}).join('');
stage.insertAdjacentHTML('beforeend',html);
// Carregar no título de uma geração realça essa linha e esbate as outras; carregar outra vez volta ao normal.
// A geração realçada também se vê no minimapa e fica no endereço da página.
var rowSel=null;
function setRowTo(r){rowSel=r;document.getElementById('wrap').classList.toggle('row-on',rowSel!==null);
 stage.querySelectorAll('.rl').forEach(l=>{const on=l.dataset.r===rowSel;l.classList.toggle('on',on);l.setAttribute('aria-pressed',on)});
 stage.querySelectorAll('.p[data-r]').forEach(b=>b.classList.toggle('onr',b.dataset.r===rowSel));
 const M=document.getElementById('mini');if(M){M.classList.toggle('row-on',rowSel!==null);M.querySelectorAll('rect[data-r]').forEach(x=>x.classList.toggle('onr',x.dataset.r===rowSel))}
 if(typeof updHash==='function')updHash()}
{const setRow=r=>setRowTo(rowSel===r?null:r);
 stage.addEventListener('click',e=>{const l=e.target.closest('.rl');if(l)setRow(l.dataset.r)});
 stage.addEventListener('keydown',e=>{const l=e.target.closest('.rl');if(l&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setRow(l.dataset.r)}})}

var COL=new Set(),UP=new Set(),HID=new Set(),CFG='',LN=new Map();
/** Faixas das linhas pais→filhos: na mesma geração, ligações que se cruzam ou tocam passam a alturas diferentes. */
function lanes(V){const L=new Map(),rows={};
 couples.forEach(([a,b,k0],i)=>{const kids=k0.filter(V);if(!kids.length||(!V(a)&&!(b&&V(b))))return;const A=byId[a],mx=b?(dcx(A)+dcx(byId[b]))/2:dcx(A),xs=kids.map(k=>dcx(byId[k]));(rows[A.r]=rows[A.r]||[]).push([i,Math.min(mx,...xs),Math.max(mx,...xs)])});
 for(const r in rows){const iv=rows[r].sort((p,q)=>p[1]-q[1]),ends=[],k={};
  for(const[i,lo,hi]of iv){let j=ends.findIndex(e=>e<lo-24);if(j<0){j=ends.length;ends.push(hi)}else ends[j]=hi;k[i]=j}
  const n=ends.length,st=n>1?Math.min(10,44/(n-1)):0;for(const[i]of iv)L.set(i,(k[i]-(n-1)/2)*st)}
 return L}
function drawLines(){const V=x=>!HID.has(x);let d='',dx='';LN=lanes(V);
for(const[ci,[a,b,k0,dy0]]of couples.entries()){const kids=k0.filter(V),dy=(dy0||0)+(LN.get(ci)||0);
 if(!b){if(!V(a)||!kids.length)continue;const A=byId[a],x=dcx(A),mY=yD(top(A)+CH+(RH-CH)/2+(dy||0));d+='M'+x+' '+bE(A)+'V'+mY;for(const k of kids)d+='M'+x+' '+mY+'H'+dcx(byId[k])+'V'+tE(byId[k]);continue}
 const A=byId[a],B=byId[b],y=dcy(A),x1=dcx(A)+hw(A),x2=dcx(B)-hw(B),mx=(dcx(A)+dcx(B))/2;
 if(V(a)&&V(b)){if(isEx(a,b))dx+='M'+x1+' '+y+'H'+x2;else d+='M'+x1+' '+y+'H'+x2}
 if(!kids.length||(!V(a)&&!V(b)))continue;
 const midY=yD(top(A)+CH+(RH-CH)/2+(dy||0));
 d+='M'+mx+' '+y+'V'+midY;
 const xs=kids.map(k=>dcx(byId[k]));
 d+='M'+Math.min(mx,...xs)+' '+midY+'H'+Math.max(mx,...xs);
 for(const k of kids)d+='M'+dcx(byId[k])+' '+midY+'V'+tE(byId[k]);
}
const ds=sibl.map(([a,b],i)=>{if(!V(a)||!V(b))return'';const A=byId[a],B=byId[b],y=yD(top(A)-12-8*i);return 'M'+dcx(A)+' '+tE(A)+'V'+y+'H'+dcx(B)+'V'+tE(B)}).join('')+dx;
svg.innerHTML='<path d="'+d+'" fill="none" stroke="var(--line)" stroke-width="2"/><path d="'+ds+'" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="6 5"/>'+
couples.filter(c=>c[1]&&V(c[0])&&V(c[1])).map(([a,b])=>{const A=byId[a],B=byId[b];return '<circle cx="'+(dcx(A)+dcx(B))/2+'" cy="'+dcy(A)+'" r="'+(5*fOf(A))+'" fill="var(--gold)"/>'}).join('')+'<path id="hl" fill="none" stroke="var(--gold)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'}
drawLines();

const parentsOf=id=>couples.find(c=>c[2].includes(id));
const childrenOf=id=>couples.filter(c=>c[0]===id||c[1]===id).flatMap(c=>c[2]);
const nm=id=>{const p=byId[id];return p.n?p.sh:p.ph};
const FN=CONF.nomesProprios||{};
people.forEach(p=>p.g=p.g==='f'||p.g==='m'?p.g:'m');
const par={},sp={};
couples.forEach(([a,b,k])=>{k.forEach(c=>par[c]=[a,b].filter(Boolean));if(b){(sp[a]=sp[a]||[]).push(b);(sp[b]=sp[b]||[]).push(a)}});
sibl.forEach(([a,b],i)=>{const k=par[a]||par[b]||['_s'+i];if(!par[a])par[a]=k;if(!par[b])par[b]=k});
const AC={};
// --- referências a pessoas nos textos da ficha ("casado com a Teresa" → ficha da Teresa)
const ref=id=>'<button type="button" class="ref" data-ref="'+id+'">'+esc(nm(id))+'</button>';
let REFIX=null;
function refIndex(){if(REFIX)return REFIX;
 const keys=new Map(),add=(k,id,one)=>{k=(k||'').trim();if(k.length<3)return;const e=keys.get(k)||{ids:new Set(),one};e.ids.add(id);if(!one)e.one=false;keys.set(k,e)};
 // Nomes próprios que também aparecem no fim de outros nomes ("Ana Maria") mas que, sozinhos, são o nome de alguém.
 const GIVEN=new Set(['Maria','Conceição','Isabel','Paulo','Manuel','Manoel','José','António','João','Francisco']);
 const last=new Set(people.filter(p=>p.n&&p.n.includes(' ')).map(p=>p.n.split(' ').pop()));
 people.forEach(p=>{if(!p.n)return;add(p.n,p.id,!p.n.includes(' '));if(p.sh!==p.n)add(p.sh,p.id,true);if(FN[p.id])add(FN[p.id],p.id,true);
  const f=p.n.split(' ')[0];if(f!==p.n&&(!last.has(f)||GIVEN.has(f)))add(f,p.id,true);const g=givenOf(p);if(g&&g!==f)add(g,p.id,true)});
 const adj={},link=(a,b)=>{if(!a||!b||a===b)return;(adj[a]=adj[a]||new Set()).add(b);(adj[b]=adj[b]||new Set()).add(a)};
 couples.forEach(([a,b,k])=>{link(a,b);k.forEach(c=>{link(a,c);link(b,c);k.forEach(d=>link(c,d))})});sibl.forEach(([a,b])=>link(a,b));
 const ks=[...keys.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 return REFIX={keys,adj,re:ks.length?new RegExp('(?<![\\p{L}\\p{N}])('+ks.join('|')+')(?![\\p{L}\\p{N}])','gu'):null}}
function dist(from){const d=new Map([[from,0]]),q=[from],{adj}=refIndex();while(q.length){const x=q.shift();for(const y of adj[x]||[])if(!d.has(y)){d.set(y,d.get(x)+1);q.push(y)}}return d}
/** Texto com os nomes de outras pessoas da árvore como botões. O nome completo liga sempre; um nome curto (ex.: "Teresa")
 só liga se houver um único familiar próximo (até 4 ligações) com esse nome. */
// O parente mais próximo com esse nome (menos ligações na árvore); empatados, primeiro o de sangue e depois o da mesma geração.
function nearest(ids,D,self,k){const S=byId[self],ex=x=>k&&byId[x].n&&givenOf(byId[x])===k?0:1,c=ids.filter(x=>D.has(x)).map(x=>[x,D.get(x),blood(self,x)?0:1,Math.abs(byId[x].r-S.r),ex(x)]);c.sort(k?(a,b)=>a[4]-b[4]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3]:(a,b)=>a[1]-b[1]||a[2]-b[2]||a[3]-b[3]);return c.length?c[0][0]:null}
// Para um nome curto, a relação escrita antes dele diz quem pode ser: "avô da X" (alguém de quem esta pessoa é avô),
// "filha X" / "Filhos conhecidos: X" (filhos), "neto X" (netos), "passou à X" (descendentes). Sem ninguém que cumpra, fica sem link.
const RELW='pai|mãe|avô|avó|bisavô|bisavó|trisavô|trisavó|filho|filha|irmão|irmã|tio|tia|tio-avô|tia-avó|sobrinho|sobrinha|primo|prima|marido|mulher|neto|neta|sogro|sogra|genro|nora|cunhado|cunhada|padrasto|madrasta';
const fold=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function descOf(id){const S=new Set(),go=x=>childrenOf(x).forEach(c=>{if(!S.has(c)){S.add(c);go(c)}});go(id);return S}
// last: a pessoa do link anterior; em "Pai do X, avô da Y" o avô pode ser o X.
function relCands(before,self,last){let m=before.match(new RegExp('(?:^|[^\\p{L}])('+RELW+')(?:\\s+(?:materno|materna|paterno|paterna|direito|direita))?\\s+d[aoe]s?\\s+$','iu'));
 if(m){const w=fold(m[1]),ap=last&&last!==self&&/[,(]\s*\S+(?:\s+\S+)?\s+d[aoe]s?\s+$/u.test(before),f=who=>x=>fold(relOf(x,who)).startsWith(w);return ap?[f(last),f(self)]:f(self)}
 if(/(?:^|[^\p{L}])net[oa]s?\s+$/iu.test(before)){const G=new Set(childrenOf(self).flatMap(childrenOf));return x=>G.has(x)}
 const sent=before.slice(before.lastIndexOf('. ')+1);
 if(/(?:^|[^\p{L}])passou(?=\s)[^.;]*\s(ao|à|aos|às)\s+$/iu.test(sent)){const D=descOf(self);return x=>D.has(x)}
 if(/(?:^|[^\p{L}])filh[oa]s?(?![\p{L}])(?!\s+d[aoe]s?\s)[^.;]*$/iu.test(sent)){if(/tiveram|tinham/i.test(sent))return()=>false;const K=new Set(childrenOf(self));return x=>K.has(x)}
 return null}
// Irmãos (mesmos pais ou ligados em sibl), mais os cônjuges e filhos deles: quem a lista de irmãos pode nomear.
function sibCircle(id){const k=(par[id]||[]).join('|'),S=new Set(k?people.filter(q=>q.id!==id&&(par[q.id]||[]).join('|')===k).map(q=>q.id):[]);sibl.forEach(([a,b])=>{if(a===id)S.add(b);if(b===id)S.add(a)});[...S].forEach(x=>{(sp[x]||[]).forEach(y=>S.add(y));childrenOf(x).forEach(y=>S.add(y))});return S}
// Nas notas, [[id|Nome]] liga sempre a essa pessoa (para os casos ambíguos); o resto do texto segue as regras automáticas.
const XREF=/\[\[([\w-]+)\|([^\]]+)\]\]/g,plainT=t=>String(t).replace(XREF,'$2');
function linkify(text,self,pref,strict){text=String(text);if(!text.includes('[['))return linkify0(text,self,pref,strict);let o='',i=0;
 for(const m of text.matchAll(XREF)){o+=linkify0(text.slice(i,m.index),self,pref,strict)+(byId[m[1]]&&m[1]!==self?'<button type="button" class="ref" data-ref="'+m[1]+'">'+esc(m[2])+'</button>':esc(m[2]));i=m.index+m[0].length}
 return o+linkify0(text.slice(i),self,pref,strict)}
function linkify0(text,self,pref,strict){if(!text)return'';const {keys,re}=refIndex();if(!re)return esc(text);let out='',i=0,D=null,lastRef=null;
 for(const m of text.matchAll(re)){const k=m[1],e=keys.get(k);let id=null;const ids=[...e.ids].filter(x=>x!==self);
  const before=text.slice(0,m.index),after=text.slice(m.index+k.length);
  const pc=pref?ids.filter(x=>pref.has(x)):[];
  if(e.ids.has(self))id=null;
  else if(pc.length===1)id=pc[0];
  else if(e.one&&strict)id=pc.length?nearest(pc,D=D||dist(self),self,k):null;
  else if(e.one&&k.indexOf(' ')<0&&(/\p{Lu}\p{L}*\)?\s+$/u.test(before)||/^\s+(\(\p{L}+\)\s+)?(de |da |do |dos |das )?\p{Lu}/u.test(after)))id=null;
  else if(e.one&&k.indexOf(' ')<0&&relCands(before,self,lastRef)){const rc=relCands(before,self,lastRef);let c=[];for(const ok of [].concat(rc)){c=ids.filter(ok);if(c.length)break}id=c.length?nearest(c,D=D||dist(self),self,k)||c[0]:null}
  else if(e.one){const one=k.indexOf(' ')<0;if(one&&(/\p{Lu}\p{L}*\s+$/u.test(before)||/^\s+(de |da |do |dos |das )?\p{Lu}/u.test(after))){}else{D=D||dist(self);D=D||dist(self);id=nearest(ids.filter(x=>D.has(x)&&D.get(x)<=4),D,self)}}
  else if(ids.length===1)id=ids[0];
  else id=nearest(ids,D=D||dist(self),self);
  if(id)lastRef=id;
  out+=esc(text.slice(i,m.index))+(id?'<button type="button" class="ref" data-ref="'+id+'">'+esc(k)+'</button>':esc(k));i=m.index+k.length}
 return out+esc(text.slice(i))}
function anc(id){if(AC[id])return AC[id];const m=new Map([[id,0]]),q=[id];while(q.length){const x=q.shift();for(const p of par[x]||[])if(!m.has(p)){m.set(p,m.get(x)+1);q.push(p)}}return AC[id]=m}
function blood(e,t){const A=anc(e),B=anc(t);let r=null;for(const[k,a]of A)if(B.has(k)){const c=B.get(k);if(!r||a+c<r[0]+r[1])r=[a,c,k]}return r}
const gf=(g,m,f)=>g==='f'?f:m;
const first=p=>{if(FN[p.id])return FN[p.id];const w=(p.sh||p.ph).split(' ');return w[0]==='Maria'&&w.length>2?w.slice(0,w[1].length<4?3:2).join(' '):w[0]};
const de=p=>(p.g==='f'?'da ':'do ')+first(p);
const LV=[['pai','mãe'],['avô','avó'],['bisavô','bisavó'],['trisavô','trisavó'],['tetravô','tetravó'],['pentavô','pentavó'],['hexavô','hexavó'],['heptavô','heptavó'],['octavô','octavó'],['eneavô','eneavó'],['decavô','decavó'],['undecavô','undecavó'],['dodecavô','dodecavó'],['tridecavô','tridecavó'],['tetradecavô','tetradecavó'],['pentadecavô','pentadecavó'],['hexadecavô','hexadecavó'],['heptadecavô','heptadecavó'],['octadecavô','octadecavó'],['eneadecavô','eneadecavó'],['icosavô','icosavó']];
const cap=t=>t[0].toUpperCase()+t.slice(1);
function bl(e,g,[a,c,k]){
 if(!a&&!c)return 'Tu';
 if(!a)return gf(g,...([['Filho','Filha'],['Neto','Neta'],['Bisneto','Bisneta'],['Trineto','Trineta']][c-1]||['Descendente','Descendente']));
 if(!c)return cap(gf(g,...(LV[a-1]||['antepassado','antepassada'])));
 if(a===1&&c===1)return gf(g,'Irmão','Irmã');
 if(a===1)return gf(g,...([['Sobrinho','Sobrinha'],['Sobrinho-neto','Sobrinha-neta'],['Sobrinho-bisneto','Sobrinha-bisneta']][c-2]||['Sobrinho','Sobrinha']));
 if(c===1)return gf(g,...([['Tio','Tia'],['Tio-avô','Tia-avó'],['Tio-bisavô','Tia-bisavó']][a-2]||['Tio','Tia']));
 const P=gf(g,'Primo','Prima'),n=Math.min(a,c),deg=n===2?'':' em '+(n-1)+'.º grau';
 if(a===c)return n===2?P+gf(g,' direito',' direita'):P+deg;
 if(a>c){const up=a-c,x=[...anc(e)].find(([id,dd])=>dd===up&&id[0]!=='_'&&anc(id).get(k)===c);
  return x&&LV[up-1]?P+deg+' '+(byId[x[0]].g==='f'?'da ':'do ')+LV[up-1][byId[x[0]].g==='f'?1:0]:P+gf(g,' afastado',' afastada')}
 return gf(g,...([['Filho','Filha'],['Neto','Neta']][c-a-1]||['Descendente','Descendente']))+' de primo'+deg;
}
function isPt(a,b){const E=['jst|mjb','it1|atx'];return E.includes(a+'|'+b)||E.includes(b+'|'+a)}
function isEx(a,b){const E=[];return E.includes(a+'|'+b)||E.includes(b+'|'+a)}
const wed=(g,a,b)=>isEx(a,b)?gf(g,'Ex-marido','Ex-mulher'):isPt(a,b)?gf(g,'Companheiro','Companheira'):gf(g,'Marido','Mulher');
function relOf(e,t){
 if(e===t)return 'Tu';
 const g=byId[t].g,b=blood(e,t);if(b)return bl(e,g,b);
 if((sp[e]||[]).includes(t))return wed(g,e,t);
 for(const s of sp[e]||[]){const b2=blood(s,t);if(b2){if(b2[0]===1&&!b2[1])return gf(g,'Sogro','Sogra');if(b2[0]===1&&b2[1]===1)return gf(g,'Cunhado','Cunhada');return bl(s,g,b2)+' '+de(byId[s])}}
 for(const s of sp[t]||[]){const b3=blood(e,s);if(b3){const S=byId[s];if(isEx(t,s))return wed(g,t,s)+' '+de(S);if(!b3[0]&&b3[1]===1)return gf(g,'Genro','Nora');if(b3[0]===1&&b3[1]===1)return gf(g,'Cunhado','Cunhada');
  if(b3[1]===1&&b3[0]>=2)return bl(e,g,b3)+' ('+gf(g,'marido','mulher')+' '+de(S)+')';return wed(g,t,s)+' '+de(S)}}
 for(const s of sp[e]||[])for(const s2 of sp[t]||[])if(blood(s,s2))return wed(g,t,s2)+' '+de(byId[s2]);
 for(const s2 in sp){if(s2===t||s2===e)continue;const b4=blood(s2,t);if(b4&&sp[s2].some(r=>blood(e,r)||(sp[e]||[]).some(z=>blood(z,r))))return bl(s2,g,b4)+' '+de(byId[s2])}
 return 'Família';
}
const EGOS={};CONF.egos.forEach(e=>{EGOS[e.key||e.id]=e.id});
const E0=CONF.egos.length?(CONF.egos[0].key||CONF.egos[0].id):'',CASAL=CONF.egos.slice(0,2).map(e=>e.key||e.id);
const RL={'-21':'Icosavós','-20':'Eneadecavós','-19':'Octadecavós','-18':'Heptadecavós','-17':'Hexadecavós','-16':'Pentadecavós','-15':'Tetradecavós','-14':'Tridecavós','-13':'Dodecavós','-12':'Undecavós','-11':'Decavós','-10':'Eneavós','-9':'Octavós','-8':'Heptavós','-7':'Hexavós','-6':'Pentavós','-5':'Tetravós','-4':'Trisavós','-3':'Bisavós','-2':'Avós','-1':'Pais','1':'Filhos','2':'Netos'};
let ego=E0,R={},selId=E0;
const KEY={};for(const k in EGOS)KEY[EGOS[k]]=k;
const egoId=k=>{const v=EGOS[k]||k;return byId[v]&&byId[v].n?v:null};
const egoSel=document.getElementById('egoSel');
egoSel.innerHTML=CONF.egos.map(e=>'<option value="'+esc(e.key||e.id)+'">'+esc(e.nome||e.id)+'</option>').join('');
document.title=CONF.titulo;{const h=document.getElementById('titulo');if(h)h.textContent=CONF.titulo;const d=document.getElementById('desc');if(d&&CONF.descricao)d.textContent=CONF.descricao}
function setEgo(key,keep,focus){if(!egoId(key))key=SHARE&&egoId(SHARE.root)?SHARE.root:egoId(E0)?E0:(people.find(p=>p.n&&p.gen===5)||people.find(p=>p.n)).id;if(KEY[key])key=KEY[key];ego=egoId(key);const E=byId[ego];
 for(const p of people)R[p.id]=relOf(ego,p.id);
 document.querySelectorAll('.p').forEach(b=>{b.querySelector('em').textContent=R[b.dataset.id]});
 document.querySelectorAll('.rl').forEach(l=>{const o=+l.dataset.r-E.r;l.textContent=o===0?(CASAL.includes(KEY[ego]||ego)?'Vocês':'Irmãos e primos'):RL[o]||''});
 document.querySelectorAll('.p').forEach(b=>b.classList.toggle('me',b.dataset.id===ego));
 const og=document.getElementById('egoOther');if(og)og.remove();
 if(!EGOS[key]&&![...egoSel.options].some(o=>o.value===key))egoSel.insertAdjacentHTML('beforeend','<optgroup id="egoOther" label="Pessoa central"><option value="'+key+'">'+esc(E.sh)+'</option></optgroup>');
 egoSel.value=key;
 document.getElementById('egoNote').textContent=EGOS[key]?'':'Pessoa central: '+E.sh;
 try{localStorage.setItem('arvore-ego:'+WHO,key)}catch(err){}
 renderAll();kolor();
 show(keep&&byId[selId]?selId:ego);
 if(focus)center(ego,true);
}
egoSel.addEventListener('change',()=>setEgo(egoSel.value,true));
// Endereço: #central[/pessoa aberta[/geração realçada]], ex.: #ana/rui/avos. Guardar ou partilhar o link volta à mesma vista.
const slug=t=>norm(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function rowSlug(r){const l=stage.querySelector('.rl[data-r="'+r+'"]');return(l&&slug(l.textContent))||'g'+r}
function rowOf(sl){if(!sl)return null;const l=[...stage.querySelectorAll('.rl')].find(x=>rowSlug(x.dataset.r)===sl);return l?l.dataset.r:/^g\d+$/.test(sl)?sl.slice(1):null}
function hashNow(){const k=KEY[ego]||ego,s=selId&&selId!==ego?selId:'',rw=rowSel!==null?rowSlug(rowSel):'';return k+(s||rw?'/'+(s||k):'')+(rw?'/'+rw:'')}
function updHash(){try{const h=hashNow();if(decodeURIComponent(location.hash.slice(1))!==h)history.replaceState(null,'','#'+h)}catch(err){}}
const readHash=()=>{let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(err){}const[k,s,rw]=h.split('/');return{k,s,rw}};
function applyHash(first,H){const{k,s,rw}=H||readHash();if(!first&&egoId(k)&&egoId(k)!==ego)setEgo(k,true);
 const id=s&&byId[s]?(EGOS[s]&&egoId(s))||s:null;if(id&&(first||id!==selId)){show(id);center(id)}
 const r=rowOf(rw);if(r!==rowSel)setRowTo(r)}
addEventListener('hashchange',()=>applyHash(false));
function center(id,smooth){reveal(id);const p=byId[id],rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 wrap.scrollTo({left:cx(p)*sc-wrap.clientWidth/2,top:(top(p)+CH/2)*sc-wrap.clientHeight/2,behavior:smooth&&!rm?'smooth':'auto'});
 if(smooth)wrap.scrollIntoView({block:'nearest',behavior:rm?'auto':'smooth'})}

// O que falta saber de cada pessoa. Essenciais (contam para "Só incompletas"): nome, data e local de nascimento.
// Os outros só aparecem na ficha: fotografia, pais e, para quem nasceu antes de 1911, um registo (fonte).
function missing(p){const M=[];if(!p.n)return[['Nome',1]];
 if(!p.b&&!p.bd&&!p.ca&&!p.cy)M.push(['Data de nascimento',1]);if(!p.pl)M.push(['Local de nascimento',1]);
 if(!parentsOf(p.id))M.push(['Pais',0]);if(!p.foto&&p.gen>=2)M.push(['Fotografia',0]);
 const y=p.b?pd(p.b).y:p.gen<2?1800:null;if(y&&y<1911&&!(p.src||[]).length)M.push(['Registo (fonte)',0]);
 if(p.dec&&!p.d&&p.gen>=1)M.push(['Data de falecimento',0]);return M}
const incomplete=p=>missing(p).some(x=>x[1]);
// Ficha de uma pessoa. tl: versão da linha do tempo (só com "Ver na árvore").
function card(id,tl){
 const p=byId[id];
 const par=parentsOf(id),kids=childrenOf(id);
 let h='<div class="hd">'+(p.foto?'<img class="bigph" src="'+fotoURL(p)+'" alt="Fotografia de '+esc(p.n||p.ph)+'">':'')+'<p class="rel">'+esc(R[id])+'</p><h2>'+esc(p.n||p.ph)+'</h2><div class="acts">'+(tl?'<button type="button" class="mk" data-go="'+id+'">Ver na árvore</button><button type="button" class="mk2" data-tlx>Fechar</button>':(id===ego?'<p class="central">Pessoa central da árvore</p>':p.n?'<button type="button" class="mk" data-mk="'+id+'">Tornar central</button>':'')+(API&&!SHARE?(PERM.editar?'<button type="button" class="mk2" data-ed="'+id+'">Editar dados</button>':'')+(p.n&&PERM.partilhar?'<button type="button" class="mk2" data-sh="'+id+'">Partilhar este ramo</button>':''):'')+localActs(id)+(ancOf(id).length?'<button type="button" class="mk2" data-up="'+id+'">'+(UP.has(id)?'Mostrar ascendentes':'Esconder ascendentes')+'</button>':'')+(childrenOf(id).length?'<button type="button" class="mk2" data-col="'+id+'">'+(COL.has(id)?'Mostrar descendentes':'Esconder descendentes')+'</button>':''))+'</div></div><div><dl>';
 if(p.alc)h+='<dt>Conhecido por</dt><dd>'+esc(p.alc)+'</dd>';
 if(p.n){h+='<dt>Nascimento</dt><dd>'+(p.ca?'Entre '+esc(p.ca.replace(/^entre /,''))+' (pela idade no casamento)':p.bd?esc(p.bd)+' (ano por saber)':p.b?fmt(p.b)+(pd(p.b).y>=1945?' ('+age(p.b)+' anos)':''):'Por saber')+'</dd><dt>Local</dt><dd>'+esc(p.pl||'Por saber')+'</dd>'+(p.bh?'<dt>Hora</dt><dd>'+esc(p.bh)+'</dd>':'')+(p.bap?'<dt>Batismo</dt><dd>'+fmt(p.bap)+(p.bapl?', '+esc(p.bapl):'')+'</dd>':'')+(p.pad?'<dt>Padrinhos</dt><dd>'+linkify(p.pad,id)+'</dd>':'')+(p.pf?'<dt>Profissão</dt><dd>'+esc(p.pf)+'</dd>':'')+(p.ofi?'<dt>Ofício nos registos</dt><dd>'+p.ofi.map(esc).join('<br>')+'</dd>':'')+(p.res?'<dt>Residência</dt><dd>'+esc(p.res)+'</dd>':'')+(p.esc!==undefined?'<dt>Sabia escrever</dt><dd>'+(p.esc?'Sim (assinou)':'Não')+'</dd>':'')}
 else{h+='<dt>Dados</dt><dd>Por preencher</dd>';if(p.hint)h+='<dt>Apelido provável</dt><dd>'+esc(p.hint)+'</dd>'}
 h+=(sp[id]||[]).map(s=>{const c=casOf(id,s);const cn=casnOf(id,s);return c?'<dt>Casamento</dt><dd>'+fmt(c)+' com '+ref(s)+(p.dec||byId[s].dec?'':' ('+age(c)+' anos)')+(cn?'<br><small>'+linkify(cn,id)+'</small>':'')+'</dd>':''}).join('');
 if(CONTACT[id]){const c=CONTACT[id];if(c.a)h+='<dt>Morada</dt><dd>'+esc(c.a)+'</dd>';if(c.e)h+='<dt>Email</dt><dd>'+c.e.map(x=>'<a href="mailto:'+esc(x)+'">'+esc(x)+'</a>').join('<br>')+'</dd>'}
 if(p.dec)h+=p.d?'<dt>Falecimento</dt><dd>'+fmt(p.d)+'</dd>':'<dt>Estado</dt><dd>'+(p.g==='f'?'Falecida':'Falecido')+'</dd>';
 if(p.ob)h+='<dt>Óbito</dt><dd>'+linkify(p.ob,id)+'</dd>';
 if(par&&!par[1]&&p.mae)h+='<dt>Pai</dt><dd>'+ref(par[0])+'</dd><dt>Mãe</dt><dd>'+esc(p.mae)+'</dd>';
 else if(par)h+=par[1]?'<dt>Pais</dt><dd>'+ref(par[0])+' e '+ref(par[1])+'</dd>':/a$/.test(nm(par[0]).split(' ')[0])?'<dt>Mãe</dt><dd>'+ref(par[0])+'</dd><dt>Pai</dt><dd>Por saber</dd>':'<dt>Pai</dt><dd>'+ref(par[0])+'</dd><dt>Mãe</dt><dd>Por saber</dd>';
 if(p.sib)h+='<dt>Irmãos</dt><dd>'+linkify(p.sib,id,sibCircle(id),true)+'</dd>';
 if(kids.length)h+='<dt>Filhos</dt><dd>'+kids.map(k=>ref(k)).join(', ')+'</dd>';
 if(p.ofil)h+='<dt>'+(kids.length?'Outros filhos':'Filhos')+'</dt><dd>'+linkify(p.ofil,id,new Set(childrenOf(id)),true)+'</dd>';
 h+='</dl></div><div>';
 if(p.note)h+='<h3>Apelidos</h3><p>'+linkify(p.note,id)+'</p>';
 if(p.tip)h+='<h3>Nota</h3><p>'+linkify(p.tip,id)+'</p>';
 if(p.disp)h+='<h3>Casamentos com dispensa</h3><ul>'+p.disp.map(([t,u])=>'<li>'+linkify(t,id)+' (<a href="'+esc(u)+'" target="_blank" rel="noopener">registo</a>)</li>').join('')+'</ul>';
 if(p.soc)h+='<h3>Redes sociais</h3><ul>'+p.soc.map(([t,u])=>'<li><a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a></li>').join('')+'</ul>';
 if(p.src)h+='<h3>Fontes</h3><ul>'+p.src.map(([t,u])=>'<li><a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a></li>').join('')+'</ul>';
 {const M=missing(p);if(M.length)h+='<h3>Por preencher</h3><p class="miss">'+M.map(([t,e])=>'<span'+(e?' class="ess"':'')+'>'+esc(t)+'</span>').join('')+'</p>'}
 if(p.look)h+='<h3>Onde procurar</h3><ul>'+p.look.map(l=>'<li>'+linkify(l,id)+'</li>').join('')+'</ul>';
 return h+'</div>';
}
function paint(el,id,tl){const p=byId[id],k=kOf(id);el.style.setProperty('--c',k?'var(--k'+k+')':p.s==='m'?'var(--mside)':p.s==='k'?'var(--gold)':'var(--pside)');el.innerHTML=card(id,tl)}
function show(id){
 selId=id;
 document.querySelectorAll('.p').forEach(b=>b.classList.toggle('sel',b.dataset.id===id));
 paint(info,id);
 hl(id);
 updHash();
}
stage.addEventListener('click',e=>{const b=e.target.closest('.p');if(!b)return;if(b.classList.contains('col')){COL.delete(b.dataset.id);UP.delete(b.dataset.id);applyCol()}show(b.dataset.id)});
info.addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(b){setEgo(b.dataset.mk,false,true);const m=info.querySelector('.central');if(m){m.tabIndex=-1;m.focus({preventScroll:true})}}});
// --- Mapas: onde nasceram (dados de src/data/lugares.json e mapas.json, juntos no build)
const MAPAS=/*@MAPAS*/null;
function descOf(id){const S=new Set(),q=[id];while(q.length){const x=q.shift();for(const k of childrenOf(x))if(byId[k]&&!S.has(k)){S.add(k);q.push(k)}}return[...S]}
var MAPF=null;
function mapsRender(){const el=document.getElementById('maps');if(!el)return;
 if(!MAPAS){el.innerHTML='<p>Sem dados de mapas.</p>';return}
 if(!el.dataset.init){el.dataset.init=1;const f=document.getElementById('mapsf'),opts=people.filter(p=>p.n).sort((a,b)=>a.n.localeCompare(b.n,'pt'));
  if(f){f.innerHTML='<label>Mostrar <select id="mapw"><option value="">todas as pessoas</option><option value="l">só ascendentes e descendentes diretos de…</option></select></label><label id="mapl" hidden>Pessoa <select id="mapp">'+opts.map(p=>'<option value="'+p.id+'">'+esc(p.n)+'</option>').join('')+'</select></label>';
   const w=document.getElementById('mapw'),pp=document.getElementById('mapp'),upd=()=>{document.getElementById('mapl').hidden=!w.value;MAPF=w.value?pp.value:null;mapsRender()};
   w.addEventListener('change',()=>{if(w.value)pp.value=byId[selId]&&byId[selId].n?selId:ego;upd()});pp.addEventListener('change',upd)}
  const goZone=i=>{const t=document.getElementById('map-z'+i);if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-zone]');if(b)goZone(b.dataset.zone)});
  el.addEventListener('keydown',e=>{const b=e.target.closest('g[data-zone]');if(b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();goZone(b.dataset.zone)}})}
 const line=MAPF&&byId[MAPF]?new Set([MAPF,...ancOf(MAPF),...descOf(MAPF)]):null,base=people.filter(p=>p.n&&(!line||line.has(p.id)));
 const L=MAPAS.lugares,CC=MAPAS.concelhos,KM=111.2,dist=(a,b)=>Math.hypot((a.lon-b.lon)*Math.cos(a.lat*Math.PI/180),a.lat-b.lat)*KM;
 const withPl=base.filter(p=>p.pl),onMap=withPl.filter(p=>L[p.pl]),off=withPl.filter(p=>!L[p.pl]);
 // Lugares (juntando os que caem no mesmo ponto) e concelhos com as pessoas de cada um.
 const spots={};onMap.forEach(p=>{const l=L[p.pl],k=l.lat+','+l.lon;const s=spots[k]=spots[k]||{lat:l.lat,lon:l.lon,c:l.concelho,names:new Set(),ps:[]};s.names.add(p.pl.split(',')[0].trim());s.ps.push(p)});
 const con={};Object.values(spots).forEach(s=>{const c=con[s.c]=con[s.c]||{name:s.c,spots:[],ps:[]};c.spots.push(s);c.ps.push(...s.ps)});
 Object.values(con).forEach(c=>{c.lat=c.spots.reduce((a,s)=>a+s.lat*s.ps.length,0)/c.ps.length;c.lon=c.spots.reduce((a,s)=>a+s.lon*s.ps.length,0)/c.ps.length});
 // Zonas: concelhos a menos de 35 km uns dos outros.
 const zs=[];Object.values(con).sort((a,b)=>b.ps.length-a.ps.length).forEach(c=>{const z=zs.find(z=>z.cs.some(d=>dist(c,d)<35));if(z)z.cs.push(c);else zs.push({cs:[c]})});
 zs.forEach((z,i)=>{z.i=i;z.ps=z.cs.flatMap(c=>c.ps);z.lat=z.cs.reduce((a,c)=>a+c.lat*c.ps.length,0)/z.ps.length;z.lon=z.cs.reduce((a,c)=>a+c.lon*c.ps.length,0)/z.ps.length;z.name=z.cs[0].name;z.full=z.cs.length>1?z.cs.slice(0,-1).map(c=>c.name).join(', ')+' e '+z.cs.at(-1).name:z.name});
 zs.sort((a,b)=>b.ps.length-a.ps.length);
 const proj=(bb,w)=>{const k=Math.cos((bb[1]+bb[3])/2*Math.PI/180),s=w/((bb[2]-bb[0])*k);return{w,h:(bb[3]-bb[1])*s,x:lon=>(lon-bb[0])*k*s,y:lat=>(bb[3]-lat)*s,s}};
 const path=(rings,P)=>rings.map(r=>'M'+r.map(([lo,la])=>P.x(lo).toFixed(1)+' '+P.y(la).toFixed(1)).join('L')+'Z').join('');
 const bbOf=rings=>{const b=[180,90,-180,-90];rings.forEach(r=>r.forEach(([lo,la])=>{b[0]=Math.min(b[0],lo);b[1]=Math.min(b[1],la);b[2]=Math.max(b[2],lo);b[3]=Math.max(b[3],la)}));return b};
 const pad=(b,f)=>{const dx=(b[2]-b[0])*f,dy=(b[3]-b[1])*f;return[b[0]-dx,b[1]-dy,b[2]+dx,b[3]+dy]};
 const listPs=ps=>ps.slice().sort((a,b)=>(a.b||'9').localeCompare(b.b||'9')).map(whoB).join(', ');
 // Rótulos: à direita, à esquerda, por cima ou por baixo do círculo, sem tapar outros rótulos; se não couber, fica só o número.
 const labels=(items,fs,pre,W,H)=>{const boxes=(pre||[]).slice();return items.map(it=>{const w=it.t.length*fs*.56,h=fs*1.1;for(const[dx,dy,an]of[[it.r+4,0,'start'],[-it.r-4,0,'end'],[0,-it.r-h*.6,'middle'],[0,it.r+h*.9,'middle']]){const x0=an==='start'?it.x+dx:an==='end'?it.x+dx-w:it.x-w/2,y0=it.y+dy-h*.7,b=[x0,y0,x0+w,y0+h];if(b[0]>=2&&b[2]<=W-2&&b[1]>=0&&b[3]<=H&&!boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])&&!items.some(o=>o!==it&&Math.hypot(Math.max(b[0]-o.x,0,o.x-b[2]),Math.max(b[1]-o.y,0,o.y-b[3]))<o.r)){boxes.push(b);return '<text class="ml" x="'+(it.x+dx).toFixed(1)+'" y="'+(it.y+dy+fs*.35).toFixed(1)+'" text-anchor="'+an+'" font-size="'+fs+'">'+esc(it.t)+'</text>'}}return ''}).join('')};
 const pin=(x,y,r,n,attrs,title,fs)=>'<g class="pin"'+attrs+'><title>'+esc(title)+'</title><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r.toFixed(1)+'"/><text x="'+x.toFixed(1)+'" y="'+(y+fs*.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs+'">'+n+'</text></g>';
 // Mapa de Portugal
 const pt=MAPAS.portugal,P=proj(pad(bbOf(pt),.03),420);
 const zp=zs.map(z=>({z,x:P.x(z.lon),y:P.y(z.lat),r:7+2.2*Math.sqrt(z.ps.length),t:z.name}));
 let h='<div class="map-top"><figure class="map"><svg viewBox="0 0 '+P.w+' '+P.h.toFixed(0)+'" role="img" aria-label="Mapa de Portugal com o número de pessoas por zona"><path class="m-pt" d="'+path(pt,P)+'"/>'+
  Object.keys(con).map(c=>CC[c]?'<path class="m-cc" d="'+path(CC[c],P)+'"/>':'').join('')+
  zp.slice().sort((a,b)=>b.r-a.r).map(o=>pin(o.x,o.y,o.r,o.z.ps.length,o.z.ps.length>5?' data-zone="'+o.z.i+'" tabindex="0" role="button" aria-label="'+esc(o.z.full+': '+o.z.ps.length+' pessoas. Ver mapa da zona')+'"':'',o.z.full+': '+o.z.ps.length+' pessoas',12)).join('')+labels(zp,13,[],P.w,P.h)+
  '</svg></figure><div class="map-list"><h3>Por zona</h3><ul>'+zs.map(z=>'<li><b>'+(z.ps.length>5?'<button type="button" class="who" data-zone="'+z.i+'">'+esc(z.full)+'</button>':esc(z.full))+'</b> · '+z.ps.length+(z.ps.length===1?' pessoa':' pessoas')+(z.ps.length>5?'':'<br><small>'+listPs(z.ps)+'</small>')+'</li>').join('')+'</ul>'+
  '<p><small>'+(line?'Linha direta de '+esc(byId[MAPF].n)+' ('+base.length+' pessoas): ':'')+onMap.length+' de '+base.length+' pessoas têm lugar de nascimento no mapa.'+(off.length?' Sem coordenadas: '+off.map(p=>esc(p.pl)).filter((x,i,a)=>a.indexOf(x)===i).join('; ')+'.':'')+'</small></p></div></div>';
 // Mapas de cada zona com mais de 5 pessoas
 zs.filter(z=>z.ps.length>5).forEach(z=>{const rings=z.cs.flatMap(c=>CC[c.name]||[]),sp=z.cs.flatMap(c=>c.spots);
  const bb=rings.length?bbOf(rings):[Math.min(...sp.map(s=>s.lon))-.05,Math.min(...sp.map(s=>s.lat))-.05,Math.max(...sp.map(s=>s.lon))+.05,Math.max(...sp.map(s=>s.lat))+.05],Q=proj(pad(bb,.04),900);
  const items=sp.map(s=>({s,x:Q.x(s.lon),y:Q.y(s.lat),r:7+2.4*Math.sqrt(s.ps.length),t:[...s.names].join(', ')})).sort((a,b)=>b.s.ps.length-a.s.ps.length);
  const cl=z.cs.filter(c=>CC[c.name]).map(c=>{const b=bbOf(CC[c.name]),x=Q.x((b[0]+b[2])/2),y=Q.y((b[1]+b[3])/2),w=c.name.length*15*.56;return{x,y,t:c.name,box:[x-w/2,y-12,x+w/2,y+4]}});
  h+='<section class="map-z" id="map-z'+z.i+'"><h3>'+esc(z.full)+' <small>· '+z.ps.length+' pessoas</small></h3><div class="map-top"><figure class="map wide"><svg viewBox="0 0 900 '+Q.h.toFixed(0)+'" role="img" aria-label="Mapa de '+esc(z.full)+' com o número de pessoas por lugar">'+
   z.cs.map(c=>CC[c.name]?'<path class="m-cz" d="'+path(CC[c.name],Q)+'"/>':'').join('')+cl.map(c=>'<text class="m-cn" x="'+c.x.toFixed(0)+'" y="'+c.y.toFixed(0)+'" text-anchor="middle">'+esc(c.t)+'</text>').join('')+
   items.slice().sort((a,b)=>b.r-a.r).map(o=>pin(o.x,o.y,o.r,o.s.ps.length,'',o.t+': '+o.s.ps.map(p=>p.n).join(', '),14)).join('')+labels(items,16,cl.map(c=>c.box),900,Q.h)+
   '</svg></figure><div class="map-list"><ul>'+items.map(o=>'<li><b>'+esc(o.t)+'</b> <small>('+esc(o.s.c)+')</small> · '+o.s.ps.length+'<br><small>'+listPs(o.s.ps)+'</small></li>').join('')+'</ul></div></div></section>'});
 h+='<p class="map-src"><small>'+esc(MAPAS._fonte)+' Os lugares que só se encontraram pela freguesia ficam no centro dela.</small></p>';
 el.innerHTML=zs.length?h:'<p>Ninguém desta linha tem lugar de nascimento no mapa.</p>'}
const tabs=[...document.querySelectorAll('[role=tab]')];
let EXP={},exRoot=null;
function tab(t,f){tabs.forEach(b=>{const on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=!on});if(t===tabs[0])fitH();if(t.id==='t-ex')exRender();if(t.id==='t-map')mapsRender();if(f)t.focus()}
tabs.forEach((b,i)=>{b.addEventListener('click',()=>tab(b));b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();tab(tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length],true)}})});
{const by=(a,b)=>a.r-b.r||a.x-b.x,who=p=>'<button type="button" class="who" data-go="'+p.id+'">'+esc(p.n||p.ph)+'</button>';
 const unk=people.filter(p=>!p.n).sort(by),lk=people.filter(p=>p.n&&p.look).sort(by),nd=people.filter(p=>p.n&&!p.look&&!p.b&&!p.bd).sort(by);
 let g='';
 if(unk.length)g+='<div><h3>Por identificar</h3><ul>'+unk.map(p=>'<li>'+who(p)+'<small>'+esc(p.hint?'Apelido provável: '+p.hint:'Nome por saber')+'</small></li>').join('')+'</ul></div>';
 if(lk.length)g+='<div><h3>Com pistas para seguir</h3><ul>'+lk.map(p=>'<li>'+who(p)+'<small>'+p.look.map(x=>esc(plainT(x))).join(' ')+'</small></li>').join('')+'</ul></div>';
 if(nd.length)g+='<div><h3>Sem data de nascimento</h3><div class="chips">'+nd.map(who).join('')+'</div></div>';
 const G=document.getElementById('gaps');G.innerHTML=g;
 G.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){tab(tabs[0]);go(b.dataset.go)}})}
{const GV=new Set(['Maria','Miguel','Manuel','Raquel','Inês','Isabel','Paulo','Nuno','Jorge','Clara','Catarina','Augusto','Ana']),PT=new Set(['de','da','do','dos','das','e']);
 const sur=p=>{if(!p.n)return[];let w=p.n.split(' ').slice(1);if(w[0]==='do'&&w[1]==='Céu')w=w.slice(2);while(w.length&&GV.has(w[0]))w=w.slice(1);return[...new Set(w.filter(x=>!PT.has(x)&&!/\.$/.test(x)))]};
 const key=p=>p.b||((p.gen>=0?[1830,1875,1900,1932,1960,1988,2015][p.gen]:1830+40*p.gen)+'-07-01');
 const who=p=>'<button type="button" class="who" data-go="'+p.id+'">'+esc(p.sh||p.n)+'</button>'+(p.b?' <small>'+pd(p.b).y+'</small>':'');
 const BR=[[CONF.ramos.p,p=>p.s!=='m'],[CONF.ramos.m,p=>p.s!=='p']];
 const S=document.getElementById('sn');
 S.innerHTML=BR.map(([t,f])=>{const M={};people.filter(f).forEach(p=>sur(p).forEach(n=>(M[n]=M[n]||[]).push(p)));
  const rows=Object.entries(M).map(([n,l])=>[n,l.sort((a,b)=>key(a).localeCompare(key(b)))]).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt'));
  return '<div><h3>'+t+'</h3><table><thead><tr><th scope="col">Apelido</th><th scope="col" class="n">Pessoas</th><th scope="col">Primeiro</th><th scope="col">Último</th></tr></thead><tbody>'+rows.map(([n,l])=>'<tr><td>'+esc(n)+'</td><td class="n">'+l.length+'</td><td>'+who(l[0])+'</td><td>'+(l.length>1?who(l[l.length-1]):'<small>—</small>')+'</td></tr>').join('')+'</tbody></table></div>'}).join('');
 }
// --- Ofícios: os dos registos (ofi, públicos) e as profissões de hoje (pf, só com permissão)
// profN: forma masculina, sem notas entre parênteses nem o local ("na câmara"); pfL: separa "A, B e C"
// Ofícios em que o resto é só o sítio ou o patrão: "Motorista da câmara" e "Motorista de táxi" são ambos Motorista.
const PROF_DET=/^(cobrador|cobradora|vendedor|vendedora)$/i;
function profP(o){const n=(o.match(/\((.*?)\)/)||[])[1]||'',s=o.replace(/\s*\(.*?\)/g,'').trim(),w=s.split(/\s+/),m=PROF_DET.test(w[0])&&w.length>1?[s,w[0],w.slice(1).join(' ')]:s.match(/^(.*?)\s+((?:no|na|nos|nas|num|numa|em)\s+.*)$/);return{base:m?m[1]:s,extra:m?m[2]+(n?' ('+n+')':''):n}}
function profN(o){const w=profP(o).base.split(/\s+/),st=w.findIndex(x=>/^(de|do|da|dos|das)$/i.test(x));
 const r=w.map((x,i)=>st>=0&&i>=st?x:x.replace(/ora$/,'or').replace(/eira$/,'eiro').replace(/ária$/,'ário').replace(/ica$/,'ico')).join(' ');return r.charAt(0).toUpperCase()+r.slice(1).toLowerCase().replace(/\b(edp|isec)\b/g,x=>x.toUpperCase())}
function ofN(o){return profN(o).toLowerCase()}
function pfL(s){return String(s||'').split(/,\s*|\s+e\s+/).map(x=>x.trim()).filter(Boolean)}
function profItems(p){return[...(p.ofi||[]).map(o=>({o,k:ofN(o),old:1})),...pfL(p.pf).map(o=>({o,k:ofN(o)}))]}
function profRoots(p){return[...new Set(profItems(p).map(x=>x.k.split(' ')[0]))]}
{const O=document.getElementById('of');if(O){const by=(a,b)=>a.r-b.r||a.x-b.x,yr=o=>(o.match(/\((.*)\)/)||[])[1]||'';
 const who=(p,x)=>'<li><button type="button" class="who" data-go="'+p.id+'">'+esc(p.n||p.ph)+'</button>'+(x?'<small>'+esc(x)+'</small>':'')+'</li>';
 const G={},H={},T={};people.forEach(p=>{(p.ofi||[]).forEach(o=>{const k=ofN(o);T[k]=T[k]||profN(o);(G[k]=G[k]||[]).push([p,yr(o)])});
  pfL(p.pf).forEach(o=>{const k=ofN(o),x=profP(o).extra;T[k]=T[k]||profN(o);const L=H[k]=H[k]||[],e=L.find(y=>y[0]===p);if(e)e[1]=[e[1],x].filter(Boolean).join('; ');else L.push([p,x])})});
 const card=([k,l])=>'<div><h3>'+esc(T[k])+' <small>'+l.length+(l.length===1?' pessoa':' pessoas')+'</small></h3><ul>'+l.sort((a,b)=>by(a[0],b[0])).map(([p,x])=>who(p,x)).join('')+'</ul></div>';
 const sort=M=>Object.entries(M).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt'));
 const mv=people.filter(p=>(p.ofi||[]).length>1).sort(by);
 let h='';if(Object.keys(H).length)h+='<h3 class="ofh">Profissões</h3><div class="ofc">'+sort(H).map(card).join('')+'</div>';
 if(Object.keys(G).length)h+='<h3 class="ofh">Nos registos antigos</h3><div class="ofc">'+sort(G).map(card).join('')+'</div>';
 if(mv.length)h+='<h3 class="ofh">Mudanças de ofício nos registos</h3><div class="ofc"><div><ul>'+mv.map(p=>who(p,p.ofi.join(' → '))).join('')+'</ul></div></div>';
 O.innerHTML=h||'<p>Ainda não há ofícios na árvore.</p>';
 O.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){tab(tabs[0]);go(b.dataset.go)}})}}
const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const q=document.getElementById('q'),res=document.getElementById('res');
let hits=[],cur=0;
function go(id){const p=byId[id];reveal(id);show(id);q.value='';res.innerHTML='';
 if(isList()){document.querySelector('#list [data-id='+id+']')?.scrollIntoView({block:'center'});return}
 const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 wrap.scrollTo({left:(cx(p))*sc-wrap.clientWidth/2,top:(top(p)+CH/2)*sc-wrap.clientHeight/2,behavior:rm?'auto':'smooth'});
 wrap.scrollIntoView({block:'nearest',behavior:rm?'auto':'smooth'});}
function list(){const v=norm(q.value.trim());cur=0;
 if(!v){res.innerHTML='';hits=[];return}
 hits=people.filter(p=>norm((p.n||p.ph)+' '+R[p.id]+' '+(p.mae||'')+' '+(p.alc||'')).includes(v)).slice(0,8);
 res.innerHTML=hits.length?hits.map((p,i)=>'<button type="button" role="option" data-id="'+p.id+'"'+(i?'':' class="on"')+'>'+esc(p.n||p.ph)+'<small>'+esc(R[p.id])+'</small></button>').join(''):'<p>Ninguém encontrado</p>'}
q.addEventListener('input',list);
q.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&hits[cur]){e.preventDefault();go(hits[cur].id)}
 else if(e.key==='Escape'){q.value='';res.innerHTML=''}
 else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&hits.length){e.preventDefault();cur=(cur+(e.key==='ArrowDown'?1:hits.length-1))%hits.length;res.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i===cur))}});
res.addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.id)});
document.addEventListener('click',e=>{if(!e.target.closest('.search'))res.innerHTML=''});

let sc=1,mmU=()=>{};
function zoom(v){sc=Math.min(1.6,Math.max(.4,v));stage.style.transform='scale('+sc+')';sizer.style.width=stageW*sc+'px';sizer.style.height=stageH*sc+'px';mmU();if(window.rsUpd)rsUpd()}
const fit=()=>zoom(Math.max(.6,(wrap.clientWidth-16)/stageW));
document.getElementById('zi').addEventListener('click',()=>zoom(sc+.15));
document.getElementById('zo').addEventListener('click',()=>zoom(sc-.15));
document.getElementById('fit').addEventListener('click',fit);
// "Ver árvore": a árvore toda fica pequena (no mínimo que ainda se lê) e deixa de crescer ao subir. Carregar outra vez volta
// ao tamanho de antes. Fica guardado para a próxima visita.
{const b=document.getElementById('verT'),VZ=.7;let prev=null;
 window.setVer=on=>{window.verOn=on;b.setAttribute('aria-pressed',on);try{localStorage.setItem('arvore-ver',on?'1':'')}catch(err){}
  if(on){prev=sc;if(sc>VZ)zoom(VZ);else if(window.rsUpd)rsUpd()}else{zoom(prev&&prev>VZ?prev:Math.max(sc,1));prev=null}};
 b.addEventListener('click',()=>setVer(!window.verOn))}
zoom(innerWidth>=1700?1.2:innerWidth>=1100?1.1:1);
// Quando a caixa muda de tamanho (janela alargada ou estreitada), o ponto da árvore que estava no meio continua no meio.
{let mid=null,busy=false;const keep=()=>{if(wrap.clientWidth&&!busy)mid=[(wrap.scrollLeft+wrap.clientWidth/2)/sc,(wrap.scrollTop+wrap.clientHeight/2)/sc]};
 wrap.addEventListener('scroll',keep,{passive:true});
 let lw=0,lh=0;const re=()=>{const cw=wrap.clientWidth,ch=wrap.clientHeight;if(!mid||!cw||(cw===lw&&ch===lh))return;lw=cw;lh=ch;busy=true;wrap.scrollTo({left:mid[0]*sc-cw/2,top:mid[1]*sc-ch/2,behavior:'auto'});setTimeout(()=>{busy=false;keep()},60)};
 new ResizeObserver(re).observe(wrap);addEventListener('resize',re);
 const z0=zoom;zoom=v=>{const m=mid;z0(v);if(m&&wrap.clientWidth){busy=true;wrap.scrollTo({left:m[0]*sc-wrap.clientWidth/2,top:m[1]*sc-wrap.clientHeight/2,behavior:'auto'});setTimeout(()=>{busy=false;keep()},60)}}}
// A caixa da árvore cabe no ecrã: vai até ao fundo da janela. Se o cabeçalho ocupar mais de metade do ecrã,
// fica com a altura que cabe depois de descer a página até às ferramentas.
function fitH(){if(!wrap.offsetParent)return;const sec=wrap.closest('section'),t=wrap.getBoundingClientRect().top+scrollY,above=wrap.getBoundingClientRect().top-sec.getBoundingClientRect().top;
 const h=t<innerHeight/2?innerHeight-t-16:innerHeight-above-16;wrap.style.height=Math.max(420,Math.round(h))+'px'}
addEventListener('resize',fitH);
// ===== Extra features =====
const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const GV2=new Set(['Maria','Miguel','Manuel','Raquel','Inês','Isabel','Paulo','Nuno','Jorge','Clara','Catarina','Augusto','Ana']),PT2=new Set(['de','da','do','dos','das','e']);
function surOf(p){if(!p.n)return[];let w=p.n.split(' ').slice(1);if(w[0]==='do'&&w[1]==='Céu')w=w.slice(2);while(w.length&&GV2.has(w[0]))w=w.slice(1);return w.filter(x=>!PT2.has(x)&&!/\.$/.test(x))}
function givenOf(p){if(!p.n)return'';const s=surOf(p),w=p.n.split(' ');let i=1;if(w[1]==='do'&&w[2]==='Céu')i=3;while(i<w.length&&GV2.has(w[i]))i++;return w.slice(0,i).join(' ')}
function md(p){if(p.b){const{y,m,d}=pd(p.b);return{m,d,y}}if(p.bd){const r=p.bd.match(/(\d+)\s+de\s+(\S+)/i);if(r){const m=MES.indexOf(r[2].toLowerCase())+1;if(m)return{m,d:+r[1],y:null}}}return null}
const whoB=p=>'<button type="button" class="who" data-go="'+p.id+'">'+esc(p.n||p.ph)+'</button>';
function goTree(id){tab(tabs[0]);go(id)}
document.addEventListener('click',e=>{const b=e.target.closest('.xp [data-go]');if(!b)return;if(b.closest('#tl'))tlShow(b.dataset.go,b);else goTree(b.dataset.go)});
// Linha do tempo: a ficha abre ao lado (em ecrãs estreitos, fixa em cima) sem sair da lista.
var tlSel=null;const tlInfo=document.getElementById('tlinfo');
function tlShow(id,from){if(!byId[id])return;tlSel=id;paint(tlInfo,id,true);tlInfo.classList.remove('empty');tlInfo.scrollTop=0;
 document.querySelectorAll('#tl [data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===id));
 // Em ecrãs estreitos a ficha fica fixa em cima: o nome em que se carregou passa para logo abaixo dela.
 if(from&&getComputedStyle(tlInfo).order==='-1'){const y=from.getBoundingClientRect().top,h=tlInfo.getBoundingClientRect().bottom+12;if(y<h)scrollBy(0,y-h)}}
function tlClose(){tlSel=null;tlInfo.classList.add('empty');tlInfo.removeAttribute('style');tlInfo.innerHTML='<p class="tlph">Carrega num nome para ver a ficha aqui.</p>';document.querySelectorAll('#tl .on').forEach(b=>b.classList.remove('on'))}
tlInfo.addEventListener('click',e=>{if(e.target.closest('[data-tlx]'))tlClose();const r=e.target.closest('[data-ref]');if(r)tlShow(r.dataset.ref)});
info.addEventListener('click',e=>{const r=e.target.closest('[data-ref]');if(r){go(r.dataset.ref);center(r.dataset.ref,true)}});

// --- highlight the line between the central person and the selected one
function chainUp(e,k){const out=[e];let cur=e,g=0;while(cur!==k&&g++<12){const dk=anc(cur).get(k);const nx=(par[cur]||[]).find(p=>anc(p).get(k)===dk-1);if(!nx)break;out.push(nx);cur=nx}return out}
function link(e,t){const b=blood(e,t);if(!b)return null;const up=chainUp(e,b[2]),dn=chainUp(t,b[2]);dn.pop();return up.concat(dn.reverse())}
function route(e,t){if(e===t)return[e];let r=link(e,t);if(r)return r;
 for(const s of sp[e]||[]){r=link(s,t);if(r)return[e].concat(r)}
 for(const s of sp[t]||[]){r=link(e,s);if(r)return r.concat([t])}
 for(const s of sp[e]||[])for(const s2 of sp[t]||[]){r=link(s,s2);if(r)return[e].concat(r,[t])}return null}
function seg(a,b){const A=byId[a],B=byId[b];
 if(A.r===B.r){if((sp[a]||[]).includes(b)){const y=dcy(A);return 'M'+dcx(A)+' '+y+'H'+dcx(B)}const y=yD(top(A)-14);return 'M'+dcx(A)+' '+tE(A)+'V'+y+'H'+dcx(B)+'V'+tE(B)}
 const[C,P]=A.r>B.r?[A,B]:[B,A],pc=couples.find(c=>c[2].includes(C.id)),mY=yD(top(P)+CH+(RH-CH)/2+((pc&&pc[3])||0)+(pc?LN.get(couples.indexOf(pc))||0:0));
 if(pc&&pc[1]){const mx=(dcx(byId[pc[0]])+dcx(byId[pc[1]]))/2,y=dcy(P);return 'M'+dcx(C)+' '+tE(C)+'V'+mY+'H'+mx+'V'+y+'H'+dcx(P)}
 return 'M'+dcx(C)+' '+tE(C)+'V'+mY+'H'+dcx(P)+'V'+bE(P)}
const hlT=document.getElementById('hlT');
function hl(id){const el=document.getElementById('hl');if(!el)return;
 const r=hlT.checked&&id!==ego?route(ego,id):null,nodes=(r||[]).filter(x=>byId[x]);
 // Também os ascendentes diretos (pais, avós, …) de quem está selecionado.
 const up=hlT.checked&&byId[id]?ancOf(id):[],all=new Set(nodes);if(up.length)[id,...up].forEach(x=>all.add(x));
 let d='';for(let i=1;i<nodes.length;i++)if(!HID.has(nodes[i-1])&&!HID.has(nodes[i]))d+=seg(nodes[i-1],nodes[i]);
 for(const x of up.length?[id,...up]:[])for(const p of par[x]||[])if(byId[p]&&!HID.has(x)&&!HID.has(p))d+=seg(x,p);
 el.setAttribute('d',d);wrap.classList.toggle('hl-on',all.size>1);
 document.querySelectorAll('.p').forEach(b=>b.classList.toggle('onp',all.has(b.dataset.id)))}
hlT.addEventListener('change',()=>hl(selId));
// --- Ajuda de cores: a pessoa central e o cônjuge mantêm o verde/castanho; os outros têm a cor da ligação a um deles
function kOn(){const c=document.getElementById('clT');return!!c&&c.checked}
function kBl(id,base){let best=null;for(const e of base){const b=blood(e,id);if(b&&(!best||b[0]+b[1]<best[0]+best[1]))best=b}
 if(!best)return null;const[a,c]=best;return!c?(a===1?'pais':a===2?'avos':'ante'):!a?(c===1?'filhos':'netos'):a===1?(c===1?'irm':'sob'):c===1?'tios':'primos'}
function kOf(id){if(!kOn())return null;const base=[ego,...(sp[ego]||[])].filter(x=>byId[x]);if(base.includes(id))return null;
 const k=kBl(id,base);if(k)return k;
 return(sp[id]||[]).some(s2=>['pais','avos','ante','filhos','netos','irm','sob'].includes(kBl(s2,base)))?'afp':'afim'}
function kolor(){const on=kOn();document.getElementById('clg').hidden=!on;fitH();if(window.incApply)window.incApply();
 const E=byId[ego],S=(sp[ego]||[]).filter(x=>byId[x]).map(x=>first(byId[x]));document.getElementById('clgE').textContent=first(E)+(S.length?' e '+S.join(', '):'');
 document.querySelectorAll('.p[data-id],.li[data-id]').forEach(b=>{const k=on&&kOf(b.dataset.id);if(k)b.dataset.k=k;else delete b.dataset.k});
 document.querySelectorAll('#mini rect[data-id]').forEach(r=>{if(!r.dataset.f)r.dataset.f=r.getAttribute('fill');const k=on&&kOf(r.dataset.id);r.setAttribute('fill',k?'var(--k'+k+')':r.dataset.f)});show(selId)}
{const c=document.getElementById('clT');try{c.checked=localStorage.getItem('arvore-cores')==='1'}catch(err){}
 c.addEventListener('change',()=>{try{localStorage.setItem('arvore-cores',c.checked?'1':'0')}catch(err){}kolor()});if(c.checked)kolor()}

// --- Só incompletas: esbate quem já tem nome, data e local de nascimento
{const c=document.getElementById('incT');{const n=people.filter(incomplete).length,l=c.closest('label');if(l)l.lastChild.textContent=' Só incompletas ('+n+')'}const apply=()=>{const on=c.checked;document.getElementById('wrap').classList.toggle('inc-on',on);listEl.classList.toggle('inc-on',on);
  document.querySelectorAll('.p[data-id],.li[data-id]').forEach(b=>b.classList.toggle('inc',incomplete(byId[b.dataset.id])))};
 c.addEventListener('change',apply);window.incApply=apply}
// --- atalhos de teclado (só no separador da árvore e fora de campos de texto)
function stepTo(id,k){const p=byId[id];if(!p)return null;const V=x=>byId[x]&&!HID.has(x);
 if(k==='ArrowUp')return(par[id]||[]).filter(V).sort((a,b)=>XP(byId[a])-XP(byId[b]))[0]||null;
 if(k==='ArrowDown'){const K=childrenOf(id).filter(V);return K.sort((a,b)=>Math.abs(XP(byId[a])-XP(p))-Math.abs(XP(byId[b])-XP(p)))[0]||null}
 const d=k==='ArrowRight'?1:-1,row=people.filter(q=>q.r===p.r&&V(q.id)&&(XP(q)-XP(p))*d>0);return row.sort((a,b)=>Math.abs(XP(a)-XP(p))-Math.abs(XP(b)-XP(p)))[0]?.id||null}
function openKeys(){openDlg('Atalhos de teclado','<dl class="keys"><dt><kbd>/</kbd></dt><dd>Procurar pessoa pelo nome</dd><dt><kbd>↑</kbd></dt><dd>Ir para o pai ou a mãe</dd><dt><kbd>↓</kbd></dt><dd>Ir para um filho ou filha</dd><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Ir para quem está ao lado, na mesma geração</dd><dt><kbd>Esc</kbd></dt><dd>Tirar o realce da geração e o filtro "Só incompletas"</dd><dt><kbd>?</kbd></dt><dd>Mostrar estes atalhos</dd></dl><p class="hint">Carregar no nome de uma geração, à esquerda, realça essa linha.</p>')}
document.getElementById('keys').addEventListener('click',openKeys);
document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||document.getElementById('p-arvore').hidden||dlg.open)return;
 const t=e.target,typing=!!(t.closest&&t.closest('input,textarea,select,[contenteditable=true]'));
 if(e.key==='/'&&!typing){e.preventDefault();q.focus();q.select();return}
 if(typing||(t.closest&&t.closest('[role=tab]')))return;
 if(e.key==='?'){e.preventDefault();openKeys();return}
 if(e.key==='Escape'){const c=document.getElementById('incT');let did=false;if(rowSel!==null){setRowTo(null);did=true}if(c.checked){c.checked=false;window.incApply();did=true}if(did)e.preventDefault();return}
 if(isList()||!/^Arrow(Up|Down|Left|Right)$/.test(e.key))return;const nx=stepTo(selId,e.key);if(nx){e.preventDefault();go(nx);const b=stage.querySelector('.p[data-id="'+nx+'"]');if(b)b.focus({preventScroll:true})}});
// --- jump to a branch
{const J=TREE.jump.filter(([i])=>byId[i]);
 const s=document.getElementById('jump');s.insertAdjacentHTML('beforeend',J.map(([i,t])=>'<option value="'+i+'">'+esc(t)+'</option>').join(''));
 s.addEventListener('change',()=>{if(s.value){if(isList()){document.querySelector('#list [data-id='+s.value+']')?.scrollIntoView({block:'center'})}else center(s.value,true)}s.value=''})}

// --- minimap
{const M=document.getElementById('mini'),k=220/stageW;
 M.innerHTML='<svg viewBox="0 0 '+stageW+' '+stageH+'" width="220" height="'+Math.round(stageH*k)+'">'+people.map(p=>'<rect data-id="'+p.id+'" data-r="'+p.r+'" x="'+(PADX+p.x*W)+'" y="'+top(p)+'" width="'+CW+'" height="'+CH+'" rx="12" fill="'+(p.s==='m'?'var(--mside)':p.s==='k'?'var(--gold)':'var(--pside)')+'" opacity=".55"/>').join('')+'<rect id="mmv" fill="none" stroke="var(--gold)" stroke-width="'+Math.round(3/k)+'"/></svg>';
 const v=M.querySelector('#mmv');
 mmU=()=>{v.setAttribute('x',wrap.scrollLeft/sc);v.setAttribute('y',wrap.scrollTop/sc);v.setAttribute('width',wrap.clientWidth/sc);v.setAttribute('height',wrap.clientHeight/sc)};
 wrap.addEventListener('scroll',mmU,{passive:true});addEventListener('resize',mmU);
// Quanto mais antiga a geração (acima da que está no meio da vista), mais pequeno o cartão e mais juntas ficam as linhas
// e as colunas (para caber mais árvore), até um mínimo que ainda se lê (texto de ~9px no ecrã, nunca menos de 70%).
// Ao subir na árvore, as gerações que chegam ao meio voltam ao tamanho normal; perto do topo, a referência sobe do meio
// para o topo da vista, para as primeiras gerações também ficarem normais. Só muda o desenho: o scroll e o minimapa não.
{let raf=0,full=false;const cards=[...stage.querySelectorAll('.p')],labs=[...stage.querySelectorAll('.rl')],u0=PADY+CH/2,st=1/40;
 window.rsUpd=force=>{if(force!==undefined)full=force;const h=wrap.clientHeight,mn=Math.min(1,Math.max(.7,9/(13*sc)));
  if(full||window.verOn||!h||mn>=1){FX=null;RS.length=0}
  else{const y0=wrap.scrollTop/sc,yc=y0+h/2/sc,t=Math.min(1,wrap.scrollTop/(h/2)),ref=(y0+t*(yc-y0)-u0)/RH,s=v=>Math.min(1,Math.max(mn,1-.15*(ref-v-.3)));
   for(let r=0;r<rows.length;r++)RS[r]=s(r);
   // G[i]: onde fica (em linhas) o ponto que estava i passos acima da referência, depois de encolher o que está entre os dois.
   const n=Math.ceil((ref+2)/st)+1,G=new Float64Array(n+1);G[0]=ref;for(let i=1;i<=n;i++)G[i]=G[i-1]-st*s(ref-(i-.5)*st);
   FX={xc:(wrap.scrollLeft+wrap.clientWidth/2)/sc,y:y=>{const u=(y-u0)/RH;if(u>=ref)return y;const i=(ref-u)/st,k=Math.floor(i);
    return u0+RH*(k>=n?G[n]-(i-n)*st*mn:G[k]+(G[k+1]-G[k])*(i-k))}}}
  for(const b of cards){const p=byId[b.dataset.id];if(!FX){b.style.removeProperty('--f');b.style.removeProperty('--dx');b.style.removeProperty('--dy');continue}
   b.style.setProperty('--f',fOf(p));b.style.setProperty('--dx',(dcx(p)-cx(p))+'px');b.style.setProperty('--dy',(dcy(p)-top(p)-CH/2)+'px')}
  for(const l of labs){const y=PADY+(+l.dataset.r)*RH+CH/2;l.style.transform=FX?'translateY('+(FX.y(y)-y)+'px)':''}
  drawLines();if(typeof hl==='function')hl(selId)};
 wrap.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;rsUpd()})},{passive:true});addEventListener('resize',()=>rsUpd())}
 let drag=false;const to=e=>{const r=M.querySelector('svg').getBoundingClientRect(),x=(e.clientX-r.left)/r.width*stageW,y=(e.clientY-r.top)/r.height*stageH;wrap.scrollTo({left:x*sc-wrap.clientWidth/2,top:y*sc-wrap.clientHeight/2})};
 M.addEventListener('pointerdown',e=>{drag=true;M.setPointerCapture(e.pointerId);to(e)});M.addEventListener('pointermove',e=>{if(drag)to(e)});M.addEventListener('pointerup',()=>drag=false);mmU()}

// --- list view
const tw=document.querySelector('.tw'),listEl=document.getElementById('list'),vT=document.getElementById('vTree'),vL=document.getElementById('vList');
function isList(){return !listEl.hidden}
function renderList(){const L=[...document.querySelectorAll('.rl')].map(l=>l.textContent);
 listEl.innerHTML=rows.map((_,r)=>r).map(r=>{const ps=people.filter(p=>p.r===r).sort((a,b)=>a.x-b.x);if(!ps.length)return'';
  return '<section><h3>'+esc(L[r]||rows[r])+'</h3><div class="lg">'+ps.map(p=>'<button type="button" class="li'+(p.id===ego?' me':'')+'" data-id="'+p.id+'" data-s="'+p.s+'">'+(p.foto?'<img src="'+fotoURL(p)+'" alt="">':'')+'<b>'+(p.dec?'† ':'')+esc(p.n?p.sh:p.ph)+'</b><small>'+esc(R[p.id]||'')+'</small></button>').join('')+'</div></section>'}).join('')}
listEl.addEventListener('click',e=>{const b=e.target.closest('.li');if(b){show(b.dataset.id);info.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}});
function setView(list){listEl.hidden=!list;tw.hidden=list;vT.setAttribute('aria-pressed',!list);vL.setAttribute('aria-pressed',list);try{localStorage.setItem('arvore-vista2',list?'lista':'arvore')}catch(err){}if(!list){mmU();fitH()}}
vT.addEventListener('click',()=>setView(false));vL.addEventListener('click',()=>setView(true));

// --- birthdays
function bdays(){const t=new Date(),T=new Date(t.getFullYear(),t.getMonth(),t.getDate());
 return people.filter(p=>p.n&&!p.dec).map(p=>{const x=md(p);if(!x)return null;let n=new Date(T.getFullYear(),x.m-1,x.d);if(n<T)n=new Date(T.getFullYear()+1,x.m-1,x.d);return{p,x,n,days:Math.round((n-T)/864e5),turns:x.y?n.getFullYear()-x.y:null}}).concat(WED().map(w=>{let n=new Date(T.getFullYear(),w.x.m-1,w.x.d);if(n<T)n=new Date(T.getFullYear()+1,w.x.m-1,w.x.d);return{p:w.A,w,x:w.x,n,days:Math.round((n-T)/864e5),turns:n.getFullYear()-w.x.y}})).filter(Boolean).sort((a,b)=>a.days-b.days)}
// "Só vivos": esconde quem já morreu e os casamentos em que um dos dois já morreu.
function vivo(o){const c=document.getElementById('bdVivos');return !(c&&c.checked)||(o.w?!o.w.A.dec&&!o.w.B.dec:!o.p.dec)}
document.getElementById('bdVivos')?.addEventListener('change',()=>renderBD());
function renderBD(){const B=bdays().filter(vivo),up=B.slice(0,5);
 document.getElementById('bday').innerHTML=up.length?'<span>Próximos aniversários</span>'+up.map(o=>'<button type="button" class="bd" data-go="'+o.p.id+'"><b>'+(o.w?esc(givenOf(o.w.A))+' e '+esc(givenOf(o.w.B)):esc(o.p.sh))+'</b> '+o.x.d+' '+MES[o.x.m-1].slice(0,3)+' · '+(o.days===0?'hoje':o.days===1?'amanhã':'daqui a '+o.days+' dias')+(o.turns?(o.w?' · '+o.turns+' anos de casamento':' · faz '+o.turns):'')+'</button>').join(''):'';
 const cm=new Date().getMonth();
 document.getElementById('bdm').innerHTML=MES.map((m,i)=>{const l=people.filter(p=>p.n).map(p=>({p,x:md(p)})).concat(WED().map(w=>({p:w.A,w,x:w.x}))).filter(o=>o.x&&o.x.m===i+1&&vivo(o)).sort((a,b)=>a.x.d-b.x.d);
  return '<div class="'+(i===cm?'now':'')+'"><h3>'+m[0].toUpperCase()+m.slice(1)+(i===cm?' <small>este mês</small>':'')+'</h3>'+(l.length?'<ul>'+l.map(o=>{const y=o.x.y,ag=y&&!o.p.dec?new Date().getFullYear()-y:null;if(o.w)return '<li class="wd"><span class="dd">'+o.x.d+'</span> Casamento de '+whoB(o.w.A)+' e '+whoB(o.w.B)+' <small>faz '+(new Date().getFullYear()-o.x.y)+' anos</small></li>';return '<li><span class="dd">'+o.x.d+'</span> '+(o.p.dec?'† ':'')+whoB(o.p)+(ag?' <small>faz '+ag+'</small>':'')+'</li>'}).join('')+'</ul>':'<p>Sem datas conhecidas.</p>')+'</div>'}).join('')}

// --- timeline
function renderTL(){const ev=[];people.forEach(p=>{if(!p.n)return;if(p.b)ev.push({t:p.b,k:'b',p});if(p.d)ev.push({t:p.d,k:'d',p})});WED().forEach(w=>ev.push({t:w.t,k:'c',p:w.A,w}));ev.sort((a,b)=>a.t.localeCompare(b.t));
 let h='',dec=null;for(const e of ev){const y=pd(e.t).y,dc=Math.floor(y/10)*10;if(dc!==dec){if(dec!==null)h+='</ol>';h+='<h3>Década de '+dc+'</h3><ol>';dec=dc}
  if(e.k==='c'){h+='<li class="c"><time datetime="'+e.t+'">'+fmt(e.t)+'</time><span>Casam '+whoB(e.w.A)+' e '+whoB(e.w.B)+'</span></li>';continue}
  h+='<li class="'+e.k+'"><time datetime="'+e.t+'">'+fmt(e.t)+'</time><span>'+(e.k==='b'?gf(e.p.g,'Nasce','Nasce'):gf(e.p.g,'Morre','Morre'))+' '+whoB(e.p)+(e.k==='b'&&e.p.pl?' <small>em '+esc(e.p.pl)+'</small>':'')+' <small class="r">'+esc(R[e.p.id]||'')+'</small></span></li>'}
 document.getElementById('tl').innerHTML=h?h+'</ol>':'<p>Ainda não há datas.</p>';
 if(tlSel&&byId[tlSel])tlShow(tlSel);else if(tlSel)tlClose()}

// --- trivia
// Número de filhos de cada casal: o maior entre os que estão na árvore e o que os dados dizem (ver "A maior ninhada").
function ninhadas(){const NW={um:1,uma:1,dois:2,duas:2,'três':3,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,catorze:14,quinze:15},
 num=w=>/^\d+$/.test(w)?+w:NW[w.toLowerCase()]||0,NR='(\\d+|'+Object.keys(NW).join('|')+')',IR='irm(?:[ãa]os?|[ãa]s?)',FL='filh[oa]s?',F=new Map();
 const put=(c,n,min,why)=>{if(!c||!n)return;const f=F.get(c)||{c,n:0,min:false,why:''};if(n>f.n){f.n=n;f.min=min;f.why=why}F.set(c,f)};
 couples.forEach(c=>{if(c[2].length)put(c,c[2].length,false,'')});
 people.forEach(p=>{if(!p.sib)return;const c=couples.find(c=>c[2].includes(p.id));if(!c)return;const t=String(p.sib);
  let m=t.match(new RegExp('\\bd[oa]s\\s+'+NR+'\\s+'+IR+'(?![\\p{L}])','iu'));if(m)return put(c,num(m[1]),false,p.id);
  m=t.match(new RegExp('^(pelo menos\\s+)?'+NR+'\\s+'+IR+'(?:\\s+e\\s+'+NR+'\\s+'+IR+')?(?![\\p{L}])','iu'));if(m)put(c,num(m[2])+(m[3]?num(m[3]):0)+1,!!m[1],p.id)});
 people.forEach(p=>{const cs=couples.filter(c=>c[0]===p.id||c[1]===p.id);if(!cs.length)return;const c=cs.slice().sort((a,b)=>b[2].length-a[2].length)[0];
  if(p.ofil){const o=String(p.ofil).replace(/\([^)]*\)/g,'').split(/,|;|\se\s/).filter(x=>/^\s*\p{Lu}/u.test(x)).length;put(c,c[2].length+o,false,p.id)}
  for(const t of [p.note,p.tip])if(t){const m=String(t).match(new RegExp('(?:tem|teve|tiveram|pelo menos)\\s+(pelo menos\\s+)?'+NR+'\\s+'+FL+'(?:\\s+e\\s+'+NR+'\\s+'+FL+')?(?![\\p{L}])','iu'));
   if(m)put(c,num(m[2])+(m[3]?num(m[3]):0),/pelo menos/i.test(m[0]),p.id)}});
 return [...F.values()].sort((a,b)=>b.n-a.n||b.c[2].length-a.c[2].length)}
// Resumo curto de um nome muito repetido: os nomes compostos que se repetem (ex.: "Maria de X (3)") e a lista
// completa só quando se abre "Ver as N".
function nameSum(g,l){const cm={},re=new RegExp('^'+g.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s+(?:d[aoe]s?\\s+)?\\S+)?');
 l.forEach(p=>{const m=p.n.match(re);if(m&&m[0]!==g)cm[m[0]]=(cm[m[0]]||0)+1});
 const rep=Object.entries(cm).filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return(rep.length?' Repetem-se '+rep.map(([k,n])=>'<b>'+esc(k)+'</b> ('+n+')').join(', ')+'.':'')+'<details class="trd"><summary>Ver as '+l.length+' pessoas</summary>'+l.map(whoB).join(', ')+'.</details>'}
function renderTR(){const N=people.filter(p=>p.n),out=[];
 const born=N.filter(p=>p.b).sort((a,b)=>a.b.localeCompare(b.b));
 if(born.length>1){const a=born[0],z=born[born.length-1];out.push(['De '+pd(a.b).y+' a '+pd(z.b).y,'Entre o nascimento mais antigo conhecido, '+whoB(a)+', e o mais recente, '+whoB(z)+', passaram '+(pd(z.b).y-pd(a.b).y)+' anos.'])}
 const gens=new Set(people.map(p=>p.r)).size;out.push([gens+' gerações',people.length+' pessoas na árvore, '+N.length+' com nome conhecido, dos antepassados mais antigos que conhecemos aos filhos e sobrinhos.'])
 const gc={};N.forEach(p=>{const g=givenOf(p).split(' ')[0];if(g)(gc[g]=gc[g]||[]).push(p)});const topG=Object.entries(gc).sort((a,b)=>b[1].length-a[1].length);
 if(topG[0]&&topG[0][1].length>1){const tg=topG.filter(x=>x[1].length===topG[0][1].length);out.push(['O nome mais repetido',tg.map(x=>'<b>'+esc(x[0])+'</b>').join(' e ')+', em '+topG[0][1].length+' pessoas'+(tg.length>1?' cada':'')+'.'+tg.map(x=>nameSum(x[0],x[1])).join('')])}
 const mar=N.filter(p=>/^Maria\b/.test(p.n));if(mar.length>2&&topG[0][0]!=='Maria')out.push(['Tantas Marias','<b>'+mar.length+'</b> pessoas começam o nome por Maria.'+nameSum('Maria',mar)]);
 const sc={};N.forEach(p=>new Set(surOf(p)).forEach(s=>(sc[s]=sc[s]||[]).push(p)));const topS=Object.entries(sc).sort((a,b)=>b[1].length-a[1].length)[0];
 if(topS)out.push(['O apelido mais comum','<b>'+esc(topS[0])+'</b>, em '+topS[1].length+' pessoas.']);
 // Nomes que na árvore são ao mesmo tempo nome próprio e apelido: uma tabela pequena, só com as contagens.
 {const bg={};N.forEach(p=>{const f=p.n.split(' ')[0];if(sc[f])bg[f]=(bg[f]||0)+1});const L=Object.entries(bg).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  if(L.length)out.push(['Nome próprio e apelido',L.length+' nomes que são ao mesmo tempo nome próprio e apelido (número de pessoas):<table class="nta"><thead><tr><th></th><th>Nome</th><th>Apelido</th></tr></thead><tbody>'+L.map(([f,n])=>'<tr><th>'+esc(f)+'</th><td>'+n+'</td><td>'+sc[f].length+'</td></tr>').join('')+'</tbody></table>'])}
 // A maior ninhada: não só os filhos que estão na árvore, mas também o que está escrito nos dados: na ficha de um filho
 // ("6 irmãos: …", "2 irmãs e 1 irmão", "Pelo menos 9 irmãos", "dos quatro irmãos") e na de um dos pais ("Outros filhos",
 // "Teve pelo menos 9 filhos", "Tem uma filha e dois filhos"). Fica o maior número de cada casal.
 {const n=ninhadas(),f=n[0];if(f&&f.n>1){const[a,b,k]=f.c,nm2=c=>whoB(byId[c[0]])+(c[1]?' e '+whoB(byId[c[1]]):''),q=x=>(x.min?'pelo menos ':'')+x.n;
  let t=nm2(f.c)+' tiveram '+q(f)+' filhos.';
  t+=k.length>=f.n?' Estão todos na árvore: '+k.map(i=>whoB(byId[i])).join(', ')+'.':' Na árvore '+(k.length===1?'só está ':'só estão ')+k.map(i=>whoB(byId[i])).join(', ')+(f.why&&!k.includes(f.why)?' (o número vem da ficha de '+whoB(byId[f.why])+')':'')+'.';
  const nx=n.slice(1,4).filter(x=>x.n>1);if(nx.length)t+='<br>A seguir: '+nx.map(x=>nm2(x.c)+' ('+q(x)+')').join(', ')+'.';
  out.push(['A maior ninhada',t])}}
 const bm={};N.forEach(p=>{const x=md(p);if(x){const k=x.m+'-'+x.d;(bm[k]=bm[k]||[]).push(p)}});const bs=Object.entries(bm).filter(x=>x[1].length>1).sort((a,b)=>{const[m1,d1]=a[0].split('-'),[m2,d2]=b[0].split('-');return m1-m2||d1-d2});if(bs.length)out.push([bs.length>1?'Aniversários partilhados':'Aniversário partilhado',bs.map(([k,l])=>{const[m,d]=k.split('-');const w=l.map(whoB);return '<b>'+d+' de '+MES[m-1]+'</b>: '+(w.length>2?w.slice(0,-1).join(', ')+' e '+w.at(-1):w.join(' e '))}).join('<br>')]);
 const by={};born.forEach(p=>{const y=pd(p.b).y;(by[y]=by[y]||[]).push(p)});const cy=Object.entries(by).filter(x=>x[1].length>1).sort((a,b)=>a[0]-b[0]);if(cy.length)out.push([cy.length>1?'Colheitas (nascidos no mesmo ano)':'Colheita de '+cy[0][0],cy.map(([y,l])=>{const w=l.map(whoB);return '<b>'+y+'</b>: '+(w.length>2?w.slice(0,-1).join(', ')+' e '+w.at(-1):w.join(' e '))}).join('<br>')]);
 const pl={};N.filter(p=>p.pl).forEach(p=>(pl[p.pl]=pl[p.pl]||[]).push(p));const tp=Object.entries(pl).sort((a,b)=>b[1].length-a[1].length)[0];if(tp&&tp[1].length>1)out.push(['Terra natal','<b>'+esc(tp[0])+'</b> é a terra com mais nascimentos registados: '+tp[1].map(whoB).join(', ')+'.']);
 const dc={};born.forEach(p=>{const d=Math.floor(pd(p.b).y/10)*10;dc[d]=(dc[d]||0)+1});const td=Object.entries(dc).sort((a,b)=>b[1]-a[1])[0];if(td)out.push(['A década mais fértil','Os anos '+td[0]+' têm '+td[1]+' nascimentos conhecidos, mais do que qualquer outra década.']);
 const ages=N.filter(p=>p.b&&!p.dec).map(p=>[p,age(p.b)]).sort((a,b)=>b[1]-a[1]);if(ages.length)out.push(['Decano da família',whoB(ages[0][0])+' é a pessoa viva mais velha com data conhecida: '+ages[0][1]+' anos.']);
 const pairs=couples.filter(c=>c[1]&&byId[c[0]].b&&byId[c[1]].b).map(c=>[c,Math.abs(new Date(byId[c[0]].b)-new Date(byId[c[1]].b))/864e5]).sort((a,b)=>a[1]-b[1]);if(pairs.length){const[c,dd]=pairs[0];out.push(['O casal mais "sincronizado"',whoB(byId[c[0]])+' e '+whoB(byId[c[1]])+' nasceram com apenas '+Math.round(dd)+' dias de diferença.'])}
 const WD=WED().sort((a,b)=>a.t.localeCompare(b.t));if(WD.length){const w=WD[0];out.push(['O casamento mais antigo',whoB(w.A)+' e '+whoB(w.B)+' casaram a '+fmt(w.t)+', há '+age(w.t)+' anos.'])}
 {const LV=WD.filter(w=>!w.A.dec&&!w.B.dec);if(LV.length){const w=LV[0];out.push(['O casamento mais longo',whoB(w.A)+' e '+whoB(w.B)+' casaram a '+fmt(w.t)+': já lá vão '+age(w.t)+' anos.'])}}
 if(WD.length>1){const w=WD[WD.length-1];out.push(['O casamento mais recente',whoB(w.A)+' e '+whoB(w.B)+' casaram a '+fmt(w.t)+'.'])}
 {const wy={};WD.forEach(w=>(wy[w.x.y]=wy[w.x.y]||[]).push(w));const ys=Object.entries(wy).filter(x=>x[1].length>1).sort((a,b)=>a[0]-b[0]);if(ys.length)out.push([ys.length>1?'Anos de casamentos':'Ano de casamentos',ys.map(([y,l])=>'<b>'+y+'</b> ('+l.length+'): '+l.sort((a,b)=>a.x.m-b.x.m||a.x.d-b.x.d).map(w=>whoB(w.A)+' e '+whoB(w.B)+' ('+w.x.d+' de '+MES[w.x.m-1]+')').join('; ')).join('<br>')])}
 {const wm={};WD.forEach(w=>(wm[w.x.m]=wm[w.x.m]||[]).push(w));const mx=Math.max(0,...Object.values(wm).map(l=>l.length)),ms=Object.entries(wm).filter(x=>x[1].length>1).sort((a,b)=>a[0]-b[0]);if(mx>2)out.push(['O mês dos casamentos',ms.map(([m,l])=>'<b>'+MES[m-1]+'</b> ('+l.length+(l.length===mx?', o mais escolhido':'')+'): '+l.sort((a,b)=>a.x.y-b.x.y).map(w=>whoB(w.A)+' e '+whoB(w.B)+' ('+w.x.y+')').join('; ')).join('<br>')])}
 {const al=N.filter(p=>p.alc);if(al.length)out.push(['Alcunhas',al.map(p=>whoB(p)+' é '+(p.g==='f'?'a':'o')+' <b>'+esc(p.alc)+'</b>').join('; ')+'.'])}
 {const T0=new Date(),bv=[];WD.forEach(w=>{let n=new Date(T0.getFullYear(),w.x.m-1,w.x.d);if(n<T0)n=new Date(T0.getFullYear()+1,w.x.m-1,w.x.d);const k=n.getFullYear()-w.x.y;if([10,15,20,25,30,40,50,60,70,75].includes(k))bv.push([n,k,w])});bv.sort((a,b)=>a[0]-b[0]);if(bv.length)out.push(['Bodas à vista',bv.map(([n,k,w])=>'<b>'+w.x.d+' de '+MES[w.x.m-1]+' de '+n.getFullYear()+'</b> ('+k+' anos): '+whoB(w.A)+' e '+whoB(w.B)).join('<br>')])}
 // --- locais: freguesia de cada pessoa (res "lugar, freguesia"; pl "lugar, freguesia, concelho" ou "freguesia, distrito"; bapl "igreja, freguesia")
 const fr=(str,k)=>{const seg=str.split(';').map(x=>x.replace(/^\s*depois\s+/,'').split(',').map(y=>y.trim()).filter(Boolean)).filter(x=>x.length);
  const last=[...seg].reverse().find(x=>x.length>1);return seg.map(x=>k==='pl'?(x.length>2?{f:x[1],l:x[0]}:{f:x[0]}):x.length>1?{f:x[x.length-1],l:k==='res'?x[0]:null}:last?{f:last[last.length-1],l:x[0]}:{f:x[0]})};
 const FR={},home={};N.forEach(p=>{const L=[...(p.res?fr(p.res,'res'):[]),...(p.pl?fr(p.pl,'pl'):[]),...(p.bapl?fr(p.bapl,'bapl'):[])];if(!L.length)return;home[p.id]=L[0].f;
  L.forEach(({f,l})=>{const o=FR[f]=FR[f]||{ps:new Set(),ls:new Set()};o.ps.add(p.id);if(l)o.ls.add(l)})});
 {const tf=Object.entries(FR).sort((a,b)=>b[1].ps.size-a[1].ps.size)[0];if(tf&&tf[1].ps.size>2)out.push(['A freguesia da família','Em <b>'+esc(tf[0])+'</b> nasceram, foram batizadas ou viveram '+tf[1].ps.size+' pessoas da árvore'+(tf[1].ls.size?', em '+tf[1].ls.size+' lugares: '+[...tf[1].ls].map(esc).join(', '):'')+'.'])}
 {const lc={};N.forEach(p=>{const L=[...(p.res?fr(p.res,'res'):[]),...(p.pl?fr(p.pl,'pl'):[])].filter(x=>x.l);new Set(L.map(x=>x.l+', '+x.f)).forEach(k=>(lc[k]=lc[k]||[]).push(p))});const tl=Object.entries(lc).sort((a,b)=>b[1].length-a[1].length)[0];
  if(tl&&tl[1].length>2)out.push(['O lugar com mais gente','<b>'+esc(tl[0])+'</b>: '+tl[1].length+' pessoas nasceram ou viveram lá.'])}
 {const ch={},run=id=>{if(ch[id])return ch[id];let best=[id];for(const q of (par[id]||[]))if(byId[q]&&home[q]&&home[q]===home[id]){const c=run(q);if(c.length+1>best.length)best=[...c,id]}return ch[id]=best};
  const top=N.filter(p=>home[p.id]).map(p=>run(p.id)).sort((a,b)=>b.length-a.length)[0];
  if(top&&top.length>2){const yr=p=>p.b?' ('+pd(p.b).y+')':'';out.push(['Gerações na mesma terra',top.length+' gerações seguidas de um ramo da família em <b>'+esc(home[top[0]])+'</b>: '+top.map(i=>whoB(byId[i])+yr(byId[i])).join(' → ')+'.'])}}
 // --- casamentos entre famílias
 {const sk=x=>(par[x]||[]).join('|'),sib=(x,y)=>x!==y&&sk(x)&&sk(x)===sk(y),C=couples.filter(c=>c[1]&&byId[c[0]]&&byId[c[1]]),hit=[];
  for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const[a,b]=C[i],[c,d]=C[j];if((sib(a,c)&&sib(b,d))||(sib(a,d)&&sib(b,c)))hit.push([a,b,c,d])}
  hit.forEach(([a,b,c,d])=>out.push(['Irmãos casados com irmãos',whoB(byId[a])+' casou com '+whoB(byId[b])+' e '+whoB(byId[c])+' com '+whoB(byId[d])+': duas famílias ligadas duas vezes.']));
  {const DS=new Map();N.forEach(p=>(p.disp||[]).forEach(([t,u])=>{const k=t+'|'+u;if(!DS.has(k))DS.set(k,[t,u,[]]);DS.get(k)[2].push(p)}));const DL=[...DS.values()].sort((x,y)=>x[0].localeCompare(y[0]));if(DL.length)out.push(['Casamentos com dispensa','Casar com um parente ou com um cunhado precisava de licença da Igreja (dispensa matrimonial, às vezes do próprio Papa). Na árvore há '+DL.length+' casamento'+(DL.length>1?'s':'')+' assim:<br>'+DL.map(([t,u,ps])=>esc(t)+' (ver '+ps.map(whoB).join(', ')+'; <a href="'+esc(u)+'" target="_blank" rel="noopener">registo</a>)').join('<br>')])}
  C.forEach(([a,b])=>{const r=blood(a,b);if(r&&r[0]&&r[1])out.push(['Casamento em família',whoB(byId[a])+' e '+whoB(byId[b])+' eram parentes antes de casar: '+(r[2]&&byId[r[2]]?whoB(byId[r[2]])+' era antepassado dos dois':'tinham antepassados em comum')+'.'])})}
 // --- profissões (as de hoje só para quem tem permissão; as dos registos para todos)
 {const RT={};N.forEach(p=>profRoots(p).forEach(r=>(RT[r]=RT[r]||[]).push(p)));  const top=Object.entries(RT).filter(x=>x[1].length>1).sort((a,b)=>b[1].length-a[1].length).slice(0,4);
  if(top.length&&people.some(p=>p.pf))out.push(['As profissões mais frequentes',top.map(([r,l])=>'<b>'+esc(r)+'</b> ('+l.length+'): '+l.map(whoB).join(', ')).join('<br>')]);
  const has=(p,r)=>profRoots(p).includes(r),PF=[];
  couples.forEach(([a,b,k])=>{const pa=[a,b].filter(x=>x&&byId[x]).map(x=>byId[x]),ks=k.filter(x=>byId[x]).map(x=>byId[x]);new Set(pa.flatMap(profRoots)).forEach(r=>{const kk=ks.filter(c=>has(c,r));if(kk.length)PF.push('<b>'+esc(r)+'</b>: '+pa.filter(p=>has(p,r)).map(whoB).join(' e ')+' → '+kk.map(whoB).join(', '))})});
  if(PF.length)out.push(['De pais para filhos','A mesma profissão passou de uma geração para a seguinte:<br>'+PF.join('<br>')+'.']);
  const SB={};N.forEach(p=>{const k=(par[p.id]||[]).join('|');if(k)(SB[k]=SB[k]||[]).push(p)});const SI=[];Object.values(SB).forEach(l=>{const rc={};l.forEach(p=>profRoots(p).forEach(r=>(rc[r]=rc[r]||[]).push(p)));Object.entries(rc).filter(x=>x[1].length>1).forEach(([r,m])=>SI.push('<b>'+esc(r)+'</b>: '+m.map(whoB).join(', ')))});
  if(SI.length)out.push(['Irmãos com a mesma profissão',SI.join('<br>')+'.']);
  const CP=couples.filter(c=>c[1]&&byId[c[0]]&&byId[c[1]]).map(([a,b])=>{const r=profRoots(byId[a]).filter(x=>has(byId[b],x));return r.length?whoB(byId[a])+' e '+whoB(byId[b])+' ('+r.map(esc).join(', ')+')':null}).filter(Boolean);
  if(CP.length)out.push(['Casais com a mesma profissão',CP.join('; ')+'.'])}
 // --- nomes, ofícios e idades
 {const fn=p=>givenOf(p).split(' ')[0],L=[];N.forEach(p=>{const g=fn(p);if(!g||g==='Maria')return;const av=(par[p.id]||[]).flatMap(q=>par[q]||[]).map(q=>byId[q]).filter(q=>q&&q.n&&fn(q)===g);if(av.length)L.push(whoB(p)+' (como '+(av[0].g==='f'?'a avó ':'o avô ')+whoB(av[0])+')')});
  if(L.length)out.push(['Nome herdado dos avós',L.join('; ')+'.'])}
 {const oc={};N.forEach(p=>new Set((p.ofi||[]).map(ofN)).forEach(o=>(oc[o]=oc[o]||[]).push(p)));const to=Object.entries(oc).sort((a,b)=>b[1].length-a[1].length);
  if(to.length&&to[0][1].length>1)out.push(['Ofícios de antigamente','Nos registos antigos, o ofício mais comum é <b>'+esc(to[0][0])+'</b> ('+to[0][1].length+' pessoas)'+(to.length>1?', seguido de '+to.slice(1,4).map(x=>esc(x[0])+' ('+x[1].length+')').join(', '):'')+'.'])}
 {const yrs=(a,b)=>{const A=pd(a),B=pd(b);return B.y-A.y-((B.m<A.m||(B.m===A.m&&B.d<A.d))?1:0)};
  const lv=N.filter(p=>p.b&&p.d).map(p=>[p,yrs(p.b,p.d)]).sort((a,b)=>b[1]-a[1])[0];if(lv)out.push(['A vida mais longa conhecida',whoB(lv[0])+' viveu '+lv[1]+' anos ('+pd(lv[0].b).y+'–'+pd(lv[0].d).y+').']);
  const ya=[];WD.forEach(w=>[w.A,w.B].forEach(p=>{if(p.b)ya.push([p,yrs(p.b,w.t),w])}));ya.sort((a,b)=>a[1]-b[1]);if(ya.length>1){const[p,a,w]=ya[0],o=p===w.A?w.B:w.A;out.push(['Quem casou mais novo',whoB(p)+' casou com '+whoB(o)+' aos '+a+' anos, em '+w.x.y+'.'])}}
 // --- apelidos no feminino (Pinheiro → Pinheira, Ruivo → Ruiva)
 {const FM=[];N.forEach(p=>{if(p.g!=='f')return;(par[p.id]||[]).map(q=>byId[q]).filter(q=>q&&q.n).forEach(q=>{p.n.split(' ').forEach(w=>{if(w.length>3&&/a$/.test(w)&&q.n.split(' ').includes(w.slice(0,-1)+'o'))FM.push(whoB(q)+' era <b>'+esc(w.slice(0,-1)+'o')+'</b> e a filha, '+whoB(p)+', <b>'+esc(w)+'</b>')})})});
  if(FM.length)out.push(['Apelidos no feminino','Até ao século XIX, os apelidos que soavam a nomes comuns ou adjetivos passavam para o feminino quando os usava uma mulher, por isso não são erros: '+FM.join('; ')+'. Os patronímicos, como Peres, Vasques ou Álvares, não mudavam.'])}
 document.getElementById('tr').innerHTML=out.map(([t,x])=>'<div><h3>'+t+'</h3><p>'+x+'</p></div>').join('')}

function renderAll(){renderList();renderBD();renderTL();renderTR()}

// --- GEDCOM export and print
function gedcom(ids,file){const MM=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],gd=s=>{const{y,m,d}=pd(s);return d+' '+MM[m-1]+' '+y};
 const L=['0 HEAD','1 SOUR ARVORE-FAMILIA','1 GEDC','2 VERS 5.5.1','2 FORM LINEAGE-LINKED','1 CHAR UTF-8'],note=(t,lv)=>{const c=[];for(let i=0;i<t.length;i+=200)c.push(t.slice(i,i+200));return c.map((x,i)=>(i?lv+1+' CONC ':lv+' NOTE ')+x)};
 const S=ids?new Set(ids):null,inS=x=>!!x&&!!byId[x]&&(!S||S.has(x));
 const F=couples.map(c=>[inS(c[0])?c[0]:null,inS(c[1])?c[1]:null,c[2].filter(inS)]).map(c=>c[0]?c:[c[1],null,c[2]]).filter(c=>c[0]&&(c[1]||c[2].length)).map((c,i)=>({id:'@F'+(i+1)+'@',c}));
 for(const p of people){if(!inS(p.id))continue;L.push('0 @I'+p.id+'@ INDI');L.push('1 NAME '+(p.n?givenOf(p)+' /'+surOf(p).join(' ')+'/':'('+p.ph+') //'));if(p.alc)L.push('2 NICK '+p.alc);L.push('1 SEX '+(p.g==='f'?'F':'M'));
  if(p.pf)L.push('1 OCCU '+p.pf);(p.ofi||[]).forEach(o=>L.push('1 OCCU '+o));if(p.res){L.push('1 RESI');L.push('2 PLAC '+p.res)}if(p.bap){L.push('1 BAPM');L.push('2 DATE '+gd(p.bap));if(p.bapl)L.push('2 PLAC '+p.bapl)}if(p.b||p.pl||p.cg){L.push('1 BIRT');if(p.b)L.push('2 DATE '+gd(p.b));else if(p.cg)L.push('2 DATE '+p.cg);if(p.pl)L.push('2 PLAC '+p.pl)}
  if(p.dec){L.push('1 DEAT'+(p.d?'':' Y'));if(p.d)L.push('2 DATE '+gd(p.d))}
  F.filter(f=>f.c[2].includes(p.id)).forEach(f=>L.push('1 FAMC '+f.id));F.filter(f=>f.c[0]===p.id||f.c[1]===p.id).forEach(f=>L.push('1 FAMS '+f.id));
  const nt=plainT([p.note,p.bd&&'Aniversário: '+p.bd,p.mae&&'Mãe: '+p.mae,p.bh&&'Hora de nascimento: '+p.bh,p.pad&&'Padrinhos: '+p.pad,p.esc!==undefined&&(p.esc?'Sabia escrever.':'Não sabia escrever.'),p.ob&&'Óbito: '+p.ob,p.ofil&&'Outros filhos: '+p.ofil,p.sib&&'Irmãos: '+p.sib].filter(Boolean).join(' '));if(nt)L.push(...note(nt,1))}
 for(const f of F){const[a,b,k]=f.c;L.push('0 '+f.id+' FAM');{const cd=b&&casOf(a,b),cn=b&&casnOf(a,b);if(cd||cn){L.push('1 MARR');if(cd)L.push('2 DATE '+gd(cd));if(cn)L.push(...note(cn,2))}}[a,b].filter(Boolean).forEach(x=>L.push('1 '+(byId[x].g==='f'?'WIFE':'HUSB')+' @I'+x+'@'));k.forEach(x=>L.push('1 CHIL @I'+x+'@'))}
 L.push('0 TRLR');const u=URL.createObjectURL(new Blob([L.join('\r\n')],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=file||CONF.ficheiro+'.ged';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
document.getElementById('ged').addEventListener('click',()=>tab(document.getElementById('t-ex')));
// --- Exportar: ramos escolhidos a partir da pessoa que se está a ver
const EXG=[['pais','Pais'],['conj','Cônjuges'],['filhos','Filhos'],['irmaos','Irmãos']];
function exRel(x,g){const ok=y=>y!==x&&!!byId[y];
 if(g==='pais')return(par[x]||[]).filter(ok);if(g==='conj')return(sp[x]||[]).filter(ok);if(g==='filhos')return childrenOf(x).filter(ok);
 const k=(par[x]||[]).join('|'),S=new Set(k?people.filter(p=>(par[p.id]||[]).join('|')===k).map(p=>p.id):[]);sibl.forEach(([a,b])=>{if(a===x)S.add(b);if(b===x)S.add(a)});return[...S].filter(ok)}
function exRender(){const el=document.getElementById('ex');if(!el)return [];const root=byId[selId]?selId:ego;if(root!==exRoot){EXP={};exRoot=root}
 const seen=new Set([root]),used=new Set(),nm=y=>esc(byId[y].n||byId[y].ph);
 const node=x=>{const gs=[];for(const[g,lab]of EXG){const c=exRel(x,g).filter(y=>!seen.has(y));if(!c.length)continue;const k=x+'|'+g,on=!!EXP[k];if(on){used.add(k);c.forEach(y=>seen.add(y))}gs.push([k,lab,c,on])}
  return '<span class="exn">'+nm(x)+' <small>'+esc(R[x]||'')+'</small></span>'+(gs.length?'<ul>'+gs.map(([k,lab,c,on])=>'<li class="exg"><label class="chk"><input type="checkbox" data-ex="'+esc(k)+'"'+(on?' checked':'')+'> '+lab+' <small>('+c.length+')</small></label>'+(on?'<ul>'+c.map(y=>'<li>'+node(y)+'</li>').join('')+'</ul>':'<small class="exw">'+c.map(nm).join(', ')+'</small>')+'</li>').join('')+'</ul>':'')};
 el.innerHTML='<li>'+node(root)+'</li>';for(const k in EXP)if(!used.has(k))delete EXP[k];
 const n=seen.size;document.getElementById('exroot').innerHTML='A partir de <strong>'+nm(root)+'</strong>. Para começar noutra pessoa, escolhe-a na árvore e volta aqui.';
 document.getElementById('exgo').textContent='Exportar GEDCOM ('+n+(n===1?' pessoa':' pessoas')+')';return[...seen]}
document.getElementById('ex').addEventListener('change',e=>{const b=e.target.closest('[data-ex]');if(!b)return;if(b.checked)EXP[b.dataset.ex]=1;else delete EXP[b.dataset.ex];exRender();const n=document.querySelector('#ex [data-ex="'+CSS.escape(b.dataset.ex)+'"]');if(n)n.focus()});
document.getElementById('exclr').addEventListener('click',()=>{EXP={};exRender()});
// PDF do ramo: as mesmas pessoas do GEDCOM, por geração, com os dados da ficha (sem emails nem moradas).
function prxHTML(ids){const S=new Set(ids),r=byId[exRoot],L=[...ids].map(i=>byId[i]).sort((a,b)=>a.r-b.r||XP(a)-XP(b)),G=[...new Set(L.map(p=>p.r))];
 const lab=p=>{const l=stage.querySelector('.rl[data-r="'+p.r+'"]');return(l&&l.textContent)||rows[p.r]||''};
 const nmx=i=>esc(byId[i].n||byId[i].ph);
 const row=p=>{const d=[];if(p.alc)d.push('Conhecido por '+esc(p.alc));
  const bn=p.b?fmt(p.b):p.bd?esc(p.bd):p.ca?'entre '+esc(p.ca.replace(/^entre /,'')):'';if(bn||p.pl)d.push('Nasceu'+(bn?' a '+bn:'')+(p.pl?' em '+esc(p.pl):''));
  if(p.bap)d.push('Batismo a '+fmt(p.bap)+(p.bapl?', '+esc(p.bapl):''));
  (sp[p.id]||[]).filter(x=>byId[x]).forEach(x=>{const c=casOf(p.id,x);d.push('Casou'+(c?' a '+fmt(c):'')+' com '+nmx(x))});
  if(p.d)d.push('Faleceu a '+fmt(p.d));
  const pa=(par[p.id]||[]).filter(x=>byId[x]);if(pa.length)d.push(gf(p.g,'Filho','Filha')+' de '+pa.map(nmx).join(' e '));
  if(p.pf)d.push(esc(p.pf));if(p.ofi)d.push(p.ofi.map(esc).join('; '));
  return '<li><b>'+(p.dec?'† ':'')+nmx(p.id)+'</b> <small>'+esc(R[p.id]||'')+'</small><br>'+d.join(' · ')+(p.note?'<br><small>'+esc(plainT(p.note))+'</small>':'')+'</li>'};
 return '<h1>'+(S.size>1?'Ramo de ':'')+esc(r.n||r.ph)+'</h1><p class="prxs">'+S.size+(S.size===1?' pessoa':' pessoas')+' · '+esc(CONF.titulo)+' · '+fmt(new Date().toISOString().slice(0,10))+'</p>'+
  G.map(g=>'<h2>'+esc(lab(L.find(p=>p.r===g)))+'</h2><ul>'+L.filter(p=>p.r===g).map(row).join('')+'</ul>').join('')}
document.getElementById('exprt').addEventListener('click',()=>{const ids=exRender(),P=document.getElementById('prx');P.innerHTML=prxHTML(ids);document.body.classList.add('prx');setTimeout(()=>print(),50)});
addEventListener('afterprint',()=>{if(document.body.classList.contains('prx')){document.body.classList.remove('prx');document.getElementById('prx').innerHTML=''}});
document.getElementById('exgo').addEventListener('click',()=>{const ids=exRender(),r=byId[exRoot],slug=(r.sh||r.ph||r.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');gedcom(ids,'arvore-'+slug+'.ged')});
// prtPg: a área da folha (px) quando se imprime a árvore em A0; sem ela, a árvore cabe em 1480 px de largura.
let psc=null,prtPg=null;
const prtK=k=>{stage.style.transform='scale('+k+')';sizer.style.width=stageW*k+'px';sizer.style.height=stageH*k+'px'};
addEventListener('beforeprint',()=>{if(document.body.classList.contains('prx'))return;rsUpd(true);psc=sc;prtK(prtPg?Math.min(prtPg.w/stageW,prtPg.h/stageH,3):Math.min(1,1480/stageW))});
// Ao imprimir, o browser pode desenhar a página mais larga do que a folha e depois encolhê-la (o Chromium usa 1,5×):
// já em modo de impressão, a escala da árvore A0 volta a ser feita com a largura real, para encher a folha.
matchMedia('print').addEventListener('change',e=>{if(!e.matches||!prtPg||document.body.classList.contains('prx'))return;const f=document.documentElement.clientWidth/prtPg.w;if(f>0)prtK(Math.min(prtPg.w/stageW,prtPg.h/stageH,3)*f)});
addEventListener('afterprint',()=>{if(psc!==null)zoom(psc);psc=null;prtPg=null;rsUpd(false)});
// Imprimir a árvore toda numa folha A0, a cores: o esquema escolhido só vale para a impressão e depois volta ao que estava.
document.getElementById('prt').addEventListener('click',()=>{tab(tabs[0]);setView(false);
 const cor=document.getElementById('prtCor').value,c=document.getElementById('clT'),was=c.checked,st=document.createElement('style');
 // A0 = 1189 × 841 mm, com 12 mm de margem; 96 px por polegada. Fica ao baixo ou ao alto, conforme a árvore fique maior.
 const mm=96/25.4,L={w:1165*mm,h:817*mm-160},P={w:817*mm,h:1165*mm-160},fit=g=>Math.min(g.w/stageW,g.h/stageH),land=fit(L)>=fit(P);
 prtPg=land?L:P;
 st.textContent='@page{size:'+(land?'1189mm 841mm':'841mm 1189mm')+';margin:12mm}';document.head.appendChild(st);
 document.documentElement.classList.toggle('prt-pb',cor==='pb');
 if(c.checked!==(cor==='lig')){c.checked=cor==='lig';kolor()}
 addEventListener('afterprint',()=>{st.remove();document.documentElement.classList.remove('prt-pb');if(c.checked!==was){c.checked=was;kolor()}},{once:true});
 setTimeout(()=>print(),150)});

// --- account, editing, photos, sharing (only on the real site)
const dlg=document.getElementById('dlg'),dlgB=document.getElementById('dlgb');
function openDlg(title,body){document.getElementById('dlgt').textContent=title;dlgB.innerHTML=body;dlg.showModal()}
document.getElementById('dlgx').addEventListener('click',()=>dlg.close());
if(WHO)document.getElementById('acct').innerHTML=esc(WHO)+' · <a href="/cdn-cgi/access/logout">Sair</a>';
if(SHARE){document.querySelector('header h1').textContent=SHARE.label;document.title=SHARE.label;document.getElementById('shares').remove();document.querySelector('header .in>p').textContent='Uma parte da árvore da família, partilhada por link. Escolhe quem és, carrega numa pessoa ou procura-a pelo nome para ver os detalhes.'+(SHARE.exp?' '+expTxt(SHARE.exp).replace('Expira','O link expira')+'.':'');
 egoSel.innerHTML=people.filter(p=>p.n).sort((a,b)=>a.r-b.r||a.x-b.x).map(p=>'<option value="'+p.id+'">'+esc(p.sh)+'</option>').join('')}
function api(path,opt){return fetch(path,Object.assign({credentials:'same-origin'},opt)).then(async r=>{if(!r.ok)throw new Error((await r.text())||r.status);return r.json()})}
const FLD=[['n','Nome completo','text',120],['sh','Nome curto (aparece na caixa)','text',40],['b','Data de nascimento','date'],['bd','Aniversário, se não souber o ano (ex.: 12 de dezembro)','text',30],['pl','Local de nascimento','text',80],['pf','Profissão','text',80],['d','Data de falecimento','date'],['note','Notas','area',800]].filter(x=>x[0]!=='pf'||PERM.profissoes);
function editForm(id){const p=byId[id];
 openDlg('Editar '+(p.n||p.ph),'<form id="edf" class="edf"><p class="hint">As alterações ficam guardadas para toda a família. Deixa vazio para apagar um dado.</p>'+FLD.map(([k,l,t,mx])=>'<label>'+l+(t==='area'?'<textarea name="'+k+'" maxlength="'+mx+'" rows="4">'+esc(p[k]||'')+'</textarea>':'<input name="'+k+'" type="'+t+'"'+(mx?' maxlength="'+mx+'"':'')+' value="'+esc(p[k]||'')+'">')+'</label>').join('')+
  '<fieldset><legend>Fotografia</legend>'+(p.foto?'<img class="bigph" src="'+fotoURL(p)+'" alt="Fotografia atual"><label class="chk"><input type="checkbox" name="rmf"> Apagar a fotografia</label>':'')+'<label>Nova fotografia<input type="file" name="f" accept="image/*"></label></fieldset>'+
  '<p class="err" id="ede" role="alert"></p><div class="row"><button type="submit" class="mk">Guardar</button><button type="button" class="mk2" id="edc">Cancelar</button></div></form>');
 document.getElementById('edc').onclick=()=>dlg.close();
 document.getElementById('edf').onsubmit=async e=>{e.preventDefault();const f=e.target,bt=f.querySelector('[type=submit]'),er=document.getElementById('ede');bt.disabled=true;bt.textContent='A guardar…';er.textContent='';
  try{const ch={};FLD.forEach(([k])=>{const v=f.elements[k].value.trim();if(v!==(p[k]||''))ch[k]=v});
   if(Object.keys(ch).length)await api('/api/edit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,f:ch})});
   if(f.elements.rmf&&f.elements.rmf.checked)await api('/api/foto/'+id,{method:'DELETE'});
   const file=f.elements.f.files[0];if(file){const blob=await shrink(file);await api('/api/foto/'+id,{method:'POST',headers:{'content-type':'image/jpeg'},body:blob})}
   try{sessionStorage.setItem('arvore-sel',id)}catch(err){}location.reload()}catch(err){er.textContent='Não foi possível guardar: '+err.message;bt.disabled=false;bt.textContent='Guardar'}}}
function shrink(file){return new Promise((ok,ko)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const m=640,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):ko(new Error('imagem inválida')),'image/jpeg',.82)};img.onerror=()=>ko(new Error('não consegui ler a imagem'));img.src=u})}
function branchOf(id){const S=new Set(),add=x=>{if(S.has(x))return;S.add(x);(sp[x]||[]).forEach(s=>S.add(s));childrenOf(x).forEach(add)};add(id);return[...S].filter(x=>byId[x])}
// --- compact layout: close horizontal gaps left by empty or collapsed columns
var mapX=x=>x;
// Espaço extra (em colunas) entre caixas vizinhas que não são casal nem irmãos, e mais entre os dois lados.
const GAP_RAMO=.25,GAP_LADO=.75;
const sameFam=(a,b)=>(sp[a.id]||[]).includes(b.id)||(!!par[a.id]&&(par[a.id]||[]).join('|')===(par[b.id]||[]).join('|'));
const gapOf=(a,b)=>sameFam(a,b)?0:a.s!==b.s&&a.s!=='k'&&b.s!=='k'?GAP_LADO:GAP_RAMO;
function relayout(){const vis=people.filter(p=>!HID.has(p.id));vis.forEach(p=>p.X=p.x);
 const xs=[...new Set(vis.map(p=>p.x))].sort((a,b)=>a-b),RW=[...new Set(vis.map(p=>p.r))];
 for(let i=1;i<xs.length;i++){const c=xs[i],L=vis.filter(p=>p.x<c),Rt=vis.filter(p=>p.x>=c);
  let av=Infinity;
  for(const r of RW){const l=L.filter(p=>p.r===r),q=Rt.filter(p=>p.r===r);if(l.length&&q.length)av=Math.min(av,Math.min(...q.map(p=>p.X))-Math.max(...l.map(p=>p.X))-1)}
  if(av===Infinity)av=Math.min(...Rt.map(p=>p.X))-Math.max(...L.map(p=>p.X))-Math.min(c-xs[i-1],1);
  if(av>0.01)Rt.forEach(p=>p.X-=av)}
 // Depois, linha a linha, afasta caixas encostadas de ramos diferentes.
 for(const r of RW){const l=vis.filter(p=>p.r===r).sort((a,b)=>a.X-b.X);
  for(let i=1;i<l.length;i++){const d=l[i-1].X+1+gapOf(l[i-1],l[i])-l[i].X;if(d>0.01)for(let j=i;j<l.length;j++)l[j].X+=d}}
 mapX=x=>{let o=null;for(const p of vis)if(p.x<=x&&(!o||p.x>o.x))o=p;return o?o.X+Math.min(x-o.x,1):x};
 people.forEach(p=>{if(HID.has(p.id))p.X=mapX(p.x)});
 const mx=Math.max(...vis.map(p=>p.X));stageW=PADX+(mx+1)*W+8;
 stage.style.width=stageW+'px';svg.setAttribute('width',stageW);
 document.querySelectorAll('#stage .p').forEach(b=>{const p=byId[b.dataset.id];b.style.left=(PADX+p.X*W)+'px'});
 const b4=PADX+mapX(4)*W,lp=document.getElementById('lsP'),lm=document.getElementById('lsM');
 if(lp)lp.style.width=(b4-96-16)+'px';if(lm){lm.style.left=b4+'px';lm.style.width=(stageW-b4-24)+'px'}
 const ms=document.querySelector('#mini svg');if(ms){ms.setAttribute('viewBox','0 0 '+stageW+' '+stageH);ms.setAttribute('height',Math.round(stageH*220/stageW));ms.querySelectorAll('rect[data-id]').forEach(r=>r.setAttribute('x',PADX+byId[r.dataset.id].X*W))}
 zoom(sc)}
// --- collapse branches
/** Pais, avós, … de id (só pessoas da árvore). */
function ancOf(id){const A=new Set(),q=[id];while(q.length){const x=q.shift();for(const p of par[x]||[])if(byId[p]&&!A.has(p)){A.add(p);q.push(p)}}return[...A]}
/** Quem fica escondido com "Esconder ascendentes": os ascendentes e os ramos que só deles descem (tios, primos…), e também os
 *  ramos ao lado que só se ligam a id através deles (famílias dos cônjuges dos tios, irmãos sem pais na árvore…).
 *  Ficam id, os irmãos e as famílias de cada um. */
function upHidden(id){const H=new Set(),keep=new Set(branchOf(id));
 for(const p of par[id]||[])if(byId[p])childrenOf(p).forEach(k=>branchOf(k).forEach(y=>keep.add(y)));
 // Os antepassados de quem fica (por exemplo, os da cunhada) também ficam, a não ser que sejam antepassados de id:
 // com casamentos entre parentes, a mesma pessoa pode descender dos ascendentes escondidos e ser avó de quem fica.
 const A=new Set(ancOf(id));for(const k of[...keep])for(const a of ancOf(k))if(!A.has(a))keep.add(a);
 for(const a of A){H.add(a);branchOf(a).forEach(y=>H.add(y))}
 const hid=new Set([...H].filter(y=>!keep.has(y)));
 // Quem deixa de se ligar a id, aos irmãos ou às famílias deles (por pais, filhos, cônjuges ou irmãos) sem as pessoas escondidas também fica escondido.
 const sb={};sibl.forEach(([x,y])=>{(sb[x]=sb[x]||[]).push(y);(sb[y]=sb[y]||[]).push(x)});
 const nb=x=>[...(par[x]||[]),...childrenOf(x),...(sp[x]||[]),...(sb[x]||[])].filter(y=>byId[y]);
 const reach=skip=>{const S=new Set([id,...keep]),q=[...S];while(q.length){const x=q.shift();for(const y of nb(x))if(!S.has(y)&&!skip.has(y)){S.add(y);q.push(y)}}return S};
 const vis=reach(hid);for(const y of reach(new Set()))if(!vis.has(y))hid.add(y);
 return[...hid]}
function applyCol(){const all=new Set(),inner=new Set();
 for(const r of COL)for(const x of branchOf(r))if(x!==r){all.add(x);if(COL.has(x))inner.add(x)}
 for(const r of UP)for(const x of upHidden(r))all.add(x);
 HID=new Set([...all]);for(const r of COL)if(!all.has(r))HID.delete(r);
 document.querySelectorAll('#stage .p').forEach(b=>{const id=b.dataset.id,c=COL.has(id)&&!HID.has(id);b.classList.toggle('hid',HID.has(id));b.classList.toggle('col',c);b.classList.toggle('upc',UP.has(id)&&!HID.has(id));
  let l=b.querySelector('.cxl');if(c){if(!l){l=document.createElement('i');l.className='cxl';b.appendChild(l)}l.innerHTML='Expandir<small>'+(branchOf(id).length+(UP.has(id)?upHidden(id).length:0))+' pessoas</small>';b.setAttribute('aria-label',UP.has(id)?'Expandir ascendentes e descendentes escondidos':'Expandir ramo fechado')}else{l?.remove();b.removeAttribute('aria-label')}});
 relayout();drawLines();if(typeof hl==='function')hl(selId);
 const xa=document.getElementById('xall');if(xa)xa.hidden=!COL.size&&!UP.size;
 document.querySelectorAll('#mini rect[data-id]').forEach(r=>r.style.display=HID.has(r.dataset.id)?'none':'');
 try{sessionStorage.setItem('arvore-col:'+WHO,JSON.stringify({cfg:CFG,col:[...COL],up:[...UP]}))}catch(err){}}
function setCol(id,on){if(on)COL.add(id);else COL.delete(id);applyCol();if(selId===id||!on)show(selId)}
function setUp(id,on){if(on)UP.add(id);else UP.delete(id);applyCol();show(selId)}
function reveal(id){if(!HID.has(id)&&!COL.has(id))return;let ch=false;for(const r of [...COL])if(r===id||branchOf(r).includes(id)){COL.delete(r);ch=true}for(const r of [...UP])if(upHidden(r).includes(id)){UP.delete(r);ch=true}if(ch)applyCol()}
info.addEventListener('click',e=>{const b=e.target.closest('[data-col]');if(b)setCol(b.dataset.col,!COL.has(b.dataset.col));const u=e.target.closest('[data-up]');if(u)setUp(u.dataset.up,!UP.has(u.dataset.up))});
document.getElementById('xall').addEventListener('click',()=>{COL.clear();UP.clear();applyCol();show(selId)});
function upOf(id,g,down){const P=x=>(par[x]||[]).filter(y=>byId[y]),K=x=>childrenOf(x).filter(y=>byId[y]),Sb=x=>sibl.flatMap(([a,b])=>x===a?[b]:x===b?[a]:[]).filter(y=>byId[y]);
 const line=[id];for(let i=0;i<line.length;i++)P(line[i]).forEach(y=>{if(!line.includes(y))line.push(y)});if(down)branchOf(id).forEach(y=>{if(!line.includes(y))line.push(y)});
 const S=new Set(line);
 for(const x of line){const near=[...P(x),...K(x)];if(g>1){P(x).forEach(y=>near.push(...P(y),...K(y)));K(x).forEach(y=>near.push(...K(y)));near.push(...Sb(x))}near.forEach(y=>S.add(y))}
 for(const c of couples)if(c[1]&&c[2].some(k=>S.has(k))&&(S.has(c[0])||S.has(c[1]))){S.add(c[0]);S.add(c[1])}
 return[id,...[...S].filter(x=>x!==id&&byId[x])]}
function shareForm(id){const p=byId[id];let ids=branchOf(id);
 const lab=(d,g)=>d==='cima'?'Família de '+p.sh:d==='tudo'?'Árvore de '+p.sh:'Ramo de '+p.sh;
 openDlg('Partilhar a partir de '+p.sh,'<form id="shf" class="edf"><fieldset><legend>O que partilhar</legend><label class="chk"><input type="radio" name="dir" value="baixo" checked> Para baixo: '+esc(p.sh)+', os descendentes e os seus casais</label><label class="chk"><input type="radio" name="dir" value="cima"> Para cima: '+esc(p.sh)+', os antepassados e os parentes próximos de cada um</label><label class="chk"><input type="radio" name="dir" value="tudo"> Árvore completa: '+esc(p.sh)+', os antepassados, os descendentes e os seus casais, e os parentes próximos de cada um</label><label id="shg" hidden>Parentes próximos de cada um<select name="g"><option value="1">1.º grau: pais e filhos</option><option value="2">2.º grau: também avós, netos e irmãos</option></select></label></fieldset><p id="shn"></p><p class="names" id="shnames"></p><label>Título da página<input name="l" maxlength="80" value="'+esc(lab('baixo'))+'"></label><label>Validade do link<select name="ttl"><option value="1">1 hora</option><option value="8">8 horas</option><option value="24" selected>24 horas</option><option value="168">7 dias</option></select></label><p class="hint">O link não pede email e deixa de funcionar sozinho no fim da validade. Podes revogá-lo antes, quando quiseres. Nunca mostra moradas, emails, profissões nem outros dados que precisem de autorização.</p><p class="err" id="she" role="alert"></p><div class="row"><button type="submit" class="mk">Criar link</button></div></form><div id="shr"></div>');
 const f=document.getElementById('shf');let lastLab=lab('baixo');
 const upd=()=>{const d=f.elements.dir.value,g=+f.elements.g.value;document.getElementById('shg').hidden=d==='baixo';ids=d==='cima'?upOf(id,g):d==='tudo'?upOf(id,g,true):branchOf(id);
  document.getElementById('shn').innerHTML='O link mostra só estas <b>'+ids.length+' pessoas</b>:';document.getElementById('shnames').textContent=ids.map(i=>byId[i].n?byId[i].sh:byId[i].ph).join(', ');
  const nl=lab(d,g);if(f.elements.l.value===lastLab)f.elements.l.value=nl;lastLab=nl;document.getElementById('shr').innerHTML=''};
 f.addEventListener('change',e=>{if(e.target.name==='dir'||e.target.name==='g')upd()});upd();
 f.onsubmit=async e=>{e.preventDefault();const bt=f.querySelector('button[type=submit]');bt.disabled=true;
  try{if(ids.length>200)throw new Error('demasiadas pessoas (máximo 200)');const r=await api('/api/share',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids,label:f.elements.l.value.trim()||lab(f.elements.dir.value),ttl:+f.elements.ttl.value})});const url=location.origin+'/p/'+r.t;
   document.getElementById('shr').innerHTML='<label>Link para partilhar<input readonly value="'+url+'" id="shu"></label><p class="hint">'+expTxt(r.exp)+'.</p><button type="button" class="mk" id="shc">Copiar link</button>';
   document.getElementById('shu').select();document.getElementById('shc').onclick=async()=>{try{await navigator.clipboard.writeText(url);document.getElementById('shc').textContent='Copiado'}catch(err){document.getElementById('shu').select()}};loadShares();bt.disabled=false}catch(err){document.getElementById('she').textContent='Não foi possível criar: '+err.message;bt.disabled=false}}}
info.addEventListener('click',e=>{const a=e.target.closest('[data-ed]'),b=e.target.closest('[data-sh]');if(a)editForm(a.dataset.ed);if(b)shareForm(b.dataset.sh)});
// --- edição local (modo aberto): as alterações ficam só neste browser (localStorage) e podem exportar-se/importar-se em JSON
const LOCAL=!API&&!SHARE;
const lcp=()=>JSON.parse(JSON.stringify(BASE));
function lsave(d,sel){try{localStorage.setItem('arvore-dados',JSON.stringify(d));if(sel)sessionStorage.setItem('arvore-sel',sel)}catch(err){alert('Não foi possível guardar neste browser.');return}location.reload()}
const lshort=n=>{const w=n.trim().split(/\s+/);return(w.length>2?w[0]+' '+w[w.length-1]:n.trim()).slice(0,40)};
const lnid=d=>{const u=new Set(d.people.map(p=>p.id));let i=1;while(u.has('n'+i))i++;return'n'+i};
const lfree=(d,r,x0)=>{const row=d.people.filter(p=>p.r===r).map(p=>p.x),ok=x=>row.every(y=>Math.abs(y-x)>=.99);for(let k=0;k<400;k++)for(const x of[x0+k,x0-k])if(ok(x))return x;return Math.max(...row)+1};
const lget=(d,id)=>d.people.find(p=>p.id===id);
const lnew=(d,r,x,s,v)=>{if(!v.n)throw new Error('Escreve o nome.');if(v.b&&v.d&&v.b>v.d)throw new Error('A data de nascimento é depois da de falecimento.');const p={id:lnid(d),r,x,s,rel:'Pessoa',n:v.n,sh:lshort(v.n)};if(v.g)p.g=v.g;if(v.b)p.b=v.b;d.people.push(p);return p};
const LOPS={
 child(d,id,v){const P=lget(d,id);let c=d.couples.find(c=>c[0]===id||c[1]===id);if(!c){c=[id,null,[]];d.couples.push(c)}
  const o=lget(d,c[0]===id?c[1]:c[0]),k=lnew(d,P.r+1,lfree(d,P.r+1,o?(o.x+P.x)/2:P.x),P.s,v);c[2].push(k.id);return k.id},
 partner(d,id,v){const P=lget(d,id),k=lnew(d,P.r,lfree(d,P.r,P.x+1),P.s,v);
  const c=d.couples.find(c=>c[0]===id&&!c[1]);if(c)c[1]=k.id;else d.couples.push([id,k.id,[]]);return k.id},
 parent(d,id,v){const P=lget(d,id),c=d.couples.find(c=>c[2].includes(id));
  if(!c){const k=lnew(d,P.r-1,lfree(d,P.r-1,P.x),P.s,v);d.couples.push([k.id,null,[id]]);return k.id}
  if(c[1])throw new Error('Esta pessoa já tem os dois pais na árvore.');
  const o=lget(d,c[0]),k=lnew(d,P.r-1,lfree(d,P.r-1,o.x+1),P.s,v);c[1]=k.id;return k.id},
 edit(d,id,v){const P=lget(d,id);if(!v.n&&P.n)throw new Error('O nome não pode ficar vazio.');
  for(const k of['n','sh','b','bd','pl','d','note','g'])if(k in v){if(v[k])P[k]=v[k];else if(k!=='n')delete P[k]}
  if(v.n&&!v.sh)P.sh=lshort(v.n);
  if(P.b&&P.d&&P.b>P.d)throw new Error('A data de nascimento é depois da de falecimento.');return id},
 remove(d,id){if(CASAL.includes(id))throw new Error('A pessoa central não se remove; edita os dados dela.');
  if(d.couples.some(c=>(c[0]===id||c[1]===id)&&c[2].length&&!(c[0]===id?c[1]:c[0])))throw new Error('Remove primeiro os filhos desta pessoa.');
  d.people=d.people.filter(p=>p.id!==id);
  d.couples.forEach(c=>{c[2]=c[2].filter(x=>x!==id);if(c[0]===id){c[0]=c[1];c[1]=null}else if(c[1]===id)c[1]=null});
  d.couples=d.couples.filter(c=>c[0]);d.sibl=(d.sibl||[]).filter(s=>!s.includes(id));
  d.casn=d.casn||{};for(const m of[d.cas,d.casn])for(const k of Object.keys(m))if(k.split('|').includes(id))delete m[k];
  d.jump=(d.jump||[]).filter(j=>j[0]!==id);d.config.egos=(d.config.egos||[]).filter(e=>(e.key||e.id)!==id);
  const link=new RegExp('\\[\\['+id+'\\|([^\\]]*)\\]\\]','g');
  d.people.forEach(p=>{for(const k in p)if(typeof p[k]==='string')p[k]=p[k].replace(link,'$1')});
  for(const k in d.casn)d.casn[k]=d.casn[k].replace(link,'$1')}};
const lfield=([k,l,t,mx],v)=>'<label>'+l+(t==='area'?'<textarea name="'+k+'" maxlength="'+mx+'" rows="4">'+esc(v||'')+'</textarea>':t==='g'?'<select name="'+k+'"><option value="">—</option><option value="m"'+(v==='m'?' selected':'')+'>Masculino</option><option value="f"'+(v==='f'?' selected':'')+'>Feminino</option></select>':'<input name="'+k+'" type="'+t+'"'+(mx?' maxlength="'+mx+'"':'')+' value="'+esc(v||'')+'">')+'</label>';
function lask(title,fields,vals,run){
 openDlg(title,'<form id="lf" class="edf">'+fields.map(f=>lfield(f,vals[f[0]])).join('')+'<p class="err" id="lfe" role="alert"></p><div class="row"><button type="submit" class="mk">Guardar</button><button type="button" class="mk2" id="lfc">Cancelar</button></div></form>');
 document.getElementById('lfc').onclick=()=>dlg.close();
 document.getElementById('lf').onsubmit=e=>{e.preventDefault();const f=e.target,v={};fields.forEach(([k])=>v[k]=f.elements[k].value.trim());
  try{const d=lcp(),sel=run(d,v);lsave(d,sel)}catch(err){document.getElementById('lfe').textContent=err.message}}}
async function lcheck(c){const b=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(c),'PBKDF2',false,['deriveBits']);
 const h=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:b(EL.s),iterations:EL.n,hash:'SHA-256'},m,256)),e=b(EL.h);
 return h.length===e.length&&h.every((v,i)=>v===e[i])}
function localActs(id){if(!LOCAL||lockedNow())return'';const B=(a,t)=>'<button type="button" class="mk2" data-le="'+a+'" data-id="'+id+'">'+t+'</button>';
 return B('edit','Editar')+B('child','Adicionar filho/a')+B('partner','Adicionar parceiro/a')+B('parent','Adicionar pai/mãe')+B('del','Remover')}
if(LOCAL){
 const NEW=[['n','Nome completo','text',120],['g','Género','g'],['b','Data de nascimento (opcional)','date']];
 info.addEventListener('click',e=>{const b=e.target.closest('[data-le]');if(!b)return;const id=b.dataset.id,a=b.dataset.le,p=byId[id],nm=p.n||p.ph||'esta pessoa';
  if(a==='del'){if(!confirm('Remover '+nm+' da árvore? (Só neste browser.)'))return;const d=lcp();try{LOPS.remove(d,id)}catch(err){alert(err.message);return}lsave(d);return}
  if(a==='edit')lask('Editar '+nm,[...FLD,['g','Género','g']],p,(d,v)=>LOPS.edit(d,id,v));
  else lask({child:'Adicionar filho/a de ',partner:'Adicionar parceiro/a de ',parent:'Adicionar pai/mãe de '}[a]+nm,NEW,{},(d,v)=>LOPS[a](d,id,v))});
 const lk=document.getElementById('elk');
 if(lk&&EL){lk.hidden=false;lk.textContent=lockedNow()?'Desbloquear edição':'Bloquear edição';
  lk.onclick=()=>{if(!lockedNow()){try{sessionStorage.removeItem('arvore-edit')}catch(err){}location.reload();return}
   openDlg('Desbloquear edição','<form id="lu" class="edf"><label>Código de edição<input name="c" type="password" autocomplete="off" required></label><p class="err" id="lue" role="alert"></p><div class="row"><button type="submit" class="mk">Desbloquear</button><button type="button" class="mk2" id="luc">Cancelar</button></div></form>');
   document.getElementById('luc').onclick=()=>dlg.close();
   document.getElementById('lu').onsubmit=async e=>{e.preventDefault();const er=document.getElementById('lue');er.textContent='';
    try{if(await lcheck(e.target.elements.c.value.trim())){try{sessionStorage.setItem('arvore-edit','1')}catch(err){}location.reload()}else er.textContent='Código errado.'}catch(err){er.textContent='Não foi possível verificar o código.'}}}}
 const x=document.getElementById('lexp'),i=document.getElementById('limp');
 if(x&&i){x.hidden=i.hidden=false;
  x.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(BASE,null,2)],{type:'application/json'}));a.download=(CONF.ficheiro||'arvore')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
  i.onclick=()=>{if(lockedNow()){alert('Desbloqueia a edição primeiro.');return}const f=document.createElement('input');f.type='file';f.accept='application/json,.json';
   f.onchange=async()=>{try{const d=JSON.parse(await f.files[0].text());
    if(!d||!d.config||![d.people,d.couples].every(Array.isArray)||!d.cas||typeof d.cas!=='object'||!d.people.every(p=>p&&/^[a-z0-9_]{1,16}$/.test(p.id)&&typeof p.r==='number'&&typeof p.x==='number'))throw new Error('não é uma árvore exportada daqui');
    d.sibl=d.sibl||[];d.jump=d.jump||[];d.casn=d.casn||{};
    if(confirm('Substituir a árvore deste browser pelos dados do ficheiro?'))lsave(d)}catch(err){alert('Ficheiro inválido: '+err.message)}};f.click()}}}
function expTxt(x){if(!x)return 'Sem validade';const d=new Date(x),z=n=>String(n).padStart(2,'0');return 'Expira a '+z(d.getDate())+'/'+z(d.getMonth()+1)+' às '+z(d.getHours())+':'+z(d.getMinutes())}
async function loadShares(){const el=document.getElementById('shl');if(!el||!API||SHARE||!PERM.partilhar)return;try{const l=await api('/api/share');
 el.innerHTML=l.length?'<ul>'+l.map(s=>'<li><b>'+esc(s.label)+'</b> <small>'+s.n+' pessoas · criado por '+esc(s.by||'?')+' em '+fmt(s.at.slice(0,10))+' · '+expTxt(s.exp)+'</small><span><input readonly value="'+location.origin+'/p/'+s.t+'" aria-label="Link de '+esc(s.label)+'">'+(s.by===WHO||PERM.admin?'<button type="button" class="mk2" data-rv="'+s.t+'">Revogar</button>':'')+'</span></li>').join('')+'</ul>':'<p>Ainda não há links partilhados. Para criar um, carrega numa pessoa na árvore e escolhe "Partilhar este ramo".</p>'}catch(err){el.textContent='Não foi possível carregar os links.'}}
document.addEventListener('click',async e=>{const b=e.target.closest('#shl [data-rv],#adml [data-rv]');if(b&&confirm('Revogar este link? Quem o tiver deixa de ver a árvore.')){b.disabled=true;try{await api('/api/share/'+b.dataset.rv,{method:'DELETE'});loadShares();loadAdmShares()}catch(err){b.disabled=false;alert('Não foi possível revogar: '+err.message)}}});
if(!API||SHARE||!PERM.partilhar)document.getElementById('shares')?.remove();
tabs.forEach(t=>t.addEventListener('click',()=>{if(t.id==='t-cont')loadShares();if(t.id==='t-adm')loadAdm()}));
async function loadAdmShares(){const el=document.getElementById('adml');if(!el||!PERM.admin)return;try{const l=await api('/api/share');
 el.innerHTML=l.length?'<ul>'+l.map(s=>'<li><b>'+esc(s.label)+'</b> <small>'+s.n+' pessoas · criado por '+esc(s.by||'?')+' em '+fmt(s.at.slice(0,10))+' · '+expTxt(s.exp)+'</small><span><input readonly value="'+location.origin+'/p/'+s.t+'" aria-label="Link de '+esc(s.label)+'"><button type="button" class="mk2" data-rv="'+s.t+'">Revogar</button></span></li>').join('')+'</ul>':'<p>Não há links partilhados.</p>'}catch(err){el.textContent='Não foi possível carregar os links: '+err.message}}
const ADMP=[['moradas','Ver moradas'],['emails','Ver emails'],['editar','Editar dados'],['partilhar','Criar links'],['profissoes','Ver profissões']];
const feLbl=l=>(l&&l.length)?l.filter(i=>byId[i]).map(i=>esc(byId[i].sh)).join(', '):'Nenhum';
document.getElementById('adm')?.addEventListener('click',e=>{const b=e.target.closest('[data-fe]');if(!b)return;const em=b.dataset.fe,cur=new Set(b.dataset.v?b.dataset.v.split(','):[]);
 const C=people.filter(p=>childrenOf(p.id).length).sort((a,b)=>a.r-b.r||a.x-b.x);
 openDlg('Ramos fechados para '+em,'<form id="fef" class="edf"><p class="hint">Os ramos escolhidos aparecem fechados quando esta pessoa abre a árvore. Ela pode sempre abri-los.</p><fieldset><legend>Fechar o ramo a partir de</legend>'+C.map(p=>'<label class="chk"><input type="checkbox" name="f" value="'+p.id+'"'+(cur.has(p.id)?' checked':'')+'> '+esc(p.n?p.sh:p.ph)+' <small>('+esc(p.rel||'')+', '+branchOf(p.id).length+' pessoas)</small></label>').join('')+'</fieldset><p class="err" id="fee" role="alert"></p><div class="row"><button type="submit" class="mk">Guardar</button></div></form>');
 document.getElementById('fef').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,bt=f.querySelector('button[type=submit]'),ids=[...f.querySelectorAll('input[name=f]:checked')].map(x=>x.value);bt.disabled=true;
  try{await api('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:em,perm:'fechar',ids})});dlg.close();loadAdm();if(em===WHO){PERM.fechar=ids;CFG=ids.join(',');COL=new Set(ids.filter(x=>byId[x]&&childrenOf(x).length));applyCol()}}catch(err){document.getElementById('fee').textContent='Não foi possível guardar: '+err.message;bt.disabled=false}}});
// Configurações: o título do site (só o administrador)
{const f=document.getElementById('cfgT');if(f){const i=document.getElementById('cfgTi'),st=document.getElementById('cfgTs'),h=document.querySelector('header h1'),orig=h.textContent;i.value=h.textContent;
 f.addEventListener('submit',async e=>{e.preventDefault();st.textContent='A guardar…';try{const r=await api('/api/config',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({titulo:i.value})});
  const t=r.efetivo||r.titulo||orig;h.textContent=t;document.title=t;i.value=t;st.textContent='Guardado.'}catch(err){st.textContent='Não foi possível guardar: '+err.message}})}}
async function loadAdm(){const el=document.getElementById('adm');if(!el||!PERM.admin)return;loadAdmShares();try{const l=await api('/api/admin');
 el.innerHTML='<table><thead><tr><th>Email</th><th>Pessoa</th>'+ADMP.map(x=>'<th class="c">'+x[1]+'</th>').join('')+'<th>Ramos fechados</th></tr></thead><tbody>'+l.map(u=>'<tr><td>'+esc(u.email)+(u.admin?' <small>· administrador</small>':'')+'</td><td>'+(u.id&&byId[u.id]?whoB(byId[u.id]):'<small>sem pessoa</small>')+'</td>'+ADMP.map(([k,t])=>'<td class="c"><input type="checkbox" aria-label="'+t+': '+esc(u.email)+'" data-u="'+esc(u.email)+'" data-k="'+k+'"'+(u.p[k]?' checked':'')+(u.admin?' disabled':'')+'></td>').join('')+'<td><button type="button" class="mk2" data-fe="'+esc(u.email)+'" data-v="'+esc((u.p.fechar||[]).join(','))+'">'+feLbl(u.p.fechar)+'</button></td></tr>').join('')+'</tbody></table>'}catch(err){el.textContent='Não foi possível carregar: '+err.message}}
document.getElementById('adm')?.addEventListener('change',async e=>{const c=e.target.closest('input[data-k]');if(!c)return;c.disabled=true;try{await api('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:c.dataset.u,perm:c.dataset.k,on:c.checked})})}catch(err){c.checked=!c.checked;alert('Não foi possível guardar: '+err.message)}c.disabled=false});
[...egoSel.options].forEach(o=>{if(!egoId(o.value))o.remove()});

// Ao entrar, a árvore abre centrada em quem entrou (ME). Só sem pessoa associada ao email vale a última escolha guardada.
let k0=egoId(ME)?ME:E0;if(!egoId(ME))try{k0=localStorage.getItem('arvore-ego:'+WHO)||k0}catch(err){}
const H0=readHash();if(egoId(H0.k))k0=H0.k;
{CFG=(PERM.fechar||[]).join(',');let c=null;try{c=JSON.parse(sessionStorage.getItem('arvore-col:'+WHO)||'null')}catch(err){}(c&&c.cfg===CFG&&Array.isArray(c.col)?c.col:PERM.fechar||[]).forEach(x=>{if(byId[x]&&childrenOf(x).length)COL.add(x)});if(c&&c.cfg===CFG&&Array.isArray(c.up))c.up.forEach(x=>{if(byId[x])UP.add(x)})}
applyCol();
setEgo(k0);
document.querySelectorAll('#stage .p').forEach(b=>b.classList.add('mv'));
const focus0=()=>{if(!SHARE&&!egoId(ME)&&CASAL.includes(KEY[ego]||ego))wrap.scrollTo({left:(PADX+mapX(3.5)*W)*sc-wrap.clientWidth/2+CW*sc/2,top:(top(byId[ego])+CH/2)*sc-wrap.clientHeight/2});else center(ego)};focus0();
{let v=null;try{v=localStorage.getItem('arvore-vista2')}catch(err){}setView(v==='lista')}
try{if(localStorage.getItem('arvore-ver'))setVer(true)}catch(err){}
let sl=null;try{sl=sessionStorage.getItem('arvore-sel');sessionStorage.removeItem('arvore-sel')}catch(err){}if(sl&&byId[sl]){show(sl);center(sl)}else applyHash(true,H0);
fitH();
// fitH muda a altura da caixa: volta a centrar no que ficou escolhido.
if(sl&&byId[sl])center(sl);else if(H0.s&&byId[selId])center(selId);else focus0();
mmU();rsUpd();
}
