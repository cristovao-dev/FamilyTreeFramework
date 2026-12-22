// Modo aberto: prepara dist/site/ para o GitHub Pages (ou qualquer alojamento estático).
// Usa dist/preview.html (gerado por build-page.mjs), que já leva os dados de
// src/data/tree.json e funciona só de leitura, sem login, edição nem partilha.
// src/data/privado.json nunca entra aqui.
//
// Entrada protegida (opcional): com PAGE_KEY (32 bytes em base64) e UNLOCK_URL
// (o /unlock de unlock/index.js), a página inteira, dados incluídos, é cifrada com
// AES-256-GCM e o index.html passa a ser um ecrã de entrada. O código é verificado
// pela API, que só então devolve a chave; a página não leva nem o código nem nada
// de onde o adivinhar. Os mesmos dois valores servem para o código de edição.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist/site');
fs.mkdirSync(out, { recursive: true });
let preview = fs.readFileSync(path.join(root, 'dist/preview.html'), 'utf8');

const fail = msg => { console.error('build-pages: ' + msg); process.exit(1); };
const pageKey = (process.env.PAGE_KEY || '').trim();
const url = (process.env.UNLOCK_URL || '').trim();
// Falhar em vez de publicar aberto por engano quando a configuração está incompleta.
if (Boolean(pageKey) !== Boolean(url)) fail('PAGE_KEY e UNLOCK_URL vão juntos (os dois ou nenhum)');
if (process.env.SITE_CODE && !pageKey) fail('SITE_CODE já não serve sozinho: configura PAGE_KEY e UNLOCK_URL (ver unlock/)');

const js = o => JSON.stringify(o).replace(/</g, '\\u003c');

function gate(html, key) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(html, 'utf8'), c.final(), c.getAuthTag()]); // WebCrypto espera a tag no fim
  const blob = js({ i: iv.toString('base64'), d: enc.toString('base64'), u: url });
  return `<!doctype html>
<html lang="pt-PT"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Entrar</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f4f1ea;font:16px system-ui,sans-serif;color:#222}
form{background:#fff;padding:28px;border-radius:12px;box-shadow:0 4px 20px #0002;width:min(320px,86vw);display:grid;gap:12px}
h1{margin:0;font-size:20px}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #bbb}
button{background:#2F7A55;color:#fff;border-color:#2F7A55;cursor:pointer}#e{color:#b00020;min-height:1.2em;margin:0;font-size:14px}
</style></head><body>
<form id="f"><h1>Árvore genealógica</h1>
<input id="c" type="password" placeholder="Código secreto" autocomplete="current-password" autofocus required>
<button>Entrar</button><p id="e"></p></form>
<script>
(()=>{ // isolado: a página decifrada tem os seus próprios nomes globais
const B=${blob};
const b64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const show=async s=>{const k=await crypto.subtle.importKey('raw',b64(s),'AES-GCM',false,['decrypt']);
const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(B.i)},k,b64(B.d));
document.open();document.write(new TextDecoder().decode(p));document.close();};
f.onsubmit=async ev=>{ev.preventDefault();e.textContent='A abrir…';
try{const r=await fetch(B.u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:c.value.trim(),kind:'site'})});
if(r.status===401){e.textContent='Código errado.';c.select();return}
if(r.status===429){e.textContent='Demasiadas tentativas. Espera um minuto.';return}
if(!r.ok)throw 0;const{key}=await r.json();
try{sessionStorage.setItem('arvore-chave',key)}catch(_){}
await show(key);
}catch(_){e.textContent='Não foi possível entrar. Tenta outra vez.';}};
// A página recarrega-se ao guardar alterações: neste separador, a chave já aceite reabre sem voltar a pedir o código.
addEventListener('load',async()=>{let s=null;try{s=sessionStorage.getItem('arvore-chave')}catch(_){}
if(!s)return;e.textContent='A abrir…';
try{await show(s)}catch(_){e.textContent='';try{sessionStorage.removeItem('arvore-chave')}catch(x){}}},{once:true});
})();
</script></body></html>`;
}

let index = preview;
if (pageKey) {
  const key = Buffer.from(pageKey, 'base64');
  if (key.length !== 32) fail('PAGE_KEY tem de ser 32 bytes em base64');
  // O código de edição é verificado pela mesma API (trava de conveniência: as edições só mudam o browser de quem as faz).
  const tag = '/*EDITLOCK*/null';
  if (preview.split(tag).length !== 2) fail('marcador ' + tag + ' em falta');
  index = gate(preview.replace(tag, () => js({ u: url })), key);
}
fs.writeFileSync(path.join(out, 'index.html'), index);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
// Quem quiser que os motores de busca não indexem a árvore pode manter isto.
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('build-pages: dist/site/index.html' + (pageKey ? ' (protegido por código)' : ' (sem código)'));
