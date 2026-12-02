# Plantel Listas - referência técnica da implementação

Data da revisão: 01/12/2026 (America/Sao_Paulo).
Base: `security/camada-ativa`, commit `113a79ab7fb905afba410419ab629d1b963c2bb1`.
Repositório: https://github.com/planteldeduvidas-beep/Plantel-Listas

## 1. Escopo e grau de confirmação

Este documento descreve a implementação encontrada no commit acima. A referência
remota foi consultada com `git ls-remote` e atualizada com `git fetch`; o checkout
local coincide com a ponta remota de `security/camada-ativa` nessa consulta.
O primeiro prompt também foi consultado na aba do GitHub aberta no Chrome.

A `main` remota aponta para `4aa2100ddf23d43c114630b6fe13c700a0402e3b`
(`merge: integra frontend da fase 8`). Não contém todas as evoluções da base analisada.
Não assumir que a branch padrão do GitHub corresponde à versão mais recente do produto.

Confirmado por leitura de código: estrutura, scripts, rotas, migrations e mecanismos
descritos abaixo. Não foram executados testes, migrations, consultas ao banco de
produção ou inspeção do hPanel nesta revisão documental. Ter um teste no repositório
não comprova que ele passou hoje. Nenhum diagnóstico de capacidade ou conformidade
jurídica é certificado por este documento.

## 2. Produto e arquitetura

Biblioteca de PDFs e vídeos com contas de aluno, professor e administrador.
O Drive armazena arquivos; o MySQL mantém metadados, estado e regras; o frontend
oferece busca, filtros, navegação por pastas e acesso aos materiais.

| Camada | Implementação | Evidência |
| --- | --- | --- |
| Runtime | Node.js, requisito `>=22.12.0` | `package.json` |
| API | Express 5, JavaScript CommonJS | `backend/package.json`, `backend/src/app.js` |
| Interface | React 19, Vite 7, JavaScript/JSX | `frontend/package.json` |
| Banco | Cliente `mysql2/promise`; migrations InnoDB/utf8mb4 | `backend/src/shared/database/conexao.js`, `backend/migrations/` |
| Senhas | Argon2 | `backend/src/modules/autenticacao/autenticacaoService.js` |
| Integrações | Google Drive API/OAuth e SMTP/Nodemailer | `backend/src/shared/providers/` |
| Logs | Pino e tratamento central de erros | `backend/src/shared/config/logger.js` |
| Organização | Monólito modular, um backend | `backend/src/modules/`, `backend/src/shared/` |

As versões acima são famílias declaradas nos manifests. O lockfile fixa as resoluções
da instalação; não inferir versão do processo de produção a partir do manifest.
O cliente MySQL não comprova a versão ou distribuição do servidor remoto.

Fluxo de responsabilidades: rota/middleware -> controller -> service -> repository
e/ou provider. Existem módulos de autenticação, usuários, categorias, materiais,
permissões, analytics, auditoria, histórico do aluno, segurança, suporte, parceiros
e avisos. A API é montada em `backend/src/app.js`; a inicialização está em `server.js`.

## 3. Contas e autenticação

- Sessões persistidas no banco, com token opaco aleatório de 32 bytes. O banco
  armazena o hash SHA-256 do token (`shared/utils/tokens.js`). Não é login por JWT.
- Cookie de sessão `HttpOnly`, `SameSite=Lax` e `Secure` em produção
  (`shared/utils/cookies.js`). Mutações protegidas usam CSRF conforme as rotas.
- Cadastro público, confirmação de e-mail e recuperação possuem serviços próprios.
  Existem cadastros públicos pendentes e aprovação administrativa individual.
- O fluxo de correção/confirmação de e-mail de contas existentes é distinto do
  cadastro público pendente. Não bloquear retroativamente todas as contas antigas.
- Gestão administrativa contempla filtros, alteração de papel/estado, exclusão
  lógica e proteção contra remoção do último administrador ativo.
- Perfil e coleta de faixa etária, aceite de documentos e correções administrativas
  estão implementados. Faixa de menor não pode ser promovida livremente pelo aluno.
- Correção obrigatória de nome é individual e auditada. A migration 035 começa com
  flag desativada. Admin solicita; o usuário marcado precisa corrigir para continuar.
  A autorização é aplicada também no backend. Não comprova identidade civil.

Evidências: `modules/autenticacao/`, `modules/usuarios/`, migrations 024 e 027-035,
`frontend/src/ExigirFaixaEtariaAluno.jsx`, `ExigirCorrecaoNome.jsx`, `TermosAluno.jsx`.

## 4. Papéis e permissões

| Papel | Capacidades e limites |
| --- | --- |
| Aluno | Consulta, busca, filtros, PDF, vídeo, download, histórico pessoal, perfil e suporte; sujeito às pendências obrigatórias aplicáveis |
| Professor | Gestão de materiais e pastas conforme autorização no backend; pode criar pasta principal, recebendo gestão da nova pasta/subárvore; não ganha acesso às demais |
| Admin | Gestão de usuários, papéis, permissões, estrutura, materiais, Drive, analytics, auditoria, parceiros e avisos |

Professor pode enviar material à lixeira no escopo permitido. Exclusão de pasta passa
por solicitação e decisão de administrador; a rota de exclusão direta de pasta é
administrativa. Restauração e exclusão definitiva de materiais são administrativas.
Não confundir acesso de leitura, permissão de gestão e aprovação de exclusão.

Evidências: `modules/permissoes/`, `materiais/gestaoMateriaisRoutes.js`,
`materiais/gestaoMateriaisService.js` e migration 026.

## 5. Biblioteca, Drive e consistência

- Categorias representam hierarquia de pastas; materiais guardam referência externa
  do Drive e metadados de classificação. PDF e vídeo são os tipos funcionais do acervo.
- O cliente usa `materialId`. O backend resolve o ID do Drive e valida disponibilidade
  e autorização. Não aceitar um ID arbitrário do Drive como autorização de acesso.
- Busca, filtros, breadcrumbs e paginação existem; a interface tem seletor de pastas
  pesquisável. A seleção administrativa e a consulta do aluno têm escopos diferentes.
- Há sincronização completa e incremental por Changes API, com estado persistido,
  bootstrap/reconciliação e tratamento de subárvores. O cursor de bootstrap só avança
  depois da reconciliação necessária; falha não deve declarar bootstrap concluído.
- O servidor inicia monitor de Changes, retomada de operações e limpeza de uploads.
  O webhook é parte da integração; sua disponibilidade/configuração real não foi
  revalidada nesta revisão.
- Arquivo colocado diretamente no Drive depende de uma sincronização bem-sucedida,
  do escopo monitorado e do tipo suportado para aparecer no sistema. Não é garantia
  de visibilidade instantânea nem de suporte a todo tipo de arquivo.
- Banco e Drive não compartilham uma transação distribuída. Operações pendentes,
  travas, retomada e reconciliação tratam resultados parciais. Não prometer atomicidade
  absoluta entre os dois sistemas.
- Um 403 do Google não equivale automaticamente a credencial inválida: quota,
  política e falta de permissão exigem classificação própria no provider.

Evidências: `materiais/integracaoGoogleDrive*`, `googleDriveChanges*`,
`gestaoMateriais*`, `shared/providers/googleDriveProvider.js`, migrations 004-010 e 014.

## 6. Upload

O novo upload usa sessões retomáveis; o multipart anterior continua no código.
Substituição de arquivo permanece no fluxo multipart, com seus próprios limites.

| Operação | Endpoint relativo a `/api/uploads` |
| --- | --- |
| Iniciar/recuperar sessão | `POST /` |
| Consultar estado | `GET /:id` |
| Enviar parte binária | `PUT /:id/partes` |
| Finalizar material | `POST /:id/finalizar` |
| Cancelar sessão | `DELETE /:id` |

O backend valida identidade, papel, proprietário da sessão e permissão sobre a pasta.
Mutações exigem CSRF. A URI Google fica protegida no servidor. A primeira parte é
comparada com a assinatura declarada no início. Essa checagem não é um antivírus.

Partes de 4 MiB; limite padrão retomável de vídeo de 3072 MiB; PDF padrão de 50 MiB.
São padrões do código/configuração, não valores efetivos confirmados na Hostinger.
O novo protocolo não grava o arquivo completo em disco e limita corpos simultâneos
por processo. Limites persistidos de sessão e limites de memória têm escopos distintos.
O offset confirmado vem do Drive. A finalização associa material, auditoria e estado
da sessão; uma falha exige retomada/reconciliação, sem duplicação do material.

Fechar ou suspender a PWA pode interromper o envio. Retomada requer reabrir e selecionar
o mesmo arquivo. Seleção múltipla usa fila no frontend; não significa envio ilimitado
em paralelo. Referências: `docs/upload-retomavel.md`, `frontend/src/filaUploads.js`,
`frontend/src/uploadRetomavel.js`, `materiais/uploadRetomavel*`, migration 023.

## 7. Histórico, analytics e auditoria

Histórico pessoal de materiais, eventos brutos de uso e auditoria administrativa são
registros distintos. Falha de telemetria é tratada separadamente da entrega do material.
Analytics administrativo possui séries, buscas, rankings e agregações de alunos;
não confundir estoque do acervo com atividade ou chamadas de API com pessoas únicas.
Admin/professor não devem ser apresentados como engajamento de alunos.

Existe rotina de retenção com agregação e execução operacional explícita. Sua presença
não comprova agendamento ativo em produção. Evidências: `modules/analytics/`,
`historicoAluno/`, `auditoria/`, migrations 011-013 e 025,
`backend/scripts/executarRetencaoAnalytics.js`.

## 8. Segurança, SMTP e PWA

Existem Helmet, CORS, CSRF, rate limit, validações, logs sanitizados e camada ativa
com classificação de eventos, bloqueios temporários, persistência e alertas limitados.
`SECURITY_EVIDENCE_KEY` é independente do segredo CSRF. O fallback de bloqueio em
memória é local e temporário; não equivale a proteção distribuída entre processos.
Referências: `modules/seguranca/`, `shared/middlewares/`, `shared/config/ambiente.js`.

SMTP é configurado por ambiente e centralizado em `shared/providers/emailProvider.js`.
Há confirmação, recuperação, suporte, alertas e orientação de correção de nome,
com assinatura central em `assinaturaEmail.js`. Remetente oficial registrado no
`.env.example`: `suporteeplantelistas@suporteeplantelistas.me`.
Aceite SMTP não comprova entrega na caixa de entrada; não revalidamos entrega hoje.

A PWA tem manifest, instalação e service worker. `frontend/public/sw.js` limita cache
a assets versionados do build: não intercepta API, navegação ou arquivos pessoais.
Não há biblioteca integral offline nem upload garantido em segundo plano.

## 9. Banco: inventário por domínio

O schema deve ser reconstruído pelas 35 migrations SQL e pelo executor, nunca por
este resumo. Algumas tabelas têm colunas e índices alterados em migrations posteriores.

| Domínio | Tabelas declaradas nas migrations |
| --- | --- |
| Contas | `usuarios`, `sessoes`, `recuperacoes_senha`, `usuarios_email_travas` |
| Confirmação e cadastro | `confirmacoes_email`, `lembretes_email`, `cadastros_email_pendentes`, `cadastros_publicos_pendentes`, `aceites_termos_alunos` |
| Estrutura e permissões | `categorias`, `disciplinas`, `concursos`, `permissoes_professor_categoria`, `professor_disciplinas` |
| Conteúdo e gestão | `materiais`, `auditoria_materiais`, `auditoria_classificacao_categorias`, `uploads_retomaveis`, `solicitacoes_exclusao_pastas` |
| Drive | `estados_oauth_google_drive`, `credenciais_google_drive`, `sincronizacoes_google_drive`, `estado_changes_google_drive`, `canais_google_drive`, `notificacoes_google_drive`, `operacoes_google_drive_pendentes` |
| Uso e auditoria | `eventos_uso_acervo`, `historico_materiais_usuario`, `auditoria_geral`, `analytics_resumo_diario`, `analytics_materiais_diario`, `analytics_buscas_diario`, `analytics_pastas_diario` |
| Segurança | `seguranca_agregados`, `seguranca_eventos`, `seguranca_controle`, `seguranca_alerta_cotas`, `seguranca_alerta_incidentes` |
| Divulgação | `parceiros_plantel`, `avisos_biblioteca` |

O executor mantém também a tabela técnica `migrations`. DDL MySQL pode fazer commit
implícito: o uso de `beginTransaction` pelo executor não torna todo ALTER TABLE
reversível por rollback. Mudança de schema exige backup e estratégia própria.

## 10. API e operação

Prefixos montados em `app.js`: `/api/autenticacao`, `/api/usuarios`,
`/api/estrutura-acervo`, `/api/categorias`, `/api/disciplinas`, `/api/concursos`,
`/api/permissoes`, `/api/integracoes/google-drive`, `/api/acervo`,
`/api/gestao-materiais`, `/api/uploads`, `/api/analytics`, `/api/meu-historico`,
`/api/suporte`, `/api/auditoria`, `/api/parceiros` e `/api/avisos`.
Há liveness `/api/saude` e readiness `/api/prontidao`; não usar só HTTP 200 da página
inicial como comprovação de saúde das dependências.
Nesta base, readiness executa `SELECT 1` no banco: não valida SMTP, OAuth ou entrega
de arquivos no Drive.

| Comando na raiz | Finalidade |
| --- | --- |
| `npm ci` | Instalar a árvore do lockfile |
| `npm run dev:backend` / `npm run dev:frontend` | Desenvolvimento |
| `npm run migrate` | Executar migrations no banco configurado; altera esse banco |
| `npm run build` | Compilar frontend |
| `npm start` | Iniciar backend |
| `npm run deploy` | Executar migrations e build; não apenas compilar |
| `npm run check` | Testes backend, testes PWA e build |
| `node --test frontend/test/*.test.js` | Demais testes frontend, além dos cinco PWA históricos |
| `npm run audit:prod` | Consultar vulnerabilidades das dependências de produção |

Os testes backend têm preparação de banco no `pretest`. Conferir isolamento e destino
antes de executar. Não executar testes contra produção. `npm run check` não equivale
a toda a suíte frontend ou a uma validação real em todos os navegadores/dispositivos.

## 11. Produção: histórico versus estado ao vivo

O histórico deste chat registra publicação na Hostinger do commit 113a79a, em
22/10/2026, com migration 035, e publicação automática da branch `security/camada-ativa`.
Endereço registrado: https://plantellistas.planteldeduvidas.com.br/.
Isso é evidência histórica, não uma inspeção do deploy ativo em 01/12/2026.

Antes de nova publicação, confirmar no hPanel: commit/branch ativos, build script,
Node, configurações SMTP/OAuth, proxy, pool, limites de upload, backups, quotas e
rotinas. Não copiar valores secretos para documentos. Não inferir configuração
remota a partir do `.env` local ou dos padrões do `.env.example`.

## 12. O que ainda não está implementado nesta base

Não foram encontrados módulos/migrations de cursos comerciais, matrículas pagas,
checkout, webhooks financeiros, progresso de aulas ou integração DRM.
O roadmap original reserva Banco de Questões para V2/V2.x e pagamentos/planos/
assinaturas para V3. Plantel Cursos é estudo de viabilidade, não decisão executada.

O banco e a arquitetura existentes podem ser avaliados para essa expansão; isso não
autoriza mudar permissões da biblioteca, migrar para PostgreSQL ou criar microserviços.

## 13. Divergências e continuidade

1. README antigo ainda apresenta Drive/materiais fora de escopo, apesar da implementação.
2. `ESTADO_ATUAL_DO_PROJETO.md` registra etapas antigas e pendências anteriores ao deploy.
3. `docs/upload-retomavel.md` registra a entrega local de outubro, não o estado ao vivo.
4. O Prompt Master e o prompt inicial preservam requisitos e decisões de origem;
   não são inventários completos das funcionalidades acrescentadas depois.
5. Código atual inclui arrow functions, embora o padrão original as proíba. Registrar
   a divergência não autoriza refatoração nem altera a convenção aprovada.

Ao continuar: identificar branch/commit; ler esta referência e os documentos originais;
conferir services, rotas, migrations e testes da área; separar requisitos de fatos;
registrar conflitos sem mudar regra de negócio por suposição. Atualizar a referência
quando mudar a implementação e manter relatórios antigos como evidência histórica.
