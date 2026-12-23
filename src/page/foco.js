// Vista "Foco", barra lateral das pessoas e painel de pesquisa. scripts/build-page.mjs copia
// este ficheiro para dentro de app.js (marcador /*@FOCO*/), por isso usa o que lá está declarado.
const CAN_EDIT=()=>ONLINE||(LOCAL&&!lockedNow());
const initials=p=>{if(!p.n)return'?';const w=p.n.split(/\s+/).filter(x=>!/^(d[aoe]s?|e)$/i.test(x));return(w[0][0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase()};
const face=p=>'<span class="av s-'+p.s+'">'+(p.foto?'<img src="'+fotoURL(p)+'" alt="">':esc(initials(p)))+'</span>';
const years=p=>{const b=p.b?pd(p.b).y:'',d=p.d?pd(p.d).y:'';return b&&d?b+' – '+d:b?(p.dec?b+' – †':'n. '+b):d?'† '+d:p.dec?'†':''};

// ---- Foco: uma pessoa ao centro, com pais, par, filhos e irmãos ----
const focoEl=document.getElementById('foco');
function fcard(id,me){const p=byId[id];return'<button type="button" class="fc'+(me?' fc-me':'')+'" data-foc="'+id+'"'+(me?' aria-current="true"':'')+'>'+face(p)+'<span><b>'+esc(nm(id))+'</b><small>'+esc([years(p),me&&p.pl?p.pl:''].filter(Boolean).join(' · ')||R[id]||'')+'</small></span></button>'}
const fadd=(op,id,label)=>'<button type="button" class="fadd" data-le="'+op+'" data-id="'+id+'">＋ '+label+'</button>';
function siblingsOf(id){const k=(par[id]||[]).join('|'),S=new Set(k?people.filter(q=>(par[q.id]||[]).join('|')===k).map(q=>q.id):[]);sibl.forEach(([a,b])=>{if(a===id)S.add(b);if(b===id)S.add(a)});S.delete(id);return[...S].filter(x=>byId[x])}
function renderFoco(){
 const id=selId;if(!focoEl||!byId[id])return;
 const can=CAN_EDIT(),up=((parentsOf(id)||[]).slice(0,2)).filter(x=>x&&byId[x]),mates=(sp[id]||[]).filter(x=>byId[x]),kids=childrenOf(id).filter(x=>byId[x]),sibs=siblingsOf(id);
 const row=(cls,label,items)=>items.length?'<div class="frow '+cls+'"><span class="flbl">'+label+'</span><div class="fcards">'+items.join('')+'</div></div>':'';
 let h='<div class="fnav">'+(id!==ego?'<button type="button" class="mk2" data-foc="'+ego+'">← '+esc(nm(ego))+'</button>':'')+'<span>'+esc(R[id]||'')+'</span></div>';
 h+=row('fup','Pais',[...up.map(x=>fcard(x)),...(can&&up.length<2?[fadd('parent',id,up.length?'O outro pai/mãe':'Adicionar pai/mãe')]:[])]);
 h+=row('fmid','',[fcard(id,true),...mates.map(x=>fcard(x)),...(can&&!mates.length?[fadd('partner',id,'Parceiro/a')]:[])]);
 h+=row('fdown','Filhos',[...kids.map(x=>fcard(x)),...(can?[fadd('child',id,'Filho/a')]:[])]);
 h+=row('fsib','Irmãos',sibs.map(x=>fcard(x)));
 if(!can&&LOCAL&&EL)h+='<p class="fhint">Para acrescentar pessoas, <button type="button" class="ref" data-unlock>desbloqueia a edição</button>.</p>';
 focoEl.innerHTML=h}
focoEl?.addEventListener('click',e=>{if(e.target.closest('[data-unlock]')){document.getElementById('elk').click();return}const b=e.target.closest('[data-foc]');if(b){show(b.dataset.foc);updHash()}});

// ---- Barra lateral: todas as pessoas, com o que falta em cada uma ----
const ppl=document.getElementById('ppl'),ppq=document.getElementById('ppq'),pps=document.getElementById('pps');
function complete(p){if(!p.n)return 5;const total=4+(p.gen>=2?1:0)+((p.b&&pd(p.b).y<1911)||p.gen<2?1:0)+(p.dec&&p.gen>=1?1:0);return Math.max(5,Math.round(100*(total-missing(p).length)/total))}
function renderPeople(){
 if(!ppl)return;const v=norm(ppq.value.trim());
 const L=people.filter(p=>!v||norm(p.n||p.ph||'').includes(v)).map(p=>[p,complete(p)]);
 L.sort((a,b)=>(pps.value==='falta'?a[1]-b[1]:0)||(a[0].n||a[0].ph||'').localeCompare(b[0].n||b[0].ph||'','pt'));
 document.getElementById('ppn').textContent=L.length+(L.length===1?' pessoa':' pessoas');
 ppl.innerHTML=L.map(([p,c])=>'<li><button type="button" data-pp="'+p.id+'"'+(p.id===selId?' aria-current="true"':'')+'>'+face(p)+'<span><b>'+esc(p.sh||p.n||p.ph)+'</b><i class="meterp'+(c>70?' hi':'')+'"><i style="width:'+c+'%"></i></i></span><small>'+c+'%</small></button></li>').join('')}
ppq?.addEventListener('input',renderPeople);pps?.addEventListener('change',renderPeople);
const ppBox=document.getElementById('pp'),ppBtn=document.getElementById('ppopen');
const ppToggle=on=>{ppBox.classList.toggle('open',on);ppBtn.setAttribute('aria-expanded',on)};
ppBtn?.addEventListener('click',()=>ppToggle(!ppBox.classList.contains('open')));
tabs.forEach(t=>t.addEventListener('click',()=>ppToggle(false)));
ppl?.addEventListener('click',e=>{const b=e.target.closest('[data-pp]');if(!b)return;ppToggle(false);tab(tabs[0]);go(b.dataset.pp)});

// ---- Pesquisa: ligações já preenchidas e registo do que se viu ----
const g=(q)=>'https://www.google.com/search?q='+encodeURIComponent(q);
/** Fontes para uma pessoa: [nome, o que leva preenchido, endereço]. */
function sources(p){
 const name=p.n,given=givenOf(p)||name.split(' ')[0],sur=surOf(p).join(' ')||name.split(' ').slice(1).join(' '),y=p.b?pd(p.b).y:0,dy=p.d?pd(p.d).y:'',q='"'+name+'"';
 const fs=new URLSearchParams({'q.givenName':given,'q.surname':sur});
 if(y){fs.set('q.birthLikeDate.from',y-2);fs.set('q.birthLikeDate.to',y+2)}
 if(p.pl)fs.set('q.birthLikePlace',p.pl);
 const L=[['FamilySearch','nome'+(y?', ano '+y:'')+(p.pl?', '+p.pl:'')+' · pede sessão iniciada','https://www.familysearch.org/search/record/results?'+fs],
  ['Digitarq','arquivos distritais · nome completo','https://digitarq.arquivos.pt/search?query='+encodeURIComponent(name)]];
 if(/coimbra/i.test(p.pl||''))L.push(['Arquivo da Universidade de Coimbra','abre o site: copia o nome','https://pesquisa.auc.uc.pt/']);
 if(p.g!=='f'&&y>=1885&&y<=1898)L.push(['Arquivo Histórico Militar','1.ª Guerra · pelo Google',g(q+' "Corpo Expedicionário Português"')]);
 L.push(['Diário da República','pelo Google',g('site:diariodarepublica.pt '+q)],
  ['Jornais antigos','Hemeroteca e Biblioteca Nacional, pelo Google',g(q+' (site:hemerotecadigital.cm-lisboa.pt OR site:bndigital.bnportugal.gov.pt)')],
  ['Arquivo.pt','páginas e notícias antigas da web','https://arquivo.pt/page/search?q='+encodeURIComponent(q)]);
 if(p.dec&&(!dy||dy>=2000))L.push(['Necrologias','pelo Google'+(p.pl?', com a terra':''),g(q+' necrologia '+(p.pl||'')+' '+dy)]);
 if(!p.dec&&y>=1950)L.push(['Redes sociais','perfis públicos, pelo Google',g(q+' (site:facebook.com OR site:linkedin.com)')]);
 return L}
const RES={ok:'Encontrado',no:'Nada',todo:'Por ver'};
// Modo aberto: o registo fica neste browser. Modo fechado: no servidor, para quem pode editar.
const CAN_LOG=LOCAL||ONLINE,logCache={};
const localLog=()=>{try{return JSON.parse(localStorage.getItem('arvore-registo')||'{}')||{}}catch(err){return{}}};
async function logGet(id){if(LOCAL)return localLog()[id]||[];if(!logCache[id])logCache[id]=(await api('/api/research/'+id)).list;return logCache[id]}
async function logAdd(id,entry){if(LOCAL){const all=localLog();all[id]=[{...entry,k:Date.now().toString(36),at:new Date().toISOString().slice(0,10)},...(all[id]||[])];localStorage.setItem('arvore-registo',JSON.stringify(all));return}
 logCache[id]=(await post('/api/research/'+id,{add:entry})).list}
async function logDel(id,k){if(LOCAL){const all=localLog();all[id]=(all[id]||[]).filter(x=>x.k!==k);localStorage.setItem('arvore-registo',JSON.stringify(all));return}
 logCache[id]=(await post('/api/research/'+id,{del:k})).list}
const psq=document.getElementById('psq');
async function renderLog(id){
 const el=document.getElementById('plog');if(!el)return;
 try{const l=await logGet(id);if(id!==selId)return;
  el.innerHTML=l.length?'<ul class="plog">'+l.map(x=>'<li><span class="tag '+esc(x.t)+'">'+(RES[x.t]||'')+'</span><span><b>'+esc(x.src)+'</b> '+esc(x.txt||'')+(/^https:\/\//.test(x.url||'')?' <a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">fonte ↗</a>':'')+'<small>'+fmt(x.at)+'</small></span><button type="button" class="pdel" data-del="'+esc(x.k)+'" aria-label="Apagar anotação">✕</button></li>').join('')+'</ul>':'<p class="hint">Ainda nada anotado para esta pessoa.</p>'}
 catch(err){el.textContent='Não foi possível carregar o registo: '+err.message}}
function renderPsq(){
 const id=selId,p=byId[id];if(!psq||SHARE||!p)return;
 let h='<h2>'+esc(p.n||p.ph)+'</h2>';
 const falta=missing(p);if(falta.length)h+='<p class="falta">'+falta.map(x=>'<span class="tag todo">falta: '+esc(x[0].toLowerCase())+'</span>').join('')+'</p>';
 if(!p.n)h+='<p class="hint">Primeiro é preciso o nome. Pergunta à família, ou procura no registo de um filho.</p>';
 else h+='<div class="srcs">'+sources(p).map(s=>'<a class="src" href="'+esc(s[2])+'" target="_blank" rel="noopener noreferrer"><span><b>'+s[0]+'</b><small>'+esc(s[1])+'</small></span><span aria-hidden="true">↗</span></a>').join('')+'</div><button type="button" class="mk2" data-copy="'+esc(p.n)+'">Copiar nome</button>';
 if(CAN_LOG)h+='<h3>Registo de pesquisa</h3><form id="plf"><div class="plr"><select name="t" aria-label="Resultado">'+Object.entries(RES).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select><input name="src" maxlength="60" required placeholder="Onde procuraste" aria-label="Fonte" list="plsrc"></div><input name="txt" maxlength="300" placeholder="O que viste (livro, anos, freguesia…)" aria-label="Notas"><input name="url" type="url" maxlength="500" pattern="https://.*" placeholder="Ligação https:// (opcional)" aria-label="Ligação"><datalist id="plsrc">'+(p.n?sources(p).map(s=>'<option value="'+esc(s[0])+'">').join(''):'')+'</datalist><button type="submit" class="mk">Anotar</button><p class="err" id="ple" role="alert"></p></form><div id="plog"></div>'+(LOCAL?'<p class="hint">As anotações ficam só neste browser.</p>':'');
 psq.innerHTML=h;if(CAN_LOG)renderLog(id)}
psq?.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,id=selId,bt=f.querySelector('[type=submit]');bt.disabled=true;
 try{await logAdd(id,{t:f.elements.t.value,src:f.elements.src.value.trim(),txt:f.elements.txt.value.trim(),url:f.elements.url.value.trim()});f.reset();document.getElementById('ple').textContent='';await renderLog(id)}catch(err){document.getElementById('ple').textContent='Não foi possível guardar: '+err.message}bt.disabled=false});
psq?.addEventListener('click',async e=>{const c=e.target.closest('[data-copy]'),d=e.target.closest('[data-del]');
 if(c){try{await navigator.clipboard.writeText(c.dataset.copy);c.textContent='Copiado'}catch(err){c.textContent=c.dataset.copy}}
 if(d&&confirm('Apagar esta anotação?')){try{await logDel(selId,d.dataset.del);await renderLog(selId)}catch(err){alert('Não foi possível apagar: '+err.message)}}});

// ---- Ficha | Pesquisa ----
const sFicha=document.getElementById('sFicha'),sPsq=document.getElementById('sPsq');
function sideTab(pesq){if(SHARE)pesq=false;psq.hidden=!pesq;info.hidden=pesq;sFicha.setAttribute('aria-pressed',!pesq);sPsq.setAttribute('aria-pressed',pesq);try{sessionStorage.setItem('arvore-lado',pesq?'p':'f')}catch(err){}}
sFicha?.addEventListener('click',()=>sideTab(false));sPsq?.addEventListener('click',()=>sideTab(true));
if(SHARE){document.getElementById('sidet').hidden=true;ppBtn.hidden=true;ppBox.hidden=true;document.body.classList.add('shared')}
{let s=null;try{s=sessionStorage.getItem('arvore-lado')}catch(err){}sideTab(s==='p')}
window.onShow=()=>{renderFoco();renderPsq();renderPeople()};
