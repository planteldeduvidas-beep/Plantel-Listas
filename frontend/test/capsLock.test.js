import test from 'node:test';
import assert from 'node:assert/strict';
import { capsLockAtivado } from '../src/estadoCapsLock.js';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('Caps Lock usa estado informado pelo teclado, nao letras maiusculas ou Shift', () => {
  for (const code of ['KeyA','Digit1','CapsLock','ShiftLeft']) {
    assert.equal(capsLockAtivado({code,getModifierState:nome=>nome==='CapsLock'}),true);
    assert.equal(capsLockAtivado({code,shiftKey:true,key:'A',getModifierState:()=>false}),false);
  }
});
test('degradacao segura em teclado virtual, IME e API indisponivel', () => {
  for (const evento of [{},{code:'KeyA'},{code:'Unidentified',getModifierState:()=>true},{code:'',getModifierState:()=>true},{code:'KeyA',isComposing:true,getModifierState:()=>true},{code:'KeyA',nativeEvent:{isComposing:true},getModifierState:()=>true},{code:'KeyA',getModifierState:()=>{throw Error('unsupported');}}]) assert.equal(capsLockAtivado(evento),false);
});

test('campo compartilhado preserva atributos e descricao e nao anuncia Caps Lock antes de evento', async () => {
  const vite=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'});
  try {
    const { CampoSenha }=await vite.ssrLoadModule(new URL('../src/ComponentesInterface.jsx',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
    const html=renderToStaticMarkup(React.createElement(CampoSenha,{name:'senha',autoComplete:'current-password','aria-describedby':'ajuda-existente',required:true,disabled:true}));
    assert.match(html,/type="password"/); assert.match(html,/aria-describedby="ajuda-existente"/);
    assert.match(html,/autoComplete="current-password"/); assert.match(html,/disabled/);
    assert.match(html,/aria-live="polite"/); assert.equal(html.includes('Caps Lock ativado'),false);
    assert.match(html,/Mostrar senha/);
  } finally { await vite.close(); }
});
