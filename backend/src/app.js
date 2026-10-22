const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const pinoHttp = require("pino-http");
const { serializarErroSeguro } = require("./shared/config/logger");
const cookieParser = require("cookie-parser");
const AppError = require("./shared/errors/AppError");
const tratarRotaNaoEncontrada = require("./shared/middlewares/tratarRotaNaoEncontrada");
const tratarErros = require("./shared/middlewares/tratarErros");
const criarRateLimiters = require("./shared/middlewares/criarRateLimiters");
const criarDefesaService = require("./modules/seguranca/defesaService");
const { criarEmailProviderNaoConfigurado } = require("./shared/providers/emailProvider");
const criarUsuarioRepository = require("./modules/usuarios/usuarioRepository");
const criarAutenticacaoRepository = require("./modules/autenticacao/autenticacaoRepository");
const criarEmailContaRepository = require("./modules/autenticacao/emailContaRepository");
const criarEmailContaService = require("./modules/autenticacao/emailContaService");
const criarCadastroPendenteRepository = require("./modules/autenticacao/cadastroPendenteRepository");
const criarCadastroPendenteService = require("./modules/autenticacao/cadastroPendenteService");
const { criarAutenticacaoService } = require("./modules/autenticacao/autenticacaoService");
const criarUsuarioService = require("./modules/usuarios/usuarioService");
const criarAutenticacaoController = require("./modules/autenticacao/autenticacaoController");
const criarUsuarioController = require("./modules/usuarios/usuarioController");
const criarAutenticacaoRoutes = require("./modules/autenticacao/autenticacaoRoutes");
const criarUsuarioRoutes = require("./modules/usuarios/usuarioRoutes");
const criarEstruturaAcervoRepository = require("./modules/categorias/estruturaAcervoRepository");
const criarEstruturaAcervoService = require("./modules/categorias/estruturaAcervoService");
const criarEstruturaAcervoController = require("./modules/categorias/estruturaAcervoController");
const criarEstruturaAcervoRoutes = require("./modules/categorias/estruturaAcervoRoutes");
const criarPermissaoRepository = require("./modules/permissoes/permissaoRepository");
const criarPermissaoService = require("./modules/permissoes/permissaoService");
const criarPermissaoController = require("./modules/permissoes/permissaoController");
const criarPermissaoRoutes = require("./modules/permissoes/permissaoRoutes");
const { criarGoogleDriveProvider } = require("./shared/providers/googleDriveProvider");
const criarIntegracaoGoogleDriveRepository = require("./modules/materiais/integracaoGoogleDriveRepository");
const criarIntegracaoGoogleDriveService = require("./modules/materiais/integracaoGoogleDriveService");
const criarIntegracaoGoogleDriveController = require("./modules/materiais/integracaoGoogleDriveController");
const criarIntegracaoGoogleDriveRoutes = require("./modules/materiais/integracaoGoogleDriveRoutes");
const criarAcervoRepository = require("./modules/materiais/acervoRepository");
const criarAcervoService = require("./modules/materiais/acervoService");
const criarAcervoController = require("./modules/materiais/acervoController");
const criarAcervoRoutes = require("./modules/materiais/acervoRoutes");
const criarGoogleDriveChangesRepository = require("./modules/materiais/googleDriveChangesRepository");
const criarGoogleDriveChangesService = require("./modules/materiais/googleDriveChangesService");
const criarGoogleDriveChangesController = require("./modules/materiais/googleDriveChangesController");
const criarGoogleDriveChangesRoutes = require("./modules/materiais/googleDriveChangesRoutes");
const criarGestaoMateriaisRepository = require("./modules/materiais/gestaoMateriaisRepository");
const criarGestaoMateriaisService = require("./modules/materiais/gestaoMateriaisService");
const criarGestaoMateriaisController = require("./modules/materiais/gestaoMateriaisController");
const criarGestaoMateriaisRoutes = require("./modules/materiais/gestaoMateriaisRoutes");
const criarUploadRetomavelRepository = require("./modules/materiais/uploadRetomavelRepository");
const {criarUploadRetomavelService} = require("./modules/materiais/uploadRetomavelService");
const criarUploadRetomavelRoutes = require("./modules/materiais/uploadRetomavelRoutes");
const criarAnalyticsRepository = require("./modules/analytics/analyticsRepository");
const criarAnalyticsService = require("./modules/analytics/analyticsService");
const criarAnalyticsController = require("./modules/analytics/analyticsController");
const criarAnalyticsRoutes = require("./modules/analytics/analyticsRoutes");
const criarAuditoriaRepository = require("./modules/auditoria/auditoriaRepository");
const criarAuditoriaService = require("./modules/auditoria/auditoriaService");
const criarAuditoriaController = require("./modules/auditoria/auditoriaController");
const criarAuditoriaRoutes = require("./modules/auditoria/auditoriaRoutes");
const criarParceiroRepository = require("./modules/parceiros/parceiroRepository");
const criarParceiroService = require("./modules/parceiros/parceiroService");
const criarParceiroController = require("./modules/parceiros/parceiroController");
const criarParceiroRoutes = require("./modules/parceiros/parceiroRoutes");
const criarAvisoRepository = require("./modules/avisos/avisoRepository");
const criarAvisoService = require("./modules/avisos/avisoService");
const criarAvisoController = require("./modules/avisos/avisoController");
const criarAvisoRoutes = require("./modules/avisos/avisoRoutes");
const criarSuporteService = require("./modules/suporte/suporteService");
const criarSuporteController = require("./modules/suporte/suporteController");
const criarSuporteRoutes = require("./modules/suporte/suporteRoutes");
const criarHistoricoAlunoRepository = require("./modules/historicoAluno/historicoAlunoRepository");
const criarHistoricoAlunoService = require("./modules/historicoAluno/historicoAlunoService");
const criarHistoricoAlunoController = require("./modules/historicoAluno/historicoAlunoController");
const criarHistoricoAlunoRoutes = require("./modules/historicoAluno/historicoAlunoRoutes");
const {
  criarAutenticacaoMiddleware,
  autorizarAdmin,
  autorizarAluno,
  autorizarAlunoOuProfessor
} = require("./modules/autenticacao/autenticacaoMiddleware");

function criarConfiguracaoCors(configuracao) {
  return {
    credentials: true,
    origin: function validarOrigem(origem, callback) {
      if (!origem || configuracao.origensCors.includes(origem)) {
        callback(null, true);
        return;
      }

      callback(new AppError("Origem nao permitida", 403, "ORIGEM_NAO_PERMITIDA"));
    }
  };
}

function criarProviderGoogleDrivePadrao(configuracao) {
  const googleDrive = configuracao.googleDrive || {};
  const configurado = googleDrive.clientId
    && googleDrive.clientSecret
    && googleDrive.pastaRaizId
    && googleDrive.redirectUri;
  return configurado ? criarGoogleDriveProvider(googleDrive) : null;
}

function serializarRequisicaoParaLog(requisicao) {
  const requisicaoSegura = Object.assign({}, requisicao);
  if (typeof requisicaoSegura.url === "string") {
    requisicaoSegura.url = requisicaoSegura.url.split("?")[0];
  }
  delete requisicaoSegura.query;
  return requisicaoSegura;
}

function registrarModulos(aplicacao, configuracao, logger, dependencias) {
  const pool = dependencias.pool;
  const emailProvider = dependencias.emailProvider
    || criarEmailProviderNaoConfigurado(logger);
  const usuarioRepository = criarUsuarioRepository(pool);
  const autenticacaoRepository = criarAutenticacaoRepository(pool);
  const auditoriaRepository = criarAuditoriaRepository(pool);
  const correcaoNomeService = require('./modules/usuarios/correcaoNomeService')({pool,usuarios:usuarioRepository,auditoria:auditoriaRepository,emailProvider,configuracao,logger});
  const faixaEtariaService = require('./modules/autenticacao/faixaEtariaService').criarFaixaEtariaService(pool,auditoriaRepository,usuarioRepository);
  const cadastroPendenteService = criarCadastroPendenteService({repository:criarCadastroPendenteRepository(pool,usuarioRepository,auditoriaRepository),usuarioRepository,emailProvider,configuracao,logger});
  const emailContaService = criarEmailContaService({
    repository: criarEmailContaRepository(pool, usuarioRepository, auditoriaRepository),
    usuarioRepository, emailProvider, configuracao, logger, cadastroPendenteService
  });
  const serviceAutenticacao = criarAutenticacaoService({
    usuarioRepository, autenticacaoRepository, emailProvider, configuracao,
    emailContaService, cadastroPendenteService, logger
  });
  const serviceUsuario = criarUsuarioService({
    usuarioRepository: usuarioRepository,
    autenticacaoRepository: autenticacaoRepository,
    logger: logger,
    auditoriaRepository: auditoriaRepository,
    autenticacaoService: serviceAutenticacao,
    emailContaService
  });
  const autenticar = criarAutenticacaoMiddleware(
    autenticacaoRepository,
    configuracao
  );
  const rateLimiters = criarRateLimiters(configuracao);
  const estruturaRepository = criarEstruturaAcervoRepository(pool);
  const estruturaService = criarEstruturaAcervoService(estruturaRepository);
  const estruturaController = criarEstruturaAcervoController(estruturaService, async function criarPastaIntegrada(corpo, usuario) {
    const { validarCategoria } = require("./modules/categorias/estruturaAcervoValidator");
    const dados = validarCategoria(corpo, false);
    const criada = await gestaoMateriaisService.criarPasta(usuario, dados);
    return estruturaRepository.buscarCategoriaPorId(criada.id);
  });
  const estruturaRoutes = criarEstruturaAcervoRoutes({
    controller: estruturaController,
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  });
  const permissaoRepository = criarPermissaoRepository(pool);
  const permissaoService = criarPermissaoService({
    repository: permissaoRepository,
    usuarioRepository: usuarioRepository,
    estruturaRepository: estruturaRepository,
    auditoriaRepository: auditoriaRepository
  });
  const googleDriveProvider = dependencias.googleDriveProvider
    || criarProviderGoogleDrivePadrao(configuracao);
  const integracaoGoogleDriveRepository = criarIntegracaoGoogleDriveRepository(pool);
  const integracaoGoogleDriveService = criarIntegracaoGoogleDriveService({
    repository: integracaoGoogleDriveRepository,
    provider: googleDriveProvider,
    configuracao: configuracao,
    logger: logger,
    agendarTarefa: dependencias.agendarTarefaGoogleDrive
  });
  aplicacao.locals.integracaoGoogleDriveService = integracaoGoogleDriveService;
  const changesRepository = criarGoogleDriveChangesRepository(pool);
  const changesService = criarGoogleDriveChangesService({
    repository: changesRepository,
    provider: googleDriveProvider,
    integracaoService: integracaoGoogleDriveService,
    configuracao: configuracao,
    logger: logger,
    agendarTarefa: dependencias.agendarTarefaGoogleDriveChanges
  });
  aplicacao.locals.googleDriveChangesService = changesService;
  const changesRoutes = criarGoogleDriveChangesRoutes({
    controller: criarGoogleDriveChangesController(changesService),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  });
  const acervoRepository = criarAcervoRepository(pool);
  const analyticsService = criarAnalyticsService(criarAnalyticsRepository(pool));
  const acervoService = criarAcervoService({
    repository: acervoRepository,
    provider: googleDriveProvider,
    integracaoService: integracaoGoogleDriveService,
    analyticsService: analyticsService,
    logger: logger
  });
  const gestaoMateriaisService = criarGestaoMateriaisService({
    repository: criarGestaoMateriaisRepository(pool),
    provider: googleDriveProvider,
    integracaoService: integracaoGoogleDriveService,
    configuracao: configuracao,
    logger: logger
  });
  aplicacao.locals.gestaoMateriaisService = gestaoMateriaisService;
  const uploadRetomavelService = criarUploadRetomavelService({repository:criarUploadRetomavelRepository(pool),
    gestao:gestaoMateriaisService,provider:googleDriveProvider,integracaoService:integracaoGoogleDriveService,configuracao,logger});
  aplicacao.locals.uploadRetomavelService = uploadRetomavelService;
  aplicacao.use("/api/uploads",criarUploadRetomavelRoutes({service:uploadRetomavelService,autenticar,limitarInicio:rateLimiters.upload}));

  aplicacao.use("/api/autenticacao", criarAutenticacaoRoutes({
    controller: criarAutenticacaoController(serviceAutenticacao, configuracao, emailContaService, require('./modules/autenticacao/termosService').criarTermosService(pool,auditoriaRepository), faixaEtariaService, correcaoNomeService),
    autenticar: autenticar,
    rateLimiters: rateLimiters
  }));
  aplicacao.use("/api/usuarios", criarUsuarioRoutes({
    controller: criarUsuarioController(serviceUsuario,faixaEtariaService,correcaoNomeService,cadastroPendenteService),
    rateLimiters,
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  }));
  aplicacao.use("/api/estrutura-acervo", estruturaRoutes.publica);
  aplicacao.use("/api/categorias", estruturaRoutes.categorias);
  aplicacao.use("/api/disciplinas", estruturaRoutes.disciplinas);
  aplicacao.use("/api/concursos", estruturaRoutes.concursos);
  aplicacao.use("/api/permissoes", criarPermissaoRoutes({
    controller: criarPermissaoController(permissaoService),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  }));
  aplicacao.use("/api/integracoes/google-drive", changesRoutes.publico);
  aplicacao.use("/api/integracoes/google-drive", criarIntegracaoGoogleDriveRoutes({
    controller: criarIntegracaoGoogleDriveController(
      integracaoGoogleDriveService,
      configuracao
    ),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  }));
  aplicacao.use("/api/integracoes/google-drive", changesRoutes.administrativo);
  aplicacao.use("/api/acervo", criarAcervoRoutes({
    exigirFaixaEtaria: require('./modules/autenticacao/exigirFaixaEtaria')(faixaEtariaService),
    controller: criarAcervoController(acervoService),
    autenticar: autenticar,
    rateLimiterConsulta: rateLimiters.consultaAcervo,
    autorizarAdmin: autorizarAdmin
  }));
  aplicacao.use("/api/gestao-materiais", criarGestaoMateriaisRoutes({
    controller: criarGestaoMateriaisController(gestaoMateriaisService),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin,
    rateLimiter: rateLimiters.upload,
    configuracao: configuracao
  }));
  aplicacao.use("/api/analytics", criarAnalyticsRoutes({
    controller: criarAnalyticsController(analyticsService),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  }));
  aplicacao.use("/api/meu-historico", criarHistoricoAlunoRoutes({
    exigirFaixaEtaria: require('./modules/autenticacao/exigirFaixaEtaria')(faixaEtariaService),
    controller: criarHistoricoAlunoController(
      criarHistoricoAlunoService(criarHistoricoAlunoRepository(pool))
    ),
    autenticar: autenticar,
    autorizarAluno: autorizarAluno
  }));
  aplicacao.use("/api/suporte", criarSuporteRoutes({
    controller: criarSuporteController(criarSuporteService({
      emailProvider: emailProvider,
      configuracao: configuracao,
      logger: logger
    })),
    autenticar: autenticar,
    autorizarAlunoOuProfessor: autorizarAlunoOuProfessor,
    rateLimiter: rateLimiters.suporte,
    rateLimiterPublico: rateLimiters.suportePublico
  }));
  aplicacao.use("/api/auditoria", criarAuditoriaRoutes({
    controller: criarAuditoriaController(criarAuditoriaService(auditoriaRepository)),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  }));
  aplicacao.use("/api/parceiros", criarParceiroRoutes({
    controller: criarParceiroController(criarParceiroService(criarParceiroRepository(pool), auditoriaRepository)),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin,
    rateLimiter: rateLimiters.upload
  }));
  aplicacao.use("/api/avisos", criarAvisoRoutes({
    controller: criarAvisoController(criarAvisoService(criarAvisoRepository(pool), auditoriaRepository)),
    autenticar: autenticar,
    autorizarAdmin: autorizarAdmin
  }));
}

function criarAplicacao(configuracao, logger, dependenciasInformadas) {
  const aplicacao = express();
  const dependencias = dependenciasInformadas || {};

  aplicacao.disable("x-powered-by");
  aplicacao.set("trust proxy", configuracao.confiarProxy || false);
  aplicacao.locals.configuracao = configuracao;
  aplicacao.locals.logger = logger;
  aplicacao.use(pinoHttp({
    logger: logger,
    serializers: {
      req: serializarRequisicaoParaLog,
      err: serializarErroSeguro
    },
    genReqId: function gerarIdDaRequisicao() {
      return crypto.randomUUID();
    }
  }));
  aplicacao.use(helmet());
  // A suite dedicada habilita o caminho completo; doubles legados nao possuem o schema.
  if (dependencias.pool && configuracao.defesa?.habilitada
      && (configuracao.ambiente !== "test" || dependencias.ativarDefesaEmTeste)) {
    const defesa = criarDefesaService({ pool: dependencias.pool, configuracao, logger, emailProvider: dependencias.emailProvider, relogio: dependencias.relogioDefesa });
    aplicacao.locals.defesaAtiva = defesa;
    aplicacao.use(defesa.entrada);
  }
  aplicacao.use(cors(criarConfiguracaoCors(configuracao)));
  aplicacao.use(express.json({ limit: "100kb" }));
  aplicacao.use(cookieParser());

  aplicacao.get("/api/saude", function verificarSaude(req, res) {
    res.status(200).json({ status: "ok" });
  });

  aplicacao.get("/api/prontidao", async function verificarProntidao(req, res) {
    if (!dependencias.pool) {
      res.status(503).json({ status: "indisponivel" });
      return;
    }
    try {
      await dependencias.pool.execute("SELECT 1");
      res.status(200).json({ status: "ok" });
    } catch (erro) {
      res.status(503).json({ status: "indisponivel" });
    }
  });

  if (dependencias.pool) {
    registrarModulos(aplicacao, configuracao, logger, dependencias);
  }

  if (configuracao.ambiente === "production") {
    const caminhoDoFrontend = dependencias.caminhoDoFrontend
      || path.resolve(__dirname, "../../frontend/dist");
    aplicacao.use(express.static(caminhoDoFrontend, {
      setHeaders: function definirCachePublico(res, arquivo) {
        // So arquivos com hash no nome podem ter cache longo. HTML/worker
        // devem revalidar para nao prender usuarios no build anterior.
        const nome = path.basename(arquivo);
        if (/-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2?|png|jpe?g|webp|svg)$/.test(nome)
            && path.basename(path.dirname(arquivo)) === "assets") {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (["index.html", "sw.js", "manifest.webmanifest"].includes(nome)) {
          res.setHeader("Cache-Control", "no-cache");
        }
      }
    }));
    aplicacao.use(function servirFallbackDaSpa(req, res, next) {
      if (req.method !== "GET" || req.path.startsWith("/api/") || !req.accepts("html")) {
        next();
        return;
      }
      res.sendFile(path.join(caminhoDoFrontend, "index.html"), function concluir(erro) {
        if (erro) next(erro);
      });
    });
  }

  aplicacao.use(tratarRotaNaoEncontrada);
  aplicacao.use(tratarErros);

  return aplicacao;
}

module.exports = criarAplicacao;
