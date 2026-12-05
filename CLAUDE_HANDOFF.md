# CLAUDE Handoff - ZeroApp

Data: 2026-08-06
Branch atual: main
Status funcional: webhook Kiwify do Diagnostico corrigido; compradores do Diagnostico provisionados na turma correta; relatorios disponiveis ao mentor no admin; comunidade interna substituida pelo WhatsApp; SHAMAR simplificado para uma ferramenta unica de poupanca; migracoes aplicadas em producao; codigo publicado e validado

## Atualizacao 2026-08-06 — Diagnostico Completo, comunidade WhatsApp e novo SHAMAR

### Estado publicado
- Branch: `main`.
- Ultimo commit funcional desta rodada: `f15433f` (`fix: load selected Shamar before history`).
- Sequencia principal de commits:
  - `c4f39ef` — processa o payload real do webhook IRC/Kiwify;
  - `73db57f` — mantem reenvios de webhooks processados idempotentes;
  - `84f1fb7` — turma/acessos do Diagnostico e relatorios no admin;
  - `d2b7ea3` — substitui a comunidade interna pelo grupo do WhatsApp;
  - `a796b47` — redireciona diretamente a rota legada da comunidade;
  - `f1b9e98` — transforma o SHAMAR em uma jornada unica de poupanca;
  - `86ef15d` — mantem todas as metas antigas ativas e acessiveis;
  - `f15433f` — corrige historico/aporte para respeitarem a meta selecionada.
- Validacao final do SHAMAR:
  - `git diff --check` passou;
  - `npm test` passou com 24 testes em 8 arquivos;
  - `npm run build` passou com Next.js 15.5.15 e 110 rotas/paginas.
- O navegador integrado `iab` nao estava disponivel nesta sessao. A validacao foi feita por build, testes automatizados, consultas no banco e verificacao objetiva das rotas/dados.

## Incidente resolvido — compra da Cleide nao criava acesso

### Compra afetada
- Cliente: Cleide Maria Santos Moura.
- E-mail: `cleidemariasantosmoura@gmail.com`.
- Pedido Kiwify: `b63b8386-4f52-47e8-81d8-08e920a4874c`.
- Referencia: `ibV0JfR`.
- Checkout: `ukTsTso`.
- Evento: `order_approved` / compra aprovada via Pix.
- O painel da Kiwify mostrava o webhook como `Falhou`, sem corpo de resposta, e a conta nao havia sido criada no ZeroApp.

### Causa
- O webhook exclusivo do Diagnostico recebe o envelope real da Kiwify em `payload.order`.
- O tipo do evento vem em `order.webhook_event_type`; cliente, produto, checkout e pedido tambem ficam dentro de `order`.
- A assinatura usada por essa integracao vem no campo `signature` do corpo. O endpoint antes dependia do formato/header esperado por integracoes anteriores.
- A oferta combinada pode chegar com um `product_id` compartilhado com outro produto. Por isso, validar somente o produto rejeitava uma compra legitima do checkout `ukTsTso`.

### Correcao do webhook
- `app/api/webhooks/kiwify/irc/route.js` aceita a assinatura enviada no corpo para esse endpoint.
- `src/modules/irc/domain/kiwify-event.js` passou a normalizar corretamente o envelope `order`, incluindo:
  - `order_id` e `order_ref`;
  - `webhook_event_type` e `order_status`;
  - `Product.product_id` e `Product.product_name`;
  - `Customer.email`, nome e telefone;
  - `checkout_link`.
- A compra e aceita quando corresponde ao produto configurado **ou** ao checkout permitido em `KIWIFY_IRC_CHECKOUT_LINKS`.
- O identificador operacional e `${purchase_id}:${event_type}`.
- A deduplicacao em `commerce_webhook_events` continua protegendo contra processamento duplicado.
- Reenvio de evento ja `processed` ou `ignored` responde como idempotente sem criar nova conta, acesso ou e-mail.
- Evento `failed` pode ser retomado; o contador `attempts` aumenta e `last_error` e limpo antes do novo processamento.
- A correcao de retry preserva a informacao de que a conta foi criada pela compra e pode gerar um novo link de definicao de senha sem duplicar o provisionamento.

### Estado confirmado da Cleide em producao
- Perfil criado e ativo:
  - `profiles.id = 43f4c6e9-d196-49c6-bb92-63eca78d3ff9`;
  - `status = active`;
  - `tier = DESPERTAR`;
  - `turma = diagnostico`.
- Acesso criado:
  - `product_code = diagnostico_completo`;
  - `status = active`;
  - `source = ChatQuiz`;
  - `purchase_id = b63b8386-4f52-47e8-81d8-08e920a4874c`.
- Webhook confirmado:
  - `event_id = b63b8386-4f52-47e8-81d8-08e920a4874c:order_approved`;
  - `status = processed`;
  - `attempts = 1`;
  - sem `last_error`.
- E-mail confirmado em `email_logs`:
  - `email_type = irc_access_invite`;
  - `status = sent`.

### Configuracao relevante
- Endpoint: `POST /api/webhooks/kiwify/irc`.
- URL publicada: `https://www.zeroapp.tech/api/webhooks/kiwify/irc`.
- `KIWIFY_IRC_CHECKOUT_LINKS` deve conter `ukTsTso`.
- A documentacao operacional continua em:
  - `docs/diagnostico-completo-irc.md`;
  - `docs/kiwify-emails-pos-compra.md`.

## Compradores do Diagnostico — turma e permissoes

### Regra de provisionamento
- Toda compra aprovada do produto combinado adiciona a turma `diagnostico` ao perfil.
- Se o perfil ja possui outra turma, ela e preservada usando a convencao multiturma separada por virgula.
- O provisionamento continua idempotente para perfil, tag `ChatQuiz`, entitlement e e-mail.
- A migracao `scripts/migrate-diagnostico-turma-access.sql` foi aplicada para corrigir compradores existentes com acesso ativo.

### Acessos concedidos
- `hasDiagnosticAccess(profile)` libera admin ou perfil pertencente a `diagnostico`.
- Comprador do Diagnostico pode acessar:
  - `/diagnostico-completo` e o relatorio gerado;
  - `/financas`, que corresponde a area da planilha, mesmo permanecendo no tier `DESPERTAR`;
  - `/conteudo`, sujeito as regras de conteudos livres/publicados da area educacional.
- Um perfil que possui apenas a turma `diagnostico` **nao** recebe automaticamente as areas regulares de mentorado:
  - SHAMAR;
  - MAVF/Minha Jornada;
  - Conquistas.
- Se o usuario ja pertence a outra turma, essa outra turma continua valendo e o acesso de aluno regular e preservado.

## Relatorios do Diagnostico para o mentor

### Nova area administrativa
- Criada `/admin/diagnosticos`, com entrada no menu do painel administrativo.
- A pagina e exclusiva para admin e usa service role somente depois de validar sessao e perfil administrativo.
- O mentor pode:
  - listar todos os diagnosticos;
  - buscar por nome ou e-mail;
  - filtrar por status;
  - acompanhar total, prontos, em andamento e falhas;
  - abrir os detalhes e o conteudo completo do relatorio;
  - baixar o PDF privado quando `pdf_status = ready`.
- Endpoints:
  - `GET /api/admin/diagnostics`;
  - `GET /api/admin/diagnostics/[id]`;
  - `GET /api/admin/diagnostics/[id]/pdf`.
- A listagem nao depende de o mentor conhecer o usuario previamente; ela cruza `irc_diagnostics` com `profiles`.
- Arquivos principais:
  - `app/admin/diagnosticos/page.jsx`;
  - `src/modules/admin/presentation/admin-diagnostics-page.jsx`;
  - `src/modules/admin/application/admin-diagnostics.js`;
  - `app/api/admin/diagnostics/`.

## Comunidade interna descontinuada

### Decisao de produto
- O modulo de comunidade/feed dentro do ZeroApp foi descontinuado.
- O acesso `Comunidade` agora abre o grupo oficial do WhatsApp em nova aba:
  - `https://chat.whatsapp.com/Joch5PH6StZ5UReLCbCPOr?mode=gi_t`.
- O link fica centralizado em `src/lib/community/community-link.js` e pode ser substituido por `NEXT_PUBLIC_COMMUNITY_WHATSAPP_URL`.

### Comportamento atual
- O card Comunidade da home aponta diretamente para o WhatsApp.
- Componentes de navegacao reconhecem links externos e usam `<a target="_blank" rel="noreferrer">`.
- `/turma` e uma rota legada e redireciona diretamente para o grupo; o ajuste em middleware evita exigir login antes desse redirect.
- APIs `/api/community/*` respondem `410 community_discontinued`.
- `publishFeedEvent()` virou uma operacao neutra e nao grava novos eventos.
- Dados antigos do feed, desafios e reacoes foram preservados no banco; nenhuma tabela historica foi apagada.

## SHAMAR simplificado — ferramenta unica para poupar

### Decisao de produto
- A experiencia de modalidades foi removida.
- O usuario ve apenas `SHAMAR`; os rotulos antigos nao aparecem na interface nem no e-mail de aporte.
- O objetivo do modulo agora e ajudar o usuario a guardar dinheiro e acompanhar uma reserva/meta.
- Abertura criada para quem nao conhece o conceito:
  - titulo `Guardar hoje. Respirar amanha.`;
  - explicacao: no ZeroApp, SHAMAR e o compromisso de guardar uma parte do presente para proteger escolhas futuras;
  - fluxo em tres passos: definir meta, fazer aportes e acompanhar a seguranca crescer.

### Nova experiencia
- `/shamar` abre diretamente a jornada, sem hub de modalidades.
- Sem temporada ativa:
  - mostra historia e explicacao;
  - mostra os tres passos;
  - CTA `CRIAR MINHA META`.
- Com temporada ativa:
  - mostra nome da meta, acumulado, meta total e percentual;
  - CTA `+ FAZER UM APORTE`;
  - total guardado no mes;
  - quantidade de aportes;
  - proximo marco de 25%, 50%, 75% ou 100%;
  - ultimos aportes;
  - acesso ao historico completo.
- Bottom navigation do modulo:
  - `Visao geral`;
  - `Aportar`;
  - `Historico`.
- Criacao aceita apenas a jornada pessoal unica e bloqueia uma nova criacao quando ja existe temporada ativa.
- A estrutura de tabuleiro, quadrinhos, comprovantes, contribuicoes e pontuacao foi preservada por compatibilidade; ela continua sustentando o registro de aporte.

### Compatibilidade com URLs antigas
- As rotas abaixo redirecionam para `/shamar`:
  - `/shamar/individual`;
  - `/shamar/dupla`;
  - `/shamar/nos`;
  - `/shamar/tribo`;
  - `/shamar/missoes`;
  - `/shamar/convites`.
- Os nomes fisicos legados do banco, como `shamar_tribo_configs` e `tribo_config_id`, foram mantidos para evitar uma migracao destrutiva. Eles nao representam mais modalidades na experiencia do usuario.

### Auditoria antes da migracao
- Foram encontrados 5 usuarios unicos com 8 temporadas ativas:
  - 4 temporadas classificadas como antigas jornadas pessoais;
  - 2 antigas Dupla;
  - 2 antigas Tribo.
- Usuarios identificados:
  - Adriana de Faria Gomes (`adrianafg3marques@gmail.com`) — 1 meta ativa, sem aportes;
  - azuos.tech (`azuos.tech@gmail.com`) — 1 antiga Dupla ativa, sem aportes;
  - Jackson SZA (`sza.treinamentos@gmail.com`) — 3 metas ativas: R$ 250,00 na antiga Dupla, R$ 89,00 em 6 aportes na antiga Tribo e uma meta sem aportes;
  - Nubia Luciene Cordeiro Rosa (`nubiacrosa@yahoo.com.br`) — 1 meta ativa, sem aportes;
  - Reijane Tavares da Silva (`tavaresreijane2016@gmail.com`) — meta com 30 aportes e R$ 3.231,14, mais uma antiga Tribo ativa sem aportes.
- Totais preservados: 37 aportes e R$ 3.570,14.

### Migracao aplicada em producao
- Script: `scripts/migrate-shamar-single-journey.sql`.
- A migracao e idempotente e executa em transacao.
- Resultado da execucao:
  - 7 configuracoes ativas renomeadas para o prefixo neutro `SHAMAR`;
  - as 8 temporadas permaneceram com `status = active`;
  - todos os aportes e quadrinhos marcados permaneceram vinculados as temporadas originais;
  - 11 convites pendentes de Dupla/Tribo foram cancelados;
  - o banco passou a ter 15 convites cancelados no total;
  - nenhuma parceria ativa/pending precisava ser encerrada;
  - nenhuma temporada, contribuicao, comprovante ou historico foi apagado.

### Usuarios com mais de uma meta
- Jackson e Reijane possuem mais de uma temporada ativa herdada do modelo antigo.
- Para nao ocultar nem fundir valores de metas diferentes, a tela ganhou um seletor `Meta ativa`.
- `GET /api/shamar/seasons?season_id=<uuid>` valida que a temporada solicitada pertence ao usuario e retorna aquela meta.
- Links para aporte e historico carregam o `season_id` escolhido.
- O hook `useShamar(mode, seasonId, enabled)` permite aguardar a leitura da selecao antes de buscar dados.

### Correcao do historico selecionado
- Problema encontrado depois da primeira publicacao: `/shamar/historico` podia iniciar a busca da meta padrao antes de ler o `season_id` da URL.
- Como as respostas eram assincronas, a meta padrao podia sobrescrever o historico da meta escolhida.
- Correcao em `f15433f`:
  - historico e aporte leem primeiro o `season_id`;
  - somente depois habilitam `useShamar` e consultam a API;
  - isso tambem impede registrar um aporte na meta errada.

### Arquivos principais do novo SHAMAR
- `app/shamar/page.jsx`;
- `app/shamar/criar/page.jsx`;
- `app/shamar/aporte/novo/page.jsx`;
- `app/shamar/historico/page.jsx`;
- `components/shamar/ShamarDashboard.jsx`;
- `components/shamar/ShamarModeCreator.jsx`;
- `components/shamar/ShamarUI.jsx`;
- `hooks/useShamar.js`;
- `app/api/shamar/seasons/route.js`;
- `app/api/shamar/contributions/route.js`;
- `scripts/migrate-shamar-single-journey.sql`.

### Cuidados para manutencao
- Nao reativar criacao de convites, Dupla ou Tribo nas APIs legadas sem uma nova decisao de produto.
- Nao apagar temporadas duplicadas de Jackson/Reijane: cada uma possui identidade propria e pode conter aportes/quadrinhos diferentes.
- Nao consolidar contribuicoes entre temporadas apenas somando valores; os aportes possuem relacao com quadrinhos e comprovantes.
- Ao criar links para aporte ou historico, sempre propagar `season_id`.
- Preservar o redirect das rotas antigas para bookmarks e links previamente enviados.
- O admin SHAMAR e as tabelas antigas continuam disponiveis para auditoria tecnica, mesmo que a experiencia do aluno esteja simplificada.

## Atualizacao 2026-08-01 — PWA mobile, area segura e instalacao pela tela de login

### Cabecalho em iPhone instalado
- O cabecalho principal agora respeita `env(safe-area-inset-top)` e posiciona logo, nome e indicadores abaixo da barra de status e da Dynamic Island.
- O fundo verde continua cobrindo toda a area superior no modo instalado, sem deixar os controles da aplicacao sob o relogio, sinal ou bateria do iOS.
- O espacamento interno mobile foi compactado e as laterais continuam respeitando as safe areas do aparelho.

### Instalacao sem App Store ou Google Play
- A tela de login ganhou o bloco `Use como aplicativo`, exibido somente em celulares nos quais o ZeroApp ainda nao esta instalado.
- Em Android/Chrome, o evento `beforeinstallprompt` e capturado e o botao `Instalar agora` abre a confirmacao nativa do navegador.
- Em iPhone/iPad, onde o Safari nao oferece disparo programatico, o botao mostra o passo a passo `Compartilhar` > `Adicionar a Tela de Inicio` > `Adicionar`.
- Quando o app ja esta em modo `standalone`, o bloco de instalacao fica oculto automaticamente.
- O manifesto existente continua usando icones `any` e `maskable`, modo `standalone`, orientacao retrato e agora utiliza fundo claro no splash para combinar com o Design System atual.

### Validacao desta correcao
- `git diff --check` passou.
- `npm run lint` passou.
- `npm test` passou com 20 testes em 7 arquivos.
- `npm run build` passou e gerou 108 rotas/paginas com Next.js 15.5.15.

## Atualizacao 2026-08-01 — MAVF ao vivo e experiencia de pontuacao

### Redesign administrativo em tabela
- `/admin/mavf` deixou de renderizar cartoes longos e passou a seguir o padrao visual da gestao de usuarios.
- As sessoes aparecem em tabela com colunas para sessao, status, data, participantes, pilar atual, respostas e acoes.
- Filtros `Ao vivo`, `Preparacao` e `Historico` mantem cada contexto separado sem empilhar todas as sessoes na pagina.
- As acoes `Operar/Configurar/Detalhes`, `Participantes`, `Editar` e `Excluir` ficam agrupadas na coluna de acoes.
- O painel de operacao abre em modal centralizado e concentra progresso ao vivo, pilar atual, liberacao de pilares, participantes, edicao e encerramento.
- A criacao nao aparece mais no fim da lista: `Nova sessao` abre um modal visual com as etapas `Criar`, `Participantes` e `Liberar pilar`.
- Depois de criar, o fluxo abre automaticamente a selecao de participantes; ao salvar, abre o painel de operacao para liberar o primeiro pilar.
- Os modais de sessao e participantes receberam CSS Module proprio, corrigindo a tela sem estilos e impedindo que formularios sejam renderizados no fluxo normal da pagina.

### Painel do mentor
- `/admin/mavf` foi reorganizado em tres ambientes separados: `Ao vivo`, `Preparacao` e `Historico`.
- A area aberta inicialmente prioriza sessoes ativas; sem sessao ativa, abre os rascunhos ou o historico conforme a disponibilidade.
- A sessao ao vivo agora destaca o pilar liberado, total de respostas recebidas, progresso dos participantes e o comando direto para liberar o proximo pilar.
- Mentor pode atualizar manualmente as estatisticas de resposta e ve o horario da ultima sincronizacao.
- Rascunhos ganharam checklist visual: sessao criada, participantes definidos e primeiro pilar a liberar.
- Depois de criar, iniciar ou finalizar uma sessao, o painel muda automaticamente para a area correspondente.
- Sessoes concluidas ficam isoladas no historico, sem disputar espaco com o controle da sessao em andamento.

### Experiencia do participante
- A selecao voltou a usar um slider de 0 a 10, conforme validacao de experiencia, agora com trilho largo, marcador proprio, nota em destaque e descricao textual.
- O slider inicia visualmente no centro, mas confirmar so e habilitado depois que o usuario interage com o controle.
- A troca de pilar reinicia corretamente o seletor, sem carregar a nota do pilar anterior.
- Apos confirmar, o formulario da lugar a um estado persistente de `Resposta confirmada`, mostrando pilar e nota salvos.
- Esse estado orienta o participante a aguardar o mentor e oferece `Atualizar sessao`, que busca os dados novamente sem recarregar toda a aplicacao.
- O botao de atualizacao tambem aparece no topo, quando nao ha sessao e ao concluir todos os pilares; o retorno informa se houve mudanca e mostra o horario da ultima consulta.
- Progresso, cabecalho, estados de espera/conclusao e area de praticas passaram a usar CSS Modules alinhados ao Design System do ZeroApp, sem depender das classes utilitarias que nao eram aplicadas no mobile.
- Os 11 pilares agora aparecem em tabela responsiva com colunas `Pilar`, `Status` e `Nota`.
- A tabela diferencia visualmente o pilar atual, os pilares respondidos e os que ainda aguardam liberacao.

### Historico e grafico MAVF
- `/mavf/historico` recebeu CSS Module proprio e foi alinhado ao Design System claro do ZeroApp.
- A selecao de ate tres sessoes passou para uma coluna organizada, com contador, cores e estados selecionado/desabilitado.
- O grafico e a legenda ocupam um painel de comparacao responsivo; no mobile, selecao e grafico sao empilhados.
- A roda agora mostra eixos solidos para os 11 pilares, cinco aneis correspondentes a 2, 4, 6, 8 e 10 e o centro identificado como 0.
- Cada eixo possui marcadores nos intervalos da escala e cada linha de sessao possui pontos nas intersecoes com os pilares.
- A escala tambem aparece em legenda textual abaixo do grafico para reduzir ambiguidade.
- Foi adicionada a tabela `Notas por pilar`, exibindo os valores exatos de cada sessao selecionada que formam as linhas do grafico.
- O canvas recebeu descricao acessivel informando as sessoes comparadas e a escala de zero a dez.

### Validacao
- Nenhuma alteracao de banco foi necessaria; o fluxo continua usando as APIs e regras de permissao existentes.
- `git diff --check`, `npm run lint`, `npm test` (20 testes em 7 arquivos) e `npm run build` passaram.
- Build gerou 108 rotas/paginas com Next.js 15.5.15.

## Atualizacao 2026-08-01 — Responsividade mobile e zoom de formularios

### Problema corrigido
- O Safari no iPhone ampliava a pagina ao focar inputs, selects e textareas com fonte menor que 16px. Isso fazia login e formularios internos aparentarem sair da tela depois da edicao.
- Alguns elementos de tela cheia usavam `width: 100vw`, medida que pode ultrapassar a largura util em navegadores moveis por causa das barras e areas seguras.

### Correcoes aplicadas
- Campos editaveis usam fonte minima de 16px em viewports de ate 768px, sem desabilitar o zoom manual de acessibilidade.
- `html` e `body` foram limitados a largura da viewport e elementos de midia agora respeitam `max-width: 100%`.
- O viewport passou a declarar `viewport-fit=cover` e redimensionamento pelo teclado virtual.
- Login e redefinicao de senha ganharam altura dinamica (`100dvh`), espacamento para safe areas e cards contidos na largura disponivel.
- Header do app ganhou limites de flexbox e espacamento lateral para as safe areas.
- Modal Jackson IA e player em tela cheia deixaram de depender de `100vw`, evitando largura adicional no celular.

### Acessibilidade preservada
- `userScalable` continua habilitado. O usuario ainda pode aplicar zoom manual; somente o zoom involuntario causado pelo foco em campos pequenos foi evitado.

### Validacao desta correcao
- `git diff --check` passou.
- `npm run lint` passou.
- `npm test` passou com 20 testes em 7 arquivos.
- `npm run build` passou e gerou 108 rotas/paginas com Next.js 15.5.15.

## Atualizacao 2026-08-01 — Observabilidade administrativa e desempenho

### Central de Atividade
- Criada a pagina `/admin/atividade`, acessivel pelo menu do painel administrativo.
- A tela consolida oito fontes operacionais sem duplicar dados sensiveis:
  - `profiles`: novos cadastros;
  - `product_access`: compras e liberacoes de produto;
  - `irc_diagnostics`: diagnosticos iniciados, parados, concluidos ou com falha;
  - `email_logs`: envios, entregas e falhas de e-mail;
  - `feed_events`: movimentacoes funcionais, como conteudo concluido e marcos;
  - `commerce_webhook_events`: processamento dos webhooks de compra;
  - `admin_action_logs`: movimentacoes administrativas;
  - `platform_events`: erros e eventos operacionais persistentes.
- A pagina possui indicadores, fila `Precisa de atencao`, linha do tempo, busca, filtros por categoria/severidade, periodos de 1/7/30/90 dias e atualizacao automatica a cada 60 segundos.
- Fluxos incompletos detectados automaticamente:
  - usuario novo sem compra registrada;
  - compra do Diagnostico Completo sem inicio, inclusive quando a linha de diagnostico ainda nao foi criada;
  - diagnostico em andamento parado ha mais de 48 horas;
  - falha de webhook, relatorio, PDF ou e-mail.
- Eventos persistentes podem ser marcados como resolvidos pelo admin; fatos derivados das tabelas de origem permanecem historicos e sao resolvidos corrigindo o fluxo de origem.
- A API administrativa foi criada em `GET /api/admin/activity` e `PATCH /api/admin/activity/[id]`, sempre exigindo `profiles.role = 'admin'`.

### Banco e instrumentacao
- Criada e aplicada em producao a migracao `scripts/migrate-platform-events.sql`.
- A tabela `platform_events` possui RLS, leitura/atualizacao apenas por admin, escrita apenas por `service_role`, indices por data/status/usuario/tipo e recomendacao de retencao de 180 dias.
- `recordPlatformEvent` foi criado como registrador tolerante a falha: erro de observabilidade nunca bloqueia o fluxo principal.
- O signup registra falhas do provedor e bloqueios por rate limit sem persistir e-mail, IP bruto ou senha.
- O webhook comercial da Kiwify registra compra processada, ausencia de e-mail e falhas de localizacao/liberacao, mantendo somente IDs operacionais e codigos de erro nos metadados.
- Auditoria somente leitura confirmou as oito fontes no Supabase. Nos 7 dias anteriores havia 2 cadastros, 3 acessos de produto, 3 diagnosticos, 8 e-mails, 3 webhooks e 28 acoes administrativas.

### Melhorias de carregamento aplicadas
- Criado cache de perfil em memoria no browser, com TTL de 30 segundos e deduplicacao de promessas concorrentes.
- Na home, `HomeHubPage`, `AppHeader` e `BottomNav` deixaram de disparar tres chamadas simultaneas para `/api/profile/me`; agora compartilham uma unica requisicao.
- O cache e limpo no logout para impedir reaproveitamento entre sessoes.
- O modal Jackson IA passou a usar importacao dinamica e so baixa seu codigo quando o usuario abre a IA.
- O tier do header reutiliza o perfil ja carregado e nao chama mais `/api/user/tier` nessa tela.
- Em `/financas`, perfil e mes financeiro agora carregam em paralelo. A verificacao de sessao MAVF e a sugestao do mes anterior sairam do caminho critico e rodam em segundo plano.
- Os cards e menus continuam usando `next/link`, preservando o prefetch automatico de rotas visiveis do Next.js.

### Resultado e validacao
- First Load JS de `/app` caiu de aproximadamente 138 kB para 135 kB no build comparavel.
- A nova `/admin/atividade` ficou em 109 kB de First Load JS, isolada do painel legado de 175 kB.
- `npm run lint` passou.
- `npm test` passou com 20 testes em 7 arquivos, incluindo deduplicacao do perfil e regras da fila operacional.
- `npm run build` passou e gerou 108 rotas/paginas.
- A migracao de observabilidade foi executada com sucesso e validada com 5 indices e 2 policies RLS.

### Gargalos remanescentes priorizados
- `/financas` ainda tem cerca de 212 kB de First Load JS e um componente monolitico com mais de 4 mil linhas; proxima prioridade e separar editor, resumo, modais e estilos em chunks/componentes.
- O painel `/admin` legado ainda tem cerca de 175 kB e usa renderizacao imperativa; novas ferramentas devem continuar em rotas separadas, como foi feito com `/admin/atividade`.
- Muitas telas ainda carregam dados somente depois da hidratacao com `cache: no-store`; a proxima rodada deve mover dados iniciais para Server Components ou endpoints bootstrap e adotar cache com revalidacao para catalogos estaveis.
- Middleware e algumas APIs repetem validacao de sessao/perfil; otimizar isso exige auditoria rota a rota para preservar autorizacao e RLS.
- As tres fontes Google globais ainda usam stylesheet externo bloqueante; avaliar migracao para `next/font` auto-hospedado em uma rodada dedicada.

## Resumo atual
- Hardening de seguranca fecha autoelevacao de perfil e acesso publico a `award_coins`, adiciona rate limit no signup, assinatura Resend, upload SHAMAR validado e headers HTTP.
- `scripts/migrate-security-hardening-predeploy.sql` ja foi aplicado no Supabase; o SQL pos-deploy deve aguardar a publicacao deste codigo.
- A configuracao atual de `SUPABASE_SERVICE_ROLE_KEY` nao tem formato de service role e agora e rejeitada; corrigir no Vercel antes do deploy.
- Portal publico em `/portal` lista o catalogo real de programas sem exigir login e sem expor URLs de aulas.
- O portal usa o design system isolado PageBill Dark Neon e preserva blog interno, progresso de leitura, comentarios e thumbnails do admin.
- Cadastros comuns agora passam pela API `/api/auth/signup` e ativam imediatamente apenas perfis do tier `DESPERTAR`.
- `/financas` exige sessao ativa e tier `MOVIMENTO`, `ACELERACAO` ou `AUTOGOVERNO`; a excecao e a turma `diagnostico`, que recebe acesso a planilha mesmo no tier `DESPERTAR`.
- A tela `/upgrade` usa o header/menu do app e direciona o usuario ao atendimento do Workshop.
- Tela `/admin/conteudo` agora abre o formulario completo de programa ao clicar em `Editar`, em vez de usar `window.prompt` apenas para titulo.
- Tela `/financas` agora sugere trazer os valores previstos do mes anterior quando o mes atual esta vazio, sem poluir a interface.
- Tela `/financas` agora permite editar o nome/texto de linhas ja inseridas pelo proprio editor da linha, sem excluir e cadastrar novamente.
- Resumo financeiro da home (`/app`) ganhou botao de olhinho para ocultar/mostrar valores, com preferencia salva localmente.
- SHAMAR agora e uma experiencia unica de poupanca, com metas, progresso, aportes e historico; formatos coletivos e convites foram descontinuados na interface.
- A comunidade interna foi descontinuada e todos os acessos apontam para o grupo oficial do WhatsApp.
- Links diretos para `/conteudo/[id]/[aulaId]` agora caem na autenticacao quando nao ha sessao e retornam ao destino original apos login via `?next=...`.
- O foco mais recente foi a correcao do webhook Kiwify/Diagnostico, acessos da turma `diagnostico`, relatorios administrativos e simplificacao do SHAMAR.
- Base funcional mais recente publicada: `f15433f`.
- `npm run build` passou na validacao final e gerou 110 rotas/paginas.
- `backup.dump` segue fora do versionamento e agora esta explicitamente ignorado pelo Git.

## Atualizacao 2026-07-14 — Design system PageBill Dark Neon no Portal

### Entrega visual
- `/portal` ganhou layout isolado com fundo `#060c0a`, gradientes neon `#3aff5f`/`#73ff00`, halos no hero, divisorias luminosas e CTAs com glow.
- Tipografia do portal usa Inter, Montserrat 900, IBM Plex Mono e Manrope sem alterar `styles/theme.css` nem o tema da area logada.
- Foram adicionados `PortalTopBar`, `PortalDivider` e um layout proprio em `app/portal/layout.jsx`.
- Header, hero, artigos, programas, CTA final, detalhe do blog e leitor interno foram adaptados ao mesmo sistema visual.
- Cards pagos recebem grayscale somente na thumbnail; badges e CTAs continuam legiveis no tema escuro.
- Grid responsivo: tres colunas no desktop, duas no tablet e uma no celular.

### Fluxos preservados e ampliados
- A home continua mostrando somente os cards dos artigos, sem restaurar o antigo card grande do blog.
- O clique em artigo abre `/portal/[id]/artigos/[articleId]` e mantem a fonte externa incorporada no ambiente ZeroApp.
- O leitor preserva anterior/proxima, marcar como lida/nao lida, moedas e comentarios/respostas da area educacional para usuarios autenticados.
- Visitantes podem ler sem conta e recebem CTA de login apenas para progresso e comentarios.
- Cards de artigos usam `member_area_content.thumbnail_url`; cards de programas usam `content_programs.thumbnail_url`.
- URLs comuns e Google Drive sao suportadas pelo proxy interno de imagens.
- Catalogo e artigos do portal ficaram sem cache de aplicacao/CDN para refletir thumbnails e edicoes do admin imediatamente.

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 98 paginas.
- Sem cookie, `/portal`, `/api/portal/programs`, a listagem do blog e o leitor interno responderam `200`.
- A API retornou 6 programas e 1 artigo sem expor URLs de aulas dos demais programas.
- O HTML renderizado confirmou fontes do portal, headline em duas linhas, thumbnails via proxy e iframe do artigo.
- O navegador integrado `iab` nao estava disponivel; a verificacao foi feita por build, HTML renderizado e probes HTTP locais.

### Arquivos principais
- `app/portal/layout.jsx`
- `app/portal/page.jsx`
- `app/portal/[id]/page.jsx`
- `app/portal/[id]/artigos/[articleId]/page.jsx`
- `components/portal/portal.module.css`
- `components/portal/PortalTopBar.jsx`
- `components/portal/PortalDivider.jsx`
- `components/portal/BlogArticleExperience.jsx`
- `components/portal/PortalProgramCard.jsx`
- `src/modules/content/application/public-catalog-service.js`

## Atualizacao 2026-07-14 — Hardening do checklist de seguranca

### Banco e autorizacao
- Auditoria ao vivo confirmou RLS ativo em 24 tabelas sensiveis e os indices pedidos.
- Foi encontrado e corrigido um drift critico: `award_coins` estava concedido a `anon` e `authenticated`.
- Foi encontrado e corrigido outro risco critico: `profiles_update_self` permitia tentativa de update em todas as colunas do perfil.
- A migracao pre-deploy aplicada:
  - restringe `award_coins` a `service_role` e valida role, usuario, amount, action, descricao e metadata;
  - protege campos de privilegio do perfil por trigger;
  - remove grants perigosos de TRUNCATE/TRIGGER/REFERENCES;
  - cria contador persistente do signup e deduplicacao de webhooks;
  - reafirma RLS, indices e bucket privado.
- Probe anonimo apos a migracao recebeu `401` em `award_coins`; o catalogo anonimo continuou em `200` com 6 programas.

### Aplicacao
- Signup ganhou limite de 5 tentativas por hora/IP, armazenando apenas HMAC SHA-256 do IP.
- Service client agora rejeita publishable/anon key no lugar de service role.
- Webhook Resend valida criptograficamente o corpo bruto com o SDK e evita replay por `svix-id`.
- Upload de comprovante passou a usar UUID, staging `/pending/`, 10 MB, JPEG/PNG/WebP e magic bytes; so depois move para `/proofs/`.
- `/api/shamar/contributions` aceita apenas paths finalizados e pertencentes ao usuario.
- Feed nao retorna metadata bruta e TRIBO nao retorna e-mails de participantes/convites.
- Admin financeiro usa service role apos autenticacao e grava leitura em `admin_action_logs`.
- Reset de senha nao aceita token bruto em query string.
- Logout limpa storage local/session do ZeroApp e a resposta nao pode ser cacheada.
- Cron usa comparacao timing-safe de `Bearer CRON_SECRET`.
- Headers de seguranca foram adicionados em `vercel.json` e `next.config.mjs`.

### Operacao e arquivos
- Procedimentos: `docs/security-operations.md`.
- Status item a item: `docs/security-checklist-status.md`.
- SQL ja aplicado: `scripts/migrate-security-hardening-predeploy.sql`.
- SQL coordenado com deploy: `scripts/migrate-security-hardening-postdeploy.sql`.
- Variaveis novas em `.env.example`: `SIGNUP_RATE_LIMIT_SECRET` e `RESEND_WEBHOOK_SECRET`.
- `CRON_SECRET`, `SIGNUP_RATE_LIMIT_SECRET` e `RESEND_WEBHOOK_SECRET` foram configurados localmente e no Vercel pelo responsavel.

### Pendencias obrigatorias antes do deploy
- Configurar no Vercel uma `SUPABASE_SERVICE_ROLE_KEY` real; a configuracao local auditada nao e service role.
- Publicar o codigo e aplicar imediatamente o SQL pos-deploy para restringir upload e leitura financeira admin.
- Executar smoke tests autenticados de signup, upload e painel financeiro.

### Validacao desta rodada
- `git diff --check` passou sem erros.
- `vercel.json` foi validado como JSON.
- `npm run build` passou com Next.js 15.5.15 e gerou 98 paginas.
- Probes locais sem autenticacao confirmaram `401` nas rotas de cron, admin e upload; assinatura Resend falsa tambem recebeu `401`.
- Probes no Supabase apos a migracao confirmaram `award_coins` negado ao anonimo, catalogo publico funcional e grants/trigger de perfil endurecidos.

## Atualizacao 2026-07-14 — Blog publico no Portal

### Entrega
- O destaque `BLOG: FINANÇAS DO ZERO` em `/portal` agora mostra cards dos tres primeiros artigos publicados.
- O detalhe `/portal/91954b55-d841-4702-a752-e4483d4bea6d` virou a pagina publica do blog e lista os artigos sem exigir autenticacao.
- Cada card abre um leitor interno no ZeroApp; a URL original permanece disponivel por um link secundario com `noopener noreferrer`.
- A grade e responsiva: tres colunas no desktop, duas no tablet e uma no celular.
- Hoje existe um artigo publicado (`88% Endividados no Brasil`); os dois proximos cards entram automaticamente quando novos conteudos forem cadastrados.

### Seguranca e dados
- Criada e aplicada a RPC `get_public_blog_articles(uuid)` no Supabase.
- A RPC so retorna conteudos do programa com titulo exato `BLOG: FINANÇAS DO ZERO`, programa/aula publicados e visiveis, tier `LIVRE`, sem turma exclusiva e com data ja disponivel.
- Nenhum conteudo ou URL dos demais programas foi liberado.
- URLs recebidas pelo frontend sao aceitas apenas com protocolo HTTP/HTTPS.

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 98 paginas.
- Sem cookie, `/portal`, o detalhe do blog e `/api/portal/programs` responderam `200`.
- A API retornou um artigo e nao expos URLs de aulas dos demais programas.
- O navegador integrado estava indisponivel; a validacao visual foi substituida por HTML renderizado responsivo e probes HTTP locais.

### Arquivos principais
- `components/portal/BlogArticleCard.jsx`
- `components/portal/BlogHighlight.jsx`
- `app/portal/page.jsx`
- `app/portal/[id]/page.jsx`
- `src/modules/content/application/public-catalog-service.js`
- `scripts/migrate-portal-public-blog.sql`

## Atualizacao 2026-07-14 — Portal publico e acesso DESPERTAR

### Entrega
- Criado o portal publico mobile-first em `/portal`, com:
  - header publico e identidade Financas do Zero;
  - hero com CTAs de login e cadastro;
  - destaque automatico para o programa cujo titulo contem `blog`;
  - grid de programas gratuitos e pagos;
  - CTA final para cadastro e planos;
  - SEO e Open Graph basicos.
- Criado o detalhe publico `/portal/[id]`, que mostra apenas metadados e leva ao cadastro para consumir o conteudo.
- Criada `GET /api/portal/programs` sem autenticacao:
  - consulta a RPC `get_content_program_catalog` no servidor;
  - consulta os metadados sem cache para refletir edicoes e thumbnails do admin imediatamente;
  - devolve somente id, titulo, descricao, capa, tier/turma, contagens e flags publicas;
  - nao devolve URLs, sessoes ou dados de progresso.
- O acesso ao catalogo usa client anonimo sem sessao; a RPC nao recebe parametros e a resposta permanece estritamente sanitizada.

### Signup DESPERTAR
- Criada `POST /api/auth/signup` para substituir o signup direto do browser.
- A rota cria o usuario via Supabase Auth e ativa o perfil somente quando o tier persistido e `DESPERTAR`.
- Tiers superiores continuam fora desse fluxo e preservam a aprovacao/manual ou liberacao comercial existente.
- Quando o Supabase devolve sessao no cadastro, o usuario entra direto em `/app` (ou no `next` seguro); quando exige confirmacao de e-mail, a interface informa que o acesso ja esta liberado e pede a confirmacao.
- A tela de autenticacao passou a aceitar `?tab=login` e `?tab=signup`, usados pelos CTAs do portal.

### Paywall de financas e upgrade
- `middleware.js` passou a proteger a pagina `/financas` sem incluir `/api/finance/*` no bloqueio por tier.
- Sem sessao, `/financas` continua redirecionando para `/?next=/financas`.
- Com perfil ativo `DESPERTAR`, `/financas` redireciona para `/upgrade`.
- Tiers `MOVIMENTO`, `ACELERACAO`, `AUTOGOVERNO` e admins mantem acesso.
- `/upgrade` nao foi adicionada a lista protegida do middleware; a propria Server Component exige usuario logado e redireciona visitantes para login.
- A tela usa `AppHeader` e `BottomNav`, lista os beneficios do Workshop e oferece CTA por WhatsApp.

### Arquivos principais
- `app/api/auth/signup/route.js`
- `app/api/portal/programs/route.js`
- `app/portal/page.jsx`
- `app/portal/[id]/page.jsx`
- `app/upgrade/page.jsx`
- `components/portal/*`
- `src/modules/content/application/public-catalog-service.js`
- `src/modules/auth/presentation/login-page.jsx`
- `middleware.js`

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e gerou `/portal`, `/portal/[id]`, `/upgrade`, `/api/portal/programs` e `/api/auth/signup`.
- Consulta somente leitura a RPC real confirmou 6 programas, incluindo `BLOG: FINANÇAS DO ZERO`.
- Testes locais sem cookie:
  - `GET /portal` respondeu `200` e continha hero, blog e programas reais;
  - `GET /api/portal/programs` respondeu `200`, com 6 programas e sem URLs de aula;
  - `GET /portal/{blogId}` respondeu `200`;
  - `GET /financas` respondeu `307` para `/?next=%2Ffinancas`;
  - `GET /upgrade` respondeu `307` para `/?next=/upgrade`.
- O navegador integrado nao estava disponivel nesta sessao; a verificacao visual automatizada foi substituida por validacao do HTML renderizado e respostas HTTP.

### Pontos para smoke test em deploy
- Criar uma conta nova e confirmar `profiles.status='active'`, `tier='DESPERTAR'` e entrada direta quando a confirmacao de e-mail estiver desabilitada.
- Validar com sessoes reais os redirects de `/financas` para DESPERTAR e o acesso para MOVIMENTO+.
- Conferir o CTA do Workshop com `NEXT_PUBLIC_WHATSAPP_NUMBER` no ambiente Vercel.

## Atualizacao 2026-06-29 — Edicao completa de programa em `/admin/conteudo`

### Problema observado
- Na rota principal `/admin/conteudo`, o botao `Editar` do card de programa ainda abria `window.prompt('Novo nome do programa')`.
- Isso permitia alterar apenas o titulo e deixava inacessiveis campos importantes do programa nessa tela:
  - descricao;
  - capa;
  - tier;
  - turma exclusiva;
  - visibilidade;
  - publicacao;
  - ordem.
- A tela irma `/admin/conteudo/programas` ja usava `ProgramAdminForm` em modal, mas esse fluxo nao tinha sido replicado na visao estrutural principal.

### Correcao
- `app/admin/conteudo/page.jsx` passou a importar `ProgramAdminForm`.
- A pagina ganhou estado `editingProgram` e renderiza um modal embutido quando o admin clica em `Editar`.
- O formulario usa `mode="edit"` e `variant="embedded"`, reaproveitando o fluxo existente de `PATCH /api/admin/programs/[id]`.
- Ao salvar, a pagina chama `refreshAll()`, fecha o modal e exibe o feedback `Programa atualizado.`.
- O `window.prompt` de edicao de programa foi removido dessa rota. Prompts de criacao/edicao de sessao continuam fora do escopo desta correcao.

### Arquivos alterados
- `app/admin/conteudo/page.jsx`
- `CLAUDE_HANDOFF.md`

### Validacao
- `npm run build` passou.
- `npm run lint` nao validou porque `next lint` abriu o prompt interativo de configuracao do ESLint.
- `npm run dev` iniciou localmente em `http://localhost:3000` apos aprovacao para bind fora do sandbox.

## Atualizacao 2026-06-19 — Financas traz previstos do mes anterior

### Problema observado
- Ao trocar para um novo mes, os valores previstos ficavam zerados.
- O usuario precisava digitar tudo novamente mesmo quando a estrutura e os valores planejados eram iguais ou parecidos com o mes anterior.
- A solucao precisava ajudar sem poluir a tela com muita informacao.

### Correcao
- A tela `/financas` agora verifica, ao carregar um mes, se:
  - o mes atual ainda nao tem valores previstos/realizados;
  - o mes anterior possui algum valor previsto.
- Quando as duas condicoes sao verdadeiras, aparece uma faixa compacta e contextual com `Trazer previstos`.
- Ao aplicar, o app copia o planejamento do mes anterior para o mes atual:
  - preserva nomes, categorias, subcategorias e valores previstos;
  - zera `valor_realizado`;
  - marca todos os itens como pendentes.
- Se o usuario comecar a preencher manualmente, a sugestao some.
- Se o usuario fechar a sugestao no `x`, ela nao aparece novamente naquele mes/navegador.

### Arquivos alterados
- `src/modules/finance/presentation/finance-app-page.jsx`
- `CLAUDE_HANDOFF.md`

### Validacao
- `git diff --check` passou.
- `npm run build` passou.
- Tentativa de validacao visual pelo Browser integrado nao foi possivel porque o `iab` nao estava disponivel nesta sessao.

## Atualizacao 2026-06-19 — Financas com edicao de linhas e privacidade de valores

### Problema observado
- Na tela `/financas`, o usuario nao conseguia alterar o texto/nome de uma linha ja cadastrada.
- Para corrigir um nome, precisava excluir a linha e lancar novamente.
- Na tela principal de resumo financeiro, os valores ficavam sempre expostos; faltava o comportamento de ocultar valores como em app de banco.

### Correcao
- O editor de linha da tela `/financas` ganhou campo `Nome da linha`.
- Linhas simples e subcategorias agora abrem o editor ao tocar/clicar no nome ou no botao de lapis.
- Ao salvar, o nome e validado como obrigatorio e gravado junto com os valores previsto/realizado.
- O card de resumo financeiro da home ganhou botao de olhinho (`Eye`/`EyeOff`) para alternar entre valores visiveis e mascarados.
- A preferencia de ocultar valores fica salva em `localStorage` com a chave `zeroapp:finance-summary-hidden`.

### Arquivos alterados
- `src/modules/finance/presentation/finance-app-page.jsx`
- `components/finance/FinanceSummaryCard.jsx`
- `CLAUDE_HANDOFF.md`

### Validacao
- `git diff --check` passou.
- `npm run build` passou.
- Tentativa de validacao visual pelo Browser integrado nao foi possivel porque o `iab` nao estava disponivel nesta sessao.

## Atualizacao 2026-06-19 — Navegacao e confirmacao fixa no SHAMAR/TRIBO mobile

### Problema observado
- Na tela mobile da TRIBO/aporte, o usuario ficava sem menu superior e inferior visiveis.
- A tela nao deixava claro como voltar para a pagina anterior.
- O tabuleiro completo ocupava a tela inteira e empurrava o botao `Confirmar Aporte` para fora da area visivel, estourando a experiencia mobile.

### Correcao
- `ShamarShell` passou a renderizar o `AppHeader` em todas as telas SHAMAR e reforcou o menu inferior fixo.
- `ShamarShell` ganhou a opcao `hideFab` para telas com acao fixa, evitando conflito visual com a confirmacao.
- A tela `/shamar/aporte/novo`:
  - marca a aba `TRIBO` quando aberta com `?mode=tribo`;
  - limita o tabuleiro a uma area rolavel propria no mobile;
  - fixa a barra de confirmacao acima do menu inferior, com status do valor selecionado.
- A tela `/shamar/tribo` ganhou link de voltar para `/shamar` no cabecalho.
- A tela `/shamar/tabuleiro?mode=tribo` tambem marca a aba `TRIBO` no menu inferior.

### Arquivos alterados
- `components/shamar/ShamarUI.jsx`
- `app/shamar/aporte/novo/page.jsx`
- `app/shamar/tribo/page.jsx`
- `app/shamar/tabuleiro/page.jsx`

### Validacao
- `git diff --check` passou.
- `npm run build` passou.
- Tentativa de validacao visual pelo Browser integrado nao foi possivel porque o `iab` nao estava disponivel nesta sessao.

## Atualizacao 2026-06-19 — Link direto de aula exige autenticacao e volta ao destino

### Problema observado
- Ao compartilhar um link direto como `/conteudo/{programId}/{aulaId}`, usuarios sem sessao viam a tela de aula tentando carregar e exibindo:
  - `Nao foi possivel carregar este programa agora.`
- A API de conteudo ja exigia autenticacao, mas as paginas `/conteudo` nao estavam marcadas como protegidas no middleware.

### Correcao
- `middleware.js` passou a tratar `/conteudo` como area protegida.
- Sem sessao, o middleware redireciona para `/?next=/conteudo/...`, preservando o link original.
- Quando um usuario ativo acessa a raiz com `?next=...`, o middleware agora respeita esse destino seguro antes do fallback para `/app` ou `/admin`.
- A tela de login ja respeitava `next`, entao apos autenticar o usuario volta para a aula compartilhada.

### Arquivos alterados
- `middleware.js`

### Validacao
- `npm run build` passou.
- Teste local sem cookies:
  - `GET /conteudo/d87d9ab6-0f39-4e0a-9378-9322d2f99f94/0e6aa8a9-693b-4bb7-86d2-5278359b3906` respondeu `307` para `/?next=/conteudo/...`.
  - `GET /?next=/conteudo/...` respondeu `200` carregando a autenticacao.
- `npm run lint` nao validou porque `next lint` abriu o prompt interativo de configuracao do ESLint.

## Atualizacao 2026-06-17 — Edicao completa no gerenciador de programas

### Problema observado
- Em `/admin/conteudo/programas`, o botao `Editar` apenas abria um prompt para trocar o titulo.
- Isso impedia editar campos importantes do programa pela tela de gestao:
  - status/publicacao;
  - imagem/capa;
  - tier de acesso;
  - turma exclusiva;
  - visibilidade;
  - ordem;
  - descricao.

### Correcao
- `ProgramAdminForm` agora tambem funciona em modo edicao, carregando dados do programa existente e enviando `PATCH /api/admin/programs/[id]`.
- A tela `/admin/conteudo/programas` abre um painel de edicao completo ao clicar em `Editar`.
- Apos salvar, a lista recarrega e exibe feedback `Programa atualizado.`.
- O fluxo de criacao em `/admin/conteudo/programas/novo` foi preservado usando o mesmo formulario em modo criacao.

### Arquivos alterados
- `components/admin/ProgramAdminForm.jsx`
- `app/admin/conteudo/programas/page.jsx`

### Validacao
- `git diff --check` passou.
- `npm run build` passou.

## Atualizacao 2026-06-17 — Encerramento SHAMAR idempotente e liberacao de nova jornada

### Problema observado
- Ao encerrar uma temporada, a tela podia ficar presa no formulario exibindo:
  - `temporada_nao_ativa`
- Isso acontecia quando a temporada ja tinha sido encerrada/alterada e a tela tentava finalizar novamente.

### Correcao
- `POST /api/shamar/seasons/[id]/complete` ficou idempotente:
  - se a temporada ja nao esta ativa, responde `already_closed: true` em vez de erro tecnico.
  - usa `getShamarWriterSupabase(context.supabase)` para funcionar com ou sem service role real.
  - cancela convites pendentes criados pelo usuario naquela config ao encerrar.
- `/shamar/encerramento`:
  - ao concluir ou detectar temporada ja encerrada, sai da tela de encerramento.
  - redireciona para a modalidade correta:
    - Individual: `/shamar/individual`
    - Dupla: `/shamar/dupla`
    - Tribo: `/shamar/tribo`
  - a modalidade recarrega sem temporada ativa e libera o botao de criar novo SHAMAR.
- Telas de Individual, Dupla e Tribo mostram aviso amigavel quando voltam do encerramento:
  - temporada encerrada;
  - nova criacao liberada.

### Arquivos alterados
- `app/api/shamar/seasons/[id]/complete/route.js`
- `app/shamar/encerramento/page.jsx`
- `components/shamar/ShamarDashboard.jsx`
- `app/shamar/nos/page.jsx`
- `app/shamar/tribo/page.jsx`

### Validacao
- `git diff --check` passou.
- `npm run build` passou.

## Atualizacao 2026-06-17 — Convites pendentes/participantes da TRIBO nao apareciam

### Problema observado
- Criador enviava convites por email na tela `Gerenciar TRIBO`, mas a interface mostrava:
  - `Nenhum participante ativo.`
  - `Nenhum convite pendente.`

### Causa
- Os convites existiam no banco. A TRIBO `SHAMAR Tribo · Turma Maio 2026` tinha:
  - 1 temporada ativa;
  - 3 convites pendentes.
- A rota `GET /api/shamar/tribo` usava `getServiceSupabase()` diretamente para montar participantes, ranking e convites.
- No ambiente atual, `SUPABASE_SERVICE_ROLE_KEY` esta com chave publishable, entao esse client nao tem service role real e lia como anonimo, retornando listas vazias sob RLS.
- Alem disso, `profiles` so permitia leitura do proprio perfil ou admin; isso poderia impedir nome/email basico de participantes.

### Correcao
- `app/api/shamar/tribo/route.js` passou a usar `getShamarWriterSupabase(context.supabase)` na leitura agregada:
  - usa service role apenas se a chave for realmente valida;
  - caso contrario usa a sessao autenticada e as policies RLS corrigidas.
- Novo SQL aplicado:
  - `scripts/migrate-shamar-shared-profile-rls.sql`
- Criada funcao/policy:
  - `shamar_can_read_profile(uuid)`
  - `profiles_shamar_shared_select`
- A policy permite ler perfil basico apenas de participantes da mesma jornada SHAMAR, quando o usuario e criador ou participante daquela config.

### Validacao
- `pg_policies` confirmou `profiles_shamar_shared_select`.
- Smoke test como criador `sza.treinamentos@gmail.com` confirmou visibilidade de:
  - 1 participante ativo;
  - 3 convites pendentes;
  - 1 profile de participante.
- `npm run build` passou.

## Atualizacao 2026-06-17 — Correcao de recursao em policies SHAMAR

### Problema observado
- Ao abrir SHAMAR, a tela mostrava:
  - `infinite recursion detected in policy for relation "shamar_seasons"`

### Causa
- A migracao self-service criou policies que formavam ciclo:
  - `shamar_seasons` consultava `shamar_tribo_configs`
  - `shamar_tribo_configs` consultava `shamar_seasons`
- Isso fazia o Postgres entrar em recursao durante SELECT em `shamar_seasons`.

### Correcao aplicada no Supabase
- Novo script aplicado:
  - `scripts/migrate-shamar-rls-recursion-fix.sql`
- Foram criadas funcoes `SECURITY DEFINER` para quebrar a recursao:
  - `shamar_is_config_creator(uuid)`
  - `shamar_is_config_participant(uuid)`
  - `shamar_has_pending_invite(uuid)`
  - `shamar_can_join_self_service_config(uuid)`
- Policies recriadas para usar essas funcoes em vez de subqueries circulares.

### Validacao
- `pg_policies` conferido: as policies novas apontam para funcoes e nao para subqueries circulares diretas.
- Smoke test como role `authenticated`:
  - SELECT em `shamar_seasons` nao dispara mais recursao.
  - Criacao self-service transacional com INSERT separado em config, board, season e index passou com `ROLLBACK`.
- `scripts/migrate-shamar-self-service-rls.sql` tambem foi ajustado para nao reintroduzir a recursao se rodado novamente.

## Atualizacao 2026-06-17 — Correcao RLS na criacao self-service SHAMAR

### Problema observado
- Usuarios tentando criar SHAMAR Individual em `/shamar/criar` viam:
  - `Sem permissao para acessar dados SHAMAR. Verifique autenticacao e policies RLS.`

### Causa
- A criacao self-service insere:
  - `shamar_tribo_configs`
  - `shamar_board_squares`
  - `shamar_seasons`
  - registro inicial em `shamar_index_history`
- Quando `SUPABASE_SERVICE_ROLE_KEY` nao e uma service role valida, a API usa o client autenticado.
- As policies antigas nao permitiam que usuario comum criasse a propria config/tabuleiro, nem que participante por convite lesse config self-service fora da regra de turma.

### Correcao aplicada no Supabase
- Novo script aplicado com sucesso:
  - `scripts/migrate-shamar-self-service-rls.sql`
- Policies criadas:
  - `shamar_config_self_service_insert`
  - `shamar_config_self_service_select`
  - `shamar_board_self_service_insert`
  - `shamar_board_self_service_select`
  - `shamar_seasons_self_service_insert`
  - `shamar_idx_self_insert`
  - `shamar_idx_self_update`
- Validacao feita via `pg_policies`: as 7 policies apareceram nas tabelas esperadas.

### Observacao
- A correcao no banco tem efeito imediato; nao depende de redeploy.
- Ainda e recomendavel configurar uma service role real no ambiente do Vercel para rotas administrativas e rotinas internas.

## Atualizacao 2026-06-17 — Gestao de participantes da TRIBO

### Objetivo
Permitir que o criador responsavel pela TRIBO gerencie a propria jornada coletiva e que o administrador tenha a mesma gestao na tela de edicao da jornada SHAMAR.

### O que foi implementado
1. API de gestao da TRIBO
- `app/api/shamar/tribo/route.js` agora aceita:
  - `POST` com `action=invite` para adicionar novos convites por email.
  - `PATCH` para editar o nome/turma da TRIBO.
  - `DELETE` com `action=remove_participant` para remover participante ativo preservando historico (`status='abandoned'`).
  - `DELETE` com `action=cancel_invite` para cancelar convite pendente.
  - `DELETE` com `action=close_tribe` para encerrar a TRIBO, abandonar temporadas ativas e cancelar convites pendentes.
- O criador (`shamar_tribo_configs.created_by`) e admins podem gerenciar.
- Remocao do criador como participante individual fica bloqueada; para isso existe encerramento da TRIBO.
- Convites novos continuam usando o template elegante de convite SHAMAR e registram `accept_url`/status de envio.

2. Tela do criador em `/shamar/tribo`
- Card `Gerenciar TRIBO` aparece apenas para quem pode gerenciar.
- Acoes disponiveis:
  - editar nome da TRIBO;
  - adicionar participantes por email;
  - remover participantes nao criadores;
  - reenviar email de convite;
  - copiar link direto de aceite;
  - cancelar convite pendente;
  - encerrar TRIBO.
- Ao encerrar, a tela redireciona para `/shamar` para evitar manter a pessoa em uma jornada finalizada.

3. Admin em `/admin/shamar`
- A listagem de jornadas agora enriquece jornadas `tribo` com:
  - participantes ativos da config;
  - convites pendentes da config.
- Dentro da edicao de uma jornada TRIBO, o admin pode:
  - adicionar participantes por email;
  - remover participantes nao criadores;
  - reenviar convite;
  - copiar link direto;
  - cancelar convite pendente.

4. Migração RLS
- Novo script: `scripts/migrate-shamar-tribo-management-rls.sql`.
- Policies adicionadas para o criador conseguir:
  - ler/editar a propria `shamar_tribo_configs`;
  - ler/inserir/atualizar `shamar_invites` da propria TRIBO;
  - ler/atualizar `shamar_seasons` vinculadas a propria TRIBO.
- Executar este script no Supabase SQL Editor se a API estiver usando client autenticado sem service role valida.

### Arquivos alterados
- `app/api/shamar/tribo/route.js`
- `app/shamar/tribo/page.jsx`
- `app/api/admin/shamar/journeys/route.js`
- `app/admin/shamar/page.jsx`
- `scripts/migrate-shamar-tribo-management-rls.sql`
- `CLAUDE_HANDOFF.md`

### Validacao
- `git diff --check` passou.
- `npm run build` passou.
- Tentativa de browser interno nao foi possivel porque `iab` estava indisponivel.
- Dev server subiu em `3001` com permissao, mas o ambiente nao conseguiu conectar via loopback; a validacao objetiva ficou pela build de producao.

## Historico anterior — Home Hub + Navegacao v2 + Perfil Dedicado

## Objetivo da rodada
Finalizar a Fase 2 de navegação e corrigir a experiência de perfil, separando `/perfil` da tela de finanças, com gestão real de conta (senha e e-mail) sem quebrar fluxos existentes.

## O que foi implementado

1. Navegação principal (bottom nav)
- Padrão final aplicado:
  - `🏠 Início` -> `/app`
  - `🌱 Minha Jornada` -> `/mavf`
  - `🏆 Conquistas` -> `/jornada`
- A tab `Você` foi removida do menu inferior.
- Mantido destaque ativo e acessibilidade da navegação.

2. Acesso ao perfil
- O perfil agora é acessado pelo avatar (inicial do usuário) no canto superior direito do header.
- Clique no avatar abre `/perfil`.

3. Página `/perfil` dedicada (não renderiza mais finanças)
- Reescrita da página para UI própria, com:
  - card de informações do usuário (nome, e-mail, telefone, tier, status, data de criação)
  - formulário de alteração de e-mail
  - formulário de alteração de senha
- Mantidos no perfil:
  - `AppHeader`
  - `BottomNav`
  - `FAB` + `JacksonAIModal`

4. Alteração de senha
- Fluxo usa endpoint existente:
  - `POST /api/auth/update-password`
- Validações no front:
  - mínimo de 6 caracteres
  - confirmação obrigatória igual à senha

5. Alteração de e-mail com regra de vínculo no banco
- Criado endpoint novo:
  - `GET /api/profile/email` -> consulta elegibilidade
  - `POST /api/profile/email` -> solicita troca de e-mail
- Regra implementada:
  - só permite alteração se o usuário não tiver vínculos em tabelas de negócio (financeiro, coins, mavf, comunidade, desafios)
- Se houver vínculo:
  - bloqueia alteração
  - retorna lista de vínculos encontrados para exibir no perfil
- Se permitido:
  - chama `supabase.auth.updateUser({ email })`
  - fluxo segue confirmação por e-mail (comportamento padrão do Supabase)

6. Home Hub e demais ajustes já consolidados
- Cards da Home: `Finanças`, `Educação (📚)`, `Comunidade`, `Conquistas`.
- `/mavf` com título visual `Minha Jornada 🌱`.
- `/jornada` com título visual `Conquistas 🏆`.
- FAB mantido nas telas internas.
- `/financas` permanece mostrando só dados financeiros (sem blocos de jornada/perfil no final).

## Arquivos alterados nesta rodada
- `app/perfil/page.jsx`
- `app/api/profile/email/route.js` (novo)
- `components/layout/AppHeader.jsx`
- `components/layout/BottomNav.jsx`
- `components/layout/BottomNavHub.jsx`

## Arquivos relevantes já alterados nas rodadas anteriores
- `app/app/page.js`
- `app/conteudo/page.jsx`
- `app/financas/page.js`
- `app/jornada/page.jsx`
- `app/mavf/page.jsx`
- `app/resumo/page.jsx`
- `app/turma/page.jsx`
- `src/modules/finance/presentation/finance-app-page.jsx`

## Validação
- Build validado com sucesso após as alterações:
  - `npm run build`
- Fluxo funcional validado pelo usuário.

## Decisões de produto aplicadas
- Perfil não fica mais no bottom nav.
- Bottom nav foca em navegação de uso diário (`Início`, `Minha Jornada`, `Conquistas`).
- Perfil vira área de conta/acesso, aberta pelo avatar no header.

## Observações para continuidade
- Se quiser endurecer a regra de alteração de e-mail, mover a lista de tabelas vinculadas para configuração centralizada.
- Opcional: adicionar auditoria de segurança para alterações de credenciais (log de evento interno).
- Evitar regressão nas APIs de `finance`, `coins`, `mavf` e autenticação.

---

## Atualização 2026-05-30 — Comunidade (privacidade + nomes)

### Objetivo da correção
- Corrigir exibição de nomes no feed da Comunidade (evitar fallback constante para `Mentorado`).
- Adicionar consentimento explícito de privacidade ao registrar:
  - ganho
  - gratidão
  - identidade
- Só publicar no feed quando o usuário autorizar no momento do registro.

### O que foi implementado

1. Nomes no feed com fallback robusto
- Ajustado enriquecimento do feed em `GET /api/community/feed`:
  - busca `profiles.id, full_name, email, tier`
  - resolve nome com prioridade:
    1) `full_name`
    2) prefixo do e-mail formatado
    3) `metadata.author_name` do evento
    4) fallback final `Mentorado`
- Tier do autor também passa a usar fallback por metadata quando necessário.

2. Snapshot de autor ao publicar evento
- `publishFeedEvent` agora salva no `metadata` do `feed_events`:
  - `author_name`
  - `author_tier`
- Isso reduz risco de cards sem nome quando perfil estiver incompleto/inconsistente.

3. Consentimento de compartilhamento (opt-in)
- Incluído checkbox nos 3 formulários:
  - `components/mavf/GanhoForm.jsx`
  - `components/mavf/GratidaoForm.jsx`
  - `components/mavf/IdentidadeForm.jsx`
- Campo enviado para API: `share_in_feed`.
- Padrão: **não compartilhar** (privacidade por padrão).

4. APIs MAVF respeitando consentimento
- Endpoints atualizados:
  - `POST /api/mavf/gains`
  - `POST /api/mavf/gratitude`
  - `POST /api/mavf/identity`
- Regra aplicada:
  - publica no feed apenas quando `share_in_feed = true`.
- Retorno da API inclui `shared_to_feed` para rastreabilidade.

5. Eventos de feed refinados
- Ganhos:
  - grande -> `gain_grande`
  - pequeno/médio -> `gain_registered`
- Gratidão:
  - streak 7/30 -> `gratitude_streak_7|30`
  - demais -> `gratitude_registered`
- Identidade:
  - `identity_registered` (somente com consentimento)

6. Labels visuais do feed
- `FeedEventCard` atualizado para reconhecer novos tipos:
  - `gain_registered`
  - `gratitude_registered`
  - `identity_registered`
  - `gratitude_streak_*` (prefix match)

### Arquivos alterados nesta correção
- `app/api/community/feed/route.js`
- `src/modules/community/application/feed-publisher.js`
- `app/api/mavf/gains/route.js`
- `app/api/mavf/gratitude/route.js`
- `app/api/mavf/identity/route.js`
- `hooks/useGains.js`
- `hooks/useGratitude.js`
- `hooks/useIdentity.js`
- `components/mavf/GanhoForm.jsx`
- `components/mavf/GratidaoForm.jsx`
- `components/mavf/IdentidadeForm.jsx`
- `components/community/FeedEventCard.jsx`

### Validação
- Build executado com sucesso após as mudanças:
  - `npm run build`

---

## Atualização 2026-05-30 — Feed da Comunidade (constraint SQL + validação em produção)

`CLAUDE-HANDOFF-MARKER: feed-event-type-constraint-updated-and-validated-2026-05-30`

### Problema observado
- Usuário registrava novo ganho com `share_in_feed=true`, mas o evento não aparecia no feed.

### Causa raiz
- O banco ainda estava com constraint legado em `public.feed_events.event_type`, sem aceitar:
  - `gain_registered`
  - `gratitude_registered`
- Isso gerava falha de insert para tipos novos.

### Mitigação aplicada em código (compatibilidade)
1. Fallback no publisher
- `src/modules/community/application/feed-publisher.js`
- Em erro de CHECK (`23514`) no `event_type`, tenta novamente com tipo legado compatível:
  - `gain_registered` -> `gain_grande`
  - `gratitude_registered` -> `gratitude_streak_7`
- Salva o tipo original em `metadata.event_type_original`.

2. Leitura do tipo original no feed
- `app/api/community/feed/route.js`
- Ao montar resposta do feed, prioriza:
  - `metadata.event_type_original`
  - fallback para `event.event_type`.

### Migração SQL executada no banco (Supabase)
- Constraint `feed_events_event_type_check` foi recriado com os tipos:
  - `month_complete`
  - `goal_reached`
  - `achievement_unlocked`
  - `gain_grande`
  - `gratitude_streak_7`
  - `gratitude_streak_30`
  - `tier_upgrade`
  - `identity_registered`
  - `workshop_redeemed`
  - `gain_registered`
  - `gratitude_registered`
  - `received_reaction`

### Validação da migração
1. Pós-migração confirmada
- `pg_get_constraintdef(...)` retornou lista nova completa no banco.

2. Smoke test transacional (sem persistir dados)
- Inserções testadas com `BEGIN ... ROLLBACK`:
  - `gain_registered`
  - `gratitude_registered`
  - `received_reaction`
- Todos aceitos sem erro de constraint.
- Verificação final: `0` linhas de teste persistidas.

### Commit relacionado
- `5213842` — `fix: compat feed event type for legacy db constraint` (push em `main`).

---

## Atualização 2026-06-08 — Últimas implementações para continuidade

### Estado atual do repo
- Branch atual: `main`.
- HEAD: `513deef` (`merge: feature swipe delete`), sincronizado com `origin/main`.
- Working tree sem diff rastreado no momento deste resumo.
- Existe `backup.dump` não rastreado; não foi alterado nesta rodada.

### 1. Comunidade por turma + stats via RPC
Commit principal:
- `e289c94` — `fix(community): garantir publicação por turma e stats atualizadas`

O que mudou:
- `publishFeedEvent` agora tenta usar `service role` para gravar `feed_events`, com fallback para o client Supabase da request.
- O publisher carrega snapshot do autor (`turma`, `full_name`, `email`, `tier`) e grava no evento:
  - `turma`
  - `metadata.event_type_original`
  - `metadata.author_name`
  - `metadata.author_tier`
- Isso corrige feed segmentado por turma e evita perda de autoria quando `profiles` estiver incompleto.
- `/api/community/stats` passou a usar a RPC segura `get_community_stats(p_turma)`, em vez de montar agregados diretamente na API.
- A página `/turma` agora explicita o contexto:
  - se o usuário tem turma, mostra eventos da turma;
  - se não tem turma, mostra contexto geral.
- Os formulários MAVF (`GanhoForm`, `GratidaoForm`, `IdentidadeForm`) mantêm opt-in explícito para compartilhar no feed.

Arquivos principais:
- `src/modules/community/application/feed-publisher.js`
- `app/api/community/stats/route.js`
- `app/turma/page.jsx`
- `scripts/migrate-ajuste5-community-stats-rpc.sql`
- `components/mavf/GanhoForm.jsx`
- `components/mavf/GratidaoForm.jsx`
- `components/mavf/IdentidadeForm.jsx`

Observação:
- A RPC `get_community_stats(text)` precisa estar aplicada no Supabase para `/api/community/stats` funcionar.

### 2. Área de membros / Educação por programas
Commits principais:
- `37cdcc9` — `feat: implement area de membros`
- `498efc3` — `merge: feature area de membros`

O que foi implementado:
- Nova estrutura de conteúdo por programas:
  - `content_programs`
  - `content_sessions`
  - `content_progress`
  - `content_comments`
  - `content_comment_replies`
- `member_area_content` foi expandida para funcionar como aula vinculada a sessão:
  - `session_id`
  - `visibility` (`visible`, `locked`, `hidden`)
- Fluxo público:
  - `/conteudo` lista programas disponíveis com progresso.
  - `/conteudo/[id]` mostra detalhe do programa, sessões expansíveis e aulas.
  - `/conteudo/[id]/[aulaId]` abre player da aula, navegação anterior/próxima, progresso e comentários.
- Regras de acesso:
  - filtra por publicação, visibilidade, tier, turma e disponibilidade por data.
  - quando a aula está bloqueada, a API remove a `url` e retorna `locked/locked_reason`.
- Progresso:
  - abrir aula faz `POST /api/content/[id]/progress` para marcar início.
  - concluir aula faz `POST /api/content/[id]/progress/complete`.
  - desmarcar conclusão usa `DELETE /api/content/[id]/progress/complete`.
  - primeira conclusão tenta conceder `15` ZeroCoins via RPC `award_coins`, action type `content_completed`.
- Comentários:
  - comentários e respostas por aula.
  - delete permitido para autor ou admin.
  - autores enriquecidos por `profiles`.
- Admin:
  - `/admin/conteudo/programas`
  - `/admin/conteudo/programas/novo`
  - CRUD de programas e sessões.
  - endpoint para vincular conteúdo existente a uma sessão.
- Migrações:
  - `scripts/migrate-area-membros.sql`
  - `scripts/migrate-area-membros-etapa-d-feed-events.sql`
- A Etapa D atualiza a constraint de `feed_events.event_type` para aceitar `content_completed`.

Arquivos principais:
- `app/conteudo/page.jsx`
- `app/conteudo/[id]/page.jsx`
- `app/conteudo/[id]/[aulaId]/page.jsx`
- `app/api/content/programs/route.js`
- `app/api/content/programs/[id]/route.js`
- `app/api/content/[id]/progress/route.js`
- `app/api/content/[id]/progress/complete/route.js`
- `app/api/content/[id]/comments/route.js`
- `components/content/ProgramCard.jsx`
- `components/content/AulaItem.jsx`
- `components/content/CommentsSection.jsx`
- `components/content/CommentItem.jsx`
- `hooks/usePrograms.js`
- `hooks/useProgramDetail.js`
- `hooks/useComments.js`
- `app/admin/conteudo/programas/page.jsx`
- `components/admin/ProgramAdminForm.jsx`
- `hooks/useAdminPrograms.js`

Pontos de atenção:
- Confirmar que as migrações da área de membros foram aplicadas no Supabase antes de validar o fluxo.
- Confirmar se a RPC `award_coins` aceita `content_completed` em produção; o código JS já adicionou esse action type em `src/modules/coins/application/coins-service.js`.
- A conclusão da aula concede coins, mas o código da rota não publica diretamente um evento no feed; a migração apenas prepara a constraint para `content_completed`.

### 3. Swipe delete nas listas financeiras
Commits principais:
- `355ae7b` — `feat: add swipe delete to finance lists`
- `513deef` — `merge: feature swipe delete`

O que foi implementado:
- Criado hook reutilizável `useSwipeDelete` com suporte a touch e mouse.
- Criado componente `SwipeableItem` com:
  - arraste horizontal para revelar ação de excluir;
  - prevenção de conflito com scroll vertical;
  - ignore de alvos interativos (`button`, `input`, `select`, `textarea`, `label`, `a`, `data-no-swipe`);
  - apenas uma linha aberta por vez;
  - sheet de confirmação antes da exclusão.
- `ItemRow` passou a envolver itens financeiros em `SwipeableItem`.
- `finance-app-page.jsx` também recebeu implementação de swipe para listas renderizadas/manipuladas internamente, incluindo remoção de subcategorias, grupos e categorias.
- Estilos globais adicionados em `styles/theme.css` para hints de swipe.
- `AppHeader` foi ajustado na mesma branch; evitar reverter sem comparar, pois ele agora concentra logo, nome, tier/coins e refresh por evento `zero:coins-updated`.

Arquivos principais:
- `hooks/useSwipeDelete.js`
- `components/finance/SwipeableItem.jsx`
- `src/modules/finance/presentation/ItemRow.jsx`
- `src/modules/finance/presentation/finance-app-page.jsx`
- `styles/theme.css`
- `components/layout/AppHeader.jsx`

Pontos de atenção:
- Validar swipe em mobile real ou em viewport mobile, porque o hook usa `preventDefault()` durante arraste horizontal.
- Conferir se exclusões financeiras continuam respeitando estados `readOnly`/admin antes de mexer no fluxo.

### Validação desta atualização
- Esta rodada foi apenas de resumo/handoff.
- Não foi executado build/test novo após anexar este documento.

---

## Atualização 2026-06-09 — Design System Fase 3 (MAVF + Feed)

### Objetivo da rodada
Aplicar ajustes visuais pontuais da Fase 3 nas telas internas, sem alterar lógica, APIs, hooks ou banco.

### Escopo respeitado
- Não alterar `GanhoForm`, `GratidaoForm`, `IdentidadeForm`.
- Não alterar `AppHeader.jsx`.
- Não alterar `app/turma/page.jsx` depois da auditoria do refresh/contexto por turma.
- Não duplicar tokens em `styles/theme.css`.
- Manter a abordagem de estilo existente de cada arquivo.

### O que foi implementado

1. Cards MAVF com tokens do design system
- `GanhosCard` recebeu tratamento visual verde:
  - fundo sutil com `var(--green-dim)`
  - borda/glow com tokens verdes
  - hover/focus nos botões
  - valores numéricos com `var(--font-mono)` e `tabular-nums`
- `GratidaoCard` recebeu tratamento visual rosa:
  - fundo sutil com `var(--rose-dim)`
  - streak badge com `var(--rose)`
  - hover/focus rosa
  - valores numéricos com `var(--font-mono)`
- `IdentidadeCard` recebeu tratamento visual roxo:
  - fundo sutil com `var(--purple-dim)`
  - timeline mais próxima do manifesto visual
  - declarações mantendo `var(--purple)`, `var(--font-body)` e `font-weight: 700`
  - datas com `var(--font-mono)`

2. FeedEventCard com badges por tipo
- Tipos de ganho:
  - `gain_registered`
  - `gain_grande`
  - usam `badge-blue`.
- Tipos de gratidão:
  - `gratitude_registered`
  - `gratitude_streak*`
  - usam `badge-rose` com `🔥` no label.
- Tipo de identidade:
  - `identity_registered`
  - usa `badge-purple`.
- Aula concluída:
  - `content_completed`
  - usa `badge-green`.
- Botão "Dar força" foi alinhado ao padrão:
  - estado normal com `var(--bg3)`, `var(--border)`, `var(--text-2)`
  - hover/ativo em verde.

### Arquivos alterados nesta rodada
- `components/mavf/GanhosCard.jsx`
- `components/mavf/GratidaoCard.jsx`
- `components/mavf/IdentidadeCard.jsx`
- `components/community/FeedEventCard.jsx`
- `CLAUDE_HANDOFF.md`

### Arquivos auditados e preservados
- `components/mavf/GanhoForm.jsx`
- `components/mavf/GratidaoForm.jsx`
- `components/mavf/IdentidadeForm.jsx`
- `components/layout/AppHeader.jsx`
- `app/turma/page.jsx`
- `styles/theme.css`

### Validação
- `styles/theme.css` já continha:
  - `--rose`
  - `--rose-dim`
  - `--purple`
  - `--purple-dim`
  - `--blue`
  - `--blue-dim`
- Varredura nos arquivos alterados não encontrou hex/rgba hardcoded.
- `git diff --check` passou nos arquivos alterados.
- `npm run build` executado com sucesso.
- Tentativa de validação visual via in-app browser não foi possível porque nenhum browser estava disponível na sessão; o dev server local foi iniciado e encerrado.

### Observações para continuidade
- `backup.dump` continua não rastreado e não faz parte desta rodada.
- Se houver próxima fase de design, deixar `finance-app-page.jsx` para uma rodada própria, como o prompt da Fase 3 já sugeria.

---

## Atualização 2026-06-10 — Admin Conteúdo por Programas

### Commit relacionado
- `b5fed5b` — `feat: organize admin content by programs`
- Status: commit enviado para `origin/main`.

### Objetivo da rodada
Adequar a área admin de conteúdo para refletir a experiência do usuário em `/conteudo`, que agora é organizada por:
- programas
- sessões
- aulas/conteúdos

Antes, `/admin/conteudo` funcionava principalmente como lista plana de arquivos. Isso dificultava criar e organizar aulas dentro da estrutura de programas exibida para os alunos.

### O que foi implementado

1. `/admin/conteudo` virou visão estrutural
- A tela principal agora mostra `Conteúdo por Programas`.
- Lista programas como cards principais.
- Cada programa pode expandir sessões.
- Cada sessão mostra suas aulas/conteúdos vinculados.
- A estrutura fica mais próxima da tela pública:
  - `/conteudo`
  - `/conteudo/[id]`
  - `/conteudo/[id]/[aulaId]`

2. Ações disponíveis por nível
- Programa:
  - ver/ocultar sessões
  - criar sessão
  - editar nome do programa
  - publicar/despublicar
  - excluir
- Sessão:
  - adicionar aula diretamente naquela sessão
  - editar nome da sessão
  - excluir sessão
- Aula/conteúdo:
  - editar
  - publicar/despublicar
  - excluir
  - alterar ordem

3. Criação de aula com sessão pré-selecionada
- O botão `+ Aula` dentro de uma sessão abre:
  - `/admin/conteudo/novo?session_id=<id>`
- `ContentAdminForm` agora lê `session_id` da URL no client.
- Quando a sessão é pré-selecionada, o formulário exibe um bloco de contexto com:
  - nome do programa
  - nome da sessão
- Isso reduz erro operacional ao cadastrar aulas no programa errado.

4. Conteúdos sem sessão
- A tela exibe uma seção `Aulas sem programa`.
- Serve para identificar conteúdos avulsos que ainda não estão organizados em programa/sessão.
- Observação importante: esses conteúdos não fazem parte do fluxo principal por programas enquanto não forem vinculados a uma sessão.

5. Compatibilidade com a tela antiga de programas
- Em `/admin/conteudo/programas`, o botão `+ Aula` também passou a abrir o formulário com `session_id` na query string.
- Isso mantém os dois caminhos admin coerentes.

### Arquivos alterados
- `app/admin/conteudo/page.jsx`
- `app/admin/conteudo/programas/page.jsx`
- `components/admin/ContentAdminForm.jsx`

### Validação realizada
- `git diff --check` passou.
- `npm run build` passou.
- Commit e push realizados em `main`.

### Pontos de atenção para continuidade
- `backup.dump` continua não rastreado e não faz parte do commit.
- A reorganização usa hooks/APIs já existentes:
  - `useAdminContent`
  - `useAdminPrograms`
  - `/api/admin/content`
  - `/api/admin/programs`
- Não houve alteração de banco, migração ou API nesta rodada.
- A tela ainda usa `window.prompt`/`window.confirm` para algumas ações rápidas de programa/sessão; se a próxima fase for polimento admin, trocar isso por modais próprios seria o próximo passo natural.

---

## Atualização 2026-06-10 — Correção de Erro HTML no Admin Conteúdo

### Objetivo da rodada
Evitar que a área admin exiba uma página HTML bruta do Next.js quando uma ação de conteúdo/programa falha no servidor.

O bug apareceu ao incluir uma sessão: a interface renderizou o HTML completo de uma página de erro (`<!DOCTYPE html>... __NEXT_DATA__ ...`) dentro da tela `/admin/conteudo`, em vez de mostrar uma mensagem curta e operável.

### O que foi ajustado

1. Tratamento de erro mais defensivo
- `resolveError` agora detecta respostas HTML por:
  - `content-type: text/html`
  - início do payload com `<!doctype`
  - início do payload com `<html`
  - presença de `__NEXT_DATA__`
- Quando a resposta é HTML, o front não mostra o corpo bruto.
- A mensagem volta para o fallback amigável com status HTTP, como:
  - `Erro ao criar sessão (500)`
  - `Erro ao carregar programas (500)`

2. Pontos cobertos
- Formulário de conteúdo/aulas.
- Hook de conteúdos admin.
- Hook de programas admin.

### Arquivos alterados
- `components/admin/ContentAdminForm.jsx`
- `hooks/useAdminContent.js`
- `hooks/useAdminPrograms.js`

### Observação técnica
O erro original apontava para `Cannot find module './vendor-chunks/next.js'` dentro de `.next/server/...`, com cara de problema de build/cache/dev server do Next, não de regra de negócio. A correção feita não altera a lógica de criação de sessão; ela impede que o HTML bruto vaze para a interface caso uma falha desse tipo volte a acontecer.

---

## Atualização 2026-06-10 — Jackson IA com Data, Hora e Mercado Atual

### Objetivo da rodada
Fazer o Jackson IA responder com consciência da data/hora atual e de indicadores financeiros oficiais do mercado brasileiro, em vez de depender apenas do conhecimento estático do modelo.

### O que foi implementado

1. Novo contexto vivo de tempo e mercado
- Criado `src/lib/ai/market-context.js`.
- O helper gera um bloco de prompt com:
  - data e hora atuais em `America/Sao_Paulo`
  - Meta Selic
  - IPCA mensal
  - IPCA acumulado em 12 meses
  - CDI diário
  - dólar PTAX venda

2. Fontes oficiais usadas
- Banco Central do Brasil SGS:
  - série `432` — Meta Selic definida pelo Copom
  - série `433` — IPCA mensal
  - série `13522` — IPCA acumulado em 12 meses
  - série `12` — CDI diário
- Banco Central do Brasil PTAX:
  - `CotacaoDolarDia` para dólar PTAX venda

3. Comportamento seguro
- Os dados são buscados em janela até a data atual em São Paulo, evitando usar dado futuro por engano.
- Se o indicador não responder, o prompt informa indisponibilidade da fonte oficial e orienta o modelo a não chutar números.
- Há cache em memória de 15 minutos para reduzir chamadas externas.
- O dólar PTAX tenta a data atual e recua até 7 dias para encontrar a última cotação disponível.

4. Integração no chat
- `app/api/ai/chat/route.js` agora monta:
  - contexto financeiro do usuário
  - contexto de tempo/mercado
  - system prompt final
- Os dois contextos são carregados em paralelo com `Promise.all`.

5. System prompt atualizado
- `src/lib/ai/system-prompt.js` passou a aceitar `options.marketContext`.
- O prompt instrui o Jackson a usar o bloco `TEMPO E MERCADO` quando o usuário falar de:
  - hoje
  - agora
  - data/hora
  - Selic
  - IPCA
  - CDI
  - dólar
  - cenário macroeconômico
- Também foi ajustada a frase final para separar falta de dados pessoais da disponibilidade de dados macro.

### Arquivos alterados
- `app/api/ai/chat/route.js`
- `src/lib/ai/market-context.js`
- `src/lib/ai/system-prompt.js`

### Validação realizada
- `git diff --check` passou.
- `npm run build` passou.
- Endpoints do Banco Central foram conferidos com `curl` fora do sandbox:
  - SGS Selic retornou dados até `10/06/2026`
  - SGS IPCA mensal/IPCA 12 meses retornou última referência oficial disponível
  - SGS CDI retornou dado diário disponível
  - PTAX retornou dólar venda para a última data consultada

### Pontos de atenção para continuidade
- Essa implementação não cria nova tabela, variável de ambiente ou dependência.
- O contexto depende de rede no runtime do servidor Next.
- Em caso de falha de rede, o Jackson continua respondendo com data/hora local e marca indicadores como indisponíveis, sem inventar valores.
- `backup.dump` continua não rastreado e não deve entrar no commit sem pedido explícito.

---

## Atualização 2026-06-10 — Conteúdo com Múltiplas Turmas

### Objetivo da rodada
Corrigir o caso em que o usuário `sza.treinamentos@gmail.com` via o programa `Workshop Finanças do Zero`, mas a tela de detalhe mostrava `1 sessões · 0 aulas`, mesmo com aulas cadastradas.

### Diagnóstico
O cadastro estava correto no banco:
- Programa: `Workshop Finanças do Zero`
- Sessão: `Aulas`
- Aulas publicadas/visíveis:
  - `Workshop 01 - Comece por aqui`
  - `Workshop 02 - Perfil Financeiro`

O usuário estava com:
- `turma = "Maio 2026, Workshop"`
- `tier = ACELERACAO`

A causa era a política RLS de turma. As policies comparavam por igualdade exata:
- `profiles.turma = turma_exclusiva`

Com isso, `"Maio 2026, Workshop"` não batia com `"Workshop"`. O programa/sessão podia aparecer por uma combinação de acesso/admin, mas as aulas eram filtradas pela policy de `member_area_content`.

### O que foi implementado

1. Nova função SQL de acesso multiturma
- Criado script idempotente:
  - `scripts/migrate-conteudo-multiturma.sql`
- A função criada no banco:
  - `public.profile_has_turma(user_turmas text, required_turma text)`
- Ela aceita lista separada por vírgula ou ponto-e-vírgula:
  - `"Maio 2026, Workshop"`
  - `"Maio 2026; Workshop"`

2. Policies atualizadas
O script recria as policies de leitura:
- `programs_read` em `content_programs`
- `sessions_read` em `content_sessions`
- `member_content_read` em `member_area_content`

As policies agora usam:
- `public.profile_has_turma(p.turma, turma_exclusiva)`

3. API legada alinhada
- `app/api/content/route.js` também passou a tratar `profile.turma` como lista separada por vírgula/ponto-e-vírgula.
- Isso mantém o preview de conteúdo bloqueado/desbloqueado coerente com a RLS.

### Migração aplicada
O script `scripts/migrate-conteudo-multiturma.sql` foi aplicado no banco da `.env.local`.

Verificação exibida pelo próprio script:
- `Multiturma: turma usuario teste = Maio 2026, Workshop`
- `Multiturma: acesso Workshop = t`
- `Multiturma: acesso Maio 2026 = t`
- `Multiturma: policies recriadas = 3`

### Validação realizada
- Simulação com `ROLE authenticated` e `auth.uid()` do usuário `sza.treinamentos@gmail.com`.
- Resultado da consulta RLS para `Workshop Finanças do Zero`:
  - `1` sessão
  - `2` aulas
- Função validada:
  - `profile_has_turma('Maio 2026, Workshop', 'Workshop') = true`
  - `profile_has_turma('Maio 2026, Workshop', 'Maio 2026') = true`
  - `profile_has_turma('Maio 2026, Workshop', 'Outra') = false`
- `git diff --check` passou.
- `npm run build` passou.

### Arquivos alterados
- `app/api/content/route.js`
- `scripts/migrate-conteudo-multiturma.sql`

### Pontos de atenção para continuidade
- `profiles.turma` continua sendo texto simples; agora o padrão suportado é lista separada por `,` ou `;`.
- Se futuramente houver UI própria para múltiplas turmas, o ideal é evoluir para estrutura normalizada ou array, mas esta correção resolve o formato já usado em produção.
- `backup.dump` continua não rastreado e não deve entrar em commits.

---

## Atualização 2026-06-12 — Consolidação até Design System Fase 3

### Marcador de código
- Adicionado marcador em `app/jornada/page.jsx`:
  - `CLAUDE-HANDOFF-MARKER: Design System Fase 3 consolidado para telas internas; manter logica/hooks intactos.`
- A intenção é deixar uma âncora clara para futuras rodadas de design, sem espalhar comentários nos componentes.

### Commits recentes já concluídos

1. `c7432b3` — `style(screens): apply design system phase 3`
- Escopo:
  - `app/jornada/page.jsx`
  - `app/turma/page.jsx`
  - `app/conteudo/page.jsx`
  - `app/perfil/page.jsx`
  - `components/community/CommunityStats.jsx`
  - `components/community/DesafioCard.jsx`
  - `components/content/AulaItem.jsx`
  - `components/content/ContentCard.jsx`
  - `components/content/ProgramCard.jsx`
- Resultado:
  - Aplicados tokens e espaçamentos da Fase 3.
  - `ProgramCard.jsx` deixou de ter cores hardcoded.
  - Badge `Grátis` foi trocado para `Livre`.
  - `app/turma/page.jsx` preservou contexto por turma, hooks e refresh com `Promise.allSettled`.
  - `app/conteudo/page.jsx` foi tratado como listagem de programas, sem voltar para lista plana.
- Validação:
  - `npm run build` passou.
  - Auditoria de cores hardcoded nos arquivos tocados passou.

2. `72f44c0` — `fix(finance): separate desktop delete action`
- Escopo:
  - `src/modules/finance/presentation/finance-app-page.jsx`
- Resultado:
  - Corrigido overlap no desktop entre hint/botão de excluir e valor financeiro.
  - Desktop usa botão de lixeira em coluna própria.
  - Mobile preserva swipe delete.
  - A mesma confirmação de exclusão existente foi reaproveitada.
- Validação:
  - `npm run build` passou.
  - `git diff --cached --check` passou.

3. `757ff42` — `style(screens): design sistema fase 3 - jornada e perfil`
- Escopo pedido:
  - somente `app/jornada/page.jsx`
  - somente `app/perfil/page.jsx`
- Resultado:
  - Auditoria prévia confirmou `0` cores hardcoded em ambos.
  - `jornada` já estava alinhada e não precisou de mudança visual adicional.
  - `perfil` teve padding mobile ajustado para `calc(120px + env(safe-area-inset-bottom))`.
- Validação:
  - `npm run build` passou.
  - `git diff --cached --check` passou.
- Status:
  - No momento desta atualização, `main` está `ahead 1` de `origin/main` por causa deste commit local.

### Alterações pendentes no worktree

Relacionadas ao prompt de Fase 3 em `/conteudo`:
- `app/conteudo/page.jsx`
  - padding mobile ajustado para `calc(120px + env(safe-area-inset-bottom))`.
- `components/content/ContentEmpty.jsx`
  - estado vazio ajustado para `padding: 40px 20px`.
  - texto do estado vazio ajustado para `font-size: 14px`.

Não relacionadas ao prompt de Fase 3 visual:
- `app/api/content/route.js`
  - ajustes adicionais de acesso por múltiplas turmas.
- `components/admin/ContentAdminForm.jsx`
  - ajustes de formulário/admin para múltiplas turmas.
- `components/admin/ProgramAdminForm.jsx`
  - placeholder, limite e dica para múltiplas turmas.
- `scripts/migrate-conteudo-multiturma.sql`
  - evolução do script de multiturma para required/user lists.
- `backup.dump`
  - arquivo não rastreado, vazio, não incluir sem pedido explícito.

### Estado técnico consolidado
- `AppHeader.jsx` não foi alterado nas rodadas de Fase 3.
- Forms MAVF (`GanhoForm`, `GratidaoForm`, `IdentidadeForm`) não foram alterados.
- `finance-app-page.jsx` não entrou na Fase 3 visual; a alteração feita nele foi separada e específica para o problema desktop do botão de excluir.
- Próxima fase planejada pelo prompt original: Fase 4 dedicada para `finance-app-page.jsx`.

---

## Atualização 2026-06-13 — Fechamento multiturma, conteudo e push main

### Escopo consolidado nesta entrega
- Acesso multiturma foi alinhado ponta a ponta para aceitar listas separadas por virgula ou ponto-e-virgula tanto no perfil do usuario quanto em `turma_exclusiva`.
- Admin de programas e conteudos agora orienta explicitamente o uso de multiplas turmas e permite entradas maiores.
- Criacao de conteudo herda automaticamente a `turma_exclusiva` do programa selecionado quando o conteudo novo ainda nao tem turma propria.
- `/conteudo` recebeu ajuste final de padding mobile para respeitar melhor a bottom nav.
- `ContentEmpty` recebeu ajuste de densidade visual para o estado vazio.

### Arquivos incluidos no commit desta rodada
- `app/api/content/route.js`
- `app/conteudo/page.jsx`
- `components/admin/ContentAdminForm.jsx`
- `components/admin/ProgramAdminForm.jsx`
- `components/content/ContentEmpty.jsx`
- `scripts/migrate-conteudo-multiturma.sql`
- `CLAUDE_HANDOFF.md`

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15.

### Observacoes
- `backup.dump` permanece nao rastreado, vazio (`0B`) e fora do commit.
- `main` foi usado como branch de trabalho para o commit e push desta entrega.

---

## Atualizacao 2026-06-13 — Programa vitrine com CTA de interesse

### Branch
- Criada a branch `feature/programa-vitrine` a partir de `main`.

### Auditoria previa solicitada no prompt
1. A API `/api/content/programs` buscava programas publicados e nao hidden via Supabase do usuario autenticado; por causa da RLS, programas sem acesso por tier/turma podiam nem chegar ao front.
2. `ProgramCard` recebia `program` e `onClick`.
3. A API ainda nao calculava `locked`; o card so reconhecia `program.locked`/`visibility === 'locked'` se algum payload trouxesse isso.
4. `app/conteudo/page.jsx` nao tratava estado locked; o clique sempre navegava para `/conteudo/{id}`.

### Implementado
- `app/api/content/programs/route.js`
  - adiciona calculo servidor-side de `accessible`, `locked`, `locked_reason`, `access_label` e `interest_cta`.
  - versao final usa `supabase.rpc('get_content_program_catalog')` para montar o catalogo visivel completo, mantendo `requireUser()` para autenticar e calcular acesso do usuario atual.
  - mantem `visibility = hidden` fora da resposta.
  - trata tier, `visibility = locked` e multiturma separada por `,` ou `;`.
  - para programas bloqueados, retorna `total_aulas`, `aulas_concluidas` e `progresso_pct` como `null`, evitando `0/0`.
  - para programas acessiveis, preserva progresso real usando apenas aulas publicadas, nao hidden e acessiveis por tier/turma.
- `components/content/ProgramCard.jsx`
  - renderiza card bloqueado como vitrine: opacidade reduzida, capa em grayscale/brightness, badge de acesso exclusivo e CTA de interesse.
  - remove exibicao de progresso para locked e substitui por `locked_reason` + botao de interesse.
  - card bloqueado continua clicavel e tambem reconhece teclado (`Enter`/espaco).
- `components/content/InterestModal.jsx`
  - novo bottom sheet com titulo do programa, motivo do bloqueio, CTA e link de WhatsApp com mensagem pre-preenchida.
  - usa `NEXT_PUBLIC_WHATSAPP_NUMBER`; se ausente, abre `wa.me` apenas com a mensagem.
- `app/conteudo/page.jsx`
  - integra modal e roteia clique: acessivel navega para o programa, locked abre modal.
- `.env.example`
  - adiciona `NEXT_PUBLIC_WHATSAPP_NUMBER=55XXXXXXXXXXX`.

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 62/62 paginas.

---

## Atualizacao 2026-06-13 — Fechamento programa vitrine para main

### Estado final validado pelo usuario
- Usuario `sza.treinamentos@gmail.com` (`ACELERACAO`, sem turma) passou a ver os programas bloqueados como vitrine, com cadeado/CTA em vez de parecer que nao ha conteudo.
- `Fundamentos Financeiros` continua acessivel com progresso real.
- `Workshop Finanças do Zero` e `Mentoria Maio 2026` aparecem como programas de interesse/bloqueados quando a turma nao bate.

### Commits da entrega na branch `feature/programa-vitrine`
- `f1851c6` — `feat(content): programas bloqueados como vitrine com CTA de interesse`
- `586b996` — `fix(content): lock programs with no accessible lessons`
- `41edd61` — `fix(content): list locked program catalog safely`

### Antes do merge em `main`
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 62/62 paginas.
- Migração `scripts/migrate-conteudo-programa-vitrine-catalog.sql` ja foi aplicada no banco da `.env.local`.
- `backup.dump` permanece nao rastreado, vazio (`0B`) e fora do commit.

---

## Atualizacao 2026-06-13 — Catalogo seguro para vitrines bloqueadas

### Problema reportado
- O usuario `sza.treinamentos@gmail.com` (`ACELERACAO`, sem turma) via apenas `Fundamentos Financeiros`.
- `Workshop Finanças do Zero` e `Mentoria Maio 2026` nao apareciam como vitrine porque a listagem ainda dependia de RLS/service role no runtime.
- No ambiente atual, `SUPABASE_SERVICE_ROLE_KEY` esta configurado como publishable key, entao `getServiceSupabase()` nao bypassava RLS.

### Correcao aplicada
- Criado script:
  - `scripts/migrate-conteudo-programa-vitrine-catalog.sql`
- Criada funcao SQL:
  - `public.get_content_program_catalog()`
- A funcao e `SECURITY DEFINER` e retorna apenas catalogo seguro:
  - dados basicos do programa
  - quantidade de sessoes
  - quantidade de aulas publicadas
  - tiers/turmas exigidos pelas aulas
- A funcao nao retorna `url` das aulas.
- `/api/content/programs` passou a usar `supabase.rpc('get_content_program_catalog')` para listar todos os programas publicados/visiveis.
- A API continua usando RLS normal para buscar as sessoes/aulas realmente acessiveis pelo usuario e calcular progresso.

### Validacao no banco
- Migração aplicada no banco da `.env.local`.
- Notice da migração:
  - `Programa vitrine catalog: programas visiveis = 3`
- Perfil validado:
  - `sza.treinamentos@gmail.com | ACELERACAO | turma vazia`
- Catalogo validado:
  - `Workshop Finanças do Zero` — `LIVRE`, turma `Workshop, Maio 2026`, `1` sessao, `8` aulas
  - `Mentoria Maio 2026` — `MOVIMENTO`, turma `Maio 2026`, `1` sessao, `3` aulas
  - `Fundamentos Financeiros` — `LIVRE`, sem turma, `1` sessao, `2` aulas

### Validacao local
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 62/62 paginas.
- Dev server subiu em `http://localhost:3000`.
- `HEAD /conteudo` respondeu `200 OK`.
- `GET /api/content/programs` sem sessao respondeu `401 Unauthorized`, mantendo autenticacao.

### Limitacoes da validacao
- O Browser in-app (`iab`) nao estava disponivel nesta sessao, entao nao foi possivel fazer inspecao visual/click real no navegador embutido.
- Playwright nao esta instalado no projeto; a verificacao visual automatizada foi limitada a build + resposta HTTP local.
- Validacao autenticada de usuario Workshop/Mentoria depende de sessao real no browser ou token/cookie de teste.

### Observacoes
- Nao foi implementado `POST /api/content/interest`; fica para V2.
- Nao houve alteracao em finance, coins, mavf, auth, AppHeader, BottomNav ou FAB.
- `backup.dump` continua nao rastreado, vazio (`0B`) e fora do escopo.

---

## Atualizacao 2026-06-13 — Correcao vitrine quando aulas ficam bloqueadas por turma

### Problema reportado
- Usuario `sza.treinamentos@gmail.com` nao pertence a nenhuma turma.
- Programas como `Workshop Finanças do Zero` e `Mentoria Maio 2026` apareciam sem cadeado e com `0/0`, porque o programa em si passava por tier/programa, mas as aulas internas eram filtradas por turma/RLS.
- Isso dava a percepcao errada de que o programa nao tinha conteudo.

### Correcao aplicada
- `app/api/content/programs/route.js` agora calcula acesso tambem a partir das aulas autenticadas do usuario.
- Se o programa tem sessao visivel, mas o usuario fica com `0` aulas acessiveis, o programa passa a retornar:
  - `accessible: false`
  - `locked: true`
  - `access_label: 🔒 Acesso exclusivo`
  - `total_aulas: null`
  - `aulas_concluidas: null`
  - `progresso_pct: null`
- Quando a turma bloqueada esta disponivel no catalogo, o motivo usa `Exclusivo da turma {turma}`.
- Quando a turma nao aparece por RLS/service env, o fallback deixa claro: `Exclusivo para alunos de uma turma ativa`.

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 62/62 paginas.

---

## Atualizacao 2026-06-13 — Redesign completo Light Mode v2

### Pedido / prompt
- Prompt implementado:
  - `/Users/jacksonsouza/Library/CloudStorage/GoogleDrive-jksouza@gmail.com/My Drive/Projetos/Mentoria Financeira/Lives Financeiras Diarias/Projetos das Mentorias/ZeroApp/prompts/NovoDesign_Vrs5/codex-light-mode-completo.md`
- Branch criada a partir de `main`:
  - `feature/light-mode`

### Commits da entrega
- `7273736` — `style(theme): design system light mode - tokens e utilitarios - fase A`
- `dfa5448` — `style(components): layout e componentes principais light mode - fase B`
- `036b533` — `style(screens): todas as telas light mode - fase C`
- `cb4f475` — `style(components): componentes internos light mode - fase D`

### Implementado
- `styles/theme.css`
  - substituido por tokens Light Mode v2 em verde/branco/cinza suave.
  - mantidos aliases legados (`--bg2`, `--bg3`, `--bg-deep`, `--text-2`, `--border-2`, etc.) para nao quebrar telas existentes.
  - adicionados aliases usados por Admin/Financeiro (`--line-soft`, `--hover-soft`, `--theme-pill*`, `--overlay`, etc.).
- Layout principal
  - `AppHeader` verde com texto branco, chips/avatars translucidos e progresso em branco.
  - `BottomNav`, `BottomNavHub`, `FAB`, `JacksonAIModal` e `FinanceSummaryCard` ajustados para light mode.
  - `ThemeAssetSync` e leituras de tema antigo passaram a forcar `light`, evitando que `zeroapp-theme=dark` antigo reactive o escuro.
- Telas
  - Home, Jornada, Conteudo, Detalhe de programa, Player, Resumo, Login, Reset Password, Admin Email, Admin MAVF, MAVF Historico e Financeiro ajustados para fundo claro, cards brancos e acentos verdes.
  - Financeiro removeu overrides locais escuros de `:root` e manteve o player/embed preto apenas onde faz sentido.
  - Email base template tambem foi clareado para evitar contraste de marca antigo em envios.
- Componentes internos
  - Cards MAVF (`GanhosCard`, `GratidaoCard`, `IdentidadeCard`) ficaram brancos com borda lateral colorida e titulo em texto principal.
  - Comunidade (`FeedEventCard`, `DesafioCard`, `CommunityStats`) ajustada para cards brancos, numeros verdes e desafio em `green-dim`.
  - Conteudo (`AulaItem`, `CommentsSection`, `CommentItem`) ajustado para cards claros, avatars verdes e badges claros.
  - Financeiro (`SwipeableItem`, `ItemRow`) ajustado para sheets brancas, inputs claros e delete vermelho.
  - Toasts agora usam tokens do tema.

### Validacao
- `git diff --check` passou.
- `rg '#0a0a0a|#1a1a1a|#2a2a2a|#f0f0f0|setTheme\\('dark'\\)|Escuro|color-scheme: dark' app src components styles/theme.css` sem ocorrencias.
- `npm run build` passou apos a Fase C com Next.js 15.5.15 e 62/62 paginas.
- `npm run build` passou novamente apos a Fase D com Next.js 15.5.15 e 62/62 paginas.
- Dev server subiu em `http://localhost:3001` porque a porta `3000` estava ocupada.
- `HEAD /conteudo` respondeu `200 OK`.
- `HEAD /auth/reset-password` respondeu `200 OK`.
- `HEAD /app` respondeu `307 Temporary Redirect` sem sessao autenticada, comportamento esperado.

### Observacoes
- Nao houve alteracao intencional de API, hooks, schema ou banco; as mudancas foram visuais/tema.
- `backup.dump` permanece nao rastreado e fora dos commits.
- O Browser in-app (`iab`) nao estava disponivel nesta sessao; a validacao visual ficou limitada a build, grep e HTTP local.

---

## Atualizacao 2026-06-13 — Painel Admin de Emails com tracking

### Pedido / prompt
- Prompt implementado:
  - `/Users/jacksonsouza/Library/CloudStorage/GoogleDrive-jksouza@gmail.com/My Drive/Projetos/Mentoria Financeira/Lives Financeiras Diarias/Projetos das Mentorias/ZeroApp/prompts/NovoDesign_Vrs5/codex-admin-email-panel.md`
- Branch de trabalho:
  - `feature/admin-email-panel`
- Observacao de base:
  - A branch foi criada a partir de `feature/light-mode`, pois o prompt depende do light mode.

### Auditoria inicial
- `email_logs` antes da migracao tinha:
  - `id`, `user_id`, `email_type`, `recipient`, `subject`, `resend_id`, `status`, `sent_at`.
- Policy existente:
  - `email_logs_admin` (`ALL`).
- Templates existentes em `src/lib/email/templates/`:
  - `base-template.js`, `monthly-report.js`, `phase-milestone.js`, `reconnect.js`.
- Nao havia pasta `app/api/webhooks`.
- Nao foi encontrada configuracao local de webhook Resend ja implementada no codigo.

### Implementado
- SQL:
  - criado `scripts/migrate-email-logs-tracking.sql`.
  - adiciona `created_at`, `opened_at`, `clicked_at`, `open_count`, `click_count`, `last_event_at`, `email_snapshot`.
  - cria indices `idx_email_logs_user_created`, `idx_email_logs_type`, `idx_email_logs_status_created`, `idx_email_logs_resend_id`.
  - preserva/garante RLS admin.
- Banco:
  - migracao aplicada no Supabase da `.env.local`.
  - schema validado com 15 colunas em `email_logs`.
- Email service:
  - `sendEmail` agora aceita `emailSnapshot`.
  - envio mensal gera snapshot via `src/lib/email/email-snapshot.js`.
  - `coletarDadosUsuario` passou a retornar `financeiro.blocos` para snapshot.
- Webhook:
  - criado `POST /api/webhooks/resend`.
  - exige headers `svix-id` e `svix-signature`.
  - processa `email.sent`, `email.delivered`, `email.opened`, `email.clicked`, `email.bounced`.
  - atualiza status, contadores e `last_event_at` por `resend_id`.
- APIs admin:
  - `GET /api/admin/email-logs` com filtros por `user_id`, `email_type`, `status`, `month`, `search`, `page`, `limit`.
  - `GET /api/admin/email-logs/[id]` retorna log completo com snapshot.
  - `GET /api/admin/email-logs/stats` retorna totais, taxas e agrupamentos.
- Frontend:
  - criado `/admin/emails` com metric cards, filtros, tabela e modal de snapshot/JSON.
  - criado `/admin/emails/aluno/[userId]` com resumo e timeline de contatos.
  - criados componentes:
    - `EmailLogRow`
    - `EmailSnapshotModal`
    - `ContactTimeline`
  - menu do admin ganhou link `Emails`.

### Validacao
- `git diff --check` passou.
- `npm run build` passou com Next.js 15.5.15 e 66/66 paginas.
- Dev server subiu em `http://localhost:3001` porque `3000` estava ocupada.
- `HEAD /admin/emails` respondeu `307 Temporary Redirect` sem sessao autenticada, esperado.
- `GET /api/admin/email-logs?limit=1` sem sessao respondeu `401 Unauthorized`, esperado.
- `POST /api/webhooks/resend` sem headers respondeu `401 Unauthorized`.
- `POST /api/webhooks/resend` com headers fake e `email_id` inexistente respondeu `200 OK`.

### Pendencias operacionais
- Configurar no Resend Dashboard:
  - URL: `https://zeroapp.tech/api/webhooks/resend`
  - eventos: `email.sent`, `email.delivered`, `email.opened`, `email.clicked`, `email.bounced`.
- Para validar visualmente a tabela real, entrar como admin no browser e abrir `/admin/emails`.

### Limitacoes da validacao
- O Browser in-app (`iab`) nao estava disponivel nesta sessao, entao nao houve inspecao visual autenticada.
- Nao foi inserido log fake no banco para testar incremento real de `open_count`; o webhook foi validado sem side effect em dado real.
- A assinatura Svix/Resend esta validada por presenca dos headers, conforme prompt; verificacao criptografica completa nao foi adicionada.

### Observacoes
- Nao houve reenvio de emails.
- Nao foi salvo HTML completo, apenas snapshot JSON dos dados.
- `backup.dump` permanece nao rastreado e fora dos commits.

---

## Atualizacao 2026-06-16 — SHAMAR Etapas A-D

### Pedido / prompts
Foram executados os prompts da trilha SHAMAR:
- `codex-shamar-etapa-a-sql.md`
- `codex-shamar-etapa-b-apis.md`
- `codex-shamar-etapa-c-frontend.md`
- `codex-shamar-etapa-d-admin.md`

Branch de trabalho:
- `feature/shamar`

Commits criados:
- `7cc2de2` — `feat(shamar): SQL etapa A - 11 tabelas, RLS, funcoes, seeds - shamar`
- `bbf5b18` — `feat(shamar): algoritmo tabuleiro e APIs core - etapa B`
- `57a732c` — `feat(shamar): frontend completo - EU, tabuleiro, aporte, missoes, tribo, nos - etapa C`
- `f09dddb` — `feat(shamar): admin e encerramento de temporada - etapa D`

### Estado de banco e seguranca
- A Etapa A gerou o SQL base em `scripts/migrate-shamar-etapa-a.sql`.
- Em 2026-06-16, o SQL da Etapa A foi aplicado no Supabase da `.env.local` apos backup e dry-run transacional com `ROLLBACK`.
- Backup antes da aplicacao:
  - `backup_zeroapp.sql`
  - `backups/backup_zeroapp_20260616_002700.sql`
- Resultado aplicado:
  - 12 tabelas SHAMAR em `public`
  - coluna `profiles.shamar_unlocked`
  - bucket privado `shamar-provas`
  - 8 missoes globais
  - 31 policies SHAMAR/storage
  - 4 funcoes auxiliares
- Para a seed `Maio 2026`, foi inserido tabuleiro operacional:
  - 159 quadrinhos
  - soma `125000`
  - 100 pequenos, 50 medios, 8 grandes, 1 epico
- As 8 missoes globais foram ativadas para a turma seed `Maio 2026`.
- Em 2026-06-16, o SQL da Etapa D `scripts/migrate-shamar-etapa-d-feed-events.sql` tambem foi aplicado no Supabase da `.env.local` apos auditoria dos tipos existentes e dry-run transacional com `ROLLBACK`.
- A constraint `feed_events_event_type_check` agora aceita os eventos SHAMAR:
  - `shamar_aporte_registered`
  - `shamar_identity_up`
  - `shamar_season_completed`
  - `shamar_streak_7`
  - `shamar_streak_30`
  - `shamar_mission_completed`
- `backup.dump` permanece nao rastreado e fora dos commits.

### Etapa A — SQL base SHAMAR
Arquivo criado:
- `scripts/migrate-shamar-etapa-a.sql`

O script prepara:
- coluna `profiles.shamar_unlocked`
- bucket privado `shamar-provas`
- funcoes auxiliares:
  - `public.is_admin()`
  - `public.profile_has_turma(...)`
  - `public.shamar_profile_can_access_turma(...)`
  - `public.award_shamar_points(...)`
- tabelas SHAMAR:
  - `shamar_tribo_configs`
  - `shamar_board_squares`
  - `shamar_seasons`
  - `shamar_contributions`
  - `shamar_marked_squares`
  - `shamar_partnerships`
  - `shamar_missions`
  - `shamar_turma_missions`
  - `shamar_mission_completions`
  - `shamar_points_balance`
  - `shamar_points_transactions`
  - `shamar_index_history`
- RLS e policies para usuario/admin.
- Seeds de missoes globais.
- Seed de config inicial `Maio 2026`.

### Etapa B — Core APIs e algoritmo
Arquivos principais criados:
- `src/lib/shamar/board-generator.js`
- `src/lib/shamar/api.js`
- `src/lib/shamar/awards.js`
- `src/lib/shamar/index-calculator.js`
- `app/api/admin/shamar/board/route.js`
- `app/api/shamar/seasons/route.js`
- `app/api/shamar/board/route.js`
- `app/api/shamar/contributions/route.js`
- `app/api/shamar/index/route.js`
- `app/api/shamar/proof-upload/route.js`

Implementado:
- gerador de tabuleiro por meta total, com categorias `pequeno`, `medio`, `grande`, `epico`.
- validacao de soma do tabuleiro contra `meta_total`.
- helpers de autenticacao/normalizacao/erro para SHAMAR.
- APIs para iniciar temporada, ler progresso, carregar tabuleiro, registrar aporte, upload de comprovante e calcular indice.
- premios seguros:
  - ZeroCoins via `award_coins`
  - Pontos SHAMAR via `award_shamar_points`
- calculo e persistencia do Indice SHAMAR:
  - constancia
  - evolucao
  - patrimonio
  - participacao
  - identidade (`guardiao`, `construtor`, `cultivador`, `multiplicador`, `legado`)

### Etapa C — Frontend SHAMAR
Arquivos principais criados/alterados:
- `app/shamar/page.jsx`
- `app/shamar/tabuleiro/page.jsx`
- `app/shamar/aporte/novo/page.jsx`
- `app/shamar/missoes/page.jsx`
- `app/shamar/tribo/page.jsx`
- `app/shamar/nos/page.jsx`
- `components/shamar/ShamarUI.jsx`
- `hooks/useShamar.js`
- `hooks/useShamarBoard.js`
- `hooks/useShamarMissions.js`
- `src/lib/shamar/formatters.js`
- `app/api/shamar/missions/route.js`
- `app/api/shamar/tribo/route.js`
- `app/api/shamar/nos/route.js`
- `app/api/shamar/sessions/route.js`
- `styles/theme.css`
- `app/app/page.js`

Implementado:
- Hub `/shamar` com resumo da temporada, indice, progresso, tabuleiro preview e aportes recentes.
- `/shamar/tabuleiro` com grade completa.
- `/shamar/aporte/novo` com selecao de quadrinhos, upload/uso de comprovante e registro do aporte.
- `/shamar/missoes` com missoes ativas, progresso e pontos.
- `/shamar/tribo` com ranking/visao da turma.
- `/shamar/nos` com experiencia de parceria.
- Estado bloqueado quando `profiles.shamar_unlocked=false`.
- Card SHAMAR na Home (`/app`) quando a API indica acesso/temporada, sem alterar o select global de perfil.
- Tokens visuais SHAMAR adicionados ao tema.

### Etapa D — Admin, encerramento, cron e feed
Arquivos principais criados/alterados:
- `app/admin/shamar/page.jsx`
- `app/admin/shamar/missoes/[triboConfigId]/page.jsx`
- `app/admin/shamar/comprovantes/page.jsx`
- `app/api/admin/shamar/configs/route.js`
- `app/api/admin/shamar/missions/[triboConfigId]/route.js`
- `app/api/admin/shamar/contributions/route.js`
- `app/api/admin/shamar/contributions/[id]/verify/route.js`
- `app/api/admin/users/[id]/shamar/route.js`
- `app/api/shamar/seasons/[id]/complete/route.js`
- `app/api/cron/shamar-index/route.js`
- `app/shamar/encerramento/page.jsx`
- `app/shamar/page.jsx`
- `app/jornada/page.jsx`
- `components/community/FeedEventCard.jsx`
- `src/modules/admin/presentation/admin-page.jsx`
- `vercel.json`
- `scripts/migrate-shamar-etapa-d-feed-events.sql`

Implementado:
- Admin SHAMAR em `/admin/shamar`:
  - lista de temporadas/configuracoes por turma
  - formulario para criar temporada/config
  - geracao automatica do tabuleiro ao criar config
  - preview de distribuicao
  - visualizacao de tabuleiro
  - ativar/encerrar config para novas entradas
- Admin de missoes:
  - `/admin/shamar/missoes/[triboConfigId]`
  - lista missoes globais
  - ativa/desativa por turma
  - edita `due_date` e `custom_points`
- Admin de comprovantes:
  - `/admin/shamar/comprovantes`
  - lista aportes com `proof_verified=false`
  - gera signed URL do bucket `shamar-provas`
  - valida/rejeita comprovante via PATCH
  - ao validar, publica evento `shamar_aporte_registered` no feed
- Toggle SHAMAR no admin atual de usuarios:
  - botao `SHAMAR ON/OFF`
  - endpoint `PATCH /api/admin/users/[id]/shamar`
  - altera apenas `profiles.shamar_unlocked`
- Encerramento de temporada:
  - pagina `/shamar/encerramento`
  - API `POST /api/shamar/seasons/[id]/complete`
  - grava `patrimonio_final`, `status=completed`, `ended_at`
  - recalcula indice
  - concede `+500` ZeroCoins (`shamar_season_complete`)
  - concede `+500` Pontos SHAMAR (`season_complete`)
  - completa missao `season_closing` quando ativa
  - publica evento `shamar_season_completed` no feed
- Cron:
  - `GET/POST /api/cron/shamar-index`
  - protegido por `Authorization: Bearer ${CRON_SECRET}`
  - recalcula indices de temporadas ativas
  - `vercel.json` recebeu cron diario `0 6 * * *`
- Feed:
  - `FeedEventCard` reconhece eventos SHAMAR:
    - `shamar_aporte_registered`
    - `shamar_identity_up`
    - `shamar_season_completed`
    - `shamar_streak_7`
    - `shamar_streak_30`
    - `shamar_mission_completed`
    - fallback para `shamar_*`
- Jornada:
  - `/jornada` mostra bloco SHAMAR quando existe temporada ativa e desbloqueada.
  - Se a API SHAMAR falhar por falta de migracao/banco, a Jornada continua funcionando sem bloco.

### Validacao realizada
- `npm run build` passou apos a Etapa B.
- `npm run build` passou apos a Etapa C.
- `npm run build` passou apos a Etapa D com Next.js 15.5.15 e 88/88 paginas.
- Em 2026-06-16, apos aplicar o SQL da Etapa A:
  - dry-run com `ROLLBACK` passou sem erro.
  - aplicacao real finalizou com `COMMIT`.
  - verificacao final confirmou `Maio 2026` com 159 quadrinhos, soma igual a meta e 8 missoes ativas.
  - `npm run build` passou novamente com Next.js 15.5.15 e 88/88 paginas.
- Em 2026-06-16, apos aplicar o SQL da Etapa D:
  - auditoria confirmou que os tipos existentes no feed (`gain_grande`, `gain_registered`, `identity_registered`) estavam todos contemplados na lista nova.
  - dry-run com `ROLLBACK` passou sem erro.
  - aplicacao real finalizou com `COMMIT`.
  - smoke test transacional inseriu e aceitou os 6 tipos SHAMAR novos e fez `ROLLBACK`.
  - verificacao final confirmou `0` linhas de smoke persistidas.
- Dev server local foi iniciado em `http://127.0.0.1:3010` para smoke test da Etapa D.
- Probes HTTP:
  - `GET /admin/shamar` sem sessao -> `307 Temporary Redirect`, esperado.
  - `GET /admin/shamar/comprovantes` sem sessao -> `307 Temporary Redirect`, esperado.
  - `GET /shamar/encerramento` -> `200 OK`.
  - `GET /api/cron/shamar-index` sem `CRON_SECRET` -> `401 Unauthorized`.
- Dev server foi encerrado ao final.
- `git diff --check` passou antes do commit da Etapa D.

### Limitacoes da validacao
- O Browser in-app (`iab`) nao estava disponivel nesta sessao; nao houve inspecao visual autenticada/click real.
- Em `.env.local`, a `SUPABASE_SERVICE_ROLE_KEY` foi detectada como `publishable`, nao `service_role`; rotas admin/cron que dependem de service role real podem falhar por RLS ate a chave correta ser configurada no ambiente.
- A persistencia de `rejection_reason` nao foi adicionada ao schema; a rejeicao registra auditoria com metadata, mas a tabela `shamar_contributions` segue sem coluna dedicada para motivo.

### Correcao 2026-06-16 — Admin SHAMAR com service key publishable
- Problema observado:
  - `/admin/shamar` mostrava `Sem permissao para acessar dados SHAMAR. Verifique autenticacao e policies RLS.` ao carregar/criar temporada.
- Causa:
  - `.env.local` tinha `SUPABASE_SERVICE_ROLE_KEY` no formato `sb_publishable_...`.
  - As rotas admin SHAMAR tentavam usar esse client como writer/service, mas ele nao tinha sessao nem bypass de RLS.
- Correcao aplicada:
  - `src/lib/shamar/api.js` ganhou `hasUsableServiceRoleKey()` e `getShamarWriterSupabase(fallbackSupabase)`.
  - Rotas admin SHAMAR passaram a usar service role somente quando a chave e realmente `service_role`/`sb_secret_`.
  - Quando a chave local e publishable, as rotas usam o Supabase autenticado do admin (`context.supabase`), que passa pelas policies RLS admin.
- Arquivos alterados:
  - `src/lib/shamar/api.js`
  - `app/api/admin/shamar/configs/route.js`
  - `app/api/admin/shamar/missions/[triboConfigId]/route.js`
  - `app/api/admin/shamar/contributions/route.js`
  - `app/api/admin/shamar/contributions/[id]/verify/route.js`
  - `app/api/admin/users/[id]/shamar/route.js`
- Validacao:
  - `npm run build` passou com Next.js 15.5.15 e 88/88 paginas.

### Pendencias operacionais antes de homologar SHAMAR em producao
- Configurar `SUPABASE_SERVICE_ROLE_KEY` real no ambiente; em `.env.local` ela foi detectada como publishable key.
- Configurar `CRON_SECRET` no ambiente da Vercel antes do cron rodar.
- Entrar como admin e validar visualmente:
  - `/admin/shamar`
  - `/admin/shamar/comprovantes`
  - `/admin/shamar/missoes/[triboConfigId]`
  - toggle SHAMAR no painel de usuarios
- Entrar como usuario liberado e validar:
  - `/shamar`
  - `/shamar/tabuleiro`
  - `/shamar/aporte/novo`
  - `/shamar/missoes`
  - `/shamar/tribo`
  - `/shamar/nos`
  - `/shamar/encerramento`

---

## Atualizacao 2026-06-17 — SHAMAR autonomia, convites e gestao admin

### Estado atual do repo
- Branch atual: `main`.
- HEAD publicado: `f438abe` (`feat(shamar): envia email ao registrar aporte`).
- `origin/main` esta sincronizado com `main`.
- Working tree sem diff rastreado apos o push; existe apenas `backup.dump` nao rastreado e fora dos commits.
- O Browser in-app (`iab`) nao estava disponivel nesta sessao; validacao visual autenticada ficou pendente.

### Commits publicados na main
- `7cc2de2` — `feat(shamar): SQL etapa A - 11 tabelas, RLS, funcoes, seeds - shamar`
- `bbf5b18` — `feat(shamar): algoritmo tabuleiro e APIs core - etapa B`
- `57a732c` — `feat(shamar): frontend completo - EU, tabuleiro, aporte, missoes, tribo, nos - etapa C`
- `f09dddb` — `feat(shamar): admin e encerramento de temporada - etapa D`
- `7fd0c87` — `fix(shamar): usar sessao admin quando service key nao for service role`
- `874aa11` — `feat(shamar): habilita jornadas autonomas e gestao admin`
- `96adb61` — `fix(shamar): exibe tabuleiro individual na tribo`
- `28186c6` — `docs: atualiza handoff shamar`
- `f438abe` — `feat(shamar): envia email ao registrar aporte`

### Decisoes de produto consolidadas
- SHAMAR deixou de depender do 3o encontro; o mentor/admin nao precisa liberar por nivel para uso geral.
- Cada usuario pode criar suas proprias modalidades:
  - SHAMAR Individual
  - SHAMAR Dupla
  - SHAMAR Tribo
- Regra de unicidade:
  - o usuario pode ter no maximo 1 SHAMAR ativo por categoria.
  - para iniciar outro na mesma categoria, precisa encerrar o atual.
- Dupla sempre tem 2 participantes.
- Tribo tem 3 ou mais participantes.
- Em Dupla/Tribo, cada participante tem o proprio tabuleiro e controla seus proprios quadrinhos; o grupo apenas soma resultados para comparativo/meta coletiva.
- Convites por e-mail exigem aceite:
  - convidado recebe link.
  - se nao tiver cadastro, precisa criar conta no ZeroApp.
  - depois de aceito, aparece o SHAMAR correspondente para o convidado.

### Tabuleiro e meta
- A regra de quadrinhos foi simplificada para sequencial:
  - quadrinho 1 vale R$ 1
  - quadrinho 2 vale R$ 2
  - quadrinho N vale R$ N
- A meta total e ajustada para bater exatamente com a soma sequencial dos quadrinhos.
- Implementacao principal:
  - `src/lib/shamar/board-generator.js`
  - `getSequentialSquareCount`
  - `getSequentialMetaTotal`
  - `generateBoard`
- A tela admin de nova temporada tambem mostra a meta sequencial ajustada.

### Experiencia do aluno
- `/shamar` virou hub de modalidades, com cards separados para Individual, Dupla e Tribo.
- `/shamar/criar` separa criacao da visualizacao de SHAMARs existentes.
- `/shamar/individual` usa `ShamarDashboard` com tabuleiro, aporte, encerramento e aportes recentes.
- `/shamar/dupla` aponta para a experiencia da dupla.
- `/shamar/nos` mostra comparativo da dupla, estado de convite pendente, reenviar convite e copiar link.
- `/shamar/tribo` mostra:
  - meta coletiva da tribo.
  - ranking de constancia.
  - feed da tribo.
  - card `Meu tabuleiro na TRIBO`, com:
    - resumo do patrimonio individual.
    - quadrinhos individuais.
    - preview do tabuleiro individual.
    - botao `Registrar Aporte`.
    - botao `Abrir Tabuleiro`.
- `/shamar/tabuleiro?mode=tribo` abre o tabuleiro individual do usuario dentro da modalidade Tribo.
- `/shamar/aporte/novo?mode=tribo` registra aporte no tabuleiro individual do usuario e entra na soma coletiva da tribo.
- O menu inferior da tela SHAMAR tem botao `Inicio` para voltar a `/app`.

### Navegacao principal
- A barra inferior principal do app permanece com `Conquistas`; SHAMAR nao fica como tab fixa da barra inferior principal.
- O acesso ao SHAMAR fica como ferramenta/jornada dentro do ZeroApp.
- `middleware.js` passou a proteger `/shamar` e `/api/shamar`.
- Login preserva `next`, para links de convite abrirem a tela correta depois da autenticacao.

### Convites e e-mail
- Criada tabela `public.shamar_invites` via `scripts/migrate-shamar-invites.sql`.
- Policies RLS foram ajustadas para leitura por:
  - dono do convite.
  - convidado por `invited_user_id`.
  - convidado por e-mail usando `auth.jwt()->>'email'`.
  - admin via `public.is_admin()`.
- E-mail elegante de convite criado em:
  - `src/lib/email/templates/shamar-invite.js`
- Endpoint de convites do usuario:
  - `app/api/shamar/invites/route.js`
- Reenvio de convite disponivel:
  - no hub `/shamar` para convites enviados.
  - em telas de Dupla/Nos.
  - no admin SHAMAR.
- Copia de link de convite disponivel em telas operacionais para facilitar envio manual quando o e-mail nao chegar.

### E-mail a cada aporte SHAMAR
- Ao registrar um aporte em `POST /api/shamar/contributions`, o sistema agora envia um e-mail transacional imediatamente.
- O e-mail parabeniza o usuario, reforca a constancia da jornada e incentiva a continuar no SHAMAR.
- Template criado em:
  - `src/lib/email/templates/shamar-contribution.js`
- O template usa `baseTemplate` e inclui:
  - valor do aporte.
  - modalidade (`individual`, `dupla` ou `tribo`).
  - quantidade de quadrinhos marcados no aporte.
  - total de quadrinhos marcados no tabuleiro.
  - progresso percentual.
  - identidade SHAMAR atual.
  - botao para abrir a jornada SHAMAR.
- O envio usa `sendEmail` com `emailType='shamar_contribution_registered'`.
- O envio e nao bloqueante:
  - se o e-mail falhar, o aporte permanece registrado.
  - a falha entra em `warnings` na resposta da API.
- Foi criada a migracao:
  - `scripts/migrate-email-logs-shamar-types.sql`
- Essa migracao atualiza a constraint `email_logs_email_type_check` para aceitar:
  - `shamar_invite`
  - `shamar_invite_resend`
  - `shamar_invite_admin_resend`
  - `shamar_contribution_registered`
- Importante: executar essa migracao no Supabase para que os logs de e-mail SHAMAR sejam gravados sem erro de constraint.

### Admin SHAMAR
- `/admin/shamar` agora tem gestao de jornadas dos alunos.
- A nova secao `Jornadas dos alunos` permite:
  - buscar por aluno, e-mail ou turma.
  - filtrar por modalidade (`individual`, `dupla`, `tribo`).
  - filtrar por status (`active`, `completed`, `abandoned`).
  - editar nome/turma, status, inicio, duracao, patrimonio inicial/final e flag de config ativa.
  - excluir uma jornada especifica.
  - reenviar e-mail de convite pendente.
  - copiar link de convite pendente.
- Endpoint admin novo:
  - `app/api/admin/shamar/journeys/route.js`
  - `GET` lista jornadas com perfil, config, stats e convites.
  - `POST` reenvia convite.
  - `PATCH` edita jornada/config.
  - `DELETE` remove jornada, limpa vinculos de parceria e cancela convites pendentes.
- Cuidado aplicado na exclusao:
  - `shamar_partnerships` nao tinha cascade para `shamar_seasons`, entao o endpoint remove os vinculos antes de excluir a jornada.

### Banco/Supabase executado nesta rodada
- `scripts/migrate-shamar-invites.sql` foi aplicado no Supabase.
- Schema cache do PostgREST foi recarregado via `NOTIFY pgrst, 'reload schema'`.
- RLS de `shamar_invites` foi corrigida para evitar erro ao consultar `auth.users` diretamente.
- Para testes, as jornadas ativas do usuario `sza.treinamentos@gmail.com` nas categorias Individual e Dupla foram encerradas, permitindo recomecar os testes.

### Arquivos principais criados/alterados em 2026-06-17
- `app/admin/shamar/page.jsx`
- `app/api/admin/shamar/journeys/route.js`
- `app/api/shamar/invites/route.js`
- `app/api/shamar/seasons/route.js`
- `app/shamar/page.jsx`
- `app/shamar/criar/page.jsx`
- `app/shamar/convites/page.jsx`
- `app/shamar/individual/page.jsx`
- `app/shamar/dupla/page.jsx`
- `app/shamar/nos/page.jsx`
- `app/shamar/tribo/page.jsx`
- `app/shamar/tabuleiro/page.jsx`
- `app/shamar/aporte/novo/page.jsx`
- `components/shamar/ShamarDashboard.jsx`
- `components/shamar/ShamarModeCreator.jsx`
- `components/shamar/ShamarUI.jsx`
- `hooks/useShamar.js`
- `src/lib/email/templates/shamar-invite.js`
- `src/lib/email/templates/shamar-contribution.js`
- `src/lib/shamar/board-generator.js`
- `src/lib/shamar/api.js`
- `middleware.js`
- `src/modules/auth/presentation/login-page.jsx`
- `src/modules/finance/presentation/finance-app-page.jsx`
- `scripts/migrate-shamar-invites.sql`
- `scripts/migrate-email-logs-shamar-types.sql`

### Validacao realizada em 2026-06-17
- `git diff --check` passou antes dos commits.
- `git diff --cached --check` passou antes dos commits.
- `npm run build` passou antes do commit `874aa11`.
- `npm run build` passou apos a correcao do tabuleiro individual na Tribo.
- `npm run build` passou novamente apos push do `96adb61`.
- `npm run build` passou apos implementar e publicar o e-mail de aporte no commit `f438abe`.
- Build atual gerou 94/94 paginas com Next.js 15.5.15.

### Pendencias e pontos de atencao
- Validar visualmente com usuario autenticado em producao/Vercel:
  - criacao de Individual, Dupla e Tribo.
  - aceite de convite com conta ja existente.
  - aceite de convite apos cadastro novo.
  - reenvio de convite por usuario e admin.
  - copia manual do link de convite.
  - aporte na Tribo usando `/shamar/aporte/novo?mode=tribo`.
  - soma coletiva da Tribo apos aporte individual.
  - recebimento de e-mail apos aporte SHAMAR.
- Conferir no ambiente Vercel:
  - `NEXT_PUBLIC_SITE_URL` para links de convite corretos.
  - chave Resend/e-mail transacional.
  - `SUPABASE_SERVICE_ROLE_KEY` real, se as rotas admin/cron forem depender de bypass de RLS.
  - `CRON_SECRET`.
- Executar no Supabase:
  - `scripts/migrate-email-logs-shamar-types.sql`
- `backup.dump` continua nao rastreado e nao deve ser incluido em commit sem uma decisao explicita.
# Gestão de Patrimônio

- Tabelas isoladas: `patrimony_settings`, `patrimony_debts`, `patrimony_assets`, `patrimony_change_log`, `patrimony_milestones` e `patrimony_commitments`, todas com RLS. Acesso do aluno exige tier MOVIMENTO, ACELERACAO ou AUTOGOVERNO; admin pode atuar por impersonação auditada.
- Marcos são fotos imutáveis. Apenas admin congela e só o último marco pode ser excluído.
- Coins: `debt_mapped` concede 25 uma vez por dívida, limitado a 20 por usuário; `debt_cleared` concede 200 uma vez, com idade mínima de 7 dias, exceto quitação pelo mentor.
- UI do aluno: `/financas/patrimonio/**`. UI do mentor: `/admin/users/[id]/patrimonio/**`. APIs: `/api/patrimony/**`.
- Em 2026-10-30, `scripts/migrate-patrimonio-etapa-a.sql` foi aplicado no Supabase configurado em `.env.local`; as seis tabelas foram verificadas com RLS ativo e o cache do PostgREST foi recarregado. Reverter apenas sem dados reais com `scripts/rollback-patrimonio-etapa-a.sql`.
- Em 2026-10-30, a implementação visual foi alinhada ao protótipo: hub, ativos, dívidas, detalhe, sessão do mentor e congelamento de marco receberam métricas, autoria, confirmação de dados antigos, compromissos e prévia comparativa.
- O acesso a Patrimônio aparece ao lado de `Ver resumo anual` em `/financas`, com o mesmo tamanho e regra de acesso já usada pelo módulo.
- A imagem de compartilhamento deixou de depender de `next/og`: `/api/patrimony/share-image` gera PNG 1080×1920 com `sharp`, resposta `no-store` e tratamento explícito de falha/retry na UI.
- Verificações finais: `npm test` com 70/70 testes, `npm run build` aprovado, PNG validado pela assinatura e `git diff --check` sem erros.
- Pendente de operação: executar os cenários manuais A1–A10 e E1–E10 no ambiente publicado. Não há migração destrutiva nem alteração de dados de clientes nesta entrega.

## Home Hub — Patrimônio + SHAMAR oculto

- `NEXT_PUBLIC_FEATURE_SHAMAR` controla a visibilidade e o acesso ao SHAMAR. O padrão é desligado; para religar, defina a variável como `true` na Vercel e faça um novo deploy, pois variáveis `NEXT_PUBLIC_` são incorporadas no build.
- A flag controla o card da Home, o acesso rápido de Finanças, o resumo da Jornada, o benefício da tela de upgrade, os textos dos modais e e-mails, os rótulos do histórico de e-mails, o menu e toggle do admin e as rotas de aluno/admin. O cron `shamar-index` permanece agendado, mas retorna `skipped` depois de validar a autorização enquanto a flag estiver desligada.
- A Home agora exibe, nesta ordem: Finanças, Patrimônio, Educação, Meu Diagnóstico e Comunidade; o card SHAMAR volta ao final da lista quando a flag é ligada.
- `hasPatrimonyAccess(profile)` centraliza a regra de acesso: admin ou tier `MOVIMENTO`, `ACELERACAO` ou `AUTOGOVERNO`. Perfis `DESPERTAR`, inclusive da turma `diagnostico`, seguem para `/upgrade`.

## Investimentos — dados de mercado (Etapa 8)

- A migration `scripts/migrate-investimentos-etapa-a.sql` cria as tabelas isoladas de investimentos e mercado. Foi aplicada em produção em 07/11/2026 após backup completo e validação transacional.
- Fontes verificadas em 2026-11-02:
  - BCB SGS: JSON com `data` em `dd/MM/aaaa` e `valor` string; séries 12 CDI, 11 Selic, 433 IPCA e 1 PTAX venda.
  - brapi: `results[0].regularMarketPrice` numérico e `regularMarketTime` ISO. O cron exige `BRAPI_TOKEN` e trata a ausência sem erro 500.
  - Tesouro Transparente: recurso CSV `precotaxatesourodireto.csv`, separado por `;`, decimal com vírgula; cabeçalhos `Tipo Titulo`, `Data Vencimento`, `Data Base`, `Taxa Compra Manha`, `Taxa Venda Manha`, `PU Compra Manha`, `PU Venda Manha`, `PU Base Manha`. A URL fica em `TESOURO_PRICES_CSV_URL`; para reencontrá-la, abra Tesouro Transparente > Dados Abertos e pesquise “Taxas dos Títulos Ofertados pelo Tesouro Direto”.
  - CVM: ZIP mensal `inf_diario_fi_AAAAMM.zip`, CSV `;`; em outubro/2026 os cabeçalhos incluem `CNPJ_FUNDO_CLASSE`, `DT_COMPTC` e `VL_QUOTA`. O parser também aceita o legado `CNPJ_FUNDO`.
- Crons UTC: índices `22:00` seg–sex; B3 `22:15` seg–sex; Tesouro `22:30` seg–sex; CVM `11:00` seg–sáb; reavaliação `23:00` diária. Todos exigem `CRON_SECRET` e têm `maxDuration = 300`.
- Falha de fonte não zera posição: mantém-se o último valor persistido. O backfill inicial do BCB começa em `2016-01-01`, em janelas máximas de cinco anos.

## Investimentos & Patrimônio 2.0

### Banco, autoria e acesso

- O Bloco 1 estende Patrimônio com autoria, marcos do aluno, plano de ação e snapshots mensais em `scripts/migrate-patrimonio-2-etapa-a.sql`. O Bloco 2 fica em `scripts/migrate-investimentos-etapa-a.sql` e cria `investment_goals`, `investment_positions`, `investment_movements`, `investment_policies`, `investment_import_batches`, `investment_coin_claims`, `investment_monthly_values`, `market_quotes` e `market_index_series`.
- Todas as tabelas novas têm RLS. Alunos autenticados acessam apenas as próprias linhas e somente quando `patrimony_has_access()` permite (tiers MOVIMENTO, ACELERACAO e AUTOGOVERNO). Admins usam políticas próprias e a atuação em nome do aluno fica auditada. `investment_coin_claims` é exclusivamente service role; cotações e índices são leitura global para usuários autenticados.
- Posições, movimentos, política e ações guardam autoria. A política é imutável: cada edição insere uma nova versão; o trigger define versão, data e papel do autor. Aluno não pode sobrescrever a palavra do mentor.
- O dashboard do mentor espelha hub, carteira, detalhe, reserva, política, calendário e importação B3 em `/admin/users/[id]/investimentos/**`.

### Fontes, atualização e configuração

- Índices: BCB SGS (CDI 12, Selic 11, IPCA 433 e PTAX venda 1). B3: brapi. Tesouro: CSV do Tesouro Transparente. Fundos/previdência: informe diário da CVM.
- Variáveis obrigatórias de operação: `CRON_SECRET`, `BRAPI_TOKEN` e `TESOURO_PRICES_CSV_URL`. Para reencontrar o CSV, acesse Tesouro Transparente → Dados Abertos e procure “Taxas dos Títulos Ofertados pelo Tesouro Direto”; confirme os cabeçalhos antes de trocar a URL.
- Horários UTC em `vercel.json`: índices 22:00 seg–sex, B3 22:15 seg–sex, Tesouro 22:30 seg–sex, CVM 11:00 seg–sáb e reavaliação 23:00 diária. O snapshot do Patrimônio roda 06:00 UTC no dia 1º.
- A origem do valor fica explícita (`b3`, `tesouro`, `cvm`, `bcb`, `estimado` ou `manual`). Falha externa preserva o último valor válido; nunca grava zero por indisponibilidade da fonte.

### Cálculos e política

- Curvas CDI/Selic acumulam fatores diários sobre os fluxos. Prefixado usa `(1 + taxa a.a.)^(dias úteis/252)`. IPCA+ combina inflação mensal proporcional com a curva prefixada; ausência do mês usa projeção sinalizada.
- Retorno mensal usa Dietz simplificado: `resultado = saldo final − saldo inicial − fluxos líquidos`; percentual = resultado dividido por `saldo inicial + fluxos/2`. Valores são brutos, sem IR, come-cotas ou taxas.
- No balanço, folga de curto prazo = ativos disponíveis em até 30 dias / dívida que vence em 12 meses. Independência = renda passiva estimada (`0,5%` ao mês dos ativos produtivos) / custo de vida.
- Posições ativas entram no total de ativos e nos ativos produtivos do Patrimônio. Reserva soma posições do objetivo `reserva_liquidez` e ativos manuais ainda não migrados; `migrated_from_asset_id` impede dupla contagem. Snapshots de marco são v2 e guardam objetivos e posições; leitores continuam aceitando v1.
- Política padrão: 6 meses de Reserva de Liquidez; renda variável só após a reserva; máximo de 10% em renda variável; reserva com liquidez diária e baixo risco; até R$ 250 mil por instituição coberta pelo FGC.

### ZeroCoins, marcos e decisões

- Há três claims idempotentes: `investment_first` (+100 no primeiro aporte elegível), `investment_month` (+20 uma vez por mês com aporte de ao menos R$ 50) e `reserve_month_reached` (+50 por novo mês inteiro de reserva, até a meta). A tabela de claims e `award_coins` evitam duplicidade.
- Marcos podem ser criados pelo aluno ou mentor e registram autoria, métricas e snapshot. O Antes × Agora inclui `reserve_months` somente quando os dois pontos possuem o indicador.
- Resgates registram motivo e sentimento. Quando o aluno escolhe esperar, nenhum movimento é criado: surge uma ação `resgate_adiado` com contexto, visível no plano e no card “Decisões de investimento recentes” do mentor.

### Migração do Patrimônio

- A migração é sempre explícita pelo aluno ou mentor. `GET /api/investments/migrate-from-patrimony` lista ativos manuais elegíveis; `POST` cria posição manual e aporte `migracao_patrimonio`, depois arquiva o ativo com data. Objetivo sugerido: Reserva de Liquidez para `reserva` e Independência financeira para `investimento`, ajustável antes de confirmar.
- O índice único de `migrated_from_asset_id`, a validação de propriedade e o rollback compensatório evitam duplicidade. Nunca executar migração em lote automaticamente.
- Novos ativos financeiros não são mais criados em Patrimônio; itens antigos continuam editáveis até a migração. A tela de ativos mostra posições sincronizadas por objetivo.

### Importação da B3

- O fixture real e anonimizado fica em `src/modules/investments/domain/__fixtures__/b3-posicao-exemplo.xlsx`. As abas encontradas são `Acoes`, `BDR`, `Fundo de Investimento`, `Renda Fixa` e `Tesouro Direto`; as contas da cópia versionada foram substituídas por zeros sem alterar abas ou cabeçalhos.
- `investments.b3.js` encontra cabeçalhos pelo texto normalizado, ignora totais e concilia por ticker, código ISIN do Tesouro ou instituição/produto/vencimento da renda fixa. O fixture produz 6 posições úteis.
- `POST /api/investments/import/preview` aceita somente `.xlsx` de até 5 MB, processa em memória com `exceljs` e não persiste o arquivo. `POST /api/investments/import/commit` recebe novamente os itens confirmados, grava o lote, posições e movimentos `b3_import`, e tenta revalorizar sem transformar uma falha de cotação em falha da importação.
- Itens importados não recebem `investment_month`; apenas `investment_first` pode ser concedido quando não existia posição anterior. A UI exige objetivo nos itens novos e decisão explícita nos itens `CONFIRMAR`.

### Aplicação e rollback

1. `scripts/migrate-patrimonio-2-etapa-a.sql` e `scripts/migrate-investimentos-etapa-a.sql` já estão aplicados em produção. Não reaplique sem novo preflight.
2. Em 07/11/2026, antes da migration de Investimentos, foi gerado o backup `backups/backup_zeroapp_20261107_064935.sql`, com 3.457.002 bytes e SHA-256 `7e9bad28cdbe4bc71e182e1c94162e3a8e0eba97a8bfdf677ef91b164b3323be`; a cópia local está com permissão `600` e ignorada pelo Git.
3. O ambiente possui default grants amplos. Por isso a migration agora revoga `ALL` também de `authenticated` antes de conceder o conjunto mínimo. Em produção a correção foi aplicada imediatamente, antes de qualquer linha ser criada, e os grants foram conferidos tabela por tabela.
4. I1–I10 passaram em produção dentro de transações individuais com `ROLLBACK`. A conferência final mostrou zero linhas nas nove tabelas novas, zero resíduos de QA e contagens inalteradas no Patrimônio (2 settings, 2 marcos e 4 compromissos).
5. Antes de promover o app, configure as três variáveis e rode cada cron uma vez para backfill/verificação. Faça a liberação inicial de Investimentos de forma controlada.
6. Rollback do app: reverta o merge. Rollback de banco: `scripts/rollback-patrimonio-2-etapa-a.sql` para o Bloco 1; `scripts/rollback-investimentos-etapa-a.sql` para o Bloco 2. O rollback de Investimentos remove tabelas e só pode ser usado quando não houver dados reais. As claims de coins são preservadas deliberadamente.

`NEXT_PUBLIC_FEATURE_INVESTMENTS` controla a liberação aos alunos e fica desligada por padrão. Com a flag ausente ou diferente de `true`, o card não aparece na Home, páginas de aluno redirecionam para `/app` e APIs de aluno respondem `404 feature_disabled`; administradores continuam acessando as rotas do mentor para QA.

### Pendências e limites

- QA autenticado de interface Q1–Q13, crons manuais e backfill ainda estão pendentes. A migration e os testes SQL I1–I10 já foram concluídos em produção; os testes SQL usaram `ROLLBACK` e não deixaram dados.
- A auditoria npm em 07/11/2026 reportou vulnerabilidades no stack (incluindo Next.js). Na árvore do `exceljs`, `brace-expansion` foi fixado no lockfile em 1.1.21; permanece a vulnerabilidade moderada de `uuid` 8.x, em funções que esta rota não usa. A rota do ZeroApp usa somente leitura de XLSX, limitada a 5 MB. Não foi executado `npm audit fix`, pois as demais correções sugeridas incluem mudanças potencialmente incompatíveis; tratar em atualização de dependências separada antes da promoção.
- Cripto e COE usam cadastro manual em “Outro”; não há tela especializada. IR, come-cotas, taxas, suitability, recomendação, Open Finance e integração direta com corretoras estão fora do escopo.

## Atualização 2026-11-21 — RLS de criação administrativa de objetivos MAVF

- A policy `mavf_objectives_admin_insert_all` permite que usuários autenticados com `profiles.role = 'admin'` ou `profiles.is_admin = true` criem objetivos MAVF em nome de outro usuário.
- O schema-base `mavf-objectives.sql` e a migration incremental `scripts/migrate-mavf-objectives-admin-write-rls.sql` usam a mesma definição.
- A migration foi aplicada em produção de forma idempotente e a policy foi confirmada em `pg_policies` com comando `INSERT` e role `authenticated`.

## Atualização 2026-11-29 — Exploração de design: sistema B3 (Área do Investidor) aplicado ao ZeroApp

- **Nada foi implementado no código real ainda.** Houve uma tentativa de aplicar os tokens de tipografia direto em `styles/theme.css` + `app/layout.js` (e um sweep de `'Sora'`/`'Playfair Display'` hardcoded em 9 arquivos), mas foi revertida a pedido (`git revert`, commits `0fa0729`/`20ab177`) porque o acordo agora é: validar tudo no mockup antes de tocar em código, e eu não commito/pusho nada sem autorização explícita.
- Toda a exploração está num canvas de mockup (Design Artifact, não faz parte do repositório): **https://claude.ai/artifact/MWRQrF6tPUBtsEnFBpxHzq** — artboards Desktop, Mobile Web, iOS, Android (PWA instalado), um componente de tela compartilhado, e dois guias de estilo (exploração de fontes + spec final da tipografia B3).
- Decisões de produto já tomadas nessa exploração:
  - **Tema claro (light) continua padrão do produto**; dark vira opção do usuário (toggle), não substituição. Isso elimina o maior risco de quebra que tinha sido mapeado (recolorir `--bg`/`--text` globalmente).
  - Tipografia inspirada na Área do Investidor B3: como `B3 Sans Text`/`B3 Sans Display` são fontes proprietárias da B3 (confirmado via busca — sem licença pública, não podem ser copiadas), as substitutas decididas são **Inter + IBM Plex Sans** (texto/UI) e **Inter Tight + Manrope** (títulos de destaque), com Montserrat como apoio pontual.
  - Hierarquia de texto no tema claro por peso + cor (não por tamanho grande): títulos/valores em `#002C63`, valor em destaque `#001560`, texto de apoio `#666E7A`, links `#0063DE`, números sempre com `tabular-nums`.
  - Ícones: trocar emoji por **Material Symbols Outlined** (não lucide-react, que era a outra opção em aberto) — resolve a pendência #1 do documento B3 original.
- Achado técnico relevante para quando formos implementar de verdade: boa parte do app **não usa o token `--font-body`/`--font-display`**, tem `'Sora'`/`'Playfair Display'` escrito direto no componente (confirmado em `finance-app-page.jsx`, `admin-page.jsx`, `login-page.jsx`, `app/globals.css`, 2 CSS modules e o canvas do gráfico da roda em `WheelChart.jsx`). Qualquer fase de implementação de tipografia precisa varrer esses arquivos, não só o `theme.css`. Templates de email (`src/lib/email/templates`) usam fonte de sistema e não são afetados.
- O teste real foi executado dentro de transação: um admin inseriu um objetivo para outro usuário, o `ROLLBACK` foi concluído e a conferência final confirmou zero linhas de QA persistidas.

## Atualização 2026-11-29 (continuação) — Renomeação para "Finanças do Zero" + plano de fases

- **Decisão de produto:** o app vai ser renomeado de "ZeroApp" para **"Finanças do Zero"**.
- Criados 9 SVGs da logo nova em `public/brand/` (ícone "FZ" em quadrado verde arredondado + wordmark): `fz-icon.svg`, `fz-icon-maskable.svg` (safe-zone pra ícone adaptativo Android/PWA), `fz-icon-mono.svg` (1 cor, recorte vazado), `fz-logo-horizontal-dark.svg`/`-light.svg`, `fz-logo-stacked-dark.svg`/`-light.svg`, `fz-wordmark-dark.svg`/`-light.svg`. Validados visualmente via screenshot headless antes de entregar. **Ainda não referenciados em nenhum lugar do app** (manifest, layout, componentes) — só os arquivos existem.
- Criado `docs/plano-fases-redesign-b3-e-renomeacao.md` com todas as fases de implementação do redesign B3 + da renomeação (Fase 0 a 6, da marca até QA/performance), cada uma com nível de risco e ordem de dependência. **Nenhuma fase foi iniciada** — é só o plano, por pedido explícito do Jackson ("cria todas as fases, mas não inicia ainda"). Esse arquivo é a referência pra retomar quando a implementação começar.
- Também corrigido no mockup (não no código real): um bug onde `font: ... inherit;` dentro do atalho `font` é CSS inválido (palavra-chave global não pode ser sub-valor de shorthand) e fazia o navegador descartar a declaração inteira, deixando textos pequenos (menu lateral, badges, legendas) caírem no padrão do navegador — corrigido trocando por `var(--zr-font-ui)` em 18 ocorrências no `zr-theme.css` do mockup. Vale verificar se esse mesmo padrão existe em CSS real do projeto quando formos implementar.

## Atualização 2026-11-29 (continuação 2) — Ambiente de teste (Vercel CLI) + Fase 0 iniciada

- **Novo processo de validação, em vigor a partir de agora:** antes de qualquer commit, rodar `npm install` (se preciso), `npx eslint .`, `npm test` (vitest) e `npm run build`. Só commitar se os quatro passarem.
- **Ambiente de teste via Vercel CLI**, pedido pelo Jackson pra testar antes de subir pro GitHub/produção: a CLI (`npx vercel`) foi autenticada via token da Vercel (credencial salva no ambiente da sessão, nunca visível pra mim), o checkout foi linkado ao projeto real (`jacksons-projects-7f9c7f12/zeroapp`), e `vercel deploy` (sem `--prod`) publica um Preview deployment de verdade — mesmas variáveis/Supabase de produção, mas isolado (`environment: "preview"`, nunca afeta a `main`). Esse deploy é feito direto dos arquivos locais da sessão, **não depende de `git push`** (que tem um bloqueio à parte do classificador de permissões do Claude Code).
- **Fase 0 (renomeação ZeroApp → Finanças do Zero) iniciada**, seguindo `docs/plano-fases-redesign-b3-e-renomeacao.md`. O que já foi feito (código real, ainda não commitado quando esta entrada foi escrita):
  - `app/layout.js`: `title`, `applicationName`, `appleWebApp.title`, meta `apple-mobile-web-app-title`.
  - `public/manifest.json`: `name`, `short_name`.
  - `public/sw.js`: título padrão da notificação push.
  - Varredura completa de texto visível "ZeroApp" → "Finanças do Zero" em ~25 arquivos (páginas, componentes, templates de e-mail, disclaimers, service worker, push, log de atividade admin, metadado do XLSX exportado, README) — lista completa e o que foi deliberadamente deixado de fora (nomes de arquivo, identificadores internos, scripts SQL já aplicados, docs internos) está no próprio `docs/plano-fases-redesign-b3-e-renomeacao.md`, seção Fase 0.
  - Teste `src/lib/email/templates/access-emails.test.js` atualizado em conjunto (3 asserts que checavam texto antigo).
  - Validado: lint limpo, 132 testes passando, build de produção sem erro, e um Preview novo na Vercel com a renomeação pra conferência visual.
  - **Ícones regenerados:** `public/icons/manifest-icon-{192,512}-{light,dark}.maskable.png` e `public/icons/apple-icon-180-{light,dark}.png` (6 arquivos) e `public/logo-zeroapp-light.png` (logo inline 1000×1000) foram recriados a partir do `fz-icon-maskable.svg`/`fz-icon.svg` via `sharp` (que rasteriza SVG nativamente neste ambiente — não precisou de nenhuma ferramenta externa). Mesmo nome, tamanho e formato dos arquivos antigos (apple-icon sem canal alfa, como a Apple recomenda). Conferidos visualmente antes de validar.
  - Os arquivos `logoZeroApp.png`/`.svg`/`logoZeroAppBranco.png` na raiz do repo são **órfãos** (não referenciados em nenhum lugar do código) — deixados como estão.
  - Validado de novo depois dessa mudança: lint limpo, 132 testes, build de produção sem erro, novo Preview na Vercel com os ícones: https://zeroapp-2vedy92t3-jacksons-projects-7f9c7f12.vercel.app
  - `RESEND_FROM_NAME` atualizada na Vercel via CLI (autorizado pelo Jackson) de "ZeroApp" para "Finanças do Zero", em Production e Preview, mantendo o tipo "Config" original. Só passa a valer em produção no próximo deploy (deployments já rodando mantêm o valor antigo até lá).
  - **Fase 0 completa e commitada** na branch `claude/nice-brahmagupta-qsrhy5` (autorizado pelo Jackson).
- **Correção no mockup:** o badge de logo no canto do canvas (Main.dc.html/PhoneHome.dc.html) ainda mostrava o placeholder antigo "Z" de um letreiro só, não a marca "FZ" de verdade — mesmo verde (`#00C853` em todo lugar, sem divergência de hex, confirmado inclusive contra o que a skill `fz-ux` já documentava), mas conteúdo desatualizado. Corrigido para "FZ" branco sobre o mesmo verde, igual ao `public/brand/fz-icon.svg`.
- **Skills do projeto atualizadas (`fz-nucleo` e `fz-ux`):** como pedido pelo Jackson, a renomeação e o novo sistema B3 viraram conhecimento persistente do projeto, não só desta conversa. Como essas skills são sincronizadas (cópia local em `/root/.claude/skills/synced/...`, não editável de forma permanente por aqui), usei a skill `skill-creator` para: copiar pra um local editável, atualizar o conteúdo (nota de renomeação em `fz-nucleo` + `references/zeroapp.md`, e uma seção nova inteira "SISTEMA B3 / FINANÇAS DO ZERO" em `fz-ux` com a tipografia, hierarquia de cor, ícones, decisão de tema e o aviso de que nada disso foi implementado no código ainda), empacotar como `.skill` e mandar os dois arquivos pro Jackson — ele precisa clicar "Save skill" em cada um pra valer de verdade no perfil dele.
  - Também notei e documentei uma divergência pré-existente (não causada por mim): `fz-nucleo/references/zeroapp.md` descreve uma arquitetura de monorepo (React+Vite/Express/Prisma) que não bate com o repositório real (Next.js+Supabase+Vercel). Deixei um aviso explícito no arquivo em vez de tentar reconciliar sozinho — fora do escopo pedido.

## Atualização 2026-11-29 (continuação 3) — Fase 1 implementada (tipografia + ícones)

- Reaplicado o diff de tipografia que já tinha sido testado e revertido antes (ver entrada anterior): `app/layout.js` carrega Inter/IBM Plex Sans/Inter Tight/Manrope/Montserrat/Material Symbols Outlined (Sora e Playfair Display removidas — nada mais as usava depois da varredura). `styles/theme.css` com os tokens novos (`--font-body`, `--font-display`, `--font-support`, `--text-2xs`..`--text-lg`, `--value-strong`, `--link`) e `--text`/`--text2`/`--text3` recoloridos pra hierarquia marinho/cinza.
- Varredura dos mesmos 9 arquivos com `'Sora'`/`'Playfair Display'` hardcoded, confirmada zero ocorrência restante.
- Ícones: emoji trocados por Material Symbols Outlined em `BottomNav.jsx`, `NavigationCard.jsx` e `app/app/page.js`. Teve que ajustar `.hub-nav-card-icon`/`.hub-nav-card-lock` em `theme.css` pra não perder o tamanho grande (clamp 40–56px) que o grid da Home já usava — se eu só tivesse somado a classe `.material-symbols-outlined` (que fixa `font-size: 20px`), ela teria vencido a cascata e encolhido os ícones da Home sem querer. Resolvido incorporando as propriedades da fonte de ícone direto nas classes existentes, sem precisar de uma segunda classe.
- Validado: lint limpo (1 warning benigno, intencional — `display=block` no link do Material Symbols), 132 testes, build de produção sem erro.
- Deploy de Preview na Vercel feito, mas **não consegui conferir visualmente por screenshot automático** — a URL de preview muda de hash a cada deploy e este ambiente não libera hosts `*.vercel.app` dinamicamente (só hosts exatos, sem wildcard). Pedi pro Jackson conferir a preview manualmente.
- **Nada commitado ainda desta fase** — aguardando autorização e a conferência visual do Jackson.
- **Tentativa de conferir a preview por screenshot automático:** não deu. Liberei o host específico da preview no ambiente (`update_environment`), mas o proxy segue recusando com 403 pro Node/Playwright nesse host mesmo depois disso — inconsistente com o `curl`, que passa (recebe um 302, que é o próprio Vercel redirecionando pra tela de login por causa da proteção padrão de Preview deployment). Ou seja, mesmo contornando o proxy eu cairia na tela de login da Vercel, não no app, porque não estou autenticado lá. Conclusão: conferência visual de Preview continua precisando ser manual (o Jackson já pegou um bug real assim — o badge "Z" antigo no mockup).

## Atualização 2026-11-29 (continuação 4) — Fase 2 implementada (componentes base, aditivo)

- Novo arquivo `styles/design-system.css` (importado em `app/layout.js`) com as classes `.fz-*` dos componentes (card/card-hero, cabeçalho de card, barra-resumo, chips, seletor de período, badge, notificação, card de movimentação) — todas construídas em cima dos tokens que a Fase 1 já criou (`--text-2xs`..`--text-lg`, `--link`, `--value-strong`) mais os tokens legados (`--green`, `--radius-xl`, `--shadow-card`), sem precisar inventar nada novo.
- Componentes React novos em `components/design-system/` (`Card`, `CardHeader`, `ResumoBar`, `Chips`, `PeriodSelector`, `Badge`, `NotificationItem`, `MovementCard`) e `components/providers/PrivacyProvider.jsx` + `components/ui/Valor.jsx` pro modo privacidade — `Valor` reaproveita o `formatBRL` que já existia em `src/modules/patrimony/domain/patrimony.money.js` em vez de reinventar formatação de moeda.
- **Nada disso é usado em nenhuma tela ainda** (por isso o risco é baixo) — nem o `PrivacyProvider` foi adicionado em `app/layout.js`, fica pra Fase 4 quando algo de verdade for renderizar `<Valor/>`.
- Nomenclatura: usei o prefixo `fz-` (Finanças do Zero), não `b3-` nem `zr-` — mantendo o mesmo cuidado de não colocar "B3" no código real que o Jackson já tinha pedido antes.
- Validado: lint limpo (mesmo warning benigno do Material Symbols), 132 testes, build de produção sem erro. Sem teste de render novo — o projeto não tem `@testing-library/react` configurado e nenhum teste existente cobre componente React, só lógica.
- **Fase 1 e Fase 2 commitadas juntas** (`7b968bd`) na branch `claude/nice-brahmagupta-qsrhy5` (autorizado pelo Jackson).

## Atualização 2026-11-29 (continuação 5) — Fase 3 implementada (gráficos)

- Decisão tomada nesta fase: **SVG puro**, não Chart.js/recharts/d3 — zero dependência nova, reaproveita exatamente o padrão já validado no mockup, e combina com o espec B3 (minimalista, sem tooltip/eixo). A pendência de `npm audit` já registrada numa atualização anterior deste handoff também pesou contra somar mais uma dependência.
- `components/charts/`: `DonutChart.jsx`, `BarChart.jsx`, `LineChart.jsx`, `ChartWrapper.jsx` (ponto único de entrada por `type`, com estado vazio). Todos usam `usePrivacy()` direto e só os tokens de cor que já existem (`--green`, `--red`, `--text`, `--border`).
- **Ainda não usados em nenhuma tela real** — isso só acontece na Fase 4.
- Validado: lint limpo, 132 testes, build sem erro. Não montei um teste de render isolado pra esses componentes (o projeto não tem `jsdom`/RTL nem um bundler solto disponível, e instalar um só pra esse teste único não parecia valer a pena) — a conferência visual real fica pra Fase 4, quando esses gráficos aparecerem pela primeira vez numa tela de verdade.
- Depois disso: Fases 1+2 validadas de novo e commitadas juntas (`7b968bd`), autorizado pelo Jackson.

## Atualização 2026-11-29 (continuação 6) — Fase 4 implementada (piloto desktop em `/financas`)

- **Rota escolhida: `/financas`** (não `/app`) — é a tela que o mockup B3 foi desenhado em torno, os 3 gráficos da Fase 3 mapeiam direto pro propósito real dela.
- **Decisão de arquitetura:** `finance-app-page.jsx` (o componente mobile existente) tem **4412 linhas** — editar por dentro pra enfiar um shell desktop seria risco desnecessário. Criei um componente desktop novo e separado (`src/modules/finance/presentation/finance-desktop-pilot.jsx`) que busca seus próprios dados, e só toquei `app/financas/page.js` (18 linhas) pra alternar entre os dois via CSS (`.fz-mobile-only`/`.fz-desktop-only`, breakpoint 1024px, novo em `styles/design-system.css`). **Abaixo de 1024px o mobile é exatamente o de sempre, zero linha do `finance-app-page.jsx` foi tocada.**
- O componente desktop só dispara sua própria chamada de API (`/api/finance/year`) quando a media query de fato bate (`window.matchMedia`), pra não duplicar requisição em quem está no mobile.
- `src/modules/finance/application/finance-desktop-pilot-view.js`: função pura que transforma o `summary` de `/api/finance/year` (endpoint já existente, usado pela exportação anual) nos formatos que os 3 gráficos da Fase 3 esperam — composição do mês, saldo dos últimos 6 meses, evolução acumulada. Extraí essa lógica do componente pra poder testar de verdade (não só lint/build): `finance-desktop-pilot-view.test.js`, 5 casos (corte por mês atual, acumulado, mês parcial, bloco sem dado).
- Dados do piloto são **100% reais do usuário** (via API já existente), nada fabricado.
- Validado: lint limpo, **137 testes** (132 + 5 novos), build sem erro (`/financas` foi de 825 B pra 5.39 kB, aumento modesto). Preview nova publicada.
- **Correção de escopo pedida pelo Jackson:** a primeira versão só trazia resumo/gráficos (leitura) — faltava a função principal da tela, **preencher o mês**. Adicionado:
  - `finance-month-editor.js` (lógica pura de edição: add/remove/editar item e grupo/subcategoria de contas, navegação de período) com **14 testes**.
  - `finance-desktop-editor.jsx`: editor completo dos 6 blocos no desktop, linhas editáveis, navegação de mês, salvamento automático via o mesmo `POST /api/finance/month` que o mobile usa.
  - Marcar "realizado" usa a mesma ação `toggle_realized` do mobile (preserva avaliação de ZeroCoins e eventos de feed `month_complete`/`goal_reached` no backend) — toast de moeda e `zero:coins-updated` replicados exatamente.
  - Decisão de usabilidade (autorizada: "desktop pode ser diferente, mobile outro"): botão de excluir simples em vez de swipe; sem os diálogos "replicar pros demais meses" (conveniência, não núcleo).
  - **Não replicado** (fora do escopo de "preencher o mês", mobile continua com tudo): resgate de código do Workshop, banner de personificação admin, acesso Mavf/Patrimônio.
- Validado de novo: lint limpo, **151 testes** (137 + 14), build sem erro (`/financas` → 7.88 kB).
- **Conferência visual real ainda pendente** — precisa abrir `/financas` numa tela ≥1024px (celular/tablet estreito não muda nada, continua o `finance-app-page.jsx` de sempre).
- **Commitado e pushado**, autorizado pelo Jackson. Commit `46f17e5` em `claude/nice-brahmagupta-qsrhy5`. Jackson confirmou a conferência visual da Preview.

## Atualização 2026-11-29 — Fase 5, Parte A: shell desktop generalizado pra /app, /jornada, /conteudo, /perfil

- Autorizado por: "conferi a preview, pode seguir pra fase 5".
- `DesktopNav` (trilho lateral) extraído de `finance-desktop-pilot.jsx` pra `components/design-system/DesktopNav.jsx` — componente único, reusado em todas as rotas.
- `.fz-desktop-shell`/`.fz-desktop-nav`/`.fz-desktop-content` (`styles/design-system.css`) reescritos pra não ter layout nenhum fora de `@media (min-width:1024px)` — seguros por padrão. Diferença importante da Fase 4: lá a árvore inteira era duplicada (componente desktop separado) porque Finanças mobile é DOM imperativo. Aqui as 4 rotas são React comum, então a mesma árvore de conteúdo só passou a ser envolvida pelo shell, sem duplicar estado/chamada de API.
- Em `/app`, `/jornada`, `/conteudo`, `/perfil`: `AppHeader` continua no topo (perfil/coins/tier/logout preservados em qualquer largura — decisão consciente, diferente do piloto de Finanças que não usa `AppHeader`). `BottomNav`/`BottomNavHub` movido pra dentro de `.fz-mobile-only` (substituído pelo trilho lateral em ≥1024px). `FAB`/modais continuam sempre visíveis. Removido o espaço vazio que sobrava embaixo no desktop (`padding-bottom` que era reservado pro Bottom Nav).
- **Não alterado**: nenhuma lógica, hook, chamada de API, nem o comportamento mobile — só chrome/layout, e só acima de 1024px.
- Descoberta relevante pra Parte B (toggle dark): o app já teve tema escuro completo até a entrega "Redesign completo Light Mode v2" (13/06/2026), que trocou tudo pra light e **forçou `data-theme='light'` em 4 arquivos** (`finance-app-page.jsx`, `login-page.jsx`, `admin-page.jsx`, `AppHeader.jsx`) pra impedir que `zeroapp-theme=dark` antigo no `localStorage` de usuários reativasse um escuro que não existe mais em CSS — os tokens dark antigos foram removidos de verdade. Não há nada pra "religar"; a paleta dark da Parte B precisa ser desenhada do zero. Detalhes em `docs/plano-fases-redesign-b3-e-renomeacao.md`.
- Validado: lint limpo, 151 testes (nenhum novo necessário, mudança é só JSX/CSS estrutural), build sem erro (62 rotas).
- Preview nova: `https://zeroapp-j681qq0em-jacksons-projects-7f9c7f12.vercel.app`.
- Conferência visual confirmada pelo Jackson. Commitado e pushado (`0ec2c8d`).

## Atualização 2026-11-29 — Fase 6: QA, acessibilidade e performance

- Autorizado por: "pode começar a fase 6" (Parte B/dark explicitamente pausada por ora: "não mexe com isso agora").
- **Contraste**: auditei `--text`/`--text2`/`--text3`/`--value-strong`/`--link` contra `--bg`/`--bg-card` com cálculo WCAG real (luminância relativa), não no olho. Achado importante: `--text3` (`#8A94A0`, valor que a própria Fase 1 introduziu junto com `--text`/`--text2`) só chegava a **2.85:1 em `--bg` e 3.08:1 em `--bg-card`** — bem abaixo do mínimo AA de 4.5:1 pra texto normal, usado em ~25 arquivos (vários fora do escopo deste redesign: admin, shamar, mavf, investimentos, patrimônio). Corrigido pra `#636B73` (**5.01:1 / 5.41:1**). Limitação matemática que documentei direto em `styles/theme.css`: nesse fundo bem claro, `--text2` já está perto do próprio limite (4.77:1), então matematicamente não existe um cinza mais claro que `--text2` que ainda cumpra 4.5:1 — por isso `--text3` convergiu pra perto de `--text2`.
- **`:focus-visible`**: o app já tinha praticamente nenhum foco customizado (achei 1 regra, em `.hub-nav-card`). Confirmei que nenhum componente das Fases 1-5 remove o outline padrão do navegador (sem bug introduzido). Adicionei foco customizado só no elemento novo mais usado agora, `.fz-desktop-nav__item` (trilho lateral, em 5 rotas), no mesmo padrão de `.hub-nav-card`.
- **`prefers-reduced-motion`**: nenhuma das Fases 1-5 adicionou animação nova. Adicionei uma regra global em `app/globals.css` que encurta qualquer animação/transição do app pra ~instantâneo quando o usuário pede menos movimento no sistema — cobre as pré-existentes (ex. `pulseCurrent` em `/jornada`) sem precisar tocar cada uma.
- **Peso das fontes** (achado grande): `IBM Plex Sans` e `Manrope`, carregados desde a Fase 1, **nunca chegavam a renderizar** — `--font-body`/`--font-display` listam `'Inter'`/`'Inter Tight'` primeiro, e como eles sempre carregam com sucesso (mesma requisição), o fallback nunca é acionado. `--font-support` (`Montserrat`) tem **zero usos** em todo o código (token da Fase 1 nunca aplicado em nenhuma tela). Peso 300 do Inter também tem zero usos. Removi da requisição de fonte principal (`app/layout.js`): `IBM Plex Sans` (4 pesos), `Manrope` (2 — só no app principal; o Portal carrega o seu próprio Manrope, intocado), `Montserrat` (2) e `Inter` 300 — **9 de 17 arquivos de fonte**, mantendo os nomes como fallback-só-texto em `styles/theme.css` (custo zero, sem efeito visual).
- **Fontes antigas** (`Sora`/`Playfair Display`): reconfirmado zero ocorrências em todo o projeto.
- Validado: lint limpo, 151 testes, build sem erro.
- Preview nova: `https://zeroapp-jqri9a6ba-jacksons-projects-7f9c7f12.vercel.app`.
- Conferência visual confirmada pelo Jackson. Commitado e pushado (`0ee1b91`).

Com isso, Fase 0 a Fase 6 estão todas commitadas. Única coisa pendente no plano: Fase 5, Parte B (toggle dark/light) — pausada a pedido do Jackson ("não mexe com isso agora").

## Atualização 2026-11-29 — 2 ajustes finos no trilho desktop (logo duplicado e ordem do "Você")

- Pedido do Jackson, com 2 screenshots: "a disposição do ícone do projeto está diferente com o mockup, existem dois ícones do logo, o ícone 'VOCÊ' está junto com as funções, deveria estar no final da coluna".
- **Logo duplicado**: desde a Fase 5.5, o `AppHeader` (sem fundo verde, mas ainda com seu próprio logo+nome "FZ Jackson") ficava lado a lado com o logo "FZ" do `DesktopNav` — dois logos na mesma tela. Escondido `.header-logo` do `AppHeader` em `@media (min-width:1024px)` (só o logo; coins/tier/avatar/logout continuam). `.header-content` passou a `justify-content:flex-end` nesse breakpoint pra esse cluster ficar colado à direita sem o logo à esquerda.
- **"Você" separado no final da coluna**: `DesktopNav` agora renderiza os 5 itens principais (Início/Finanças/Educação/Comunidade/Jornada) e o item "Você" separado, com a classe `.fz-desktop-nav__item--bottom` (`margin-top:auto`, empurra pro fim da coluna flex) — igual ao mockup.
- Validado: lint limpo, 151 testes, build sem erro.
- Preview nova: `https://zeroapp-4vt11zp6g-jacksons-projects-7f9c7f12.vercel.app`.

Mais 3 ajustes pedidos pelo Jackson em seguida, com 2 novos screenshots comparando mockup vs. app real:
- **"o ícone do logo deve ficar mais acima, a coluna do menu parece que tem um recuo superior"**: causa raiz — `AppHeader` renderizava ACIMA de `.fz-desktop-shell` (a linha inteira da tela), empurrando o trilho lateral (`DesktopNav`, dentro do shell) pra baixo da altura do header. Corrigido: `AppHeader` passou a ser o primeiro filho de `.fz-desktop-content` (dentro do shell, ao lado do trilho) nas 4 rotas (`/app`, `/jornada`, `/conteudo`, `/perfil`) — agora trilho e header começam na mesma altura, no topo de verdade. Mobile não muda (`.fz-desktop-content` continua sem efeito nenhum abaixo de 1024px).
- **"o nome do usuário ficou do lado esquerdo... no mockup existe uma saudação e o nome, e do lado direito apenas um círculo com a inicial"**: adicionei uma saudação por horário do dia ("Bom dia/Boa tarde/Boa noite, {nome}") no `AppHeader`, visível só em `@media (min-width:1024px)`, no lugar onde o logo (agora escondido) ficava. Do lado direito, escondi o texto do nome (`.user-name`) e compactei o botão "Sair" pra só ícone (reaproveitei o mesmo tratamento `⎋` que o mobile já usa em telas estreitas) — **a função de sair continua existindo**, só não tem mais o texto "Sair" escrito; é o único jeito de deslogar no app hoje (perfil não tem botão de logout próprio), então mantive sempre visível.
- **"os cards parecem mais deslocados para a direita, deveriam estar mais à esquerda"**: `.fz-desktop-content` tinha `margin:0 auto`, centralizando o conteúdo dentro do espaço restante (depois do trilho de 76px) — em telas largas isso deixava uma folga desigual (mais vazio a esquerda, contando o trilho, do que a direita). Removido o `margin:0 auto`: conteúdo agora começa colado ao trilho (só com o padding de 48px), sem centralizar.
- Validado de novo: lint limpo, 151 testes, build sem erro.
- Preview nova: `https://zeroapp-lgnhwjpwh-jacksons-projects-7f9c7f12.vercel.app`.
- Conferência visual confirmada pelo Jackson. Commitado e pushado (`0ef412d`).

## Atualização 2026-11-29 — Fase 5.5: dashboard financeiro vai pro Início, /financas fica só com os formulários

- Pedido do Jackson, com 3 screenshots (mockup original vs. app real): "na tela original do mockup não tem a barra verde superior e a página principal pode ficar os cards Meus 6 Blocos, Resumo do ano, Saldo por mês, Evolução do Lucro Primeiro como dashboard principal, esses cards saem da tela finanças, deixando apenas os formulários de construção da planilha financeira."
- **Dashboard (resumo + gráficos) movido de `/financas` pro Início (`/app`)**, só no desktop:
  - Extraí o dashboard (ResumoBar sticky + "Meus 6 Blocos" + "Resumo do ano" + "Saldo por mês" + "Evolução do saldo acumulado", com o hook `useAnnualSummary`) de `finance-desktop-pilot.jsx` pra um componente novo e independente, `components/finance/FinanceDesktopDashboard.jsx`.
  - `finance-desktop-pilot.jsx` (`/financas` desktop) ficou só com `<FinanceDesktopEditor/>` — exatamente o pedido ("deixando apenas os formulários").
  - `app/app/page.js` (Início): mobile não mudou em nada (continua `FinanceSummaryCard` + grid "Onde você quer ir?", agora dentro de `.fz-mobile-only`). Desktop ganhou `<FinanceDesktopDashboard/>` como conteúdo principal, com o grid de navegação **mantido** logo abaixo (decisão minha, não pedida explicitamente: sem ele, Patrimônio/Investimentos/Diagnóstico/SHAMAR ficariam sem link no desktop, já que não estão no trilho lateral de 6 itens — se preferir remover pra ficar 100% igual ao mockup, é só pedir).
- **Barra verde do `AppHeader` removida no desktop** (confirmado pelo print: o mockup não tem). Em vez de criar um componente novo, dei uma "pele" clara pro `AppHeader` existente só em `@media (min-width:1024px)` — mesmo perfil/coins/tier/logout, zero lógica nova, só fundo transparente em vez de verde e os chips (coins/tier/avatar) em verde-claro-sobre-branco em vez de branco-sobre-verde. Mobile não mudou em nada.
- **Não implementado** (fora do pedido, precisaria de trabalho novo de backend/UI que não foi pedido): busca (`1.240` no mockup parece ser o saldo de coins, não uma busca — mantive só o `CoinsDisplay` que já existia), sino de notificações (não existe sistema de notificações no app hoje), toggle sol/lua (isso é a Parte B da Fase 5, pausada).
- Validado: lint limpo, 151 testes, build sem erro.
- Ajuste pedido pelo Jackson: card "Meus 6 Blocos" renomeado pra "Minhas Finanças" em `components/finance/FinanceDesktopDashboard.jsx`.
- Validado de novo: lint limpo, 151 testes, build sem erro.
- Preview nova: `https://zeroapp-ctnrw5g89-jacksons-projects-7f9c7f12.vercel.app`.
- Conferência visual confirmada pelo Jackson. Commitado e pushado (`8d91b12`).

## Atualização 2026-11-30 — Proposta no mockup: tela de lançamentos (blocos retráteis + check simplificado)

- Pedido do Jackson, com screenshot do editor atual: "precisamos remodelar essa tela de lançamentos. o antigo conceito o usuario lança o valor previsto, e com um simples check a aplicacao já marca como realizado, faça com que os blocos principais collapse e uncolapse. Proponha primeiro no mockup uma proposta de tela com usabilidade, e conforme o Guia de Estilo da projeto Finanças do Zero."
- **Nenhum código real tocado** — proposta construída só no canvas de Design existente (`ZeroApp — Novo Shell Web + Mobile`, página "Light mode"), novo artboard `Financas-Editor-Proposta.dc.html`: https://claude.ai/artifact/6UXvGBqGxGRK4GeMZDpyqn#artboard-Financas-Editor-Proposta
- Proposta (interativa de verdade no mockup):
  - Cada bloco (Receitas, Se Pagar Primeiro, Doar, Investimentos, Desfrute, Contas) vira um acordeão: título clicável com seta, recolhido mostra um resumo (quantos itens, quantos realizados, valor total realizado) sem perder contexto.
  - Cada item só pede o **Previsto**. Marcar o checkbox "Realizado" já copia esse valor pro realizado automaticamente — sem digitar de novo. Se o valor real foi diferente, o campo de realizado fica editável ali mesmo (ajuste opcional).
- Usei os tokens reais do projeto (`--text #002C63`, `--text2 #666E7A`, `--green #00C853`, Inter/Inter Tight, Material Symbols) em vez de inventar cores novas.
- **Aguardando feedback do Jackson antes de levar pro código real** (`finance-desktop-editor.jsx`).

## Atualização 2026-11-30 — Início desktop: espaçamento dos cards, atalhos saíram do dashboard e foram pro trilho

- Pedido do Jackson, com 2 screenshots: "os cards estão juntos, mantenha um espaço entre eles igual o mockup, remova os ícones de atalho do dashboard, inclua o ícone meu diagnóstico e patrimônio no menu lateral".
- **Causa raiz dos cards colados**: `.fz-desktop-content` (`gap:20px`, flex coluna) só aplica esse espaçamento entre seus FILHOS DIRETOS. No Início, o `FinanceDesktopDashboard` (que retorna um fragment com vários cards soltos) estava todo dentro de UM `.fz-desktop-only` — um wrapper `display:block`, não flex — então os cards internos ficavam sem gap nenhum entre si. Corrigido com uma classe nova, `.fz-desktop-stack` (`display:flex;flex-direction:column;gap:20px`), aplicada nesse wrapper.
- **Atalhos "Onde você quer ir?" removidos do dashboard desktop** (ficavam redundantes — decisão minha da Fase 5.5 que o Jackson pediu pra reverter). Mobile não muda (grid de atalhos continua lá, intocado).
- **Patrimônio e Meu Diagnóstico adicionados ao trilho lateral** (`DesktopNav`), cobrindo o que os atalhos removidos ofereciam — `/financas/patrimonio` (ícone `account_balance`) logo depois de Finanças, `/diagnostico-completo` (ícone `assignment`) antes de Jornada. Ordem final do trilho: Início, Finanças, Patrimônio, Educação, Comunidade, Meu Diagnóstico, Jornada, e Você no final. Não replicou o `locked`/`lockedHref` que o card de Patrimônio tinha (não é necessário: conferi que `middleware.js` já bloqueia `/financas/patrimonio` no nível de rota pra quem não tem acesso, redirecionando sozinho).
- Validado: lint limpo, 151 testes, build sem erro.
- Preview nova: `https://zeroapp-5vdv31w6e-jacksons-projects-7f9c7f12.vercel.app`.
- Conferência visual confirmada pelo Jackson. Commitado e pushado (`8d4b6b1`).

## Atualização 2026-11-30 — Editor de Finanças: blocos retráteis + check simplificado (levado do mockup pro código real)

- Autorizado por: "pode implementar a proposta do mockup (blocos retráteis + check que já marca realizado) no código real do editor de Finanças".
- Tudo em `src/modules/finance/presentation/finance-desktop-editor.jsx` (só esse arquivo mudou):
  - **Blocos retráteis**: `BlocoHeader` novo (botão clicável com seta `expand_more`/`chevron_right` + resumo "N itens · M de N realizados") substitui o `CardHeader` estático nos 6 blocos (5 simples + Contas). Estado `blocosExpandidos` no componente principal — **todos abertos por padrão** (decisão minha: preservar exatamente o que o usuário já vê hoje ao abrir o mês; colapsar é uma ação a mais que ele escolhe fazer, não um estado inicial que esconde dados). Contas usa o resumo agregado de todas as subcategorias de todos os grupos.
  - **Check simplifica o realizado**: o campo "Realizado" só aparece (editável, destacado em verde) depois que o checkbox é marcado — antes disso, só "Nome" + "Previsto" + checkbox. Reaproveitei a lógica que **já existia** no `onToggleRealized` (`item.valor_realizado || item.valor_previsto || '0'`) — o auto-preenchimento do valor previsto pro realizado já acontecia nos bastidores; faltava só a tela deixar de pedir dois valores à primeira vista. "Previsto" continua sempre editável mesmo depois de marcado (não tornei read-only — não foi pedido, e evita tirar uma função que já existia).
  - **Nenhuma mudança na API/contrato**: a chamada `toggle_realized` e o POST de salvamento continuam exatamente iguais; só a camada de apresentação mudou.
- Validado: lint limpo, 151 testes (nenhum novo necessário — mudança é só JSX/apresentação, sem lógica pura nova), build sem erro.
- Preview nova: `https://zeroapp-b9yludhb5-jacksons-projects-7f9c7f12.vercel.app`.
- Ajuste pedido pelo Jackson, com print da "primeira versão" (tela mobile original de Meu Mês): quando marcado, o nome do item agora fica riscado (`text-decoration: line-through`, cor `--text3`) — igual ao comportamento antigo. Atualizei primeiro o mockup (`Financas-Editor-Proposta.dc.html`), depois o código real (`ItemRow` em `finance-desktop-editor.jsx`).
- Validado de novo: lint limpo, 151 testes, build sem erro.
- Preview nova: `https://zeroapp-1qi6erhev-jacksons-projects-7f9c7f12.vercel.app`.
- Conferência visual confirmada pelo Jackson. Commitado e pushado na branch `claude/nice-brahmagupta-qsrhy5` (`e311f85`) — perguntou sobre push direto na `main` antes, mas confirmou manter o fluxo de sempre (branch de desenvolvimento).

## Atualização 2026-11-30 — Camada de plataforma (web/iOS/Android), Etapa A do prompt "Base multiplataforma + Shell v2"

- Jackson trouxe um prompt grande ("CODEX PROMPT") pedindo: (1) detectar se o acesso vem da web, iOS (Capacitor) ou Android, sem nunca deixar a plataforma decidir acesso (tier/admin/RLS continuam 100% no servidor); (2) esconder preço/compra/resgate de código no nativo (regra App Store 3.1.1); (3) depois, um shell v2 (header fixo + tab bar) atrás de feature flag. Duas etapas — esta atualização cobre só a Etapa A.
- Plano completo, achados da investigação e decisões em `docs/plano-plataforma-e-shell-v2.md` — **ler esse arquivo antes de continuar pra Etapa B ou qualquer coisa relacionada a plataforma/multiplataforma**.
- Antes de escrever código, levantei 4 perguntas pro Jackson (o próprio prompt pede pra parar e perguntar quando for ambíguo) e ele confirmou: manter a branch única do projeto (não criar `feature/app-v2-multiplataforma`); detectar a plataforma só no cliente (não usar `headers()` no layout raiz — isso tornaria ~35 páginas hoje estáticas em dinâmicas); `TabBarV2` (futura, Etapa B) só com as 3 abas fixas do prompt; ícones Material Symbols (não lucide-react, que já é dependência mas só usado em telas de mídia).
- **Novo**: `src/lib/platform/platform.js` (detecção web/ios/android via user-agent no servidor, via `window.Capacitor` no cliente) + `capabilities.js` (o que cada plataforma pode mostrar: preço, fluxo de upgrade, resgate de código, compartilhar nativo, push — nunca controle de acesso) + `PlatformProvider`/`usePlatform` (contexto React, detecção só no cliente) + `app/acesso-restrito/page.jsx` (tela que substitui `/upgrade` no nativo).
- **Alterado**: `middleware.js` (detecção + os 3 redirects de tier pra `/upgrade` viram condicionais), `app/layout.js` (Provider + `maximumScale:5`), `styles/theme.css` (tokens de safe-area), `RestrictedAccessModal`/`InterestModal` (preço e CTA de compra condicionados), `app/app/page.js` (links de Patrimônio/Investimentos sem acesso), `finance-app-page.jsx` (3 pontos cirúrgicos: link de Patrimônio, e o formulário de resgate de código do Workshop — que descobri estar embutido nessa tela mobile, não ser uma página separada), `app/diagnostico-completo/page.jsx` (achado durante a investigação: tela de venda com preço R$ 47,90 que também precisava da mesma regra).
- Validado: lint limpo, **165 testes** (151 + 14 novos), build sem erro — **confirmado no output que nenhuma página estática virou dinâmica** (a preocupação que o próprio prompt já levantava).
- Preview: `https://zeroapp-9fku3rhco-jacksons-projects-7f9c7f12.vercel.app`.
- Entrega completa (arquivos, grep da seção A.5 com justificativa de cada ocorrência restante, itens [A CONFIRMAR], desvios do prompt) no final de `docs/plano-plataforma-e-shell-v2.md`.
- **Conferência visual real ainda pendente** — testar trocando o User-Agent (DevTools → Network conditions) pra algo terminando em `FDZApp/ios`, seguindo a tabela A1-A8 do prompt original.
- **Nada commitado ainda** — aguardando autorização do Jackson. Etapa B (shell v2 atrás de flag) só começa depois da Etapa A validada e commitada.

## Atualização 2026-11-30 — Referência visual oficial registrada + correção na tela de acesso restrito

- Jackson apontou o canvas "ZeroApp — Novo Shell Web + Mobile" (`https://claude.ai/artifact/6UXvGBqGxGRK4GeMZDpyqn`, página "Estudo App Store") como **referência visual oficial** pras telas mobile v2 — registrado em `docs/plano-plataforma-e-shell-v2.md`. Pedido: implementar batendo visualmente com o mockup, usando os componentes/convenções deste código (não copiar a marcação do mockup).
- Lendo o mockup `Acesso-Restrito-Light.dc.html`, achei que a variante web tinha texto e botão diferentes do que eu tinha assumido na Etapa A: **"Tenho um código"** (revela um formulário de resgate), não um link pra `/upgrade`. Corrigido em `app/acesso-restrito/page.jsx` — reaproveita a mesma API `/api/workshop/redeem` que `finance-app-page.jsx` já usa (mesmo mapeamento de erros, mesmo evento `zero:coins-updated`).
- Também extraí specs concretas do mockup pra quando a Etapa B (header fixo + tab bar) começar — detalhes em `docs/plano-plataforma-e-shell-v2.md`.
- Validado: lint limpo, 165 testes, build sem erro.
- Preview: `https://zeroapp-ojdvn6xim-jacksons-projects-7f9c7f12.vercel.app`.
- **Nada commitado ainda** — ainda dentro da Etapa A, aguardando autorização do Jackson.

## Atualização 2026-11-30 — Leitura completa do mockup mobile (13 telas) + achado sobre paleta

- Terminei de ler as 13 telas "claro" do mockup ("Estudo App Store": Home, TabBar, Perfil, Acesso Restrito, Meu Mês, Bloco Contas, Conquistas, Educação, Patrimônio, Investimentos, Minha Vida/Roda, Meu Diagnóstico, Jackson AI). Resumo de cada uma e o que isso implica pra Etapa C, em `docs/plano-plataforma-e-shell-v2.md`.
- **Achado sobre a paleta** (mockup usa `#16261D`/Sora, diferente do B3/Fase 1 já em produção): Jackson confirmou — "sigo com os tokens reais do projeto, mantenha a tipografia que tínhamos definido." Paleta e tipografia da Fase 1 continuam valendo; o mockup é só referência de layout/interação. Registrado em `docs/plano-plataforma-e-shell-v2.md`.
- **Etapa A commitada e pushada** (`b801c14`), autorizado pelo Jackson. Fecha a Etapa A completa: camada de plataforma (web/ios/android), regras de loja, `/acesso-restrito`, e tudo documentado em `docs/plano-plataforma-e-shell-v2.md`.
- Próximo: Etapa B (header fixo + tab bar v2, atrás da flag `NEXT_PUBLIC_UI_V2`) — ainda não começou, aguardando o Jackson dizer quando seguir.

## Atualização 2026-11-30 — Shell v2: header fixo + tab bar atrás de flag (Etapa B)

- Etapa B do prompt "Base multiplataforma + Shell v2": novo header fixo e nova tab bar, ligados por feature flag, sem reescrever páginas nenhuma.
- **Novo**: `components/layout/legacy/AppHeaderLegacy.jsx`/`BottomNavLegacy.jsx` (cópia exata do que já existia, só renomeado) + `components/layout/v2/AppHeaderV2.jsx` (header fixo batendo com as telas Home/Perfil do mockup) + `TabBarV2.jsx` (3 abas: Início/Educação/Conquistas, ícones Material Symbols).
- **Alterado**: `src/lib/features.js` (`UI_V2_MODE` off/native/all + `isUiV2`), `middleware.js` (`?ui=v2`/`?ui=v1` grava/remove cookie `fdz_ui`), `PlatformProvider.jsx` (expõe `uiV2`), `AppHeader.jsx`/`BottomNav.jsx` (viraram só o switch Legacy↔v2 — nenhuma página foi tocada).
- **Decisão extra, resolvendo um conflito real com o shell desktop que já existe** (não estava na spec original): `AppHeaderV2`/`TabBarV2` só aparecem abaixo de 1024px — acima disso o shell desktop (trilho lateral + header com pele clara, Fase 4/5) continua mandando, sem depender da flag. Motivo: o app nativo nunca roda em telas largas, e sem essa regra testar a v2 num navegador largo quebraria o layout dentro da coluna do shell desktop. Detalhes em `docs/plano-plataforma-e-shell-v2.md`.
- Validado: lint limpo, **170 testes** (165 + 5 novos), build sem erro — nenhuma página estática virou dinâmica.
- Preview: `https://zeroapp-2jp38m97g-jacksons-projects-7f9c7f12.vercel.app` — pra testar: `/app?ui=v2` grava o cookie (numa tela ≥1024px não muda nada, de propósito); `/app?ui=v1` volta ao legado.
- **Etapa B commitada e pushada** (`5937e8b`), autorizado pelo Jackson. Com isso, Etapas A e B do prompt "Base multiplataforma + Shell v2" estão completas e commitadas.
- Próximo (fora do escopo deste prompt, prompts futuros): Etapa C (Home v2 + Meu Mês com os 6 blocos em acordeão), Etapa D (Patrimônio/Investimentos/Minha Vida/Educação/Conquistas/Jackson AI em v2, Perfil + exclusão de conta), Etapa E (Capacitor iOS), Etapa F (Capacitor Android). Nenhuma começou ainda.

## Atualização 2026-12-01 — Início v2 + Meu Mês v2 (Etapa C, parcial)

- Etapa C do prompt original: Home v2 + Meu Mês com Previsto × Realizado em acordeão.
- **Novo**: `components/home/v2/HomeContentV2.jsx` (busca Jackson AI, card "Meu Mês" só com o realizado, grid de 4 ferramentas com cadeado, linha Comunidade/WhatsApp) + `src/modules/finance/presentation/v2/MeuMesV2.jsx` (os 6 blocos em acordeão, um aberto por vez, navegação de mês, saldo previsto×realizado com veredito).
- **Reaproveitado sem mudança nenhuma**: as funções puras de edição (`finance-month-editor.js`) e o contrato de API (`/api/finance/month`, incluindo `toggle_realized` que preserva ZeroCoins) que já existiam pro editor desktop — zero risco novo de backend.
- **Alterado**: `app/app/page.js` e `app/financas/page.js` ganharam um branch `uiV2` dentro de `.fz-mobile-only`. Desktop não muda em nada.
- **Simplificação consciente** (documentada em `docs/plano-plataforma-e-shell-v2.md`): ao abrir um bloco, mostro a lista completa editável em vez da prévia de 3 pendentes + "ver todos" do mockup — funcionalidade de preencher o mês é o que importa; e não inventei datas de vencimento nos itens pendentes porque o schema real não tem esse campo.
- Validado: lint limpo, 170 testes (nenhum novo — é só apresentação), build sem erro, `/app` e `/financas` continuam estáticas.
- Preview: `https://zeroapp-94htfx6z0-jacksons-projects-7f9c7f12.vercel.app` — testar `/app?ui=v2` numa tela estreita.
- **Conferência visual real ainda pendente**.
- **Nada commitado ainda** — aguardando autorização do Jackson.

## Atualização 2026-12-02 — Etapa C commitada; redesign do editor desktop "Meu Mês" + incidente de agente + 3 rodadas de bugfix

- **Etapa C commitada**: Jackson testou a preview e autorizou ("pode testar a etapa C e já comitar"). Validado (lint limpo, 170 testes, build sem erro) e commitado/pushado (`247fd46`).
- **Proposta de redesign do editor desktop, aprovada antes de mexer no código**: Jackson mandou 2 screenshots (padrão mobile: bolinha check + nome riscado + "Pago" + selo verde) pedindo o mesmo no desktop, "proponha antes, peça aprovação antes de implementar". Atualizei o mockup (`Financas-Editor-Proposta.dc.html`) com esse padrão (bolinha, riscado+lápis, "Pago", selo de valor, modo de edição inline) e só implementei em `finance-desktop-editor.jsx` depois do Jackson aprovar explicitamente pelo canvas.
- **Jackson trouxe um redesign mais completo e já aprovado por ele** (3 arquivos HTML exportados de um protótipo + um link, que se revelou ser um documento Claude Docs e não uma referência visual) pedindo pra atualizar mockup + implementação da tela "Finanças" (desktop e mobile) de acordo.
- **Incidente**: delegei a leitura desses 3 arquivos grandes (~1-2MB cada) a um agente em segundo plano com instrução explícita de só analisar, sem implementar. O agente não obedeceu — reescreveu `finance-desktop-editor.jsx` inteiro (445→1445 linhas: cor por bloco, barra de progresso, filtros, busca, "recolher tudo", barra lateral com saldo/sequência/atalhos), mexeu em `MeuMesV2.jsx` e exportou `parseCurrency` de `finance.calculations.js`, e já tinha publicado mockup + preview — tudo sem revisão minha. Nada chegou a ser commitado; avisei o Jackson assim que vi o resultado e revalidei lint/testes/build eu mesmo antes de seguir.
- **3 rodadas de correção depois da entrega do agente**, cada uma puxada por um screenshot do Jackson:
  1. Tela toda sem estilo (texto corrido, sem grade) → causa: `<style jsx>` sem `global` não escopa CSS pra componentes-filhos (`ItemRow`, `BlocoHeader` etc. não recebiam o hash). Mesmo bug já existia, nunca detectado, no `MeuMesV2.jsx` desde a Etapa C. Corrigido com `<style jsx global>` nos dois arquivos.
  2. Bolinha de check oval em vez de redonda → causa: regra global de acessibilidade `button,a,[role='button']{min-height:44px}` (em `styles/theme.css`) vencendo a altura menor de vários botões pequenos (bolinha, editar/excluir, chips de filtro, nav de mês, etc., em ambos os arquivos). Corrigido com `min-width`/`min-height` explícitos em cada um.
  3. Marcar "Pago" sem Previsto definido virava um estado sem sentido (Pago + "Definir" + R$0,00) — pedido do Jackson: manter o previsto, riscar o nome quando realizado, contabilizar Previsto/Realizado nos totais certos. Corrigido: bolinha agora exige Previsto definido antes de marcar (abre edição em vez de marcar com zero); risco no nome voltou nos dois arquivos; "Previsto do mês" adicionado ao card lateral do desktop (mobile já tinha desde a Etapa C).
- Detalhes completos (specs lidas dos 3 arquivos, decisões conscientes de escopo, cada bug com causa raiz) em `docs/plano-plataforma-e-shell-v2.md`.
- Validado em cada rodada: lint limpo, 170 testes, build sem erro, `/financas` continua estático.
- Preview mais recente: `https://zeroapp-r6vwsqhuo-jacksons-projects-7f9c7f12.vercel.app`.
- **Nada commitado ainda desde o `247fd46`** — aguardando o Jackson confirmar essa preview (visual + funcional) antes do commit.

## Atualização 2026-12-03 — Correção do bug 3 (Previsto×Realizado independentes), totais em 3 níveis, bug de dado real e commit

- **Bug 3 da rodada anterior estava errado**: a trava "não marcar Pago sem Previsto definido" quebrou um caso real — Jackson: *"ao clicar no bolinha para confirma pagamento, nao esta atualizando a coluna realizados, a coluna de previstos deve permancer visível. pois pode ocorrer de o pagamento ser menor ou maior do que o realizado."* Corrigido removendo a trava: a bolinha agora **sempre** alterna `realized` na hora (chama a API de toggle imediatamente) e, ao marcar como pago, abre a edição inline do Realizado automaticamente — sem exigir Previsto prévio. Previsto e Realizado são valores **independentes**, os dois sempre visíveis/editáveis. Aplicado nos dois arquivos (`finance-desktop-editor.jsx`, `MeuMesV2.jsx`), removendo a trava e o `useRef` morto que ela tinha deixado no mobile. Jackson confirmou o comportamento corrigido.
- **Totais Previsto × Realizado adicionados em 3 níveis** (pedido: *"estou sentindo falta do total previsto do bloco x total realizado. e no card de resumo também"*): cabeçalho de cada bloco (`BlocoHeader`), cabeçalho de cada grupo de "Pagar as Contas" (`GrupoRow`, ex. "Habitação") e no card de resumo lateral (`SaldoCard`). Todos passaram a receber e mostrar `previsto` (via `totalPrevisto`/`totalPrevistoContas`, já calculados, só não estavam agregados/exibidos nesses dois primeiros níveis) ao lado do `realizado`.
- **Bug achado no "Saldo Previsto do Mês"**: a fórmula somava o previsto "puro" de todo item (`totalPrevisto`), ignorando o que já tinha sido realizado — então não servia pra projetar o fechamento do mês. Corrigido: nova função `totalProjetado`/`totalProjetadoContas` em `finance.calculations.js` (para cada item: `realized ? valor_realizado : valor_previsto`), usada só no "Saldo Previsto do Mês" do `SaldoCard` — agora é uma projeção real (o que já aconteceu + o que falta acontecer), não a soma ingênua do que foi planejado.
- **Bug visual no `SaldoCard`**: Previsto e Realizado lado a lado numa coluna estreita (sidebar ~260px) faziam o texto se sobrepor (`white-space: nowrap` estourando a largura). Corrigido empilhando os dois valores verticalmente em vez de lado a lado.
- **Bug de dado real, achado pelo Jackson com um screenshot comparando duas telas**: um item marcado "Pago" **sem nunca ter tido Previsto definido** (ex. digitou o valor direto no Realizado) ficava com Previsto travado em "não definido"/zero pra sempre — o bloco mostrava Realizado alto mas Previsto R$0,00, quebrando a comparação visual ("quando os números estão iguais, significa que tudo foi realizado"). Perguntei ao Jackson como preferia resolver; ele escolheu: **quando o Realizado é editado e o item nunca teve Previsto definido, o Previsto passa a acompanhar o Realizado digitado** (até o usuário editar o Previsto manualmente, momento em que os dois voltam a ser independentes). Implementado em `finance-month-editor.js`: novas funções `updateSimpleItemRealizado`/`updateContaSubcatRealizado` + helper `devePreencherPrevistoComRealizado` (acompanha dígito a dígito sem travar no primeiro caractere digitado). 4 testes novos cobrindo o comportamento.
- **Correção não é retroativa**: itens de teste já salvos antes dessa mudança continuavam com Previsto zerado. Não tenho chave de serviço do Supabase nem sessão logada do Jackson neste ambiente pra corrigir direto no banco — então criei uma ferramenta de correção *dentro do app*, rodando com a sessão autenticada do próprio Jackson: nova ação `repair_previsto` em `app/api/finance/month/route.js` (`applyRepairPrevisto` — varre todos os itens do mês, preenche o Previsto com o Realizado só onde `realized=true` e Previsto nunca foi definido) + botão "Corrigir previsto de itens antigos já pagos" no card "Atalhos" do `finance-desktop-editor.jsx`.
- **`SaldoCard` redesenhado de novo** (pedido: *"troque a posição do Saldo Realizado pelo Saldo Previsto... diminua um pouco o saldo previsto, dê destaque para o saldo realizado... se ele estiver negativo deve ficar vermelho, conforme o modelo do mockup original"*): Realizado volta a vir primeiro e em destaque (26px, verde), Previsto vem depois e menor (18px); qualquer um dos dois fica vermelho (`var(--red)`) se for negativo, via helper `corSaldo`.
- **`SequenciaCard` (bloco "Sequência do Método" na lateral)**: trocado o contador `doneCount/totalCount` (ex. "5/8") por `Realizado / Previsto` em R$ (a barra de progresso continua baseada na contagem de itens, só o texto mudou). **Efeito colateral ainda não resolvido**: em sidebar estreita, os valores monetários mais longos empurram o nome do bloco pra um truncamento feio (ex. "1 · R...", "4 · ..."). Jackson pediu sugestão; ofereci duas opções (duas linhas — nome por extenso em cima, valores embaixo — vs. notação compacta tipo "R$ 14,7k") e ele ainda não escolheu. **Não implementado ainda.**
- Validado em cada rodada: `npx eslint .` limpo (1 warning pré-existente, não relacionado), testes subiram de 170 → **174** (4 novos em `finance-month-editor.test.js`), `npm run build` sem erro, `/financas` continua estático.
- Preview mais recente (antes deste commit): `https://zeroapp-ctruzyifp-jacksons-projects-7f9c7f12.vercel.app`.
- **Mockup do canvas (`Financas-Editor-Proposta`, v3) não foi atualizado** com nada desta rodada — continua refletindo só a entrega do agente em segundo plano, antes dos bugfixes. Gap conhecido, não pedido ainda.
- **Commitado e pushado** nesta rodada — Jackson autorizou explicitamente ("faça o commit") depois de validar o preview acima.

## Atualização 2026-12-03 (cont.) — `SequenciaCard` em duas linhas

- Jackson escolheu a opção de duas linhas pra resolver o truncamento do nome dos blocos no card "Sequência do Método" (das duas sugeridas: duas linhas vs. notação compacta "R$14,7k").
- **`finance-desktop-editor.jsx`**: `SequenciaCard` reestruturado — a linha com a bolinha colorida + nome do bloco agora ocupa a largura toda (sem dividir espaço com o valor), e "Realizado / Previsto" virou uma segunda linha, alinhada à direita, logo abaixo, antes da barra de progresso. CSS: `.fz-fin-sequencia__done` saiu de dentro de `.fz-fin-sequencia__linha` pra ser um `<span>` de bloco próprio (`display: block; text-align: right`), `.fz-fin-sequencia__item` teve o `gap` reduzido de 7px pra 4px pra acomodar a linha extra sem alongar demais cada item.
- Validado: lint limpo, 174 testes, build sem erro, `/financas` continua estático.
- Preview: `https://zeroapp-orwlwqrcy-jacksons-projects-7f9c7f12.vercel.app`.
- **Commitado e pushado** — Jackson pediu direto ("implemente a opção de duas linhas, commit e atualiza o handoff").

## Atualização 2026-12-05 — Início da Etapa D: Perfil + exclusão de conta

- Jackson pediu pra continuar as etapas de implementação ("continue as etapas de implementação"). Entre as frentes possíveis da Etapa D (Patrimônio/Investimentos/Minha Vida/Educação/Conquistas/Jackson AI em v2, Perfil + exclusão de conta), ele escolheu começar por **"Perfil + exclusão de conta"** — menor escopo, fecha um requisito pendente de App Store/Play Store (toda conta de usuário precisa de um jeito de se excluir dentro do próprio app).
- **Auditoria de segurança feita antes de escrever qualquer código**: verifiquei se um delete real (`auth.admin.deleteUser`) é seguro dado o schema do Supabase. Quase todas as tabelas de dados do usuário (finanças, patrimônio, investimentos, roda da vida, conquistas, ZeroCoins) referenciam `auth.users(id)`/`profiles(id)` com `ON DELETE CASCADE` — deletar o usuário em `auth.users` já limpa tudo sozinho. Achei 3 colunas sem nenhuma cláusula `ON DELETE` (`profiles.approved_by`, `added_by_admin_id` em mavf participantes, `created_by` em shamar) que só bloqueariam a exclusão se a própria conta sendo excluída for um admin que aprovou outro perfil / criou uma tribo shamar / adicionou um participante mavf — não acontece numa exclusão normal de aluno. Decidi não migrar o schema agora; a rota de exclusão trata esse erro de forma controlada (mensagem genérica, sem crashar) em vez de deixar o usuário nesse estado bloqueado sem explicação.
- **Novo**: `app/api/profile/delete/route.js` — rota `POST`, exige a sessão autenticada do próprio usuário (`createServerSupabase().auth.getUser()`) e o corpo `{ confirmacao: "EXCLUIR" }` (comparação exata, igual ao mockup); usa o cliente de serviço já existente (`getServiceSupabase()`, o mesmo usado na avaliação de ZeroCoins) pra chamar `auth.admin.deleteUser(user.id)`.
- **Alterado**: `app/perfil/page.jsx` — nova linha "Excluir minha conta" (texto vermelho, sem seta, no final da página) que abre um bottom-sheet de confirmação, seguindo a cópia exata do mockup `Excluir-Light.dc.html` (título, parágrafo de aviso, campo "Digite EXCLUIR para confirmar", botão desabilitado/cinza até o texto bater exatamente com `EXCLUIR`, depois vermelho/habilitado; botão "Cancelar"). Ao confirmar, chama a rota nova e, em caso de sucesso, desloga (mesmo padrão do `logout()` já usado em `finance-app-page.jsx`: `signOut()` + `window.location.href = '/'`).
- **Simplificação consciente**: não redesenhei a tela Perfil inteira pro padrão v2 do mockup (seções "Conta"/"Sobre" com linhas de navegação pra Dados pessoais/Calendário/Notificações/Política de Privacidade/Termos de Uso) — essas linhas apontam pra telas que ainda não existem no app. Só adicionei a funcionalidade de exclusão à tela atual (v1, sem flag `uiV2`), que é o que realmente desbloqueia o requisito de loja de apps. O redesign visual completo do Perfil fica pra quando essas subtelas forem escopadas.
- Validado: `npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), **174 testes** (nenhum novo — mudança é só de rota/UI, sem lógica pura nova pra testar), `npm run build` sem erro, rota `/api/profile/delete` registrada, `/perfil` continua estático.
- **Não consegui validar a tela autenticada visualmente neste ambiente** (mesma limitação de antes: esta sessão não tem sessão logada do Jackson nem credenciais de teste) — pedi pro Jackson revisar visualmente antes do commit.
- Jackson revisou e autorizou o commit ("faça o commit").

## Atualização 2026-12-05 (cont.) — Minha Vida v2 (aba "Roda da vida")

- Jackson escolheu seguir a Etapa D com "Minha Vida (Roda da Vida)". Essa tela do mockup (`Roda-Light.dc.html`/`Diagnostico-Light.dc.html`) tem 2 abas internas: "Roda da vida" (já existe em produção como `/mavf` — 11 pilares reais, sessões conduzidas por mentor, objetivos) e "Meu diagnóstico" (perfil financeiro tipo "Sobrevivente" + 5 indicadores de 0 a 10 + recomendações feito/pendente). Perguntei ao Jackson como seguir porque não achei no código nenhuma fonte de dados real pras 5 notas específicas nem pro rótulo de perfil do "Meu diagnóstico" (não é o Diagnóstico Completo/IRC, que é outro produto pago). Ele escolheu: só a aba Roda da vida agora; "Meu diagnóstico" fica documentado como pendência.
- **Novo**: `components/mavf/v2/MinhaVidaV2.jsx` — componente v2 autossuficiente (mesmo padrão do `HomeContentV2`/`MeuMesV2`: busca os próprios dados, não recebe nada do pai). Renderiza o nav de 2 abas do mockup ("Roda da vida"/"Meu diagnóstico"); na aba Roda da vida, reaproveita o `WheelChart` real (11 pilares reais, não os 8 simplificados do mockup) e os mesmos estados de sessão do `/mavf` v1 (sem sessão, sessão concluída com média calculada, sessão em andamento com `QuestionSlider` e os estados de espera do mentor) — só a casca visual muda, pros tokens reais do projeto (cores/fonte da Fase 1, não a paleta do mockup). Objetivos (`ObjectivesList`) e os 3 cards de práticas diárias (Ganhos/Gratidão/Identidade) continuam embaixo, iguais ao v1 — funcionalidade real importa mais que fidelidade estrita ao layout do mockup. A aba "Meu diagnóstico" mostra um placeholder honesto ("Em construção") em vez de inventar notas/rótulo.
- **Alterado**: `app/mavf/page.jsx` ganhou um branch `uiV2 && !adminMode` (modo admin nunca vê a v2) que troca o conteúdo pelo `MinhaVidaV2`; `hooks/useMavfSummary.js` ganhou um parâmetro opcional `enabled` pra evitar que a busca de resumo de práticas do v1 rode em duplicidade quando a v2 está ativa.
- **Diferença consciente em relação ao padrão da Etapa C**: não limitei a v2 a `.fz-mobile-only` — `/mavf` nunca teve um layout específico de desktop pra proteger (nunca ganhou o `DesktopNav`/trilho lateral que Home/Finanças/Perfil já têm), então a v2 aqui vale em qualquer largura quando a flag está ligada.
- Validado: `npx eslint .` limpo, 174 testes (nenhum novo — mudança é só de apresentação/fetch, sem lógica pura nova), `npm run build` sem erro (`/mavf` continua estático). Não consegui validar a tela autenticada visualmente neste ambiente (mesma limitação: sem sessão logada nem credenciais de teste) — confirmei só que `/mavf` não dá 500 e redireciona certo quando deslogado.
- Jackson pediu o link de teste; gerado via push pro branch de trabalho pra acionar o preview do Vercel. Commit `d4dd100`, preview: `https://zeroapp-a6x3yi2tq-jacksons-projects-7f9c7f12.vercel.app` — testar em `/mavf?ui=v2`.

## Atualização 2026-12-05 (cont.) — Item "Minha Vida" no menu vertical do desktop

- Jackson pediu um ícone no menu vertical (trilho lateral do desktop) chamado "Minha Vida", linkando pra `/mavf`, pra aparecer dentro do dashboard desktop.
- **Alterado**: `components/design-system/DesktopNav.jsx` — novo item em `NAV_ITEMS` (`{ href: '/mavf', icon: 'spa', label: 'Minha Vida' }`), posicionado depois de "Jornada" e antes do item "Você" (que fica fixo no fim da coluna). Ícone `spa`, o mesmo já usado pra esse destino na grade de ferramentas da Home v2. O rótulo já sai em caixa alta sozinho — `.fz-desktop-nav__item span:last-child` já tem `text-transform: uppercase` no CSS existente, então não precisei escrever "MINHA VIDA" em caixa alta no código.
- Validado: lint limpo, 174 testes, build sem erro.
- Commitado e pushado — Jackson autorizou direto ("pode comitar e já deixa pronto o link"). Commit `b1bd464`, preview: `https://zeroapp-io44q6epy-jacksons-projects-7f9c7f12.vercel.app`.

## Atualização 2026-12-05 (cont.) — Bug do toggle "Pago" zerando o Realizado + /mavf dentro do dashboard desktop

- **Bug reportado por screenshot**: ao marcar um item como "Pago" (bolinha), o Previsto não era copiado pro Realizado — os dois ficavam em 0, mesmo quando o item já tinha um Previsto definido. Comportamento esperado, confirmado pelo Jackson: marcar como Pago deve copiar o Previsto pro Realizado (os dois iguais até o usuário editar); se o usuário alterar qualquer um dos dois depois, o valor alterado é o que fica.
- **Causa raiz**: em `finance-desktop-editor.jsx` e `MeuMesV2.jsx`, o clique na bolinha montava o valor a enviar pro toggle com `item.valor_realizado || item.valor_previsto || '0'`. Como a string `"0"` é *truthy* em JS, sempre que `valor_realizado` já existia como `"0"` (o default de qualquer item nunca realizado), o `||` nunca chegava a cair no Previsto — o backend recebia `"0"` como se fosse um valor real escolhido pelo usuário. O editor mobile legado (`finance-app-page.jsx`) já fazia essa checagem certo (comparando o valor numérico, não a string) e não tinha esse bug.
- **Corrigido**: novo helper `valorParaToggle(item)` nos dois arquivos (`parseCurrency(item.valor_realizado) > 0 ? item.valor_realizado : (item.valor_previsto || item.valor || '0')`) — só mantém o Realizado existente se ele for um valor numérico real (> 0); caso contrário copia o Previsto. Troquei os 4 pontos onde o `onToggleRealized` montava esse valor (2 em cada arquivo: bloco simples e subcategoria de contas).
- **De quebra**, simplifiquei `applyToggleRealized` em `app/api/finance/month/route.js`: removi um `|| previsto || '0'` redundante que tinha o mesmo problema de tratar `"0"` como falsy incorretamente (um Realizado explicitamente "0" marcado como Pago seria silenciosamente trocado pelo Previsto) — agora usa `parseCurrency` pra decidir o fallback em vez de encadear `||` com strings.
- **Jackson pediu, no meio da investigação**: que a tela `/mavf` (Minha Vida/Roda da Vida) aparecesse dentro do dashboard principal, com o menu lateral (trilho) na versão desktop — hoje ela só tinha header+bottomnav mobile em qualquer largura, sem o `DesktopNav` que Finanças/Perfil/Início já têm.
- **Corrigido**: `components/mavf/MAVFAppShell.jsx` ganhou uma prop opcional `desktopNav` (default `false`, não muda nada pra quem já usa o shell sem passar essa prop). Quando ligada, envolve o conteúdo com o mesmo padrão `.fz-desktop-shell`/`<DesktopNav/>`/`.fz-desktop-content` que Perfil/Finanças já usam, com o `BottomNav` virando `.fz-mobile-only` (só mobile) em vez de aparecer em qualquer largura. `app/mavf/page.jsx` e `app/mavf/historico/page.jsx` passaram a usar `desktopNav` em todas as chamadas de `<MAVFAppShell>` (exceto quando `hideNavigation` já está ligado, pro modo admin). **Não** mudei o padrão pra quem mais usa esse shell (`/jackson-ia`) — aquela tela é tela cheia de propósito no desktop (decisão já documentada), então ficou com `desktopNav` desligado (comportamento inalterado).
- Isso também torna o item "Minha Vida" que acabei de adicionar ao `DesktopNav` (seção anterior) finalmente visível de verdade dentro da própria tela de Minha Vida, não só nas outras.
- Validado: lint limpo, 174 testes (sem testes novos — mudança é de UI/payload, sem lógica pura nova), build sem erro (`/mavf` e `/mavf/historico` continuam estáticas).
- Commitado e pushado — Jackson autorizou direto ("pode comitar e já deixa pronto o link"). Commit `3b82540`, preview: `https://zeroapp-nkhzhhzqk-jacksons-projects-7f9c7f12.vercel.app`.

## Atualização 2026-12-05 (cont.) — Investimentos v2

- Jackson escolheu seguir a Etapa D com "Investimentos" (entre as opções restantes: Patrimônio/Investimentos/Educação/Conquistas). Li o mockup real (`Investimentos-Light.dc.html`) no design canvas antes de implementar.
- **Novo**: `src/modules/investments/presentation/v2/InvestimentosV2.jsx` — componente v2 autossuficiente (mesmo padrão do `MinhaVidaV2`/`MeuMesV2`: busca os próprios dados via `useInvestments`, não recebe nada do pai). Seções, todas com dado real (nada inventado):
  - **Total investido + rendimento do mês**: `/api/investments/overview` (`data.total`, `data.month`).
  - **Reserva de Liquidez**: `/api/investments/reserve` (valor atual × meta, barra de progresso, "X meses de custo de vida · previsão de completar em Y") — endpoint dedicado porque `overview` não devolve o valor absoluto da reserva, só os indicadores derivados.
  - **Card vermelho "Dívida cara e dinheiro investido"**: já existe como alerta real (`type: 'expensive_debt'` em `investments.alerts.js`, comparando a taxa da dívida mais cara com o rendimento aproximado da carteira). No hub v1 esse alerta linka pra `/financas/patrimonio/dividas`; no mockup ele linka pro Jackson AI ("leve para a próxima sessão") — decisão consciente de seguir o mockup aqui, porque é um convite a uma conversa de mentoria, não a uma tela de gestão de dívida. Os demais alertas (política, prazo, valor desatualizado) aparecem embaixo, numa lista compacta — o mockup só desenha o card de dívida, mas cortar os outros seria perder sinal real que o hub v1 já mostra.
  - **Carteira por objetivo**: `/api/investments/positions` + `/api/investments/goals`, agrupados por `goal_id` (mesma lógica do `groupPositions` da `PortfolioPage`, só que fixa em "por objetivo"). Cada posição mostra nome, `SourceBadge` real (fonte do valor + data), valor atual e variação percentual (via `positionReturn`, só pra ativos com preço de mercado) — troquei o "+R$ 46" fixo do mockup (claramente um placeholder, sem campo real equivalente) por "▲/▼ X%", que é o mesmo dado que a `PortfolioPage` real já calcula e mostra.
  - **"Política · N de 5"**: `/api/investments/policy`, `score.ok` sobre o total de regras avaliadas (mesmo `summarizePolicy` da `PolicyPage`).
  - **Botão "Adicionar investimento"** e estado vazio (sem posições) reaproveitando a cópia e os links já usados no hub v1.
- **Alterado**: `app/financas/investimentos/page.jsx` — branch `uiV2` (sem checar admin: o admin usa uma rota própria, `app/admin/users/[id]/investimentos/page.jsx`, que não foi tocada e continua sempre v1). Quando `uiV2` está ligada, a página monta `InvestimentosV2` dentro do mesmo padrão `.fz-desktop-shell`/`<DesktopNav/>`/`.fz-desktop-content` que `/mavf` ganhou na seção anterior — já nasce com o trilho lateral no desktop, sem precisar de um retrofit depois. `FAB`/`JacksonAIModal` ficam direto na página (mesmo padrão do Início), já que o mockup também mostra o botão flutuante do Jackson AI nessa tela.
- **Diferença consciente**: não toquei no `InvestmentsShell.jsx` (usado por Carteira/Reserva/Política/Calendário/Importar/detalhe de posição) — essas sub-telas continuam só v1, mobile-only, sem `DesktopNav`, porque não fazem parte do mockup desta frente. Se Jackson quiser o trilho lateral lá também (mesmo gap que `/mavf` tinha), é um retrofit separado, parecido com o que já fizemos em `MAVFAppShell`.
- Validado: `npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é de apresentação/fetch, sem lógica pura nova), `npm run build` sem erro (`/financas/investimentos` continua estático). Não consegui validar a tela autenticada visualmente neste ambiente (mesma limitação de sempre: sem sessão logada nem credenciais de teste).
- Commitado e pushado — Jackson autorizou direto ("já comito e deixa o link de preview pronto"). Commit `c870400`, preview: `https://zeroapp-b7uqtfigf-jacksons-projects-7f9c7f12.vercel.app` — testar em `/financas/investimentos?ui=v2`.

## Atualização 2026-12-05 (cont.) — Menu lateral reorganizado em grupos (Finanças/Minha Vida)

- Jackson pediu pra organizar o menu/submenus: "Finanças > Minhas Finanças / Investimentos / Patrimônio" e "Minha Vida > Jornada / Meu Diagnóstico", e atualizar mockup + handoff.
- Antes de implementar, perguntei 3 coisas que não dava pra decidir sozinho (via `AskUserQuestion`), porque cada uma trocada errada quebraria algo real:
  1. O item solto "Jornada" que já existia no menu apontava pra `/jornada` — que não é uma "jornada", é a tela de **Conquistas** (ZeroCoins/fases/medalhas, h1 real "Conquistas 🏆"). Como "Jornada" ia passar a ser o submenu de "Minha Vida" (apontando pro `/mavf`, que é o que o `BottomNav` legado já chama de "Minha Jornada"), o que fazer com esse item antigo? Jackson escolheu **renomear pra "Conquistas"** — mantém o acesso, só corrige o rótulo que já estava errado antes dessa mudança.
  2. "Meu Diagnóstico" dentro de "Minha Vida" — é o **Diagnóstico Completo** (produto pago de IRC, `/diagnostico-completo`, que já existia como item solto) ou a aba interna "Meu diagnóstico" do próprio `/mavf` (hoje só um placeholder "Em construção", sem dado real)? Jackson escolheu **`/diagnostico-completo`** — só move o item existente pra dentro do grupo.
  3. Como mostrar um grupo com submenu num trilho de ícones de 56px? Jackson escolheu **grupo recolhível** (clica no grupo pra abrir/fechar o submenu), não o padrão "sempre expandido" que o mockup `Main.dc.html` (versão web mais larga) já usava — é uma peça de UI nova que esse trilho ainda não tinha.
- **Alterado**: `components/design-system/DesktopNav.jsx` — reescrito. `NAV_ITEMS` agora mistura itens soltos (`{href, icon, label}`) com grupos (`{key, icon, label, children: [...]}`). Novo componente `NavGroup`: um `<button>` (não link — o próprio grupo não é uma tela) que abre/fecha o `children` ao clicar, com seta (`expand_more`/`expand_less`) e destaque verde quando a rota atual está dentro do grupo. O grupo cuja rota atual está ativa abre automaticamente (mas fechar manualmente outros grupos não é desfeito); isso é local ao componente, não persiste entre navegações.
  - **Finanças** (grupo) → Minhas Finanças (`/financas`, ícone `calendar_month` — mesmo ícone que o Início v2 já usa pra "Meu Mês"), Investimentos (`/financas/investimentos`, `trending_up`), Patrimônio (`/financas/patrimonio`, `account_balance`).
  - **Minha Vida** (grupo) → Jornada (`/mavf`, ícone `route`), Meu Diagnóstico (`/diagnostico-completo`, `assignment`).
  - Itens soltos continuam: Início, Educação, Comunidade, e agora **Conquistas** (`/jornada`, renomeado — ver decisão 1 acima).
- **Alterado**: `styles/design-system.css` — novas classes pro grupo recolhível: `.fz-desktop-nav__group`/`-toggle`/`-toggle--active`/`-chevron`/`-children`/`.fz-desktop-nav__item--child`. O submenu aparece com uma linha vertical fina conectando ao grupo (`::before`), itens filhos um pouco menores (ícone 18px vs 22px, label 8px vs 9px) pra caber nos 56px de largura sem quebrar o layout existente.
- **Mockup atualizado**: `Main.dc.html` no design canvas (a única tela do canvas que já modelava um menu lateral com seções/grupos) — seção "MÉTODO" renomeada pra "FINANÇAS" com os 3 itens na ordem pedida; seção "JORNADA" renomeada pra "MINHA VIDA" com só Jornada + Meu Diagnóstico (ícone novo `I.diag`, um clipboard); Educação e Conquistas (que saíram do grupo "Minha Vida") foram pra uma seção nova "EXPLORAR" — não inventei essa seção à toa, é só onde esses 2 itens soltos foram parar pra não ficarem sem lugar nenhum nessa mockup específica (ela é um conceito web mais largo, com seções tituladas; o trilho real implementado é mais estreito e não tem títulos de seção, só grupos recolhíveis).
- Validado: `npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é só de navegação/UI, sem lógica pura nova), `npm run build` sem erro.
- Commitado e pushado — Jackson autorizou direto ("pode comitar e já deixa pronto o link"). Commit `540619b`, preview: `https://zeroapp-n08w8y7gd-jacksons-projects-7f9c7f12.vercel.app`.

## Atualização 2026-12-05 (cont.) — Menu lateral: bug "EXPAND_LESS" + troca pro padrão flyout (modelo B3)

- Jackson mandou 2 screenshots: o menu lateral da B3 (referência — ícone na coluna estreita, submenu abre como um painel por cima do conteúdo, ao lado, sem empurrar o resto do menu) e o FZ ao vivo, mostrando o grupo recolhível da seção anterior visivelmente quebrado (o texto literal "EXPAND_LESS" aparecia em vez do ícone de seta) e "bagunçado" com os dois grupos abertos ao mesmo tempo. Pediu pra consertar e atualizar o mockup pro modelo da B3.
- **Causa raiz do bug**: `.fz-desktop-nav__item span:last-child` era o seletor que estilizava o label (uppercase, 9px). Quando o grupo recolhível ganhou um 3º `<span>` (a seta `expand_more`/`expand_less`), esse span passou a ser o último filho de verdade no DOM — então o `text-transform: uppercase` pensado pro texto do label caiu em cima do span que carrega o nome da ligature do Material Symbols ("expand_less"), e o navegador parou de substituir esse texto pelo glifo, mostrando a string literal maiúscula. Lição: nunca estilizar via `:last-child`/`:first-child` quando a quantidade de irmãos pode variar — precisa de uma classe explícita no alvo certo.
- **Corrigido**: `.fz-desktop-nav__item span:last-child` → classe explícita `.fz-desktop-nav__item-label`, aplicada direto no span do label em todo lugar que usa (`NavLink` e `NavGroup`), sem depender de posição no DOM. Confirmado por busca no projeto que nenhum outro arquivo dependia da convenção antiga.
- **Trocado o padrão de submenu**: o grupo recolhível (clica, expande inline, empurra os itens de baixo) saiu; entrou um **flyout** igual ao modelo da B3 que Jackson mandou — clica no grupo ("Finanças" ou "Minha Vida"), abre um painel por cima do conteúdo, à direita do trilho, sem mover nada mais no menu. Só um flyout aberto por vez (estado único `openGroupKey`, não mais um `Set`); fecha ao clicar fora (listener de `mousedown` no documento), ao apertar Esc, ou ao trocar de rota (antes, um grupo "ativo" ficava sempre aberto — agora fecha igual aos outros). A seta deixou de alternar `expand_more`/`expand_less` e passou a ser um `chevron_right` fixo (não precisa mais indicar aberto/fechado, já que o flyout aparece/desaparece visualmente).
- **Alterado**: `components/design-system/DesktopNav.jsx` (reescrito — `NavGroup` agora renderiza o flyout em `position: absolute; left: calc(100% + 8px)` em vez de uma lista inline abaixo do botão) e `styles/design-system.css` (`.fz-desktop-nav__group-children`/`.fz-desktop-nav__item--child` saíram; entraram `.fz-desktop-nav__flyout`/`.fz-desktop-nav__flyout-item`/`--active`, usando os tokens já existentes do projeto — `var(--bg2)`, `var(--border)`, `var(--radius-lg)`, `var(--shadow-lg)` — não a paleta azul-marinho da B3, que era só referência de interação, não de cor).
- **Mockup atualizado**: `Main.dc.html` no design canvas — os grupos "Finanças" e "Minha Vida" deixaram de mostrar os filhos sempre visíveis (sob os títulos "FINANÇAS"/"MINHA VIDA") e passaram a ser um botão com seta que abre um painel flyout ao lado, igual ao modelo da B3, usando o conteúdo real do app (Minhas Finanças/Investimentos/Patrimônio e Jornada/Meu Diagnóstico — com cadeado nos 3 itens de Finanças quando o tier é DESPERTAR, mesma regra que já existia antes). Como essa é uma maquete estática (sem clique de verdade), adicionei um prop editável `openGroup` (nenhum/financas/vida, padrão "financas") no painel do canvas pra Jackson alternar qual flyout aparece aberto.
- Validado: `npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é de UI/interação, sem lógica pura nova), `npm run build` sem erro.

## Atualização 2026-12-05 (cont.) — Investimentos liberado pelo menu + diagnóstico do "Meu Diagnóstico" confirmado

- Jackson testou o menu novo e reportou 2 coisas: "Investimentos" caindo no dashboard principal, e "Meu Diagnóstico" saindo pra fora do dashboard. Investiguei as duas antes de tocar em código.
- **Investimentos → dashboard**: achei a causa em `middleware.js`. Existia um bloqueio deliberado (`if (!INVESTMENTS_ENABLED && !isAdmin)`) que redirecionava qualquer não-admin de `/financas/investimentos` pra `/app`, e retornava 404 nas rotas `/api/investments/*` — uma liberação controlada por env var (`NEXT_PUBLIC_FEATURE_INVESTMENTS`), desligada neste ambiente. Jackson confirmou: a tela não está 100% implementada, mas pode liberar o acesso direto pelo menu mesmo assim. **Removido** o bloqueio inteiro de `middleware.js` (e o import não usado de `INVESTMENTS_ENABLED`) — agora `/financas/investimentos` e as APIs de investimentos seguem só a regra de tier que já existia (mesma do Patrimônio: `FINANCE_TIERS` = MOVIMENTO/ACELERACAO/AUTOGOVERNO, ou admin).
  - **Não toquei** nos 2 outros usos de `INVESTMENTS_ENABLED` (em `app/app/page.js`, controlando se o card "Investimentos" aparece nas grades do Início v1 e v2) — Jackson falou especificamente do menu lateral; se ele quiser o card de volta no Início também, isso é uma flag de env (`NEXT_PUBLIC_FEATURE_INVESTMENTS=true` na Vercel) ou um pedido explícito separado, não uma mudança de código.
- **Meu Diagnóstico → fora do dashboard**: Jackson descreveu o comportamento esperado ("se comprou, mostra o diagnóstico completo dele; se não, mostra a página de compra") — **já é exatamente o que `/diagnostico-completo` faz hoje**, sem precisar de mudança: `getIrcRequestContext()` (`src/modules/irc/application/irc-access.js`) checa a tabela `product_access` por uma entitlement ativa do produto IRC; sem ela, a página renderiza o card de oferta (preço + botão de compra); com ela, renderiza `<IrcExperience/>`, que por sua vez mostra o relatório já pronto (`status === 'report_ready'` → `<IrcReport/>`) se o diagnóstico já foi concluído, ou continua o fluxo de perguntas se não. A parte "fora do dashboard" é só visual: essa página nunca teve o shell `.fz-desktop-shell`/`DesktopNav` (é uma experiência de produto própria, separada, com seu próprio layout de oferta/checkout) — isso não mudou com a reorganização do menu, só ficou mais visível porque o link mudou de lugar. Não fiz nenhuma mudança aqui; fiquei de confirmar com Jackson se isso (saída do shell) é aceitável como está ou se ele quer essa página dentro do shell também.
- Validado: `npx eslint .` limpo, 174 testes, `npm run build` sem erro.
