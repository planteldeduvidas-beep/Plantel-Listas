const API_CONFIGURADA = import.meta.env?.VITE_API_URL || "/api";
const API_BASE = import.meta.env?.DEV ? "/api" : API_CONFIGURADA;
export function obterTermosAluno() { return requisitar('/autenticacao/termos'); }
export function aceitarTermosAluno(aceite) { return requisitar('/autenticacao/termos/aceitar',{method:'POST',body:JSON.stringify(aceite)}); }

export function reenviarConfirmacaoCadastro(emailAtual, email, senha) {
  return requisitar("/autenticacao/cadastro/email/solicitar", { method: "POST", body: JSON.stringify({ emailAtual, email, senha }) });
}
export function confirmarCadastroEmail(token) {
  return requisitar("/autenticacao/cadastro/email/confirmar", { method: "POST", body: JSON.stringify({ token }) });
}

export function solicitarConfirmacaoEmail(email, senha) {
  return requisitar("/autenticacao/email/solicitar", { method: "POST", body: JSON.stringify({ email, senha }) });
}

export function confirmarEmail(token) {
  return requisitar("/autenticacao/email/confirmar", { method: "POST", body: JSON.stringify({ token }) });
}

let tokenCsrfEmMemoria = null;

async function lerResposta(resposta) {
  if (resposta.status === 204) {
    return null;
  }

  const tipo = resposta.headers.get("content-type") || "";
  if (tipo.includes("application/json")) {
    return resposta.json();
  }

  return null;
}

async function obterTokenCsrf() {
  if (tokenCsrfEmMemoria) {
    return tokenCsrfEmMemoria;
  }

  let resposta;
  try {
    resposta = await fetch(API_BASE + "/autenticacao/csrf", {
      credentials: "include"
    });
  } catch (falha) {
    const erro = new Error("Nao foi possivel conectar com a API");
    erro.codigo = "API_INDISPONIVEL";
    erro.causa = falha;
    throw erro;
  }
  const dados = await lerResposta(resposta);

  if (!resposta.ok || !dados || !dados.csrfToken) {
    const erro = new Error("Nao foi possivel obter o token de seguranca");
    erro.codigo = resposta.status >= 500 ? "API_INDISPONIVEL" : "CSRF_INDISPONIVEL";
    erro.status = resposta.status;
    throw erro;
  }

  tokenCsrfEmMemoria = dados.csrfToken;
  return tokenCsrfEmMemoria;
}

async function requisitar(caminho, opcoesInformadas, csrfRenovado = false) {
  const opcoes = Object.assign({}, opcoesInformadas || {});
  opcoes.credentials = "include";
  opcoes.headers = Object.assign({}, opcoes.headers || {});

  if (opcoes.body && !(opcoes.body instanceof FormData) && !(opcoes.body instanceof Blob)) {
    opcoes.headers["Content-Type"] = "application/json";
  }

  if (opcoes.method && opcoes.method !== "GET") {
    opcoes.headers["X-CSRF-Token"] = await obterTokenCsrf();
  }

  const resposta = await fetch(API_BASE + caminho, opcoes);
  const dados = await lerResposta(resposta);

  // CSRF e recusado antes da operacao protegida: apenas neste erro explicito
  // podemos renovar e repetir uma vez, sem duplicar gravacoes ou uploads.
  if (resposta.status === 403 && dados?.erro?.codigo === "CSRF_INVALIDO"
      && opcoes.method && opcoes.method !== "GET" && !csrfRenovado) {
    tokenCsrfEmMemoria = null;
    return requisitar(caminho, opcoesInformadas, true);
  }

  if (!resposta.ok) {
    const erro = new Error(
      dados && dados.erro ? dados.erro.mensagem : caminho.startsWith("/uploads")
        ? (resposta.status === 413 ? "O servidor recusou o tamanho desta parte. Informe o suporte; nao reinicie o arquivo inteiro."
          : "O envio foi interrompido pelo servidor. Use Retomar envio para conferir o progresso salvo.")
        : "Nao foi possivel concluir a operacao"
    );
    erro.codigo = dados && dados.erro ? dados.erro.codigo : caminho.startsWith("/uploads") ? "UPLOAD_RESPOSTA_INVALIDA" : "ERRO_REQUISICAO";
    erro.status = resposta.status;
    if (erro.codigo === 'CORRECAO_NOME_OBRIGATORIA' && typeof window !== 'undefined') window.dispatchEvent(new Event('plantel-correcao-nome'));
    throw erro;
  }

  return dados;
}

function cadastrar(nome, email, senha, aceiteTermos, faixaEtaria) {
  return requisitar("/autenticacao/cadastro", {
    method: "POST",
    body: JSON.stringify({ nome: nome, email: email, senha: senha, aceiteTermos, faixaEtaria })
  });
}

function entrar(email, senha) {
  return requisitar("/autenticacao/login", {
    method: "POST",
    body: JSON.stringify({ email: email, senha: senha })
  });
}

function sair() {
  return requisitar("/autenticacao/logout", { method: "POST" });
}

function obterUsuarioAtual() {
  return requisitar("/autenticacao/me", { method: "GET" });
}

function solicitarRecuperacao(email) {
  return requisitar("/autenticacao/recuperacao-senha/solicitar", {
    method: "POST",
    body: JSON.stringify({ email: email })
  });
}

function redefinirSenha(token, novaSenha) {
  return requisitar("/autenticacao/recuperacao-senha/redefinir", {
    method: "POST",
    body: JSON.stringify({ token: token, novaSenha: novaSenha })
  });
}

function listarEstruturaPublica() {
  return requisitar("/estrutura-acervo", { method: "GET" });
}

function listarUsuarios(filtros) {
  const parametros = new URLSearchParams();
  Object.keys(filtros || {}).forEach(function adicionar(chave) {
    if (filtros[chave] !== "" && filtros[chave] !== null && filtros[chave] !== undefined) parametros.set(chave, String(filtros[chave]));
  });
  return requisitar("/usuarios" + (parametros.toString() ? "?" + parametros.toString() : ""), { method: "GET" });
}

function criarUsuario(dados) { return requisitar("/usuarios", { method: "POST", body: JSON.stringify(dados) }); }
function editarUsuario(id, nome, email) { return requisitar("/usuarios/" + id, { method: "PATCH", body: JSON.stringify({ nome: nome, email: email }) }); }
function alterarPapelUsuario(id, papel) { return requisitar("/usuarios/" + id + "/papel", { method: "PATCH", body: JSON.stringify({ papel: papel }) }); }
function alterarEstadoUsuario(id, ativo) { return requisitar("/usuarios/" + id + "/ativo", { method: "PATCH", body: JSON.stringify({ ativo: ativo }) }); }
function iniciarRedefinicaoUsuario(id) { return requisitar("/usuarios/" + id + "/redefinicao-senha", { method: "POST", body: JSON.stringify({}) }); }
function obterDetalhesUsuario(id) { return requisitar("/usuarios/" + id); }
function excluirUsuario(id) { return requisitar("/usuarios/" + id, {method:"DELETE",body:JSON.stringify({confirmar:true})}); }
function enviarVerificacaoUsuario(id) { return requisitar("/usuarios/" + id + "/verificacao-email",{method:"POST",body:JSON.stringify({})}); }
function regularizarEmailUsuario(id) { return requisitar("/usuarios/" + id + "/regularizacao-email",{method:"POST",body:JSON.stringify({})}); }
export function solicitarCorrecaoNome(id) { return requisitar('/usuarios/'+id+'/correcao-nome',{method:'POST',body:JSON.stringify({confirmar:true})}); }
export function listarCadastrosPendentes(filtros) { return requisitar('/usuarios/cadastros-pendentes?'+new URLSearchParams(filtros)); }
export function aprovarCadastroPendente(id,email) { return requisitar('/usuarios/cadastros-pendentes/'+id+'/aprovar',{method:'POST',body:JSON.stringify({confirmar:true,email})}); }
export function corrigirNomeObrigatorio(nome) { return requisitar('/autenticacao/nome',{method:'POST',body:JSON.stringify({nome})}); }
export function solicitarConfirmacaoEmailEmLote() { return requisitar("/usuarios/solicitar-confirmacao-email",{method:"POST",body:JSON.stringify({confirmar:true})}); }
function salvarAcessosProfessor(id, categoriaIds, disciplinaIds) { return requisitar("/permissoes/professores/" + id, { method: "PUT", body: JSON.stringify({ categoriaIds: categoriaIds, disciplinaIds: disciplinaIds }) }); }
function listarDisciplinasDosProfessores() { return requisitar("/permissoes/disciplinas", { method: "GET" }); }
function obterAnalytics(periodo) { return requisitar("/analytics?periodo=" + periodo, { method: "GET" }); }
function obterAuditoria(filtros) {
  const parametros = new URLSearchParams();
  Object.keys(filtros || {}).forEach(function adicionar(chave) { if (filtros[chave]) parametros.set(chave, String(filtros[chave])); });
  return requisitar("/auditoria" + (parametros.toString() ? "?" + parametros.toString() : ""), { method: "GET" });
}
function obterUrlRelatorio(periodo) { return API_BASE + "/analytics/relatorio.csv?periodo=" + periodo; }
function enviarSuporte(assunto, mensagem) { return requisitar("/suporte", { method: "POST", body: JSON.stringify({ assunto: assunto, mensagem: mensagem }) }); }
export function enviarAjudaConta(dados) { return requisitar("/suporte/conta", { method: "POST", body: JSON.stringify(dados) }); }
export function obterFaixaEtaria() { return requisitar('/autenticacao/faixa-etaria', { method: 'GET' }); }
export function obterPerfilAluno() { return requisitar('/autenticacao/perfil', { method: 'GET' }); }
export function obterFaixaEtariaUsuario(id) { return requisitar('/usuarios/' + id + '/faixa-etaria'); }
export function corrigirFaixaEtariaUsuario(id, faixaEtaria, justificativa) { return requisitar('/usuarios/' + id + '/faixa-etaria', { method: 'POST', body: JSON.stringify({ faixaEtaria, justificativa }) }); }
export function atualizarPerfilAluno(nome, faixaEtaria) { return requisitar('/autenticacao/perfil', { method: 'POST', body: JSON.stringify({ nome, faixaEtaria }) }); }
export function atualizarFaixaEtaria(faixaEtaria) { return requisitar('/autenticacao/faixa-etaria', { method: 'POST', body: JSON.stringify({ faixaEtaria }) }); }
function obterMeuHistorico(pagina, limite) { return requisitar("/meu-historico?pagina=" + pagina + "&limite=" + limite, { method: "GET" }); }
function listarParceiros() { return requisitar("/parceiros", { method: "GET" }); }
function listarParceirosAdmin() { return requisitar("/parceiros/admin", { method: "GET" }); }
function criarParceiro(dados) { return requisitar("/parceiros", { method: "POST", body: JSON.stringify(dados) }); }
function editarParceiro(id, dados) { return requisitar("/parceiros/" + id, { method: "PATCH", body: JSON.stringify(dados) }); }
function enviarImagemParceiro(id, arquivo) {
  const dados = new FormData();
  dados.append("imagem", arquivo);
  return requisitar("/parceiros/" + id + "/imagem", { method: "POST", body: dados });
}
function removerImagemParceiro(id) { return requisitar("/parceiros/" + id + "/imagem", { method: "DELETE" }); }
function listarAvisos() { return requisitar("/avisos", { method: "GET" }); }
function listarAvisosAdmin() { return requisitar("/avisos/admin", { method: "GET" }); }
function criarAviso(dados) { return requisitar("/avisos", { method: "POST", body: JSON.stringify(dados) }); }
function editarAviso(id, dados) { return requisitar("/avisos/" + id, { method: "PATCH", body: JSON.stringify(dados) }); }

function criarOperacoesDeCatalogo(caminho, nomeSingular) {
  return {
    listar: function listar() {
      return requisitar(caminho, { method: "GET" });
    },
    criar: function criar(dados) {
      return requisitar(caminho, {
        method: "POST",
        body: JSON.stringify(dados)
      });
    },
    editar: function editar(id, dados) {
      return requisitar(caminho + "/" + id, {
        method: "PATCH",
        body: JSON.stringify(dados)
      });
    },
    alterarAtivo: function alterarAtivo(id, ativo) {
      return requisitar(caminho + "/" + id + "/ativo", {
        method: "PATCH",
        body: JSON.stringify({ ativo: ativo })
      });
    },
    nomeSingular: nomeSingular
  };
}

const categorias = criarOperacoesDeCatalogo("/categorias", "categoria");
const disciplinas = criarOperacoesDeCatalogo("/disciplinas", "disciplina");
const concursos = criarOperacoesDeCatalogo("/concursos", "concurso");

function listarPermissoes() {
  return requisitar("/permissoes", { method: "GET" });
}

function listarMinhasPermissoes() {
  return requisitar("/permissoes/minhas", { method: "GET" });
}

function concederPermissao(professorId, categoriaId) {
  return requisitar("/permissoes", {
    method: "POST",
    body: JSON.stringify({ professorId: professorId, categoriaId: categoriaId })
  });
}

function revogarPermissao(permissaoId) {
  return requisitar("/permissoes/" + permissaoId, { method: "DELETE" });
}

function obterStatusGoogleDrive() {
  return requisitar("/integracoes/google-drive/status", { method: "GET" });
}

function iniciarOAuthGoogleDrive() {
  return requisitar("/integracoes/google-drive/oauth/iniciar", {
    method: "POST",
    body: JSON.stringify({})
  });
}

function sincronizarGoogleDrive() {
  return requisitar("/integracoes/google-drive/sincronizar", {
    method: "POST",
    body: JSON.stringify({})
  });
}

function obterStatusDasAtualizacoesGoogleDrive() {
  return requisitar("/integracoes/google-drive/changes/status", { method: "GET" });
}

function consultarAcervo(filtros) {
  const parametros = new URLSearchParams();
  Object.keys(filtros || {}).forEach(function adicionar(chave) {
    const valor = filtros[chave];
    if (valor !== null && valor !== undefined && valor !== "") {
      parametros.set(chave, String(valor));
    }
  });
  const query = parametros.toString();
  return requisitar("/acervo" + (query ? "?" + query : ""), { method: "GET" });
}

function obterUrlDoMaterial(materialId, baixar) {
  const id = Number(materialId);
  if (!Number.isInteger(id) || id < 1) {
    throw new Error("Material invalido");
  }
  return API_BASE + "/acervo/materiais/" + id + (baixar ? "/download" : "/conteudo");
}

function classificarPasta(categoriaId, disciplina, concurso) {
  return requisitar("/acervo/pastas/" + categoriaId + "/classificacao", {
    method: "PATCH",
    body: JSON.stringify({ disciplina: disciplina, concurso: concurso })
  });
}

function obterOrganizacaoAcervo() {
  return requisitar("/acervo/organizacao", { method: "GET" });
}

function classificarPastas(categoriaIds, disciplina, concurso) {
  const corpo = { categoriaIds: categoriaIds };
  if (disciplina) corpo.disciplina = disciplina;
  if (concurso) corpo.concurso = concurso;
  return requisitar("/acervo/organizacao", { method: "PATCH", body: JSON.stringify(corpo) });
}

function listarPastasGerenciaveis() {
  return requisitar("/gestao-materiais/pastas", { method: "GET" });
}

function criarPastaNoDrive(nome, categoriaPaiId) {
  return requisitar("/gestao-materiais/pastas", { method:"POST", body:JSON.stringify({nome:nome,categoriaPaiId:categoriaPaiId}) });
}

export function vincularPastaAoDrive(id) {
  return requisitar("/gestao-materiais/pastas/" + id + "/vincular-drive", { method: "POST" });
}

function renomearPastaNoDrive(id, nome) {
  return requisitar("/gestao-materiais/pastas/" + id + "/nome", { method:"PATCH", body:JSON.stringify({nome:nome}) });
}

export function excluirPastaNoDrive(id) {
  return requisitar("/gestao-materiais/pastas/" + id, { method:"DELETE" });
}

export function solicitarExclusaoPasta(id) { return requisitar("/gestao-materiais/pastas/"+id+"/solicitar-exclusao",{method:"POST",body:"{}"}); }
export function listarSolicitacoesExclusao() { return requisitar("/gestao-materiais/solicitacoes-exclusao",{method:"GET"}); }
export function decidirExclusaoPasta(id,decisao) { return requisitar("/gestao-materiais/solicitacoes-exclusao/"+id+"/decidir",{method:"POST",body:JSON.stringify({decisao})}); }

function adicionarMaterial(formulario) {
  return requisitar("/gestao-materiais", { method: "POST", body: formulario });
}

function editarMaterial(materialId, dados) {
  return requisitar("/gestao-materiais/" + materialId, { method: "PATCH", body: JSON.stringify(dados) });
}

function moverMaterial(materialId, categoriaId, versao) {
  return requisitar("/gestao-materiais/" + materialId + "/mover", {
    method: "PATCH", body: JSON.stringify({ categoriaId: categoriaId, versao: versao })
  });
}

function substituirMaterial(materialId, formulario) {
  return requisitar("/gestao-materiais/" + materialId + "/substituir", { method: "POST", body: formulario });
}

function enviarMaterialLixeira(materialId, versao) {
  return requisitar("/gestao-materiais/" + materialId + "/lixeira", {
    method: "POST", body: JSON.stringify({ versao: versao })
  });
}

function listarLixeira() {
  return requisitar("/gestao-materiais/lixeira", { method: "GET" });
}

function restaurarMaterial(materialId, versao) {
  return requisitar("/gestao-materiais/" + materialId + "/restaurar", {
    method: "POST", body: JSON.stringify({ versao: versao })
  });
}

function excluirMaterial(materialId, versao) {
  return requisitar("/gestao-materiais/" + materialId, {
    method: "DELETE", body: JSON.stringify({ versao: versao })
  });
}

export {
  requisitar,
  cadastrar,
  entrar,
  sair,
  obterUsuarioAtual,
  solicitarRecuperacao,
  redefinirSenha,
  listarEstruturaPublica,
  listarUsuarios,
  criarUsuario,
  editarUsuario,
  alterarPapelUsuario,
  alterarEstadoUsuario,
  iniciarRedefinicaoUsuario,
  obterDetalhesUsuario, excluirUsuario, enviarVerificacaoUsuario, regularizarEmailUsuario,
  salvarAcessosProfessor,
  listarDisciplinasDosProfessores,
  obterAnalytics,
  obterAuditoria,
  obterUrlRelatorio,
  enviarSuporte,
  obterMeuHistorico,
  listarParceiros,
  listarParceirosAdmin,
  criarParceiro,
  editarParceiro,
  enviarImagemParceiro,
  removerImagemParceiro,
  listarAvisos,
  listarAvisosAdmin,
  criarAviso,
  editarAviso,
  categorias,
  disciplinas,
  concursos,
  listarPermissoes,
  listarMinhasPermissoes,
  concederPermissao,
  revogarPermissao,
  obterStatusGoogleDrive,
  iniciarOAuthGoogleDrive,
  sincronizarGoogleDrive,
  obterStatusDasAtualizacoesGoogleDrive,
  consultarAcervo,
  obterUrlDoMaterial,
  classificarPasta,
  obterOrganizacaoAcervo,
  classificarPastas,
  listarPastasGerenciaveis,
  criarPastaNoDrive,
  renomearPastaNoDrive,
  adicionarMaterial,
  editarMaterial,
  moverMaterial,
  substituirMaterial,
  enviarMaterialLixeira,
  listarLixeira,
  restaurarMaterial,
  excluirMaterial
};

