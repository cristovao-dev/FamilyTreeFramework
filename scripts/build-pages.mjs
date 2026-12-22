// Modo aberto: prepara dist/site/ para o GitHub Pages (ou qualquer alojamento estático).
// Usa dist/preview.html (gerado por build-page.mjs), que já leva os dados de
// src/data/tree.json e funciona só de leitura, sem login, edição nem partilha.
// src/data/privado.json nunca entra aqui.
//
// Código secreto: se a variável de ambiente SITE_CODE estiver definida, a página
// inteira (dados incluídos) é cifrada com AES-256-GCM (chave derivada do código
// com PBKDF2) e o index.html passa a ser só um ecrã de entrada que a decifra no
// browser. Sem o código, o conteúdo não se lê (nem no código-fonte da página).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist/site');
fs.mkdirSync(out, { recursive: true });
let preview = fs.readFileSync(path.join(root, 'dist/preview.html'), 'utf8');
// Código de edição (opcional): a página leva só um hash (PBKDF2) e pede o código para desbloquear a edição.
// É uma trava de conveniência no browser, não segurança: quem abre a página pode sempre ver os dados.
const editCode = (process.env.EDIT_CODE || '').trim();
if (editCode) {
  const s = crypto.randomBytes(16), n = 300000;
  const h = crypto.pbkdf2Sync(editCode, s, n, 32, 'sha256');
  const tag = '/*EDITLOCK*/null';
  if (preview.split(tag).length !== 2) { console.error('build-pages: marcador ' + tag + ' em falta'); process.exit(1); }
  preview = preview.replace(tag, () => JSON.stringify({ s: s.toString('base64'), n, h: h.toString('base64') }));
}
const code = (process.env.SITE_CODE || '').trim();
const ITER = 600000;

function gate(html, code) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(code, salt, ITER, 32, 'sha256');
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(html, 'utf8'), c.final(), c.getAuthTag()]); // WebCrypto espera a tag no fim
  const blob = JSON.stringify({ s: salt.toString('base64'), i: iv.toString('base64'), d: enc.toString('base64'), n: ITER });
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
const B=${blob.replace(/</g, '\\u003c')};
const b64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const show=async k=>{const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(B.i)},k,b64(B.d));
document.open();document.write(new TextDecoder().decode(p));document.close();};
f.onsubmit=async ev=>{ev.preventDefault();e.textContent='A abrir…';
try{const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(c.value.trim()),'PBKDF2',false,['deriveKey']);
const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(B.s),iterations:B.n,hash:'SHA-256'},m,{name:'AES-GCM',length:256},true,['decrypt']);
await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(B.i)},k,b64(B.d));
try{sessionStorage.setItem('arvore-chave',btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw',k)))))}catch(_){}
await show(k);
}catch(_){e.textContent='Código errado.';c.select();}};
// A página recarrega-se ao guardar alterações: neste separador, a chave já aceite reabre sem voltar a pedir o código.
addEventListener('load',async()=>{let s=null;try{s=sessionStorage.getItem('arvore-chave')}catch(_){}
if(!s)return;e.textContent='A abrir…';
try{await show(await crypto.subtle.importKey('raw',b64(s),'AES-GCM',false,['decrypt']));}
catch(_){e.textContent='';try{sessionStorage.removeItem('arvore-chave')}catch(x){}}},{once:true});
})();
</script></body></html>`;
}

fs.writeFileSync(path.join(out, 'index.html'), code ? gate(preview, code) : preview);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
// Quem quiser que os motores de busca não indexem a árvore pode manter isto.
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('build-pages: dist/site/index.html' + (code ? ' (protegido por código)' : ' (sem código)'));
