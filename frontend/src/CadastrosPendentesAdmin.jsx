import React,{useEffect,useRef,useState} from 'react';
import {listarCadastrosPendentes,aprovarCadastroPendente} from './api.js';
import {Modal,Vazio,mensagemHumana} from './ComponentesInterface.jsx';

export default function CadastrosPendentesAdmin({aoMensagem,aoErro,aoAprovar}) {
  const [dados,setDados]=useState(null),[busca,setBusca]=useState(''),[filtro,setFiltro]=useState('');
  const [pagina,setPagina]=useState(1),[ocupado,setOcupado]=useState(false),[alvo,setAlvo]=useState(null);
  const consulta=useRef(0);
  async function carregar() {
    const numero=++consulta.current; setOcupado(true);
    try {const r=await listarCadastrosPendentes({pagina,limite:20,busca:filtro});if(numero===consulta.current)setDados(r);}
    catch(e){if(numero===consulta.current)aoErro(mensagemHumana(e));}
    finally{if(numero===consulta.current)setOcupado(false);}
  }
  useEffect(()=>{carregar();return()=>{consulta.current++;};},[pagina,filtro]);
  async function aprovar(e) {
    e.preventDefault();if(ocupado||!alvo)return;setOcupado(true);
    try {const r=await aprovarCadastroPendente(alvo.id,alvo.emailDestino);setAlvo(null);aoMensagem(r.mensagem);await carregar();aoAprovar();}
    catch(f){aoErro(mensagemHumana(f));}finally{setOcupado(false);}
  }
  return <section className="bloco-admin painel-conteudo">
    <h2>Cadastros aguardando confirmação</h2>
    <p>São solicitações de novas contas, ainda sem acesso. Se houver falha na entrega do link, você pode aprovar o cadastro individualmente. O sistema registra quem aprovou e quando; não envia outro e-mail.</p>
    <form className="acoes-formulario" onSubmit={e=>{e.preventDefault();setPagina(1);setFiltro(busca.trim());}}><label>Buscar cadastro pendente<input value={busca} onChange={e=>setBusca(e.target.value)} maxLength={120} placeholder="Nome ou e-mail" /></label><button disabled={ocupado}>Buscar pendentes</button><button type="button" disabled={ocupado} onClick={carregar}>Atualizar lista</button></form>
    {dados && <><ul className="lista-usuarios">{dados.cadastros.map(item=><li key={item.id}><span><strong>{item.nome}</strong><small>{item.emailDestino}</small>{item.email!==item.emailDestino && <small>Endereço inicial: {item.email}</small>}<small>Solicitado em {new Date(item.criadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small><small>{item.enviadoEm?'Última tentativa de envio: '+new Date(item.enviadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})+' — não comprova entrega':'Sem tentativa de envio registrada'}</small></span><button type="button" disabled={ocupado} onClick={()=>setAlvo(item)}>Aprovar cadastro</button></li>)}</ul>
    {!dados.cadastros.length && <Vazio titulo="Nenhum cadastro pendente encontrado" />}
    <div className="paginacao-usuarios"><span>{dados.paginacao.total} pendentes · Página {pagina}</span><button disabled={ocupado||pagina<=1} onClick={()=>setPagina(pagina-1)}>Anterior</button><button disabled={ocupado||pagina>=dados.paginacao.totalPaginas} onClick={()=>setPagina(pagina+1)}>Próxima</button></div></>}
    {alvo && <Modal titulo="Aprovar este cadastro?" aoFechar={()=>{if(!ocupado)setAlvo(null);}}><form onSubmit={aprovar}><p><strong>{alvo.nome}</strong><br/>{alvo.emailDestino}</p><p>A conta será criada como aluno, com o e-mail aprovado e a senha que a pessoa escolheu no cadastro. Não será necessário abrir o link enviado. A aprovação ficará registrada no histórico com seu usuário.</p><div className="acoes-formulario"><button disabled={ocupado}>{ocupado?'Aprovando…':'Aprovar e liberar acesso'}</button><button type="button" className="botao-secundario" disabled={ocupado} onClick={()=>setAlvo(null)}>Cancelar</button></div></form></Modal>}
  </section>;
}
