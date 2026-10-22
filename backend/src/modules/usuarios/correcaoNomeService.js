const AppError = require('../../shared/errors/AppError');
const { exigirObjeto, validarCamposPermitidos, validarNomeCadastro } = require('../autenticacao/autenticacaoValidator');
const { validarUsuarioId } = require('./usuarioValidator');
const { serializarErroSeguro } = require('../../shared/config/logger');

module.exports = function criarCorrecaoNomeService({pool,usuarios,auditoria,emailProvider,configuracao,logger}) {
  async function solicitar(ator, parametroId, corpo) {
    if (ator.papel !== 'admin') throw new AppError('Operação exclusiva para administradores.',403,'ACESSO_NEGADO');
    exigirObjeto(corpo); validarCamposPermitidos(corpo,['confirmar']);
    if (corpo.confirmar !== true) throw new AppError('Confirme que esta conta precisará corrigir o nome antes de continuar.',400,'CONFIRMACAO_OBRIGATORIA');
    const id=validarUsuarioId(parametroId);
    const usuario=await usuarios.comTravaAdministrativa(async c => {
      const atual=await usuarios.buscarPorId(id,c,true);
      if (!atual || atual.excluidoEm || atual.cadastroEmailPendente) throw new AppError('Usuário não encontrado.',404,'USUARIO_NAO_ENCONTRADO');
      const [[recente]]=await c.execute("SELECT COUNT(*) total FROM auditoria_geral WHERE entidade='usuario' AND entidade_id=? AND acao='correcao_nome_solicitada' AND criado_em>DATE_SUB(CURRENT_TIMESTAMP(3),INTERVAL 15 MINUTE)",[id]);
      if (recente.total) throw new AppError('Já foi solicitado recentemente. Aguarde 15 minutos antes de reenviar.',429,'CORRECAO_NOME_AGUARDE');
      await c.execute('UPDATE usuarios SET correcao_nome_obrigatoria=1 WHERE id=?',[id]);
      await auditoria.registrar({atorUsuarioId:ator.id,acao:'correcao_nome_solicitada',entidade:'usuario',entidadeId:id,contexto:{obrigatoria:true}},c);
      return atual;
    });
    // SMTP fora da transação. A obrigação fica registrada mesmo se o envio falhar.
    try {
      await emailProvider.enviarCorrecaoNome({destinatario:usuario.email,link:configuracao.frontendUrl});
    } catch (erro) {
      logger.warn({err:serializarErroSeguro(erro),usuarioId:id},'Falha no envio da orientação de nome');
      return {emailEnviado:false,mensagem:'Correção obrigatória registrada. O e-mail não pôde ser enviado; a conta verá o popup ao acessar. Confira Spam ou Lixo eletrônico se houver dúvida. Aguarde 15 minutos antes de reenviar.'};
    }
    return {emailEnviado:true,mensagem:'Correção obrigatória registrada e e-mail encaminhado ao servidor de envio. Oriente a pessoa a conferir também Spam ou Lixo eletrônico. A entrega na caixa de entrada não é garantida.'};
  }
  async function corrigir(usuario,corpo) {
    exigirObjeto(corpo); validarCamposPermitidos(corpo,['nome']);
    const nome=validarNomeCadastro(corpo.nome);
    return usuarios.comTravaAdministrativa(async c => {
      const atual=await usuarios.buscarPorId(usuario.id,c,true);
      if (!atual?.ativo || atual.excluidoEm || atual.cadastroEmailPendente) throw new AppError('Conta indisponível.',403,'ACESSO_NEGADO');
      if (!atual.correcaoNomeObrigatoria) throw new AppError('Não há correção obrigatória pendente.',409,'CORRECAO_NOME_NAO_PENDENTE');
      if (nome.toLocaleLowerCase('pt-BR')===atual.nome.trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR')) throw new AppError('Informe um nome diferente do nome marcado para correção.',400,'NOME_NAO_CORRIGIDO');
      await c.execute('UPDATE usuarios SET nome=?,correcao_nome_obrigatoria=0 WHERE id=?',[nome,usuario.id]);
      await auditoria.registrar({atorUsuarioId:usuario.id,acao:'correcao_nome_concluida',entidade:'usuario',entidadeId:usuario.id,contexto:{campo:'nome',origem:'popup_obrigatorio'}},c);
      return {mensagem:'Nome atualizado. Você já pode continuar usando o Plantel.'};
    });
  }
  return {solicitar,corrigir};
};
