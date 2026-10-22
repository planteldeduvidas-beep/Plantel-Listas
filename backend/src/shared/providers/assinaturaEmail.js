const fs = require('node:fs');
const path = require('node:path');

const NOME = 'Suporte — Plantel Listas';
const SITE = 'https://plantellistas.planteldeduvidas.com.br/';
const CID = 'logo-plantel@plantellistas';
let logo;
function escapar(valor) {
  return String(valor).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function comAssinaturaEmail(mensagem, linkAcao) {
  // Asset fixo do projeto: nunca buscar arquivos ou URLs fornecidos pelo usuario.
  if (!logo) logo = fs.readFileSync(path.resolve(__dirname,'../../../../frontend/public/icons/plantel-180.png'));
  const corpo = String(mensagem.text || '');
  let conteudo = escapar(corpo).replace(/\r?\n/g,'<br>');
  if (typeof linkAcao === 'string' && /^https?:\/\/[^\s<>"']+$/.test(linkAcao)) {
    const seguro = escapar(linkAcao);
    conteudo = conteudo.replace(seguro, () => '<a href="'+seguro+'" style="color:#08665b;text-decoration:underline">'+seguro+'</a>');
  }
  return {...mensagem,
    text: corpo+'\n\n'+NOME+'\n'+SITE,
    html:'<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;color:#20332f;font-family:Arial,sans-serif;font-size:15px;line-height:1.6"><div style="max-width:640px">'+conteudo+
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;border-top:1px solid #dce8e3;padding-top:16px"><tr><td style="padding-right:12px;vertical-align:middle"><img src="cid:'+CID+'" width="48" height="48" alt="Logo Plantel Listas" style="display:block;border:0;border-radius:10px"></td><td style="vertical-align:middle"><strong>'+NOME+'</strong><br><a href="'+SITE+'" style="color:#08665b;text-decoration:none">Acessar Plantel Listas</a></td></tr></table></div></body></html>',
    attachments:[...(mensagem.attachments||[]),{filename:'plantel-logo.png',content:logo,contentType:'image/png',cid:CID,contentDisposition:'inline'}]
  };
}
module.exports = comAssinaturaEmail;
