import React, { useEffect, useRef, useState } from 'react';
import { corrigirNomeObrigatorio, obterUsuarioAtual } from './api.js';
import { Alerta, mensagemHumana } from './ComponentesInterface.jsx';

export default function ExigirCorrecaoNome({aoConcluir,aoSair}) {
  const [nome,definirNome]=useState(''),[erro,definirErro]=useState(''),[ocupado,definirOcupado]=useState(false);
  const [salvo,definirSalvo]=useState(false);
  const formulario=useRef(null);
  useEffect(()=>{formulario.current?.querySelector('input')?.focus();},[]);
  function manterFoco(e) {
    if(e.key!=='Tab') return;
    const campos=[...formulario.current.querySelectorAll('input:not(:disabled),button:not(:disabled)')];
    if(e.shiftKey && document.activeElement===campos[0]){e.preventDefault();campos.at(-1)?.focus();}
    else if(!e.shiftKey && document.activeElement===campos.at(-1)){e.preventDefault();campos[0]?.focus();}
  }
  async function salvar(e) {
    e.preventDefault(); if(ocupado) return; definirOcupado(true); definirErro('');
    try {
      if(!salvo){await corrigirNomeObrigatorio(nome);definirSalvo(true);}
      const dados=await obterUsuarioAtual(); aoConcluir(dados.usuario);
    }catch(f){definirErro(mensagemHumana(f));}finally{definirOcupado(false);}
  }
  return <div className="coleta-faixa-fundo"><section className="coleta-faixa-modal faixa-etaria-aluno" role="dialog" aria-modal="true" aria-labelledby="titulo-correcao-nome" onKeyDown={manterFoco}>
    <h1 id="titulo-correcao-nome">Atualize seu nome para continuar</h1>
    <p>A equipe pediu a correção do nome desta conta. Use seu nome e pelo menos um sobrenome, sem expressões ofensivas, sexuais ou apelidos inadequados.</p>
    <p>Você só poderá continuar usando a plataforma depois de salvar a correção. Sua conta, histórico e permissões serão mantidos. Não é necessário trocar a senha.</p>
    <form ref={formulario} onSubmit={salvar}>
      <label>Nome e sobrenome<input value={nome} onChange={e=>definirNome(e.target.value)} autoComplete="name" minLength={2} maxLength={120} pattern={'\\s*\\S+(?:\\s+\\S+)+\\s*'} placeholder="Ex.: Ana Silva" required disabled={ocupado||salvo}/></label>
      {erro && <Alerta tipo="erro">{erro}</Alerta>}
      <div className="acoes-faixa-etaria"><button type="submit" disabled={ocupado}>{ocupado?'Salvando…':salvo?'Continuar':'Salvar nome e continuar'}</button><button type="button" className="botao-secundario" disabled={ocupado} onClick={aoSair}>Sair da conta</button></div>
    </form>
  </section></div>;
}
