const test=require('node:test');
const assert=require('node:assert/strict');
const assinar=require('../src/shared/providers/assinaturaEmail');
const MailComposer=require('nodemailer/lib/mail-composer');

test('assinatura preserva destinatarios remetente replyTo e link, inclui texto e logo CID segura',async()=>{
  const link='https://plantellistas.planteldeduvidas.com.br/?tokenEmail=QA&cadastroEmail=1';
  const original={from:'Suporte — Plantel Listas <suporte@example.com>',to:{address:'aluno@example.com'},replyTo:{address:'contato@example.com'},subject:'Teste',text:'Abra o link:\n'+link+'\n<script>segredo</script> & "teste"'};
  const r=assinar(original,link);
  assert.equal(r.from,original.from);assert.deepEqual(r.to,original.to);assert.deepEqual(r.replyTo,original.replyTo);assert.equal(r.subject,original.subject);
  assert.ok(r.text.startsWith(original.text));assert.match(r.text,/Suporte — Plantel Listas/);
  assert.match(r.html,/href="https:\/\/plantellistas\.planteldeduvidas\.com\.br\/\?tokenEmail=QA&amp;cadastroEmail=1"/);
  assert.doesNotMatch(r.html,/<script>/);assert.match(r.html,/&lt;script&gt;/);
  assert.equal(r.attachments.length,1);assert.ok(Buffer.isBuffer(r.attachments[0].content));assert.ok(r.attachments[0].content.length<30000);
  assert.equal(r.attachments[0].contentDisposition,'inline');assert.ok(r.html.includes('cid:'+r.attachments[0].cid));
  assert.equal(r.attachments[0].path,undefined);assert.equal(r.attachments[0].href,undefined);
  const mime=(await new Promise((resolve,reject)=>new MailComposer({...r,disableFileAccess:true,disableUrlAccess:true}).compile().build((e,b)=>e?reject(e):resolve(b)))).toString();
  assert.match(mime,/multipart\/alternative/);assert.match(mime,/multipart\/related/);assert.match(mime,/Content-ID: <logo-plantel@plantellistas>/);
});

test('assinatura nao converte links de protocolos inseguros nem HTML de mensagens em conteudo ativo',()=>{
  const r=assinar({text:'javascript:alert(1) <img src=x onerror="alert(1)">',to:'teste@example.com'},'javascript:alert(1)');
  assert.doesNotMatch(r.html,/href="javascript:|<img src=x/);assert.match(r.html,/&lt;img/);
});
