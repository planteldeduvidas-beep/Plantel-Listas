const nodemailer = require("nodemailer");

function criarEmailProviderNaoConfigurado(logger) {
  async function informarPendencia() {
    if (logger) {
      logger.warn(
        { codigo: "EMAIL_PROVIDER_NAO_CONFIGURADO" },
        "Envio de email indisponivel neste ambiente"
      );
    }
    throw new Error("EMAIL_PROVIDER_NAO_CONFIGURADO");
  }
  return {
    enviarRecuperacaoSenha: informarPendencia,
    enviarConfirmacaoEmail: informarPendencia,
    enviarAlertaSeguranca: informarPendencia,
    enviarSuporte: informarPendencia,
    enviarCorrecaoNome: informarPendencia
  };
}

function configuracaoSmtpCompleta(configuracao) {
  return Boolean(
    configuracao
    && configuracao.host
    && configuracao.usuario
    && configuracao.senha
    && configuracao.remetente
  );
}

function criarEmailProviderSmtp(configuracao) {
  const transportador = nodemailer.createTransport({
    host: configuracao.host,
    port: configuracao.porta,
    secure: configuracao.seguro,
    connectionTimeout: configuracao.timeoutConexaoMs,
    greetingTimeout: configuracao.timeoutSaudacaoMs,
    socketTimeout: configuracao.timeoutSocketMs,
    auth: {
      user: configuracao.usuario,
      pass: configuracao.senha
    },
    disableFileAccess: true,
    disableUrlAccess: true
  });

  async function enviarMensagem(mensagem, linkAcao) {
    try { return await transportador.sendMail(require('./assinaturaEmail')(mensagem,linkAcao)); }
    catch(erro) {
      // Classificar somente a resposta explicita do SMTP. Rejeicoes posteriores
      // por devolucao de e-mail nao podem ser inferidas aqui.
      if(Number(erro.responseCode)===550 && /\b5\.4\.5\b/.test(String(erro.response||''))) erro.codigo='SMTP_LIMITE_ENVIO';
      throw erro;
    }
  }

  return {
    enviarCorrecaoNome: async function enviarCorrecaoNome(dados) {
      await enviarMensagem({from:configuracao.remetente,to:{address:dados.destinatario},subject:'Atualize seu nome - Plantel Listas',text:[
        'A equipe do Plantel solicita que você atualize o nome da sua conta.',
        'Use seu nome e pelo menos um sobrenome. Não use nomes ofensivos, expressões sexuais ou apelidos inadequados.',
        'Entre na sua conta pelo endereço oficial abaixo. Um popup orientará a atualização obrigatória antes de continuar usando a plataforma.',
        dados.link,
        'Não é necessário alterar sua senha. Seus materiais, histórico e permissões serão preservados.',
        'Se precisar de ajuda, procure o Suporte do Plantel. Nunca envie sua senha ou códigos de acesso.'
      ].join('\n\n')});
    },
    enviarConfirmacaoEmail: async function enviarConfirmacao(dados) {
      await enviarMensagem({
        from: configuracao.remetente,
        to: { address: dados.destinatario },
        subject: "Confirme seu e-mail - Plantel Listas",
        text: [
          dados.cadastro ? "Você solicitou um cadastro no Plantel Listas, nossa biblioteca de materiais de estudo." : dados.alteracao ? "Voce solicitou a atualizacao do e-mail da sua conta." : "Confirme que voce tem acesso a este e-mail.",
          dados.cadastro ? "Para concluir seu cadastro, abra o link de confirmação abaixo. Ele vale por 1 hora:" : "Abra o link abaixo e confirme na mesma conta do Plantel. O link vale por 1 hora:",
          dados.link,
          dados.cadastro ? "Depois da confirmação, entre usando o e-mail e a senha que escolheu no cadastro. Não responda este e-mail com sua senha." : "Seu e-mail atual continua valido ate a confirmacao.",
          "Se voce nao fez esta solicitacao, ignore esta mensagem. Nunca compartilhe este link."
        ].join("\n\n")
      }, dados.link);
    },
    enviarRecuperacaoSenha: async function enviarRecuperacao(dados) {
      await enviarMensagem({
        from: configuracao.remetente,
        to: { address: dados.destinatario },
        subject: "Redefinicao de senha - Plantel Listas",
        text: [
          "Recebemos uma solicitacao para redefinir sua senha.",
          "",
          "Use o link abaixo dentro do prazo informado:",
          dados.link,
          "",
          "Se voce nao fez esta solicitacao, ignore esta mensagem."
        ].join("\n")
      }, dados.link);
    },
    enviarSuporte: async function enviarSuporte(dados) {
      await enviarMensagem({
        from: configuracao.remetente,
        to: { address: dados.destinatario },
        replyTo: { address: dados.email },
        subject: "[Suporte Plantel] " + dados.assunto,
        text: [
          "Nova mensagem enviada pelo Plantel Listas.",
          "",
          "Nome: " + dados.nome,
          "E-mail: " + dados.email,
          "Perfil: " + dados.papel,
          "",
          "Mensagem:",
          dados.mensagem
        ].join("\n")
      });
    },
    enviarAlertaSeguranca: async function enviarAlerta(dados) {
      await enviarMensagem({ from: configuracao.remetente, to: dados.destinatario,
        subject: "PLANTEL SECURITY - bloqueio temporario", text: dados.texto });
    },
    verificarConexao: function verificarConexao() {
      return transportador.verify();
    }
  };
}

function criarEmailProvider(configuracao, logger) {
  if (!configuracaoSmtpCompleta(configuracao)) {
    return criarEmailProviderNaoConfigurado(logger);
  }

  return criarEmailProviderSmtp(configuracao);
}

function criarEmailProviderFake() {
  const mensagens = [];

  return {
    enviarCorrecaoNome: async dados => { mensagens.push(Object.assign({tipo:'correcaoNome'},dados)); },
    enviarConfirmacaoEmail: async function armazenarConfirmacao(dados) {
      mensagens.push(Object.assign({ tipo: "confirmacaoEmail" }, dados));
    },
    enviarRecuperacaoSenha: async function armazenarMensagem(dados) {
      mensagens.push(Object.assign({ tipo: "recuperacao" }, dados));
    },
    enviarSuporte: async function armazenarMensagemDeSuporte(dados) {
      mensagens.push(Object.assign({ tipo: "suporte" }, dados));
    },
    enviarAlertaSeguranca: async function armazenarAlerta(dados) {
      mensagens.push(Object.assign({ tipo: "seguranca" }, dados));
    },
    obterMensagens: function obterMensagens() {
      return mensagens.slice();
    },
    limpar: function limpar() {
      mensagens.length = 0;
    }
  };
}

module.exports = {
  criarEmailProvider: criarEmailProvider,
  criarEmailProviderNaoConfigurado: criarEmailProviderNaoConfigurado,
  criarEmailProviderSmtp: criarEmailProviderSmtp,
  criarEmailProviderFake: criarEmailProviderFake
};
