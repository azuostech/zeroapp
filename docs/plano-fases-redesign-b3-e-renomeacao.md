# Plano de fases — Redesign inspirado na B3 + renomeação para "Finanças do Zero"

> Status: **planejamento aprovado, implementação NÃO iniciada.** Cada fase abaixo só começa quando o Jackson autorizar explicitamente. Nada aqui foi commitado como código funcional — só os artefatos marcados como "já pronto".
>
> Referência viva: ver `CLAUDE_HANDOFF.md` (entradas de 2026-11-29) para o histórico de decisões e o mockup validado em `https://claude.ai/artifact/MWRQrF6tPUBtsEnFBpxHzq`.

## Decisões já fechadas (não reabrir sem motivo novo)

1. **Tema claro (light) continua padrão do produto.** Dark vira opção do usuário, nunca substituição. Isso elimina o maior risco de quebra (recolorir `--bg`/`--text` globalmente de uma vez).
2. **Tipografia B3 Sans Text/Display são proprietárias da B3** (confirmado por busca — sem licença pública). Substitutas decididas: **Inter + IBM Plex Sans** (texto/UI) e **Inter Tight + Manrope** (títulos de destaque), Montserrat como apoio pontual.
3. **Ícones:** emoji → **Material Symbols Outlined** (não lucide-react, que era a outra opção em aberto).
4. **Hierarquia de texto no tema claro:** por peso + cor, não por tamanho grande — títulos/valores `#002C63`, valor em destaque `#001560`, apoio `#666E7A`, links `#0063DE`, números sempre `tabular-nums`.
5. **Nome do produto:** ZeroApp → **Finanças do Zero**. Logo nova (ícone "FZ" em quadrado verde arredondado + wordmark) já desenhada em SVG.
6. **Regra de segurança para todas as fases:** tudo acontece na branch `claude/nice-brahmagupta-qsrhy5`, nunca direto em `main`. A Vercel gera Preview deployment por branch/PR automaticamente — produção só é afetada depois de revisão humana e merge. Nenhum commit/push acontece sem autorização explícita do Jackson (acordo em vigor nesta sessão).

## Achados técnicos que todas as fases precisam respeitar

- `styles/theme.css` tem o aviso formal "Aprovado por Jackson Souza — NÃO editar sem atualizar o mockup de referência". Qualquer fase que toque nele precisa do mockup correspondente já validado primeiro (é por isso que validamos tudo no canvas antes).
- Boa parte do app **não usa os tokens de fonte** (`--font-body`/`--font-display`) — tem `'Sora'`/`'Playfair Display'` escrito direto no componente. Confirmado em: `src/modules/finance/presentation/finance-app-page.jsx` (10x), `src/modules/admin/presentation/admin-page.jsx` (7x Sora + 3x Playfair), `src/modules/auth/presentation/login-page.jsx` (2x Sora + 2x Playfair), `app/globals.css` (1x), `src/modules/admin/presentation/platform-activity.module.css` (1x Playfair), `app/auth/reset-password/styles.module.css` (1x Playfair), `app/diagnostico-completo/styles.module.css` (3x Playfair), e o canvas do gráfico da roda em `components/mavf/WheelChart.jsx` (3x, via `ctx.font`, não é CSS). Qualquer fase de tipografia tem que varrer esses arquivos, não só o `theme.css`. Isso já foi feito e testado uma vez nesta sessão (commits `5829715`/`557b904`) e revertido (`0fa0729`/`20ab177`) só porque a ordem combinada era validar no mockup primeiro — o diff já existe pronto pra reaplicar.
- **Não existe lib de gráficos instalada** (`chart.js`, `recharts`, `d3` — nenhuma no `package.json`). As telas de gráfico (meia-rosca, barras, linha) são componentes novos, não refatoração.
- **Ícones são emoji literais**, não `lucide-react` (que já é dependência do projeto mas não é usado em navegação). Confirmado em `components/layout/BottomNav.jsx`, `components/layout/NavigationCard.jsx`, `app/app/page.js`.
- **Não existe desktop real hoje.** O app inteiro é mobile-first, centralizado com `max-width`. Só há um `@media (min-width: 768px)` isolado em `components/mavf/MAVFAppShell.jsx`. O shell desktop (trilho lateral 72px + grid 2/3+1/3) é construção nova, não adaptação.
- Templates de e-mail (`src/lib/email/templates/`) usam fonte de sistema e cores hardcoded próprias — **fora do escopo** de qualquer fase de tipografia/tema (e-mail não carrega webfonts nem CSS custom properties de forma confiável).

---

## Fase 0 — Marca: renomear para "Finanças do Zero"

**Risco: baixo.** Não toca em lógica, só em nome/identidade visual.

- [x] Desenhar os SVGs da logo (`public/brand/*.svg` — 9 arquivos: ícone normal, maskable, mono, lockup horizontal claro/escuro, lockup empilhado claro/escuro, wordmark claro/escuro). **Feito.**
- [x] Trocar `name`/`short_name` no `public/manifest.json`. **Feito.**
- [x] Trocar `<title>`, `applicationName`, `appleWebApp.title` e a meta `apple-mobile-web-app-title` (`app/layout.js`) de "ZeroApp" para "Finanças do Zero". **Feito.**
- [x] Varrer textos visíveis "ZeroApp" na UI — **feito**: ~38 arquivos revisados um a um (grep completo), texto de usuário trocado em 25 deles (páginas, componentes, templates de e-mail, push notification, service worker, disclaimer de investimentos, log de atividade admin, metadado do XLSX exportado, README). Teste `access-emails.test.js` atualizado em conjunto (3 asserts que checavam o texto antigo). Lint + 132 testes + build de produção passaram depois da varredura.
  - **Decisão de escopo, não alterado de propósito:** nomes de arquivo (`zeroapp-access.js`, `logo-zeroapp-light.png`), identificadores internos (`clearZeroAppClientStorage`, `ZEROAPP_KIWIFY_PRODUCT_ID`, `IRC_ZEROAPP_LESSON_PATH`), chaves de storage, comentários em scripts SQL já aplicados em produção, docs internos (`docs/*.md`) e o teste que reproduz o `product_name` real vindo do webhook da Kiwify (`kiwify-event.test.js`) — nenhum desses é visível pro usuário, e mudar exigiria risco (quebra de import, dado de teste que não reflete mais a Kiwify de verdade) sem ganho nenhum pro rebranding.
- [x] Gerar os PNGs de ícone (192/512 maskable + apple-touch-icon 180, variantes light e dark) a partir do `fz-icon-maskable.svg`, via `sharp` (rasteriza SVG nativamente neste ambiente). **Feito** — substituiu os 6 arquivos em `public/icons/` mantendo nome/tamanho/formato idênticos aos anteriores (apple-icon sem canal alfa, como a Apple recomenda). Conferido visualmente (screenshot) antes de validar.
- [x] Trocar `public/logo-zeroapp-light.png` (logo inline 1000×1000 usada em headers/telas) pelo novo ícone "FZ", mesma resolução e formato do arquivo anterior. **Feito**, conferido visualmente.
- [x] Decidido: `package.json` (`name: "zeroapp-framework"`) e identificadores internos **não mudam** nesta fase — só a marca pública.
- [x] Os arquivos `logoZeroApp.png`/`logoZeroApp.svg`/`logoZeroAppBranco.png` na raiz do repo foram checados e **não são referenciados em lugar nenhum do código** (órfãos) — deixados como estão, fora de escopo.
- [x] `RESEND_FROM_NAME` atualizada na Vercel via CLI (autorizado pelo Jackson) para "Finanças do Zero", nos ambientes Production e Preview, mantendo o mesmo tipo (Config) que já era usado. **Só aplica em produção no próximo deploy** — deployments já rodando não pegam a mudança até redeploy.

**Fase 0 completa.**
- **Aviso de produto:** usuários que já instalaram o PWA mantêm o ícone/nome antigo até reinstalar — mudar o manifest não re-nomeia atalhos já criados.

## Fase 1 — Tokens de tipografia + ícones (fundação, sem mudar nenhuma tela ainda)

**Risco: médio** (toca arquivos usados por quase todo o app, mas é mecânico e já foi testado uma vez nesta sessão).

- [x] Fontes: Inter, IBM Plex Sans, Inter Tight, Manrope, Montserrat, Material Symbols Outlined carregadas em `app/layout.js` (Sora e Playfair Display removidas do carregamento — nada mais os referenciava).
- [x] `styles/theme.css`: `--font-body` → Inter/IBM Plex Sans, `--font-display` → Inter Tight/Manrope, `--font-support` novo (Montserrat). `--text`/`--text2`/`--text3` recoloridos pra hierarquia marinho/cinza (`#002C63`/`#666E7A`/`#8A94A0` — o app só tem um tema hoje, light, então não há variante dark a preservar). Novos tokens `--value-strong`, `--link`, `--text-2xs`..`--text-lg`. `tabular-nums` em `.text-mono`; novas classes `.text-value`/`.text-link`/`.text-link-utility`; `.material-symbols-outlined` adicionada.
- [x] Varredura dos 9 arquivos com `'Sora'`/`'Playfair Display'` hardcoded — confirmado zero ocorrência restante fora do `.next` (build antigo).
- [x] Emoji → Material Symbols Outlined em `BottomNav.jsx` (🏠→home, 🌱→eco, 🏆→emoji_events, 💰→account_balance_wallet, 📚→school), `NavigationCard.jsx` (+ cadeado 🔒→lock) e `app/app/page.js` (🏛️→account_balance, 📈→trending_up, 📋→assignment, 💬→forum, 🛡️→shield). Tive que ajustar `.hub-nav-card-icon`/`.hub-nav-card-lock` no `theme.css` pra herdar a fonte do ícone sem conflitar com o tamanho grande (clamp 40–56px) que já existia pro grid da Home.
- **Validado:** lint limpo (1 warning benigno — `display=block` no link do Material Symbols, intencional: é o padrão recomendado pelo Google pra fontes de ícone, evita mostrar o glifo errado antes de carregar), 132 testes, build de produção sem erro. **Não consegui tirar print automático da preview** (URL muda de hash a cada deploy e meu ambiente não libera hosts `*.vercel.app` dinamicamente) — conferência visual real pendente do Jackson.
- **Critério de saída:** app inteiro renderiza com a tipografia nova, sem nenhuma mudança de layout ainda — só fonte, cor de texto e ícone. **Cumprido, pendente de aprovação visual.**

## Fase 2 — Componentes base do design system (aditivo, não usado em nenhuma tela ainda)

**Risco: baixo** (só cria classes/componentes novos, nada consome ainda). **Feito.**

- [x] `styles/design-system.css` (novo arquivo, importado em `app/layout.js` ao lado do `theme.css`): classes `.fz-card`/`.fz-card--hero`, cabeçalho de card, `.fz-resumo`, `.fz-chips`/`.fz-chip`, `.fz-periodos`/`.fz-periodo`, `.fz-badge` (entrada/saída, variante soft), `.fz-notif`, `.fz-mov` — todas usando só tokens que já existem em `theme.css` (incluindo os da Fase 1: `--text-2xs`..`--text-lg`, `--link`, `--value-strong`), nenhum token novo precisou ser criado.
- [x] Componentes React em `components/design-system/`: `Card.jsx` (+ `CardHeader`), `ResumoBar.jsx`, `Chips.jsx`, `PeriodSelector.jsx`, `Badge.jsx`, `NotificationItem.jsx`, `MovementCard.jsx`.
- [x] `components/providers/PrivacyProvider.jsx` (contexto de modo privacidade, persistido em `localStorage` como `fz-privado`) e `components/ui/Valor.jsx` (mascara `R$ ******`, usa o `formatBRL` que já existia em `src/modules/patrimony/domain/patrimony.money.js` em vez de reinventar formatação). **`PrivacyProvider` ainda não foi adicionado em `app/layout.js`** — só acontece quando algo de fato for renderizar `<Valor/>` (Fase 4), pra não tocar a árvore de componentes de toda página nesta fase aditiva.
- **Validado:** lint limpo (mesmo warning benigno da Fase 1), 132 testes, build de produção sem erro. Nenhum teste de render novo — o projeto não tem `@testing-library/react`/jsdom configurado, e nenhum teste existente testa componente React (só lógica), então não introduzi um padrão novo pra isso sozinho.

## Fase 3 — Biblioteca de gráficos

**Risco: baixo-médio** (componentes novos, ainda não usados em tela real). **Feito.**

- [x] **Decisão tomada nesta fase:** SVG puro (sem Chart.js/recharts/d3), reaproveitando exatamente o padrão já validado visualmente no mockup. Motivo: zero dependência nova pra auditar/manter (o projeto já tem pendência de `npm audit` registrada em atualização anterior do handoff), o espec B3 pede algo minimalista sem tooltip/eixo — SVG puro entrega isso com controle total de pixel, sem a sobrecarga de uma lib de gráfico genérica.
- [x] `components/charts/`: `DonutChart.jsx` (meia-rosca + legenda-tabela, usa a mesma técnica de `stroke-dasharray` com `pathLength="100"` do mockup), `BarChart.jsx` (barras com valor acima, sem eixo), `LineChart.jsx` (linha reta entre pontos — sem suavização, igual ao espec B3 — área em gradiente, cor pelo sinal), `ChartWrapper.jsx` (ponto único de entrada, dispatch por `type`, estado vazio).
- [x] Modo privacidade: cada gráfico usa `usePrivacy()` direto e mascara só os rótulos de valor (`R$ ******`/`R$ ***`/`R$ *****` conforme o espaço), mantendo as formas visíveis — exatamente a regra do documento original.
- [x] Tema: tudo construído com `var(--text)`/`var(--green)`/`var(--red)`/`var(--border)` etc. — como o app só tem um tema (light) hoje, não tem o que testar de dark ainda; quando a Fase 5 criar o toggle, estes componentes já funcionam sem mudança (são só tokens).
- **Validado:** lint limpo, 132 testes, build de produção sem erro. **Sem verificação visual de render ainda** — o projeto não tem `jsdom`/`@testing-library/react` nem um bundler solto (`esbuild`) disponível pra montar um teste isolado desses componentes, e forçar isso agora significaria instalar ferramenta nova só pra esse teste único. A conferência visual real destes 3 gráficos acontece na Fase 4, quando entram pela primeira vez numa tela de verdade — foi por isso que tratei a Fase 4 como o próximo ponto de parada antes de prosseguir, não esta.

## Fase 4 — Piloto: 1 tela desktop real

**Risco: médio** (primeira vez que algo disso aparece pra usuário de verdade — mas isolado a 1 rota). **Feito, aguardando aprovação visual.**

- **Rota escolhida: `/financas`.** É a tela que o mockup B3 foi desenhado em torno (Meus 6 Blocos, investido por mês, evolução patrimonial) — os 3 gráficos da Fase 3 mapeiam direto pro propósito real da tela.
- **Decisão de arquitetura importante:** `src/modules/finance/presentation/finance-app-page.jsx` tem **4412 linhas** — editar o componente mobile existente por dentro pra enfiar um shell desktop seria um risco desnecessário. Em vez disso, criei um componente desktop **totalmente novo e separado** (`finance-desktop-pilot.jsx`) que busca seus próprios dados, e só mudei `app/financas/page.js` (18 linhas, baixo risco) pra renderizar os dois lado a lado, alternando por CSS:
  - `.fz-mobile-only` / `.fz-desktop-only` (`styles/design-system.css`, breakpoint 1024px) — abaixo de 1024px o mobile é **exatamente o `FinanceAppPage` de sempre, zero linha dele tocada**; acima disso, mostra o shell novo.
  - O componente desktop só faz sua própria chamada de API (`/api/finance/year`) quando a media query de fato bate (`window.matchMedia`), pra não duplicar requisição desnecessária em quem está no mobile.
- `src/modules/finance/application/finance-desktop-pilot-view.js`: função pura que transforma o `summary` de `/api/finance/year` (já existente, usado pela exportação anual) nos formatos que os 3 gráficos esperam — composição do mês (blocos de saída), saldo dos últimos 6 meses com lançamento, evolução acumulada. **Com teste de verdade** (`finance-desktop-pilot-view.test.js`, 5 casos) cobrindo corte por mês atual, acumulado, marcação de mês parcial e blocos sem dado.
- `src/modules/finance/presentation/finance-desktop-pilot.jsx`: trilho lateral (reaproveitando os ícones Material Symbols da Fase 1) + grid 2/3+1/3 + barra-resumo sticky — tudo com `Card`/`CardHeader`/`ResumoBar`/`ChartWrapper`/`Valor` da Fase 2/3, dados 100% reais do usuário (sem nenhum dado fabricado).
- **Validado:** lint limpo, **137 testes** (132 + 5 novos), build de produção sem erro (`/financas` foi de 825 B pra 5.39 kB — aumento modesto e esperado). Preview nova publicada.
- **Correção de escopo pedida pelo Jackson:** a primeira versão da Fase 4 só trazia o resumo/gráficos (somente leitura) — faltava a funcionalidade principal da tela, que é **preencher o mês** (editar os itens dos 6 blocos, marcar como realizado, navegar entre meses). Adicionado:
  - `src/modules/finance/application/finance-month-editor.js`: funções puras e imutáveis de edição (adicionar/remover/editar item, grupo e subcategoria de contas, navegação de período) — **14 testes** cobrindo cada uma.
  - `src/modules/finance/presentation/finance-desktop-editor.jsx`: editor completo dos 6 blocos pro desktop — layout em linhas editáveis (nome, previsto, realizado, checkbox, remover), navegação de mês com setas, salvamento automático a cada edição (`POST /api/finance/month` com o objeto completo — o mesmo endpoint que o mobile já usa) e indicador de status ("Salvando…"/"✓ Salvo"/erro).
  - **Marcar "realizado" usa a mesma ação `toggle_realized` da API que o mobile usa** (não um salvamento genérico) — importante porque essa ação dispara a avaliação de ZeroCoins e os eventos de feed (`month_complete`, `goal_reached`) no backend; replicando o padrão exato do mobile (toast de moeda + `window.dispatchEvent('zero:coins-updated', ...)`) pra não perder a gamificação.
  - **Decisão de usabilidade, conforme autorizado** ("no desktop pode ser um jeito, no mobile outro"): sem gesto de arrastar pra excluir (swipe) — um botão de lixeira simples por linha, mais adequado pra mouse/teclado. Sem os diálogos "replicar para os demais meses?" que o mobile mostra ao incluir/excluir item — ficou de fora por ora, é uma conveniência, não o núcleo da funcionalidade.
  - **O que NÃO foi replicado no desktop** (intencionalmente, por não fazer parte do "preencher o mês" em si, e o mobile continua com tudo isso normalmente): modal de resgate de código do Workshop, banner de personificação de admin, acesso Mavf/Patrimônio condicionais. Se precisar de algum desses no desktop também, é só pedir.
- **Validado de novo depois da correção:** lint limpo, **151 testes** (137 + 14 novos), build de produção sem erro (`/financas` foi pra 7.88 kB).
- **Conferência visual real ainda pendente** (abrir `/financas` numa tela ≥1024px de largura — em celular/tablet estreito nada muda, continua sendo o `finance-app-page.jsx` de sempre).

## Fase 5 — Generalização + toggle de tema

**Risco: médio-alto** (maior superfície tocada do projeto todo). Dividida em duas partes.

### Parte A — Levar o shell desktop pro resto das rotas (concluída)
- [x] `DesktopNav` (trilho lateral + itens de navegação) extraído de `finance-desktop-pilot.jsx` para `components/design-system/DesktopNav.jsx`, componente único compartilhado por todas as rotas.
- [x] `.fz-desktop-shell`/`.fz-desktop-nav`/`.fz-desktop-content` em `styles/design-system.css` reescritos pra serem **seguros por padrão** (sem layout algum fora do media query `≥1024px`) — diferença importante da Fase 4: lá a rota inteira era duplicada (`.fz-desktop-only` envolvendo um componente desktop separado) porque o mobile de Finanças é DOM imperativo. Aqui `/jornada`, `/conteudo`, `/perfil` e `/app` são React comum, então a MESMA árvore de conteúdo é só envolvida pelo shell — sem duplicar lógica/estado, sem segunda chamada de API.
- [x] Em cada uma dessas 4 rotas: `AppHeader` continua no topo em qualquer largura (perfil/coins/tier/logout preservados — decisão consciente, diferente do piloto de Finanças que não usa `AppHeader`). O conteúdo existente (`<main>` de cada tela) passou a ficar dentro de `<div className="fz-desktop-shell"><DesktopNav/><div className="fz-desktop-content">...conteúdo original...</div></div>`. O `BottomNav`/`BottomNavHub` foi movido para dentro de `.fz-mobile-only` (some em ≥1024px, substituído pelo trilho lateral). `FAB`/modais continuam sempre visíveis.
- [x] Ajuste cosmético: removido o `padding-bottom`/`min-height:100vh` reservado pro Bottom Nav em telas ≥1024px em `.jornada-shell`, `.conteudo-shell`, `.perfil-shell` e `.home-hub-main` (senão sobrava um vão vazio embaixo no desktop).
- **Não alterado**: nenhuma lógica, hook, chamada de API ou comportamento mobile — só chrome/layout, e só acima de 1024px.
- Validado: lint limpo, 151 testes (nenhum novo necessário — mudança é só estrutura JSX/CSS, sem lógica pura nova), build sem erro (62 rotas). Preview nova publicada.
- **Conferência visual real ainda pendente** — abrir `/app`, `/jornada`, `/conteudo` e `/perfil` numa tela ≥1024px logado.

### Parte A.1 — Ajuste de layout pedido pelo Jackson (concluída)
A partir de 3 screenshots comparando o mockup aprovado com o app real, o Jackson pediu: sem barra verde no desktop, e o dashboard financeiro (resumo + gráficos) vira o conteúdo principal do Início, saindo de `/financas` (que fica só com os formulários).
- [x] Dashboard (ResumoBar + "Minhas Finanças"/donut + "Resumo do ano" + "Saldo por mês" + "Evolução do saldo acumulado") extraído de `finance-desktop-pilot.jsx` pra `components/finance/FinanceDesktopDashboard.jsx`, componente independente.
- [x] `/financas` desktop: só `<FinanceDesktopEditor/>` — exatamente o pedido.
- [x] Início (`/app`) desktop: `<FinanceDesktopDashboard/>` como conteúdo principal, com o grid "Onde você quer ir?" mantido abaixo (decisão minha: sem ele, Patrimônio/Investimentos/Diagnóstico/SHAMAR ficariam sem link no desktop).
- [x] `AppHeader` ganhou uma pele clara só em `@media (min-width:1024px)` (mesma lógica/funcionalidade — perfil, coins, tier, logout —, só sem o fundo verde). Mobile intocado.
- [x] Card renomeado de "Meus 6 Blocos" pra "Minhas Finanças" (pedido à parte).
- Validado: lint limpo, 151 testes, build sem erro.

### Parte B — Toggle light/dark de verdade (ainda não iniciada)
- Descoberta importante ao investigar: o app **já teve** um tema escuro completo (produto era dark-mode-by-default) até a entrega "Redesign completo Light Mode v2" (13/06/2026), que trocou tudo pra light e **forçou `data-theme='light'` em todo lugar** (`finance-app-page.jsx`, `login-page.jsx`, `admin-page.jsx`, `AppHeader.jsx`) especificamente pra impedir que um `zeroapp-theme=dark` antigo no `localStorage` de usuários reativasse um escuro que não existe mais em CSS. Ou seja: **não há nenhuma paleta dark reaproveitável hoje** — os tokens antigos foram removidos, só sobrou o mecanismo de atributo/storage (`data-theme`, `zeroapp-theme`, `ThemeAssetSync`, troca de logo `AppHeader`).
- Isso muda o trabalho da Parte B: não é "religar" um dark mode existente, é desenhar uma paleta dark nova do zero, coerente com os tokens novos da Fase 1 (marinho/cinza B3-inspired), e só então reaproveitar o mecanismo de atributo que já existe.
- Pendente: desenhar os tokens dark (provavelmente validar visualmente antes de generalizar, como fizemos com a tipografia), remover os 4 force-lights, expor um toggle real na UI, decidir onde persistir (`localStorage` cobre o mínimo pedido; persistência por usuário no perfil/banco é uma extensão, a avaliar).

## Fase 6 — QA, acessibilidade e performance

- [x] **Contraste**: auditado `--text`/`--text2`/`--text3`/`--value-strong`/`--link` contra `--bg`/`--bg-card` (cálculo WCAG real, não visual). Achado: `--text3` (`#8A94A0`, valor que a própria Fase 1 introduziu) só chegava a **2.85:1 em `--bg` e 3.08:1 em `--bg-card`** — bem abaixo do mínimo AA de 4.5:1 pra texto normal, e usado em ~25 arquivos (vários fora do escopo deste redesign: admin, shamar, mavf, investimentos). Corrigido pra `#636B73` (**5.01:1 / 5.41:1**). Limitação matemática documentada em `styles/theme.css`: nesse fundo bem claro, `--text2` já está perto do próprio limite (4.77:1), então não existe um cinza mais claro que `--text2` e que ainda cumpra 4.5:1 — por isso `--text3` convergiu pra perto de `--text2`. Recomendação pra depois: onde `--text3` for usado em texto pequeno essencial, diferenciar por peso/tamanho, não só cor.
- [x] **`:focus-visible`**: o app já tinha praticamente nenhum foco customizado (achei 1 regra, em `.hub-nav-card`) — confirmado que nenhum componente novo das Fases 1-5 remove o outline padrão do navegador (sem bug introduzido). Adicionado foco customizado só no elemento novo mais usado, `.fz-desktop-nav__item` (trilho lateral, presente em 5 rotas agora), igual ao padrão já usado em `.hub-nav-card`.
- [x] **`prefers-reduced-motion`**: nenhuma das Fases 1-5 adicionou animação/transição nova (chart/editor/nav são estáticos). Adicionada uma regra global em `app/globals.css` que encurta qualquer animação/transição do app pra ~instantâneo quando o usuário pede menos movimento no sistema — cobre as animações pré-existentes (ex. `pulseCurrent` em `/jornada`) sem precisar tocar cada uma.
- [x] **Peso das fontes**: achado grande — `IBM Plex Sans` e `Manrope`, carregados no `<link>` da fonte principal desde a Fase 1, **nunca chegavam a renderizar**: `--font-body`/`--font-display` listam `'Inter'`/`'Inter Tight'` primeiro, e como esses sempre carregam com sucesso (mesma requisição), o fallback nunca é acionado. `--font-support` (`Montserrat`) tem **zero usos** em todo o código (token da Fase 1 que nunca foi aplicado em nenhuma tela). E o peso 300 do Inter tem zero usos. Removidos da requisição: `IBM Plex Sans` (4 pesos), `Manrope` (2, só no app principal — o Portal carrega o seu próprio Manrope, intocado), `Montserrat` (2) e `Inter` 300 — **9 de 17 arquivos de fonte**, mantendo os nomes como fallback-só-texto em `styles/theme.css` (custo zero). `Space Mono` ficou como está (é a primeira opção pra `--font-mono`, realmente renderiza).
- [x] **Fontes antigas** (`Sora`/`Playfair Display`): confirmado de novo, zero ocorrências em todo o projeto (já não eram carregadas desde antes da Fase 1).
- Validado: lint limpo, 151 testes, build sem erro. Preview nova publicada.
- **Conferência visual real ainda pendente** — sobretudo o novo `--text3` (mais escuro que antes) em qualquer tela que o use (admin, shamar, mavf, investimentos, patrimônio, os gráficos novos).
- **Nada commitado ainda desta fase** — aguardando autorização do Jackson.

---

## Ordem de execução recomendada

Fase 0 e Fase 1 podem andar em paralelo (não dependem uma da outra). Fases 2 e 3 são aditivas e de baixo risco, podem começar assim que a Fase 1 estiver validada. Fase 4 depende de 1+2+3 prontas. Fase 5 só depois do piloto da Fase 4 aprovado. Fase 6 fecha o projeto.

Cada fase = 1 PR separado, revisado na Preview da Vercel antes do próximo.
