import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import {readFileSync} from 'node:fs';

test('correcao obrigatoria tem formulario acessivel sem adiar e precede painel e coleta de idade',async()=>{
  const vite=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {default:Popup}=await vite.ssrLoadModule(new URL('../src/ExigirCorrecaoNome.jsx',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
    const html=renderToStaticMarkup(React.createElement(Popup,{aoConcluir:()=>{},aoSair:()=>{}}));
    assert.match(html,/role="dialog"/);assert.match(html,/aria-modal="true"/);assert.match(html,/Nome e sobrenome/);
    assert.match(html,/Salvar nome e continuar/);assert.match(html,/Sair da conta/);assert.equal(/Agora não|Fechar|Cancelar/.test(html),false);
    const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
    assert.ok(app.indexOf('if(usuario.correcaoNomeObrigatoria)')<app.indexOf('if (retornoInicial.tokenEmail && !emailConcluido)'));
    assert.match(app,/plantel-correcao-nome/);
    const api=readFileSync(new URL('../src/api.js',import.meta.url),'utf8');assert.match(api,/CORRECAO_NOME_OBRIGATORIA/);
  }finally{await vite.close();}
});
