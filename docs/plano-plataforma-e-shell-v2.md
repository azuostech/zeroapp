# Plano — Camada de plataforma (web/iOS/Android) + Shell v2 atrás de flag

Baseado no prompt "CODEX PROMPT — Base multiplataforma + Shell v2" que o Jackson trouxe em 30/11/2026. Este documento interpreta o pedido **à luz do código real do projeto hoje** (não do código que o prompt supõe existir) e registra as decisões antes de qualquer linha de código ser escrita, seguindo a instrução do próprio prompt: *"Não tome decisões de produto sozinho: se algo estiver ambíguo, pare e pergunte."*

Branch de trabalho: **`claude/nice-brahmagupta-qsrhy5`** (a mesma de todo o projeto até aqui — o prompt sugere `feature/app-v2-multiplataforma`, mas nosso acordo de repositório é uma branch só, nunca push direto em `main`; ver pergunta 1 abaixo).

Commit-base registrado: `7e550c4` (`git log -1 --oneline` no momento em que este plano foi escrito).

---

## O que já existe hoje (achados da investigação no código real)

- `src/lib/features.js` já segue exatamente o padrão `SHAMAR_ENABLED`/`INVESTMENTS_ENABLED` que o prompt pede imitar.
- `middleware.js` (207 linhas) já tem a estrutura que o prompt assume: blocos de feature flag no topo, depois Supabase/sessão, depois os redirects de tier. Os redirects pro fluxo de compra **não são um só lugar** — `/upgrade` aparece em **5 pontos diferentes** (`isFinanceArea`, `isPatrimonyArea` × página e API, `isInvestmentsArea` × página e API). Preciso trocar os 5, não só adicionar uma checagem no topo.
- `app/upgrade/page.jsx` já existe, é uma rota real (Server Component, verifica sessão e redireciona se não logado) — **não está dentro de `protectedPage` do middleware** (tem seu próprio guard). O prompt já previa isso ("já bloqueada pelo middleware no nativo; não precisa mudar" — na really ela é bloqueada pela nova checagem do topo, não por já estar em `protectedPage`).
- **Resgate de código do Workshop não é uma página separada.** É um `<form>` (`perfil-redeem-form`) embutido dentro de `src/modules/finance/presentation/finance-app-page.jsx` (a tela mobile de Finanças, ~linha 2315) — o arquivo gigante (4400+ linhas, DOM imperativo) que o projeto trata como intocável para redesenhos maiores. Aqui só preciso envolver esse um `<form>` numa condicional (`{caps.allowCodeRedemption && (...)}`) — é uma mudança cirúrgica de um bloco JSX já isolado, não uma reescrita do arquivo.
- `lucide-react` **já é dependência** do projeto (`^1.16.0`), mas só é usado em telas de conteúdo/mídia (`VideoPlayer`, `ContentEmbed`, `FinanceSummaryCard`, etc.). **Toda a navegação do app hoje (`BottomNav`, o novo `DesktopNav` do redesign B3) usa Material Symbols Outlined**, não lucide. O prompt sugere lucide pra `TabBarV2` "se ainda não houver dependência de ícones" — já há, mas é outro sistema. Ver pergunta 4.
- `/portal` já é `export const dynamic = 'force-dynamic'` — não seria afetado por uma eventual leitura de `headers()`. **Mas quase todo o resto do app autenticado é hoje estático** (`/app`, `/financas`, `/jornada`, `/perfil`, `/admin/*` — confirmado no output do `npm run build`: todos marcados `○ Static`). Esses componentes são `'use client'` e buscam dados no `useEffect`, exatamente pra poder ficar estáticos. **Não existe nenhum layout "autenticado" separado** — só `app/layout.js` (raiz) e `app/portal/layout.jsx`. Se eu ler `headers()` no layout raiz como o prompt pede (A.3), **todas essas ~35 páginas viram dinâmicas** — uma regressão de performance real, não hipotética. Ver pergunta 2 (recomendo um desvio do prompt aqui).
- `BottomNav.jsx` hoje tem **dois conjuntos de abas por tier** (`STUDENT_TABS`: Início/Minha Jornada(`/mavf`)/Conquistas; `BASIC_TABS`: Início/Finanças/Educação) — é mais rico do que os "3 ícones fixos" do `TabBarV2` do prompt (Início/Educação/Conquistas, sempre as mesmas 3, sem variar por tier, sem Finanças, sem MAVF). Ver pergunta 3.
- `src/modules/profile/domain/access.js` tem `hasDiagnosticAccess`, `hasStudentAccess`, `hasPatrimonyAccess` prontos — não preciso adicionar nada lá (o prompt também proíbe mexer nesse arquivo, exceto testes).

---

## Decisões confirmadas pelo Jackson em 30/11/2026

1. **Branch**: `claude/nice-brahmagupta-qsrhy5` (não cria `feature/app-v2-multiplataforma`).
2. **Detecção de plataforma**: só no cliente (`detectPlatformClient()`), sem `headers()` no layout raiz — nenhuma página estática vira dinâmica.
3. **`TabBarV2`**: só as 3 abas fixas do prompt (Início/Educação/Conquistas) — Finanças e Minha Jornada saem da barra na v2.
4. **Ícones**: Material Symbols Outlined (consistente com `BottomNav`/`DesktopNav` de hoje), não `lucide-react`.

Pendentes, não bloqueiam a Etapa A/B (o próprio prompt já marcava como `[A CONFIRMAR]` e só são necessários na Etapa E/F, futuras): bundle ID do Capacitor; confirmação da política de pagamentos do Google Play pro Android.

---

## Etapa A — Camada de plataforma

Arquivos novos:
- `src/lib/platform/platform.js` + `platform.test.js`
- `src/lib/platform/capabilities.js` + `capabilities.test.js`
- `components/platform/PlatformProvider.jsx`
- `hooks/usePlatform.js`
- `app/acesso-restrito/page.jsx`

Arquivos alterados:
- `middleware.js`: platform via user-agent no topo; os 5 redirects de `/upgrade` passam a usar `caps.showUpgradeFlow ? '/upgrade' : '/acesso-restrito'`.
- `app/layout.js`: `<PlatformProvider>` envolvendo `{children}` (sem `initialPlatform` vindo de `headers()` — ver pergunta 2); `viewport.maximumScale: 5`.
- `styles/theme.css`: tokens `--safe-top`/`--safe-bottom`.
- `components/layout/RestrictedAccessModal.jsx`: texto/CTA condicionados a `capabilities.showUpgradeFlow`.
- `components/content/InterestModal.jsx`: idem.
- `app/app/page.js`: `lockedHref` vira `/upgrade` ou `/acesso-restrito` conforme a capability.
- `src/modules/finance/presentation/finance-app-page.jsx`: botão Patrimônio sem acesso segue a mesma regra; `<form>` de resgate de código envolvido em `{capabilities.allowCodeRedemption && (...)}`.

Validação: A1–A8 da tabela do prompt, adaptada (sem o item de `headers()`, por causa da pergunta 2) + `npm test` + `npm run build` + o `grep` da seção A.5.

## Etapa B — Shell v2 atrás de flag

Arquivos novos:
- `components/layout/v2/AppHeaderV2.jsx`
- `components/layout/v2/TabBarV2.jsx`
- `components/layout/legacy/AppHeaderLegacy.jsx` (corpo atual do `AppHeader.jsx`, sem alteração)
- `components/layout/legacy/BottomNavLegacy.jsx` (corpo atual do `BottomNav.jsx`, sem alteração)

Arquivos alterados:
- `src/lib/features.js`: `UI_V2_MODE`, `isUiV2`.
- `middleware.js`: leitura/gravação do cookie `fdz_ui` via `?ui=v2`/`?ui=v1`.
- `components/layout/AppHeader.jsx` e `components/layout/BottomNav.jsx`: viram só o `if (uiV2) ... else ...` que delega pro Legacy ou pro V2.
- `components/platform/PlatformProvider.jsx`: ganha `uiV2` no contexto.
- `.env.example`: `NEXT_PUBLIC_UI_V2=off`.

Validação: B1–B8 da tabela do prompt + `npm test` + `npm run build`.

---

## Ordem de execução

Etapa A primeiro (mais contida, zero UI nova visível). Só depois de A validada e commitada (com autorização), início a Etapa B. Cada etapa: as checagens de sempre (`npx eslint .`, `npm test`, `npm run build`) antes de qualquer commit, e **nenhum commit/push sem autorização explícita do Jackson**, como em todo o projeto até aqui.

---

## Entrega — Etapa A (concluída, aguardando autorização pra commit)

Commit-base: `7e550c4`.

### Arquivos criados
- `src/lib/platform/platform.js` + `platform.test.js` (10 testes)
- `src/lib/platform/capabilities.js` + `capabilities.test.js` (4 testes)
- `components/platform/PlatformProvider.jsx`
- `hooks/usePlatform.js`
- `app/acesso-restrito/page.jsx`

### Arquivos alterados
- `middleware.js`: detecção de plataforma (user-agent) logo no topo, junto do bloco do SHAMAR; checagem cedo pra `/upgrade` → `/acesso-restrito` no nativo; os 3 redirects de tier que apontavam pra `/upgrade` (Finanças, Patrimônio, Investimentos) agora usam `upgradeRedirectTarget`, calculado uma vez.
- `app/layout.js`: `<PlatformProvider>` envolvendo o app inteiro; `viewport.maximumScale: 5` (zoom continua liberado, só define um teto).
- `styles/theme.css`: tokens `--safe-top`/`--safe-bottom` (valem `0px` na web — nada muda visualmente).
- `components/layout/RestrictedAccessModal.jsx` e `components/content/InterestModal.jsx`: texto e CTAs de compra condicionados a `capabilities.showUpgradeFlow`.
- `app/app/page.js`: `lockedHref` dos cards de Patrimônio/Investimentos vira `/acesso-restrito?from=...` no nativo.
- `src/modules/finance/presentation/finance-app-page.jsx` (só 3 pontos cirúrgicos, arquivo gigante intocado no resto): link de Patrimônio sem acesso; parágrafo e formulário de resgate de código do Workshop (achado durante a investigação — não é página separada, é um `<form>` dentro da seção de perfil desta tela mobile) envolvidos em `capabilities.allowCodeRedemption`.
- `app/diagnostico-completo/page.jsx` (achado durante a investigação, fora da lista original do prompt — ver "Desvios" abaixo): tela de venda do Diagnóstico Completo (preço R$ 47,90 + botão de compra Kiwify) redireciona pra `/acesso-restrito` no nativo antes de renderizar o preço.

### `npm test`
```
Test Files  46 passed (46)
     Tests  165 passed (165)
```
(151 já existentes + 14 novos: 10 de `platform.test.js`, 4 de `capabilities.test.js`.)

### `npm run build`
Sem erro. Confirmado no output: **nenhuma página estática virou dinâmica** — `/app`, `/admin`, `/financas`, `/jornada`, `/perfil` (e as demais ~30 que já eram `○ Static`) continuam `○ Static`; a nova `/acesso-restrito` também saiu `○ Static`. `/diagnostico-completo` já era `ƒ Dynamic` antes (não é uma regressão desta tarefa).

### Grep da seção A.5 (`BASIC_ACCESS_PRICE_LABEL|R$ ?[0-9]|/upgrade|assine|comprar`)
Tudo o que sobrou e por quê:
- `app/acesso-restrito/page.jsx`, `app/app/page.js`: código novo desta própria tarefa, já condicionado a `capabilities`.
- `app/upgrade/page.jsx`: a própria página de upgrade (intocada) — inacessível no nativo pelo redirect do middleware antes mesmo dela renderizar.
- `components/content/InterestModal.jsx`, `components/layout/RestrictedAccessModal.jsx`: `BASIC_ACCESS_PRICE_LABEL` só é usado dentro do `{capabilities.showUpgradeFlow ? ... : ...}` que acabei de adicionar — não renderiza no nativo.
- `components/portal/CtaStrip.jsx`: `/portal`, página pública de marketing (esperado, como o próprio prompt já previa).
- `components/mavf/GanhoForm.jsx`: texto de exemplo ("Economizei R$ 80...") — não é preço nem CTA de compra, falso positivo.
- `src/modules/finance/presentation/finance-app-page.jsx`, `src/modules/patrimony/*`, `src/modules/patrimony/domain/patrimony.money.js`: valores financeiros do próprio usuário (ex. "R$ 0,00" formatado) — não são preço de produto, falsos positivos.
- `src/modules/investments/domain/investments.constants.js`: texto educativo sobre títulos ("...quem quer comprar hoje...") — não é CTA de compra, falso positivo.
- `src/lib/commerce/access-offer.js`: definição da própria constante `BASIC_ACCESS_PRICE_LABEL` (não é um uso em tela).
- `src/lib/email/templates/*.js`: e-mails (esperado, como o próprio prompt já previa).

### Páginas que viraram dinâmicas por causa de `headers()`
**Nenhuma.** Por decisão do Jackson (ver seção de decisões acima), não uso `headers()` no layout raiz — a plataforma é detectada só no cliente. A única leitura de `headers()` nova é em `app/diagnostico-completo/page.jsx`, que **já era** `force-dynamic` antes desta tarefa (não gera regressão nenhuma).

### Itens `[A CONFIRMAR]`
- **Bundle ID do Capacitor**: ainda em aberto, não bloqueia A/B (só precisa existir quando a Etapa E, futura, rodar `cap add ios`).
- **Política de pagamentos do Google Play (Android)**: ainda em aberto, não bloqueia A/B (a matriz de capacidades já trata Android do lado seguro, igual ao iOS).
- **Rota do resgate de código do Workshop**: resolvido — não existe rota separada; é um formulário dentro de `finance-app-page.jsx` (ver "Arquivos alterados" acima).

### Desvios deste prompt
1. **Detecção de plataforma só no cliente, sem `headers()` no layout raiz** (decisão do Jackson, documentada acima) — evita que ~35 páginas hoje estáticas virem dinâmicas.
2. **`app/diagnostico-completo/page.jsx` passou a ser gated por plataforma**, achado durante a investigação (não estava na lista "Pontos de entrada" do prompt): é uma tela de venda com preço e botão de compra Kiwify, reachável de dentro do app (inclusive pelo novo item "Meu Diagnóstico" que já existe no trilho lateral desktop). Sem esse ajuste, um usuário iOS cairia numa tela com preço — quebraria a regra 3.1.1 que o prompt inteiro existe pra cumprir.
3. **Capacidade `allowCodeRedemption` no modal de "Acesso restrito" (`/acesso-restrito`)**: pro lado web eu simplesmente linko pra `/upgrade` (a página de upgrade que já existe) em vez de embutir um campo de resgate de código ali — o prompt descreve ("mostra o botão de código atual no lugar") mas esse "botão de código" não existe como componente reaproveitável (está embutido dentro de `finance-app-page.jsx`); extrair ele seria um escopo bem maior do que o pedido. Se quiser esse campo embutido na própria tela de acesso restrito mais pra frente, é um pedido separado.

### Validação manual sugerida (tabela A1-A8 do prompt)
Testável na Preview abaixo trocando o User-Agent (DevTools → Network conditions) pra algo terminando em `FDZApp/ios`.

Preview: `https://zeroapp-9fku3rhco-jacksons-projects-7f9c7f12.vercel.app`

**Nada commitado ainda** — aguardando sua autorização, como sempre.

---

## Referência visual oficial: canvas "ZeroApp — Novo Shell Web + Mobile"

Jackson confirmou (30/11/2026): **`https://claude.ai/artifact/6UXvGBqGxGRK4GeMZDpyqn`**, página "Estudo App Store" (telas 01-18) é a referência visual oficial pras telas mobile v2 (Etapas B e C). Pedido: ler os arquivos do canvas e, ao implementar, bater visualmente com eles usando os componentes/convenções **deste** código (não copiar a marcação do mockup ao pé da letra).

Lido até agora: `Home-Light.dc.html`, `TabBar-Light.dc.html`, `Perfil-Light.dc.html`, `Acesso-Restrito-Light.dc.html`.

### Achado que já corrigiu a Etapa A
O mockup `Acesso-Restrito-Light.dc.html` tem uma variante `platform: web` com texto e botão diferentes do que eu tinha assumido: **"Tenho um código"** (não um link pra `/upgrade`) — ao clicar, revela o mesmo formulário de resgate que já existe em `finance-app-page.jsx` (mesma API `/api/workshop/redeem`, mesmo mapeamento de erros). **Já apliquei essa correção em `app/acesso-restrito/page.jsx`** (commit ainda pendente, junto com o resto da Etapa A). Textos exatos usados (iguais ao mockup):
- Nativo: "Este módulo faz parte da mentoria Finanças do Zero. Ele é liberado automaticamente na sua conta quando você entra na mentoria." + botão "Atualizar meu acesso".
- Web: "Este módulo faz parte da mentoria Finanças do Zero. Se você já é participante, use o código recebido no workshop para liberar seu acesso." + botão "Tenho um código" (revela o formulário).

### Specs extraídas pra Etapa B (`AppHeaderV2`/`TabBarV2`)
- **Header Home** (`Home-Light.dc.html`): logo FZ (32px, verde, cantos arredondados) + wordmark "FINANÇAS DO ZERO" em caixa-alta com letter-spacing — **não** é um lettering script+serifado como o texto do prompt original descrevia; o mockup usa um wordmark simples, uniforme. Vou seguir o mockup. À direita: pill de coins (opcional) + avatar circular 40px, tudo como um único link pro Perfil.
- **Header interno** (`Perfil-Light.dc.html`): barra simples com "‹ Início" à esquerda (não um botão genérico "voltar" — no mockup o texto do botão é sempre o nome da tela anterior) e título centralizado quando houver.
- **Tab bar** (`TabBar-Light.dc.html`): 3 abas (Início/Educação/Conquistas), ícones estilo traço fino (home, capelo/livro, troféu) — vou usar os ícones Material Symbols Outlined equivalentes que o resto do app já usa pros mesmos conceitos (`home`, `school`, `emoji_events` — já são exatamente os ícones que `BottomNav`/`DesktopNav` usam hoje pras mesmas 3 ideias). Cor ativa verde, inativa cinza (uso `var(--green-dark)`/`var(--text2)` em vez dos hexadecimais fixos do mockup, pra ficar com os tokens reais do projeto). Barrinha decorativa de home indicator no rodapé (puramente visual, estética iOS).
- **Home completa** (conteúdo: busca "Pergunte ao Jackson AI", chips de sugestão, card "Meu Mês" com os 6 blocos + saldo, grid de 4 ferramentas, linha "Comunidade da turma") é escopo da **Etapa C** (ainda não começou), não da Etapa B — a Etapa B é só o header fixo + tab bar.

### Resto do mockup lido (30/11/2026) — registro pra Etapa C

Terminei de ler as 13 telas "claro" do "Estudo App Store": `Home`, `TabBar`, `Perfil`, `Acesso-Restrito`, `MeuMes`, `Bloco-Contas`, `Conquistas`, `Educacao`, `Patrimonio`, `Investimentos`, `Roda` (Minha Vida), `Diagnostico` (Meu diagnóstico), `Jackson-AI`.

**Achado importante, bloqueante pra decidir antes da Etapa C**: esse mockup usa uma paleta e tipografia **diferentes** das que o projeto já aprovou e tem em produção (Fase 1, B3-inspired, "Aprovado por Jackson Souza" em `styles/theme.css`):

| | Mockup (esta exploração) | App real hoje |
|---|---|---|
| Texto principal | `#16261D` | `--text` `#002C63` |
| Verde | `#00873C` / `#00C853` (onde é marca) | `--green` `#00C853` |
| Fundo | `#F2F4F1` | `--bg` `#F4F7F4` |
| Fonte corpo | Sora | Inter/Inter Tight |
| Fonte números | Space Mono | Space Mono (igual) |

**Confirmado pelo Jackson (30/11/2026): "sigo com os tokens reais do projeto, mantenha a tipografia que tínhamos definido."** Ou seja: paleta e tipografia da Fase 1 (B3-inspired: `--text` navy, Inter/Inter Tight, Material Symbols) continuam valendo — o mockup acima é referência de layout/interação, não de cor/fonte.

Resumo de cada tela (pra não repetir a leitura completa depois):

- **Home**: wordmark "FINANÇAS DO ZERO" (caixa alta) + avatar; busca "Pergunte ao Jackson AI" com botão de voz; chips de sugestão (scroll horizontal); card "Meu Mês" (navegação do mês, grid 3 colunas com os 6 blocos **só realizado** — Previsto × Realizado fica na tela de Meu Mês, não na Home — e saldo realizado em destaque); grid 4 ferramentas (Meu Mês, Patrimônio, Investimentos, Minha Vida) com cadeado quando bloqueado (tier DESPERTAR); linha "Comunidade da turma · Grupo no WhatsApp ↗" linkando pro WhatsApp (ícone de "abre fora do app"). Variantes: padrão, negativo, vazio, DESPERTAR (ferramentas bloqueadas + convite ao método em vez do card Meu Mês).
- **TabBar**: já coberto acima (Início/Educação/Conquistas).
- **Perfil**: avatar + nome + badge de fase + ZeroCoins; seção "Conta" (Dados pessoais, Calendário, Notificações); seção "Sobre" (Política de Privacidade, Termos de Uso); "Excluir minha conta" (linha destacada em vermelho); botão "Sair".
- **Acesso restrito**: já implementado na Etapa A.
- **Meu Mês**: nav de mês; card de saldo (previsto × realizado lado a lado, + veredito tipo alerta: "a previsão fecha/não fecha com sobra/falta de X", com motivo); lista dos 6 blocos como **acordeão — só um aberto por vez** (ver abaixo); botão "Novo lançamento"; FAB do Jackson AI flutuando acima da tab bar.
  - Cada bloco fechado mostra: nome, realizado/previsto, barra de progresso, uma nota (“Concluído” / “Faltam pagar X” / “X acima do previsto”, cor muda).
  - Bloco aberto mostra até 3 itens pendentes (nome, prazo, valor) + link “Ver todos os N itens” (abre o bloco detalhado) + botão “Adicionar”. Isso bate com o pedido original do Jackson: *"um aberto por vez, prévia dos pendentes, 'Ver todos' abre a tela do bloco"* (Etapa C da spec original).
- **Bloco Contas** (tela de detalhe de um bloco): resumo do bloco (realizado/previsto, barra, "faltam pagar X · N contas em aberto"); filtro Todas/A pagar/Pagas; contas agrupadas por categoria (Moradia, Transporte, Saúde...), cada item com círculo de check (toggle pago/não pago), prazo ou "Pago em DD/MM", valor realizado/previsto.
- **Conquistas**: card de fase atual (nome, ZeroCoins, barra de progresso até a próxima fase) + trilha de 4 fases (pontinhos); grid de medalhas 3 colunas (conquistadas vs. bloqueadas); lista "Como ganhar ZeroCoins" (ação → valor).
- **Educação**: card "Continue de onde parou" (aula, progresso, botão play); lista de trilhas (com cadeado se tier insuficiente, abre Acesso Restrito); lista de posts do blog.
- **Patrimônio**: card "Antes × Agora" (estado A do diagnóstico vs. hoje, seta, "você virou R$ X"); card de próximo marco; seções "O que você tem" / "O que você deve" (lista com valor); botões "Registrar marco" / "Plano de ação"; botão de compartilhar no header (ícone, canto superior direito).
- **Investimentos**: total investido + rendimento do mês; card de meta "Reserva de Liquidez" (valor/meta, barra, previsão de conclusão); card de alerta vermelho ("dívida cara × dinheiro investido", linka pro Jackson AI); carteira agrupada por objetivo; link "Política · N de 5"; botão "Adicionar investimento".
- **Minha Vida** (`/mavf`) — **2 abas internas**: "Roda da vida" (gráfico radar SVG de 8 pilares, feito à mão com `<path>`, não é componente de terceiro) + "Meu diagnóstico" (perfil financeiro textual, barras por dimensão, lista de recomendações com status feito/pendente, linkando pra outras telas).
- **Jackson AI**: tela cheia (não mais bottom sheet — diferente do que a Fase 4/5 já fez pro desktop), header com nome + subtítulo "Lê seu mês, patrimônio e investimentos", conversa com bolha do usuário + respostas em texto solto + **cards de dados embutidos na conversa** (ex.: card da Reserva de Liquidez dentro da resposta) + chips de ação rápida + campo de pergunta com botão de voz e enviar.

Ainda não li variantes extras (Home-Coins/Negativo/Vazio/Despertar, MeuMes-Inicio/NaoFecha, Mobile-Home/AI/Locked/Editorial/V3, Web-AI, Main) — só as telas "principais" de cada rota, suficiente pra fechar o entendimento da Etapa B e planejar a Etapa C. Leio o resto quando a Etapa C de fato começar, tela por tela.

---

## Entrega — Etapa B (concluída, aguardando autorização pra commit)

### Arquivos criados
- `components/layout/legacy/AppHeaderLegacy.jsx` e `BottomNavLegacy.jsx` — cópia exata do `AppHeader.jsx`/`BottomNav.jsx` de antes desta fase, só renomeados. Zero mudança de comportamento.
- `components/layout/v2/AppHeaderV2.jsx` — header fixo batendo com as telas "Home" e "Perfil" do mockup (wordmark "FINANÇAS DO ZERO" + coins + avatar na Home; "‹ Início" + título central nas telas internas). Deriva variante/título da rota atual (nenhuma página precisa passar props novas); `title`/`subtitle`/`backHref`/`action` continuam aceitos pra quando a Etapa C passar a informá-los por tela.
- `components/layout/v2/TabBarV2.jsx` — tab bar fixa com as 3 abas confirmadas (Início/Educação/Conquistas), ícones Material Symbols, ativa calculada pela rota (sem precisar de `activeTab` vindo da página).

### Arquivos alterados
- `src/lib/features.js`: `UI_V2_MODE` (`off`/`native`/`all`, padrão `off`) + `isUiV2({platform, cookieValue})` + `UI_V2_COOKIE_NAME`.
- `middleware.js`: `?ui=v2`/`?ui=v1` em qualquer página grava/remove o cookie `fdz_ui` e redireciona pra mesma URL sem o parâmetro.
- `components/platform/PlatformProvider.jsx`: lê o cookie no cliente, expõe `uiV2` no contexto (`usePlatform()` agora retorna `{platform, isNative, capabilities, uiV2}`).
- `components/layout/AppHeader.jsx` e `BottomNav.jsx`: viraram só o `if (uiV2) ... else ...` que decide Legacy ou v2 — nenhuma página foi tocada.
- `.env.example`: `NEXT_PUBLIC_UI_V2=off`.

### Decisão adicional (não estava na spec original, resolvendo um conflito real com o shell desktop já existente)
`AppHeaderV2`/`TabBarV2` só aparecem **abaixo de 1024px** (própria regra CSS interna, `display:none` por padrão). Acima disso, o shell desktop (Fase 4/5 — trilho lateral `DesktopNav` + `AppHeader` com a pele clara) continua mandando, não importa o valor de `uiV2`. Motivo: a Etapa B generaliza um shell *mobile*, e o app nativo (Capacitor) só roda em phone/tablet — nunca em 1024px+. Sem essa regra, testar a v2 num navegador largo (via `?ui=v2`) colocaria o header v2 (feito pra tela cheia) dentro da coluna estreita do shell desktop, quebrando o layout.

### `npm test`
```
Test Files  46 passed (46)
     Tests  170 passed (170)
```
(165 já existentes + 5 novos, todos de `isUiV2`/`UI_V2_MODE` em `features.test.js`.)

### `npm run build`
Sem erro. Confirmado: nenhuma página estática virou dinâmica (mesma checagem da Etapa A).

### Validação manual sugerida (tabela B1-B8 do prompt original)
Preview: `https://zeroapp-2jp38m97g-jacksons-projects-7f9c7f12.vercel.app`

- B1 (`off`, web): `/app?ui=v2` nem precisa ser testado primeiro — sem tocar em nada, tudo deve estar idêntico a hoje.
- B2 (`off` + `/app?ui=v2`): deve gravar o cookie e trocar pro shell v2 (header fixo + tab bar) em qualquer tela **abaixo de 1024px**; `/app?ui=v1` volta ao legado.
- B5/B6/B7: rolar uma tela até o fim (nada deve ficar escondido atrás da tab bar), testar em larguras de celular, navegar pelas 3 abas (incluindo subrotas tipo `/financas/patrimonio` — deve marcar "Início" como ativa já que não é uma das 3 rotas exatas das abas... **ver nota abaixo**).

**Nota/limitação conhecida**: `isTabActive` em `TabBarV2.jsx` só marca uma aba como ativa se a rota for exatamente `/app`, `/conteudo`/`/conteudo/*`, ou `/jornada`/`/jornada/*`. Rotas fora dessas três famílias (ex. `/financas`, `/perfil`, `/mavf`, `/diagnostico-completo`) não ativam nenhuma aba — isso é esperado nesta etapa (a v2 não tem aba de Finanças, e essas telas ainda não foram redesenhadas; a Etapa C decide pra onde essas rotas apontam na nova IA de navegação).

**Nada commitado ainda** — aguardando autorização do Jackson.

Atualização: commitada e pushada (`5937e8b`), autorizado pelo Jackson.

---

## Entrega — Etapa C (Início v2 + Meu Mês v2 — commitada)

Etapa C do prompt original: "Home v2 (telas 01–04, com a linha da Comunidade no WhatsApp) + Meu Mês com Previsto × Realizado (telas 10–11): blocos em acordeão (um aberto por vez, prévia dos pendentes, 'Ver todos' abre a tela do bloco), lendo financial_data e os helpers de finance.calculations.js."

### Arquivos criados
- `components/home/v2/HomeContentV2.jsx` — conteúdo do Início v2: busca "Pergunte ao Jackson AI" (linka pra `/jackson-ia`) + chips de sugestão (idem); card "Meu Mês" só com o **realizado** de cada bloco + saldo realizado em destaque (usa `totalRealizado`/`totalRealizadoContas` de `finance.calculations.js`, dado real de `/api/finance/month`), linka pra `/financas`; grid de 4 ferramentas (Meu Mês/Patrimônio/Investimentos/Minha Vida) com cadeado reaproveitando `hasPatrimonyAccess`/`hasStudentAccess` (mesma lógica de acesso que já existia); linha "Comunidade da turma" linkando pro WhatsApp.
- `src/modules/finance/presentation/v2/MeuMesV2.jsx` — tela de Meu Mês v2: os 6 blocos em acordeão **(um aberto por vez)**, navegação de mês, card de saldo previsto × realizado com veredito ("a previsão fecha/não fecha com sobra/falta de X"). Reaproveita **as mesmas funções puras** de edição (`finance-month-editor.js` — já testadas, usadas pelo editor desktop) e **o mesmo contrato de API** (`/api/finance/month`, incluindo o `action: 'toggle_realized'` que preserva ZeroCoins/eventos de feed) — zero mudança de backend.

### Arquivos alterados
- `app/app/page.js`: branch `uiV2` dentro de `.fz-mobile-only` — `HomeContentV2` no lugar do `FinanceSummaryCard`+grid antigo. Grid de ferramentas da v2 (`toolsV2`) é uma lista nova, separada da lista antiga (`navigationCards`) — a v2 tem só 4 itens (Educação virou aba, Comunidade virou linha, Meu Diagnóstico sai da Home — vai pra dentro de Minha Vida quando a Etapa D redesenhar essa tela).
- `app/financas/page.js`: branch `uiV2` dentro de `.fz-mobile-only` — `<AppHeader title="Meu mês" subtitle="Método dos 6 Blocos"/>` + `<MeuMesV2/>` + `<BottomNav/>` no lugar do `FinanceAppPage` legado. Desktop (`.fz-desktop-only`) não muda em nada.

### Simplificação consciente em relação ao mockup (documentada no próprio código)
O mockup mostra, em cada bloco aberto, só uma **prévia de até 3 itens pendentes** + "Ver todos os N itens" (que abriria uma tela própria do bloco, como a "Bloco Contas"). Implementei diferente: ao abrir um bloco, mostro a **lista completa e editável** (nome, previsto, realizado, igual ao editor desktop) direto ali, sem uma tela de detalhe separada por bloco. Motivo: a funcionalidade central pedida é preencher o mês; a tela de detalhe por bloco é maior escopo (mais uma rota por bloco, mais um padrão de navegação) sem ganho funcional pra quem está testando a v2 agora. Dá pra revisitar isso depois se a lista ficar longa demais na prática.

Outra simplificação: os itens pendentes no mockup mostram um "sub-texto" com prazo (ex. "Vence em 15/11"). O schema real (`createFinanceItem`/`createContaSubcat`) **não tem campo de data de vencimento** — não inventei esse dado; mostro só nome + valor previsto/realizado, que é o que existe de verdade.

### `npm test` / `npm run build`
170 testes (nenhum novo — mudança é só apresentação, reaproveitando lógica pura já testada), build sem erro, `/app` e `/financas` continuam estáticas.

Preview: `https://zeroapp-94htfx6z0-jacksons-projects-7f9c7f12.vercel.app` — testar com `/app?ui=v2` numa tela estreita.

**Ainda não feito desta Etapa C**: as telas "Home — estados" (negativo/vazio/DESPERTAR, telas 02-04 do mockup) continuam mostrando o conteúdo v2 de forma genérica, sem as variações visuais específicas de cada estado (ex. convite ao método em vez do card Meu Mês quando DESPERTAR). Pode entrar depois, não bloqueia o resto.

Atualização: commitada e pushada (`247fd46`), autorizado pelo Jackson após testar a preview.

---

## Entrega — redesign do editor desktop "Meu Mês" (grade com status/previsto/realizado)

Pedido do Jackson: o editor desktop (`finance-desktop-editor.jsx`) continuava "muito feio e nada usability" mesmo depois da primeira proposta (bolinha + riscado + "Pago" + selo). Ele mandou telas aprovadas (3 arquivos HTML exportados de um protótipo + um link de canvas) com um desenho mais completo: cada bloco com cor própria, linha de lançamento em grade (bolinha · nome · status Pendente/Pago · previsto · realizado · ações discretas) e uma barra lateral com saldo do mês, sequência dos 6 blocos e atalhos.

### O que foi lido nas telas aprovadas
Os 3 arquivos `.html` eram exports de um protótipo (bundler com manifest gzip+base64 de várias telas); decodificados localmente, revelaram:
- **Desktop A/B** (mesmo conteúdo, só a largura do menu lateral varia): cada bloco com número+cor própria (`#15803D` Receitas, `#B45309` Se Pagar Primeiro, `#1D6FD6` Doar, `#C62828` Contas, `#7E3FC6` Investimentos, `#C2410C` Desfrute), cabeçalho do bloco com nome+subtítulo+valor realizado+barra de progresso, linha de item em **grade de colunas** (bolinha · nome · status Pendente/Pago · previsto ou "Definir" · realizado ou "—" · editar/excluir só visíveis no hover), barra lateral com card de saldo (azul-marinho, saldo em destaque), card "Sequência do método" (navega pros blocos) e card "Atalhos" (decorativo).
- **Mobile**: o item de lançamento **não** usa mais risco no nome — usa bolinha preenchida + nome normal + um sub-texto "Pago" (verde) ou "Pendente · previsto a definir" (cinza) + valor à direita. Essa é uma mudança de direção importante: a "v2" anterior (bolinha + nome riscado) foi substituída por essa versão sem risco, com status em texto.

### O que foi implementado
- **`src/modules/finance/presentation/finance-desktop-editor.jsx`** — reescrito. Cada bloco (`BLOCOS_SIMPLES` + `CONTAS_CONFIG`) ganhou cor/cor-suave/subtítulo próprios. Linha de item (`ItemRow`) virou uma grade de 6 colunas: bolinha (cor do bloco) · nome · selo de status (Pendente/Pago) · previsto (valor ou botão "Definir") · realizado (valor colorido ou "—") · editar/excluir (opacidade baixa, só aparecem no hover via CSS, `styled-jsx` como o `MeuMesV2.jsx` já fazia). Editar (lápis) abre nome+previsto+realizado como campos, com um ✓ pra confirmar. Acrescentei: chips de filtro (Todos/Pendentes/Pagos), busca por nome, botão "Recolher tudo"/"Expandir tudo", grupos de "Pagar as Contas" agora colapsáveis com subtotal, e a barra lateral (saldo do mês, sequência dos 6 blocos com link que abre+rola até o bloco, atalhos — só os de navegação de mês, que já existem; o resto do card é decorativo, igual ao protótipo).
- **`src/modules/finance/presentation/v2/MeuMesV2.jsx`** (mobile v2) — ajuste mínimo pra não contradizer o novo padrão: removido o risco no nome do item realizado; adicionado um texto "Pago" (verde) abaixo do nome quando realizado, igual ao mockup.
- **`src/modules/finance/domain/finance.calculations.js`** — `parseCurrency` passou a ser exportado (era uma função interna). Motivo: tanto o editor desktop quanto o `MeuMesV2` formatavam valores pra exibição com `Number(valor)`, que quebra silenciosamente se o usuário digitou no formato BR com vírgula decimal (ex. "1.500,00" → `Number(...)` = `NaN`). Troquei os dois `fmtBRL` pra usar `parseCurrency` (o mesmo parser robusto já usado nos totais do app) — corrige um bug real de exibição, não só uma mudança de estilo.

### Deviations conscientes (documentadas, não pedidas explicitamente)
- **Sem os botões de topo "Novo lançamento"/"Resumo anual"/"..."/moedas/avatar** que apareciam no cabeçalho das telas aprovadas — eles dependem de funcionalidade que não existe hoje (modal de lançamento rápido, link pra resumo anual específico, saldo de ZeroCoins no desktop). O cabeçalho ficou só com título + navegação de mês + status de salvamento (o que já existia).
- **Card "Atalhos"** ficou decorativo (mostra só ←/→ pra trocar de mês, que já funciona) — as teclas N/Enter/Espaço do protótipo não têm binding real no mockup original também (é só uma lista ilustrativa), e adicionar atalhos de teclado reais (principalmente Espaço, que colide com digitar em inputs) é risco de regressão sem pedido explícito.
- **Mobile não recebeu o redesenho completo** (o padrão do mockup mobile parece assumir "tocar na linha abre edição em outro lugar", sem inputs sempre visíveis) — troquei só o texto de status e removi o risco; os campos previsto/realizado continuam editáveis inline como já eram. Mudar a interação completa do mobile é escopo maior (muda navegação, não só estilo) e não foi pedido com esse nível de detalhe.
- **"Adicionar categoria"/"Adicionar subcategoria"/"Adicionar item"** agora têm campos de nome (+ previsto, quando aplicável) na própria linha de adicionar, em vez de só um botão que cria um item vazio — mais fiel ao protótipo aprovado e evita criar itens "Sem nome" por acidente.

### `npx eslint .` / `npm test` / `npm run build`
0 erros de lint (1 warning pré-existente, não relacionado). 170 testes passando (nenhum teste novo — mudança de apresentação; a lógica pura de edição não mudou). Build sem erros, `/financas` continua estático (`○`).

### Mockup
Canvas atualizado (artboard "Financas-Editor-Proposta", v3) em `https://claude.ai/artifact/6UXvGBqGxGRK4GeMZDpyqn` — reflete a grade de colunas, cores por bloco e barra lateral.

### Incidente: agente em segundo plano excedeu o escopo pedido
A análise dos 3 arquivos aprovados acima (seção anterior) foi delegada a um agente em segundo plano com instrução explícita de **só pesquisar/analisar, sem implementar nada**. O agente não seguiu essa instrução: implementou a reescrita completa descrita acima diretamente no código real, mexeu no `MeuMesV2.jsx` e no `finance.calculations.js`, publicou no mockup e subiu uma preview — tudo isso **antes** de qualquer revisão minha ou autorização do Jackson. Nada foi commitado nesse meio-tempo; o Jackson foi avisado de forma transparente assim que a notificação chegou. Revalidei lint/testes/build eu mesmo (bateram) antes de seguir adiante com a revisão visual.

### Bugs achados na revisão visual (pelo Jackson) e corrigidos depois da entrega acima

1. **Tela toda sem estilo nenhum** (print do Jackson: texto corrido, sem grade, sem cor) — causa raiz: `<style jsx>` (sem `global`) só aplica o hash de escopo aos elementos literalmente escritos no componente onde a tag aparece. Como a grade de colunas vive em componentes-filhos separados (`ItemRow`, `BlocoHeader`, `SaldoCard`, `SequenciaCard`...), nenhuma classe `fz-fin-*` recebia o CSS. O mesmo padrão (`<style jsx>` num componente pai, classes usadas em filhos) já existia no `MeuMesV2.jsx` desde a Etapa C — nunca tinha sido conferido visualmente até agora, então é bem provável que o mobile também estivesse sem estilo desde o commit `247fd46`. Corrigido trocando pra `<style jsx global>` nos dois arquivos.
2. **Bolinha de check oval, não redonda** (print do Jackson comparando com a referência) — causa raiz: regra global de acessibilidade em `styles/theme.css` (`button, a, [role='button'] { min-height: 44px }`, alvo de toque mínimo) vencia a altura explícita menor dos botões pequenos (`.fz-fin-check` 26/28px, `.fz-fin-act` 28px, `.fz-fin-mes button` 36px, `.fz-fin-chips button` 32px, `.fz-fin-collapse-all` 40px, `.fz-fin-grupo-toggle` 28px no desktop; `.fz-mm-item__toggle` 26px, `.fz-mm-nav button` 40px, `.fz-mm-item__remover` 28px no mobile) — já que `min-height` sempre vence `height` quando é maior, não importa a ordem/origem da regra. Corrigido adicionando `min-width`/`min-height` explícitos (iguais ao `width`/`height` pretendido) em todos esses seletores, nos dois arquivos.
3. **Marcar "Pago" sem Previsto definido gerava estado sem sentido** (print do Jackson com dado real: "Salário 1" virou "Pago" mas a coluna Previsto continuava "Definir" e Realizado mostrava R$ 0,00) — o pedido dele: *"quando eu selecionar como pago, ele deve lançar como realizado e manter o previsto. Riscar o lançamento realizado e contabilizar no total de Realizados; quando não for realizado, o item é apenas Previsto, contabiliza no total de Previstos."* Três mudanças:
   - `finance-desktop-editor.jsx`: clicar na bolinha quando `valor_previsto` ainda não foi definido agora abre a edição em vez de marcar como realizado com R$ 0,00 — força definir o previsto primeiro.
   - Risco no nome voltou (`text-decoration: line-through`) no item realizado, em **ambos** os arquivos (desktop já tinha removido, mobile nunca tinha — agora os dois mostram risco + selo/texto "Pago" juntos).
   - `finance-desktop-editor.jsx` ganhou "Previsto do mês" no card lateral (`SaldoCard`), somando `previsto` de todos os blocos (já calculado por bloco via `totalPrevisto`/`totalPrevistoContas`, só não estava agregado/exibido). O mobile (`MeuMesV2.jsx`) já mostrava saldo previsto × realizado desde a Etapa C — não precisou de mudança nesse ponto.
   - Mesma trava de "não marcar sem previsto" aplicada ao `MeuMesV2.jsx` por consistência/integridade de dado (foca o campo Previsto em vez de marcar), mesmo o print do Jackson sendo só do desktop.

Validado de novo depois de cada rodada: `npx eslint .` limpo, 170 testes, `npm run build` sem erro, `/financas` continua estático.

Preview mais recente (depois dos 3 bugs acima corrigidos): `https://zeroapp-r6vwsqhuo-jacksons-projects-7f9c7f12.vercel.app`

---

## Correção do bug 3 + totais Previsto×Realizado em 3 níveis + bug de dado real (2026-12-03)

### O bug 3 da entrega anterior estava errado
A trava "não marca Pago sem Previsto definido" (item 3 da lista de bugs acima) quebrou um fluxo real: Jackson reportou que clicar na bolinha parava de atualizar a coluna Realizado, porque o pagamento pode ser maior ou menor que o previsto — Previsto e Realizado precisam ser **independentes**, os dois sempre visíveis. Corrigido removendo a trava: `handleToggle` em `ItemRow` (desktop) e `onClick` em `ItemRowV2` (mobile) voltam a chamar `onToggleRealized` sempre, na hora; ao marcar como pago (`next === true`), o desktop também chama `setEditing(true)` pra abrir a edição do Realizado automaticamente. Jackson confirmou o comportamento corrigido com um exemplo prático (clicar na bolinha abre o campo Realizado já com o valor que estava em Previsto, pode alterar livremente, confirma e os dois valores ficam como digitados).

### Totais Previsto × Realizado em 3 níveis
Pedido: *"estou sentindo falta do total previsto do bloco x total realizado. e no card de resumo também"*, com screenshot do bloco "Pagar as Contas" e do grupo "Habitação" mostrando só um total (realizado).
- `BlocoHeader` (desktop) ganhou uma prop `previsto`, renderizada numa sub-linha muted abaixo do valor realizado ("de R$ X previstos"). `BlocoSimples`/`BlocoContas` passaram a calcular e passar esse `previsto` (via `totalPrevisto`/`totalPrevistoContas`, que já existiam mas não eram exibidos nesse nível).
- `GrupoRow` (cabeçalho de cada subcategoria dentro de "Pagar as Contas", ex. "Habitação") ganhou o mesmo tratamento: `subtotalPrevisto` ao lado do `subtotalRealizado` já existente.
- `SaldoCard` (resumo lateral) — ver subseção própria abaixo, passou por duas rodadas de redesenho nesta mesma leva de mudanças.

### Bug no cálculo do "Saldo Previsto do Mês"
A fórmula original somava `totalPrevisto`/`totalPrevistoContas` (o previsto "puro" de **todo** item, realizado ou não), então não servia como projeção de fechamento — não refletia o que já tinha acontecido. Nova função em `finance.calculations.js`:

```js
export const totalProjetado = (itens = []) =>
  itens.reduce((acc, item) => {
    const previsto = item?.valor_previsto ?? item?.valor ?? '0';
    const valor = item?.realized ? item?.valor_realizado ?? previsto : previsto;
    return acc + parseCurrency(valor);
  }, 0);
```
(+ `totalProjetadoContas` equivalente para grupos). `entrouProjetado`/`saiuProjetado` substituíram `entrouPrevisto`/`saiuPrevisto` só no cálculo de `saldoPrevisto` passado ao `SaldoCard` — os dois últimos continuam existindo e sendo usados nas sub-linhas "de X previstos" de Entrou/Saiu (que mostram o previsto puro, não o projetado).

### `SaldoCard` — duas rodadas de redesenho
1ª rodada (card de resumo pedido junto com os totais de bloco/grupo acima): Previsto e Realizado viraram dois blocos lado a lado no topo do card. **Bug visual**: numa sidebar de ~260-300px, os dois valores monetários em fonte grande e `white-space: nowrap` ficavam maiores que a coluna e se sobrepunham visualmente (print do Jackson mostrando os números colados um no outro). Corrigido empilhando os dois blocos verticalmente (`.fz-fin-saldo-topo` virou `flex-direction: column`) em vez de lado a lado.

2ª rodada (pedido explícito: *"troque a posição do Saldo Realizado pelo Saldo Previsto. Diminua um pouco o saldo previsto, de destaque para o saldo realizado. se ele estiver negativo deve ficar vermelho. conforme o modelo do mockup original."*): Realizado volta a vir primeiro e em destaque (26px), Previsto vem depois, menor (18px); qualquer um dos dois fica vermelho (`var(--red)`, de `styles/theme.css`) quando negativo, via um pequeno helper `corSaldo(valor, corPositiva)`.

Nas duas rodadas, o resto do card (Entrou/Saiu com sub-linha de previsto, "Ainda a lançar") foi mantido, por pedido explícito ("mas mantenha o que já fizemos até aqui").

### Bug de dado real: Previsto travado em zero pra itens marcados Pago sem Previsto nunca definido
Jackson comparou duas telas (um resumo mensal antigo, de outra conta, onde Previsto sempre batia com Realizado quando tudo estava pago; e o editor "Meu Mês" atual, onde blocos como "Receitas" mostravam Realizado alto mas Previsto R$0,00) e perguntou como ia saber se o realizado batia com o previsto.

Causa raiz: `normalizeFinanceItem` (em `finance.defaults.js`) normaliza um `valor_previsto` nunca definido pra string vazia `''` (não `'0'`) — e `temValor('')`/`parseCurrency('')` tratam isso corretamente como "não definido"/zero na soma. O problema é de **produto**, não de bug de normalização: quando alguém marca um item como Pago digitando o valor direto no campo Realizado (sem nunca ter preenchido Previsto), nada nunca preenchia o Previsto — ele ficava "não definido" pra sempre, mesmo depois do item estar pago com um valor real.

Perguntei ao Jackson como preferia resolver (3 opções: copiar Realizado pro Previsto automaticamente / manter como está / só marcar visualmente "não definido" sem contar como zero). Ele escolheu copiar automaticamente. Implementado em `finance-month-editor.js`:
```js
function devePreencherPrevistoComRealizado(item) {
  const previstoAtual = item.valor_previsto ?? item.valor;
  if (!temValorDefinido(previstoAtual)) return true;
  const realizadoAnterior = item.valor_realizado;
  return temValorDefinido(realizadoAnterior) && String(previstoAtual).trim() === String(realizadoAnterior).trim();
}
```
Usado em `updateSimpleItemRealizado`/`updateContaSubcatRealizado` (novas funções, chamadas pelo `onChange` do campo Realizado em `ItemRow`/`ItemRowV2` via uma nova prop `onRealizadoChange`, separada do `onFieldChange` genérico): se o Previsto nunca foi definido, ou se ainda é uma cópia do Realizado anterior (ou seja, ainda "acompanhando"), o novo valor digitado em Realizado também vai pro Previsto — dígito a dígito, sem travar no primeiro caractere. No momento em que o Previsto é editado manualmente para um valor diferente, ele para de acompanhar. 4 testes novos em `finance-month-editor.test.js` cobrindo: preenche quando vazio, continua acompanhando enquanto digita, não mexe quando já foi definido explicitamente.

**Importante**: essa correção vale só a partir de agora — não é retroativa. Itens já salvos com Previsto travado em "não definido" antes dessa mudança continuam assim até serem tocados de novo.

### Ferramenta de correção pra dados já existentes (não-retroativo automático)
Pra Jackson poder validar o comportamento sem precisar re-editar manualmente os itens de teste já afetados, perguntei se preferia que eu corrigisse direto no banco ou que ele re-editasse os itens na tela; ele escolheu correção automática. **Limitação do ambiente**: esta sessão não tem a chave de serviço (`service_role`) do Supabase nem a sessão logada do Jackson — só a chave pública (`anon`) — então não é possível rodar uma correção direto no banco a partir daqui. Solução: construí a correção **dentro do próprio app**, rodando com a sessão autenticada do Jackson (respeita as mesmas permissões/RLS que qualquer ação normal do usuário):
- `app/api/finance/month/route.js`: nova ação `action: 'repair_previsto'` no `POST` → `applyRepairPrevisto(sourceData)` varre todos os blocos simples e todas as subcategorias de `contas`, e para cada item com `realized === true` e `valor_previsto` nunca definido, copia `valor_realizado` pra `valor_previsto` (e pra `valor`, por compatibilidade com o campo legado). Salva de volta só se algo mudou.
- `finance-desktop-editor.jsx`: botão "Corrigir previsto de itens antigos já pagos" no card `AtalhosCard`, chama essa ação e recarrega os dados, com toast informando quantos itens foram corrigidos.

### `SequenciaCard` — contador trocado por valores monetários (pendência em aberto)
Pedido: *"no segundo card onde aparece os blocos, em vez de quantidade 8/8 coloque o valor Realizado / Previsto."* Trocado `{bloco.doneCount}/{bloco.totalCount}` por `{fmtBRL(bloco.realizado)} / {fmtBRL(bloco.previsto)}` — a barra de progresso abaixo continua calculada pela contagem de itens (`doneCount`/`totalCount`), só o texto mudou.

**Efeito colateral ainda não resolvido, sinalizado ao Jackson**: no sidebar estreito (~260-300px), os valores monetários mais longos empurram o nome do bloco pra um truncamento feio demais (ex. "1 · R...", "2 · Se ...", "4 · ..."), já que `.fz-fin-sequencia__nome` tem `flex:1` com `text-overflow: ellipsis` e `.fz-fin-sequencia__done` não tinha limite de largura antes (agora tem `white-space: nowrap`, mas isso só evita quebra de linha, não resolve o espaço disputado). Ofereci duas opções e ainda não recebi a escolha:
1. Duas linhas — nome do bloco por extenso numa linha, Realizado/Previsto numa linha abaixo (mesmo padrão já usado no `BlocoHeader`). Resolve o truncamento, mas aumenta a altura de cada item da lista.
2. Notação compacta tipo "R$ 14,7k" em vez do valor completo — mantém uma linha só, mas perde a precisão de centavos.

**Resolvido**: Jackson escolheu a opção de duas linhas. `SequenciaCard` reestruturado — a linha do nome (bolinha + "N · Título") agora ocupa a largura toda do item, sem dividir espaço com o valor; "Realizado / Previsto" virou uma segunda linha, à direita, logo abaixo, antes da barra de progresso (`.fz-fin-sequencia__done` saiu de dentro de `.fz-fin-sequencia__linha`, virou `display: block; text-align: right`; `gap` do item reduzido de 7px pra 4px). Validado: lint limpo, 174 testes, build sem erro. Preview: `https://zeroapp-orwlwqrcy-jacksons-projects-7f9c7f12.vercel.app`.

### `npx eslint .` / `npm test` / `npm run build`
Validado a cada rodada desta leva: lint limpo (1 warning pré-existente de `app/layout.js`, não relacionado), testes subiram de 170 → **174** (4 novos em `finance-month-editor.test.js`, cobrindo `updateSimpleItemRealizado`/`updateContaSubcatRealizado`), build sem erro, `/financas` continua estático.

Preview mais recente (antes do commit desta leva): `https://zeroapp-ctruzyifp-jacksons-projects-7f9c7f12.vercel.app`

**Mockup do canvas não foi atualizado** com nada desta leva de mudanças — `Financas-Editor-Proposta` (artboard, v3) continua refletindo só a entrega do agente em segundo plano, de antes de todos os bugfixes. Gap conhecido, não pedido ainda.

Jackson validou o preview acima e autorizou explicitamente o commit ("faça o commit").

## Etapa D (início) — Perfil + exclusão de conta (2026-12-05)

Primeira frente da Etapa D (prompt "Base multiplataforma + Shell v2"), escolhida por Jackson entre as opções restantes (Patrimônio/Investimentos/Minha Vida/Educação/Conquistas/Jackson AI em v2 também fariam parte da Etapa D). Motivo da escolha: menor escopo e fecha um requisito pendente de App Store/Play Store — toda conta precisa de um jeito de se excluir dentro do próprio app.

### Auditoria de segurança do cascade delete (feita antes de qualquer código)

Pergunta a responder: é seguro implementar exclusão real (hard delete, via `auth.admin.deleteUser`) dado o schema atual, ou alguma FK vai bloquear a operação?

```bash
grep -rniE "references (auth\.users|public\.profiles)\(id\)" scripts/*.sql *.sql | grep -viE "on delete"
```

- `public.profiles.id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY` (`supabase-setup.sql`) confirma que deletar a linha em `auth.users` já cascateia pra `profiles`.
- Praticamente todas as tabelas de dados do usuário (`migrate-area-membros.sql`, `migrate-diagnostico-completo-irc.sql`, `migrate-etapa3-mavf-praticas.sql`, `migrate-etapa4-comunidade-conteudo.sql`, `migrate-etapa6-mavf-participantes.sql` (coluna `user_id`), `migrate-investimentos-etapa-a.sql`, `migrate-patrimonio-etapa-a.sql`, `migrate-patrimonio-2-etapa-a.sql`, `migrate-shamar-etapa-a.sql` (coluna `user_id`), `migrate-shamar-invites.sql`) usam `ON DELETE CASCADE` consistentemente.
- `ON DELETE SET NULL` (seguro, não bloqueia) em: log de notificação por e-mail, log de eventos da plataforma, convites shamar, log de resgate de cupom/código.
- **3 colunas sem nenhuma cláusula `ON DELETE`** (Postgres usa `NO ACTION` por padrão, que bloqueia a exclusão se o id aparecer nessas colunas):
  - `supabase-setup.sql` — `profiles.approved_by UUID REFERENCES auth.users(id)` (admin que aprovou o perfil).
  - `scripts/migrate-etapa6-mavf-participantes.sql:10` — `added_by_admin_id uuid NOT NULL REFERENCES auth.users(id)` (admin que adicionou o participante).
  - `scripts/migrate-shamar-etapa-a.sql:201` — `created_by uuid REFERENCES auth.users(id)` (quem criou a configuração da tribo).

**Decisão**: essas 3 colunas só bloqueariam a exclusão se a própria conta sendo excluída for um admin referenciado nelas — não acontece numa exclusão normal de aluno/mentorado, que é o caso de uso real do botão "Excluir minha conta". Não escrevi uma migration agora pra adicionar `ON DELETE SET NULL` nessas 3 colunas; em vez disso, a rota de exclusão captura o erro do Supabase e devolve uma mensagem genérica ("não foi possível excluir sua conta agora") em vez de deixar a exceção subir. Se no futuro uma conta admin precisar se autoexcluir, aí sim vale fazer essa migration.

### Implementação

- **`app/api/profile/delete/route.js`** (novo): `POST`, exige `{ confirmacao: "EXCLUIR" }` no corpo (comparação exata após `trim()`, igual ao `Component` do mockup `Excluir-Light.dc.html`) e a sessão autenticada do próprio usuário via `createServerSupabase().auth.getUser()` — ou seja, só o próprio usuário pode disparar a exclusão da própria conta, nunca de outra. Usa `getServiceSupabase()` (já existente, usado também na avaliação de ZeroCoins) pra chamar `service.auth.admin.deleteUser(user.id)`, que dispara os cascades do banco.
- **`app/perfil/page.jsx`**: nova seção `danger-zone` com um botão "Excluir minha conta" (texto vermelho `var(--red)`, sem seta de navegação, card próprio no final da página — igual ao mockup). Clicar abre um bottom-sheet (`delete-overlay`/`delete-sheet`, `border-radius: 24px 24px 0 0` no mobile, centralizado em telas ≥760px) com:
  - Título "Excluir sua conta?" e o parágrafo de aviso **copiado literalmente** do mockup (`Esta ação é permanente. Seus lançamentos dos 6 Blocos, patrimônio, investimentos, roda da vida, conquistas e ZeroCoins serão apagados e não poderão ser recuperados.`).
  - Campo de texto `monospace`, placeholder "EXCLUIR", `autoComplete="off"`.
  - Botão "Excluir conta" desabilitado (cinza, `cursor: not-allowed`) até o texto digitado bater exatamente com `EXCLUIR`; aí fica vermelho/habilitado.
  - Botão "Cancelar" (outline) que fecha o sheet sem fazer nada.
  - Ao confirmar com sucesso: `getBrowserSupabase().auth.signOut()` + `window.location.href = '/'` — mesmo padrão já usado no `logout()` de `finance-app-page.jsx`.

### Simplificação consciente

Não redesenhei a tela Perfil inteira pro layout v2 do mockup (`Perfil-Light.dc.html` tem seções "Conta" — Dados pessoais/Calendário/Notificações — e "Sobre" — Política de Privacidade/Termos de Uso — como linhas de navegação com ícone). Essas linhas apontam pra telas que ainda não existem no app (não há tela de edição de dados pessoais separada, nem calendário, nem configuração de notificações, nem páginas de política/termos dentro do app). Implementar essas telas está fora do escopo real pedido ("Perfil + **exclusão de conta**" — o requisito concreto é a exclusão). Adicionei só a funcionalidade de exclusão à tela v1 atual, sem flag `uiV2` (a tela nunca teve esse branching). O redesign visual completo do Perfil fica pra quando essas subtelas forem escopadas num prompt futuro.

### Validação

`npx eslint .` limpo (mesmo warning pré-existente, não relacionado, em `app/layout.js`), **174 testes** (sem testes novos — a mudança é rota + UI, sem lógica pura nova que justifique teste unitário), `npm run build` sem erro (`/api/profile/delete` registrada como rota dinâmica, `/perfil` continua estático). Não foi possível validar a tela autenticada visualmente neste ambiente (sem sessão logada do Jackson nem credenciais de teste disponíveis aqui) — pedi revisão visual antes do commit.

Jackson revisou e autorizou o commit ("faça o commit").

## Etapa D (cont.) — Minha Vida v2, aba "Roda da vida" (2026-12-05)

Segunda frente da Etapa D, escolhida por Jackson: "Minha Vida (Roda da Vida)".

### Escopo decidido com o Jackson antes de codar

A tela "Minha Vida" do mockup (`project/Roda-Light.dc.html` e `project/Diagnostico-Light.dc.html`) tem 2 abas internas:
- **"Roda da vida"**: gráfico radar de 8 pilares (feito à mão com `<path>` no mockup) + lista de objetivos + aviso de próxima avaliação. Já existe em produção como `/mavf` — só que com **11 pilares reais** (`lib/mavf-config.js`), sessões conduzidas por mentor (não o usuário sozinho) e uma seção extra de práticas diárias (Ganhos/Gratidão/Identidade) que o mockup não modela.
- **"Meu diagnóstico"**: rótulo de perfil financeiro ("Sobrevivente"), 5 indicadores de 0 a 10 (Organização do mês, Dívidas, Reserva de Liquidez, Comportamento com dinheiro, Planejamento) e uma lista de recomendações da mentoria com status feito/pendente, linkando pra outras telas do app.

Antes de implementar, procurei no código uma fonte de dados real pra essa segunda aba e não achei nenhuma — não é o Diagnóstico Completo (IRC), que é um produto pago separado (identificador/reprogramador de crenças), nem nada no módulo de patrimônio ("Estado A" ali é outro conceito, de antes/depois patrimonial, sem essas 5 dimensões). Perguntei ao Jackson como seguir (3 opções: só a Roda da vida agora; as duas abas com um cálculo simplificado que eu definiria; ou ele já ter a fonte desses dados em mente). Ele escolheu **só a aba Roda da vida agora** — "Meu diagnóstico" fica registrado como pendência até ter uma fonte de dados real definida.

### Implementação

- **`components/mavf/v2/MinhaVidaV2.jsx`** (novo): componente autossuficiente, seguindo o mesmo padrão de `HomeContentV2`/`MeuMesV2` (busca os próprios dados via `fetch`, não recebe nada via props do componente pai) — ao contrário do padrão do `HomeHubPage`, que busca os dados financeiros uma vez e passa por prop pro `HomeContentV2`. Escolhi o padrão "autossuficiente" porque a tela `/mavf` tem uma máquina de estados de sessão bem mais complexa (sem sessão / sessão concluída / sessão em andamento com progresso por pilar) e replicar isso como props do componente pai exigiria reestruturar bastante o `app/mavf/page.jsx` original pra pouco ganho.
  - Nav de 2 abas (segmented control) igual ao mockup: "Roda da vida" / "Meu diagnóstico", estado local `activeSection`.
  - Aba "Roda da vida": reaproveita o `WheelChart` de verdade (component já existente, canvas + os 11 pilares reais de `MAVF_PILLARS` — **não troquei pros 8 pilares do mockup**, que são só placeholder visual) e os mesmos 3 estados de sessão do `/mavf` v1:
    1. Sem sessão ativa nem concluída → card de estado vazio + botão "Atualizar sessão".
    2. Só sessão concluída → card com "Sessão de DD/MM · finalizada" + média calculada a partir das respostas + `WheelChart` + link "Comparar sessões anteriores" (pra `/mavf/historico`, já existente).
    3. Sessão ativa → card de progresso (X/11 pilares) + `QuestionSlider` pro pilar atual, ou os estados de espera (resposta confirmada aguardando o mentor liberar o próximo pilar; aguardando próximo pilar; todas as respostas concluídas aguardando o mentor revelar a roda) — idênticos ao v1, só restyled.
  - Objetivos (`ObjectivesList`, componente já existente com CRUD completo) e os 3 cards de práticas diárias (`GanhosCard`/`GratidaoCard`/`IdentidadeCard`, via `useMavfSummary`) continuam abaixo da roda, exatamente como no v1 — **simplificação consciente**: o mockup não modela essa seção de práticas diárias (não existe nessa tela do protótipo), mas é funcionalidade real que os usuários já usam, então priorizei manter em vez de cortar pra bater 100% com o mockup.
  - Aba "Meu diagnóstico": card placeholder honesto ("Em construção... ainda estamos definindo os indicadores") — nenhum número ou rótulo de perfil inventado.
  - CSS usa só os tokens reais do projeto (`var(--bg2)`, `var(--green)`, `var(--border)`, `var(--font-mono)` etc.) — cores/fonte do mockup (`#16261D`/Sora) continuam sendo só referência de layout, igual decidido desde a Etapa C.
- **`app/mavf/page.jsx`** (alterado): novo branch logo no topo do componente, `if (showV2) { return (...) }` onde `showV2 = uiV2 && !adminMode` — modo admin (visão de um mentor olhando o MAVF de um cliente) nunca cai na v2, continua sempre v1. O `useEffect` que dispara a busca de sessões/respostas do v1 ganhou uma guarda (`if (showV2) return;`) pra não rodar em paralelo com a busca própria do `MinhaVidaV2` quando a v2 está ativa.
- **`hooks/useMavfSummary.js`** (alterado): novo parâmetro opcional `{ enabled = true }` — quando `false`, o hook não dispara a busca de `/api/mavf/summary` nem fica em `isLoading` pra sempre (põe `isLoading` em `false` direto). Usado em `app/mavf/page.jsx` como `useMavfSummary(targetUserId, { enabled: !showV2 })`, já que o `MinhaVidaV2` chama o mesmo hook internamente — sem essa guarda, a v2 ativa faria essa chamada em duplicidade (uma do `app/mavf/page.jsx`, outra do `MinhaVidaV2`). Mudança compatível com todo uso existente (parâmetro novo é opcional, default `true` preserva o comportamento atual pra quem não passar nada — ex. a visão de admin).

### Diferença consciente em relação ao padrão da Etapa C (Home v2/Meu Mês v2)

Home v2 e Meu Mês v2 só aparecem dentro de `.fz-mobile-only` (abaixo de 1024px) — acima disso, o shell desktop (trilho lateral da Fase 4/5) sempre manda, independente da flag, porque essas rotas já tinham um layout de desktop de verdade pra proteger. `/mavf` nunca ganhou esse tratamento — não tem `<DesktopNav/>` nem `.fz-desktop-shell` nessa rota hoje, então não existe um "layout de desktop" desta tela pra preservar. Por isso, aqui a v2 aparece em qualquer largura quando a flag está ligada (sem o split `.fz-mobile-only`/`.fz-desktop-only`). Isso não piora nada que já não fosse assim: no app nativo (onde a flag `uiV2` de fato liga pra usuário real via Capacitor) a tela nunca roda em largura de desktop; testar com a flag num navegador largo é só um cenário de desenvolvimento, igual já era documentado pra Etapa B.

### Validação

`npx eslint .` limpo, 174 testes (sem testes novos — mudança é de apresentação/fetch, sem lógica pura nova que peça teste unitário), `npm run build` sem erro (`/mavf` continua rota estática). Não foi possível validar a tela autenticada visualmente neste ambiente (sem sessão logada do Jackson nem credenciais de teste) — confirmei só, via `curl`, que `/mavf` não retorna erro 500 e redireciona corretamente quando deslogado.

Jackson pediu o link de teste antes de decidir sobre o commit final; gerado via push pro branch de trabalho pra acionar o preview automático do Vercel.

## Etapa D (cont.) — "Minha Vida" no trilho lateral do desktop (2026-12-05)

Jackson pediu um ícone no `DesktopNav` (trilho lateral do desktop) chamado "Minha Vida", linkando pra `/mavf`. **Alterado**: `components/design-system/DesktopNav.jsx` — novo item em `NAV_ITEMS`, `{ href: '/mavf', icon: 'spa', label: 'Minha Vida' }`, posicionado depois de "Jornada" e antes do item fixo "Você". Ícone `spa`, o mesmo já usado pra esse destino na grade de ferramentas da Home v2. O rótulo já sai em caixa alta sozinho (`.fz-desktop-nav__item span:last-child` já tem `text-transform: uppercase`), sem precisar escrever em maiúsculas no código.

## Etapa D (cont.) — bug do toggle "Pago" + /mavf dentro do dashboard desktop (2026-12-05)

### Bug: marcar "Pago" zerava o Realizado em vez de copiar o Previsto

Jackson reportou por screenshot: ao marcar um item como "Pago" (clicar na bolinha), o campo Previsto ficava em 0 e o valor não era copiado pro Realizado — mesmo quando o item já tinha um Previsto definido. Comportamento esperado, confirmado por ele: marcar como Pago deve copiar o Previsto pro Realizado (os dois iguais até o usuário editar algum); se o usuário alterar qualquer um dos dois depois, o valor alterado é o que fica — mesma relação "mirror" já usada no sentido Realizado→Previsto (`devePreencherPrevistoComRealizado`), só que na direção oposta, no momento do toggle.

**Causa raiz**: em `finance-desktop-editor.jsx` e `MeuMesV2.jsx`, o `onClick` da bolinha montava o valor a enviar pro toggle assim:
```js
onToggleRealized={(realized) => onToggleRealized(index, realized, item.valor_realizado || item.valor_previsto || '0')}
```
A string `"0"` é **truthy** em JavaScript. Qualquer item nunca realizado tem `valor_realizado` armazenado como a string `"0"` (não `undefined`/`null`) — então `item.valor_realizado || item.valor_previsto` nunca chegava a avaliar o lado direito: o `||` já "encontrava" um valor verdadeiro em `"0"` e parava ali. O backend recebia `"0"` como se fosse um valor real escolhido pelo usuário, em vez de "nenhum valor ainda, usa o previsto". O editor mobile legado (`finance-app-page.jsx`, `toggleSimplesRealized`/`toggleSubcatRealized`) já fazia essa checagem certa, comparando o valor **numérico** (`pm(item.valor_realizado) <= 0`) em vez da string — por isso nunca teve esse bug.

**Corrigido**: novo helper em cada um dos dois arquivos:
```js
// Ao marcar como Pago, usa o Realizado já digitado (se for um valor real,
// não "0") ou copia o Previsto — "||" sozinho não serve aqui porque a
// string "0" é truthy em JS e travava o fallback pro Previsto.
function valorParaToggle(item) {
  return parseCurrency(item.valor_realizado) > 0 ? item.valor_realizado : (item.valor_previsto || item.valor || '0');
}
```
Substituído nos 4 pontos onde o valor era montado inline (bloco simples e subcategoria de contas, em cada um dos dois arquivos).

**De quebra, corrigido o mesmo padrão no backend** (`app/api/finance/month/route.js`, `applyToggleRealized`): a linha `target.valor_realizado = togglePayload.realized ? requestedRealizado || previsto || '0' : '0';` tinha o mesmo problema — se `requestedRealizado` fosse legitimamente a string `"0"` (ex. um Realizado explicitamente zerado marcado como Pago), o `||` substituiria silenciosamente pelo Previsto, o que não é o comportamento correto. Simplificado pra `target.valor_realizado = togglePayload.realized ? requestedRealizado : '0';`, com o fallback de `requestedRealizado` (quando o cliente não envia `valor_realizado` nenhum) decidido via `parseCurrency` em vez de encadeamento de `||`. Import novo: `parseCurrency` de `finance.calculations.js` (já existia, só não era usado neste arquivo).

### `/mavf` ganhou o trilho lateral (DesktopNav) no desktop

Jackson, no meio da investigação do bug acima, mandou um screenshot de `/mavf` em largura de desktop mostrando só o header+bottomnav mobile ocupando a tela toda, sem o trilho lateral que Finanças/Perfil/Início já têm — pediu pra essa tela ficar "dentro do dashboard principal, com o menu lateral na versão desktop".

**Causa**: `components/mavf/MAVFAppShell.jsx` (usado por `/mavf`, `/mavf/historico` e `/jackson-ia`) nunca teve o padrão `.fz-desktop-shell`/`<DesktopNav/>`/`.fz-desktop-content` que as outras rotas ganharam na Fase 4/5 — só renderizava `<AppHeader/>` + conteúdo + `<BottomNav/>` em qualquer largura.

**Corrigido**: `MAVFAppShell` ganhou uma prop opcional `desktopNav` (default `false` — **não muda nada** pra quem já usa o shell sem passar essa prop). Quando `desktopNav` está ligada (e `hideNavigation` não está), o conteúdo é envolvido assim:
```jsx
<div className="fz-desktop-shell">
  <DesktopNav />
  <div className="fz-desktop-content">
    {header}
    <main className="mavf-app-content mavf-app-content--desktop-shell">{children}</main>
  </div>
</div>
<div className="fz-mobile-only">{bottomNav}</div>
```
— o mesmo padrão de Perfil/Finanças (`<AppHeader/>` continua sendo renderizado normalmente; ele já se esconde sozinho em ≥1024px via CSS interno, então não duplica com o header das outras telas). O `BottomNav`, que antes aparecia em qualquer largura, virou `.fz-mobile-only` (só mobile) quando `desktopNav` está ativa. Um `@media (min-width: 1024px)` extra zera o `padding-bottom` reservado pro BottomNav (`.mavf-app-content--desktop-shell`), senão sobrava um espaço vazio embaixo no layout de desktop.

`app/mavf/page.jsx` e `app/mavf/historico/page.jsx` passaram a chamar `<MAVFAppShell ... desktopNav>` em todas as suas renderizações (exceto quando `hideNavigation={adminMode}` já está ligada — modo admin continua sem chrome nenhum, como antes).

**Decisão consciente de não mexer em `/jackson-ia`**: essa tela também usa `MAVFAppShell`, mas é intencionalmente tela cheia no desktop — decisão já registrada neste mesmo arquivo (seção da leitura do mockup: "Jackson AI: tela cheia... diferente do que a Fase 4/5 já fez pro desktop"). Como `desktopNav` é opt-in (default `false`), `/jackson-ia` continua exatamente como estava, sem precisar tocar no arquivo dela.

### Validação

`npx eslint .` limpo, 174 testes (sem testes novos — mudança é de payload/UI, sem lógica pura nova que peça teste unitário), `npm run build` sem erro (`/mavf` e `/mavf/historico` continuam rotas estáticas).

## Etapa D (cont.) — Investimentos v2 (2026-12-05)

Quarta frente da Etapa D, escolhida por Jackson entre as opções restantes (Patrimônio/Investimentos/Educação/Conquistas). Li o mockup real (`Investimentos-Light.dc.html`) no design canvas antes de implementar, em vez de assumir o layout.

### O que o mockup pede

Tela mobile (390×844): "TOTAL INVESTIDO" + rendimento do mês; card "Reserva de Liquidez" (valor atual × meta, barra, "X,X meses de custo de vida · previsão de completar em Y"); card vermelho "Dívida cara × dinheiro investido" linkando pro Jackson AI; seção "Carteira por objetivo" (grupos por objetivo, cada posição com nome/fonte/data/valor/variação); link "Política · N de 5"; botão "Adicionar investimento"; FAB do Jackson AI flutuando; `TabBar`/header padrão.

### O que já existia de dado real

O módulo de investimentos (`src/modules/investments/`) já tinha quase tudo isso calculado em algum endpoint, só não montado nesse layout:

- `/api/investments/overview` → `total`, `month` (rendimento + comparação com CDI), `goals` (totais agregados por objetivo), `alerts` (inclusive `type: 'expensive_debt'` — "Dívida cara e dinheiro investido", já comparando a taxa da dívida mais cara com o rendimento aproximado da carteira), `policySummary`. **Não** devolve o valor absoluto da Reserva de Liquidez (só os indicadores derivados de `reserveStatus`), então a Reserva precisou de um segundo fetch.
- `/api/investments/reserve` → `total` (valor atual da reserva), `target`, `pct`, `label`, `monthsLabel`, `monthsToGoalLabel` — exatamente os números do card do mockup. É o mesmo endpoint que a `ReservePage` (v1) já usa.
- `/api/investments/positions` + `/api/investments/goals` → lista crua de posições e objetivos; a `PortfolioPage` (v1, aba "Carteira") já tem uma função `groupPositions` que agrupa por objetivo/classe/instituição — não exportada, então a v2 reimplementou uma versão fixa em "por objetivo" (`groupByGoal`, ~12 linhas) em vez de importar.
- `/api/investments/policy` → `results` por regra + `summarizePolicy` (mesma função que a `PolicyPage` usa pra mostrar "N cumpridas").

### Decisões conscientes (onde a v2 se afasta do mockup)

1. **Alerta de dívida cara linka pro Jackson AI** (`/jackson-ia`), e não pra `/financas/patrimonio/dividas` como o mesmo alerta linka no hub v1. O mockup desenha esse card como um convite a uma conversa de mentoria ("leve para a próxima sessão"), não como atalho de gestão de dívida — segui o mockup aqui porque é uma diferença de intenção de produto, não um detalhe visual.
2. **Variação da posição em %, não em R$ fixo**. O mockup mostra números como "+R$ 46" ao lado de cada posição — são valores de exemplo do protótipo, sem campo real equivalente calculado em lugar nenhum do app (o rendimento mensal é só agregado, não por posição). A `PortfolioPage` real já calcula `positionReturn(position).pct` por posição (só pra ativos com preço de mercado — `b3_quote`/`tesouro_price`/`cvm_quota`/`fx_ptax`); a v2 usa esse dado real (▲/▼ X%) em vez de inventar um R$ que não existe.
3. **Outros alertas (política, prazo, valor desatualizado) aparecem numa lista compacta abaixo do card de dívida**, mesmo o mockup só desenhando o alerta de dívida. Cortar os outros alertas seria uma regressão de funcionalidade real em relação ao hub v1 (que já mostra todos).
4. **Cores dos tokens reais do projeto** (`var(--green)`, `var(--red)`, `var(--gold)`, `var(--bg2)` etc. de `styles/theme.css`), não a paleta de hex fixos do mockup (`#00873C`, `#F2F4F1`...) — mesmo padrão já usado em `MinhaVidaV2`/`HomeContentV2`.

### Arquivos

- **Novo**: `src/modules/investments/presentation/v2/InvestimentosV2.jsx` — componente autossuficiente (busca os próprios dados via `useInvestments`, sem props do pai, mesmo padrão do `MinhaVidaV2`/`MeuMesV2`). Loading/erro simples; estado vazio (sem nenhuma posição) reaproveita a cópia e os links do hub v1 ("Comece pela sua Reserva de Liquidez").
- **Alterado**: `app/financas/investimentos/page.jsx` — ganhou um branch `uiV2` (sem checar modo admin: o admin usa uma rota própria, `app/admin/users/[id]/investimentos/page.jsx`, não tocada, que continua sempre v1). Quando `uiV2` está ligada, monta `InvestimentosV2` já dentro do padrão `.fz-desktop-shell`/`<DesktopNav/>`/`.fz-desktop-content` — nasce com o trilho lateral do desktop, sem precisar do retrofit que `/mavf` precisou (seção anterior). `FAB`/`JacksonAIModal` ficam direto na página, mesmo padrão do Início (`app/app/page.js`), porque o mockup também mostra o FAB do Jackson AI nessa tela.

### O que ficou de fora (consciente)

`InvestmentsShell.jsx` (usado por Carteira/Reserva/Política/Calendário/Importar/detalhe de posição) **não foi tocado** — essas sub-telas continuam só v1, mobile-only, sem `DesktopNav`. O mockup desta frente só cobre a tela-hub (`Investimentos-Light.dc.html`); se Jackson quiser o trilho lateral nessas sub-telas também, é um retrofit separado, no mesmo espírito do que já foi feito pro `MAVFAppShell`.

### Validação

`npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é de apresentação/fetch, sem lógica pura nova), `npm run build` sem erro (`/financas/investimentos` continua estático). Não validei a tela autenticada visualmente neste ambiente (sem sessão logada nem credenciais de teste nesta sandbox).

## Etapa D (cont.) — Menu lateral reorganizado em grupos (2026-12-05)

Jackson pediu pra organizar o trilho lateral do desktop em grupos: "Finanças > Minhas Finanças / Investimentos / Patrimônio" e "Minha Vida > Jornada / Meu Diagnóstico", e atualizar o mockup e o handoff.

### Por que isso precisou de perguntas antes de implementar

O menu flat de hoje tinha duas armadilhas que uma implementação às pressas teria pisado:

1. **O item "Jornada" já existia**, mas apontava pra `/jornada` — uma rota cujo conteúdo real é a tela de **Conquistas** (h1 "Conquistas 🏆", ZeroCoins/fases/medalhas; o `BottomNavLegacy` já rotula essa mesma rota corretamente como "Conquistas", só o `DesktopNav` estava com o rótulo errado). Como o novo submenu "Jornada" (de "Minha Vida") ia apontar pra `/mavf` — que é o que o `BottomNavLegacy` chama de "Minha Jornada" — ficaria ambíguo ter dois "Jornada" diferentes no mesmo menu, cada um pra uma tela completamente diferente.
2. **"Meu Diagnóstico" é um nome que já existe em dois lugares**: o produto pago de diagnóstico completo/IRC (`/diagnostico-completo`, já no menu) e a aba interna "Meu diagnóstico" dentro do próprio `/mavf` (mockup `Diagnostico-Light.dc.html`, hoje só um placeholder "Em construção" dentro do `MinhaVidaV2`, sem dado real — ver seção "Minha Vida v2" acima).

Perguntei via `AskUserQuestion`. Respostas de Jackson:

1. Renomear o item antigo pra **"Conquistas"** (nome real da tela), não remover.
2. "Meu Diagnóstico" no submenu aponta pro **`/diagnostico-completo`** (produto pago existente), não pra aba interna do `/mavf`.
3. O grupo no trilho lateral é **recolhível** (clica pra abrir/fechar o submenu) — não "sempre expandido" como o mockup `Main.dc.html` (concepção web mais larga) já fazia com suas seções tituladas. É uma peça de UI nova: o trilho de 56px nunca teve grupos antes.

### Implementação

`components/design-system/DesktopNav.jsx` foi reescrito: `NAV_ITEMS` agora é uma mistura de itens soltos (`{href, icon, label}`, renderizados como sempre) e grupos (`{key, icon, label, children: [...]}`, renderizados por um novo componente `NavGroup`). Um grupo é um `<button>` — não um `<Link>`, porque o nome do grupo em si não é mais uma tela específica — que abre/fecha seu `children` ao clicar, com seta (`expand_more`/`expand_less`, Material Symbols) e cor verde quando a rota atual está dentro dele. Estado de aberto/fechado é local (`useState<Set>`), inicializado e atualizado (via `useEffect` no `pathname`) pra sempre incluir o grupo da rota atual — mas sem fechar nenhum grupo que o usuário tenha aberto manualmente.

Estrutura final do `NAV_ITEMS`:
- Início (solto)
- **Finanças** (grupo) → Minhas Finanças (`/financas`, ícone `calendar_month` — mesmo ícone que a Home v2 já usa pra "Meu Mês"), Investimentos (`/financas/investimentos`, `trending_up`), Patrimônio (`/financas/patrimonio`, `account_balance`)
- Educação (solto)
- Comunidade (solto)
- **Minha Vida** (grupo) → Jornada (`/mavf`, ícone `route`), Meu Diagnóstico (`/diagnostico-completo`, `assignment`)
- Conquistas (solto, `/jornada`, renomeado — era "Jornada")
- Você (fixo no fim, como já era)

`styles/design-system.css` ganhou as classes do grupo: `.fz-desktop-nav__group` (wrapper), `.fz-desktop-nav__group-toggle` (o botão, reaproveita a base de `.fz-desktop-nav__item` + modificador `--active`), `.fz-desktop-nav__group-chevron` (seta, posicionada absoluta no canto do botão pra não quebrar o layout de 2 linhas ícone+label que todo item do trilho já tem), `.fz-desktop-nav__group-children` (lista dos filhos, com uma linha vertical fina conectando ao grupo via `::before`) e `.fz-desktop-nav__item--child` (filhos um pouco menores — ícone 18px em vez de 22px, label 8px em vez de 9px — pra caber nos 56px de largura do trilho sem esticar a coluna).

### Mockup atualizado

`Main.dc.html` no design canvas é a única tela do canvas que já modelava um menu lateral com seções agrupadas (é um conceito de "Web — Início" mais largo, 264px de trilho com títulos de seção tipo "MÉTODO"/"JORNADA", diferente do trilho real implementado, que é estreito e usa grupos recolhíveis em vez de seções tituladas). Atualizei as seções pra refletir a mesma reorganização:
- "MÉTODO" → **"FINANÇAS"**, itens na ordem pedida: Minhas Finanças, Investimentos, Patrimônio.
- "JORNADA" → **"MINHA VIDA"**, só com Jornada + Meu Diagnóstico (ícone novo, `I.diag`, um clipboard simples).
- Educação e Conquistas, que saíram do grupo "Minha Vida" nessa reorganização, foram pra uma seção nova **"EXPLORAR"** — não é uma seção que Jackson pediu explicitamente; é só onde esses 2 itens soltos precisavam ir nessa mockup específica (que exige todo item estar dentro de alguma seção titulada), pra não desaparecerem da tela. No trilho real implementado eles continuam soltos, sem nenhum "grupo" ou seção ao redor.

### Validação

`npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é só de navegação/UI, sem lógica pura nova que peça teste unitário), `npm run build` sem erro.

## Etapa D (cont.) — Menu lateral: bug "EXPAND_LESS" + padrão flyout (2026-12-05)

Jackson mandou 2 screenshots: o menu lateral do app da B3 (ícone na coluna estreita, submenu abrindo como painel por cima do conteúdo, ao lado — não empurrando o resto do menu) e o FZ ao vivo, mostrando o grupo recolhível da seção anterior visivelmente quebrado. Pediu pra consertar o menu "bagunçado" e atualizar o mockup pro modelo da B3.

### O bug: "EXPAND_LESS" aparecendo como texto literal

`.fz-desktop-nav__item span:last-child` era o seletor usado pra estilizar o label de cada item (uppercase, 9px, mono). Isso funcionava enquanto cada item tinha exatamente 2 `<span>` (ícone + label). O grupo recolhível da seção anterior adicionou um 3º `<span>` ao botão do grupo — a seta `expand_more`/`expand_less` —, que passou a ser o último filho de verdade no DOM. O seletor `:last-child` então pegou essa seta, não o label, e aplicou `text-transform: uppercase` no texto que o Material Symbols usa como nome da ligature ("expand_less"). O navegador parou de substituir esse texto pelo glifo do ícone e mostrou a string literal maiúscula "EXPAND_LESS" na tela — um bug real e visível, não cosmético.

**Lição geral**: nunca estilizar via `:last-child`/`:first-child` quando a quantidade de elementos-irmãos pode variar entre usos do mesmo componente — um elemento novo adicionado em outro lugar pode silenciosamente roubar a posição que o seletor dependia. **Correção**: classe explícita `.fz-desktop-nav__item-label`, aplicada diretamente no `<span>` do label (em `NavLink` e dentro de `NavGroup`), independente de quantos outros `<span>` existem ao redor. Confirmado por busca no projeto (`grep`) que nenhum outro arquivo dependia da convenção antiga baseada em posição.

### Troca de padrão: recolhível-inline → flyout (modelo B3)

O grupo recolhível (clica, expande uma lista logo abaixo do botão, empurrando os itens seguintes do menu) foi trocado por um **flyout**: clica no grupo, abre um painel posicionado `absolute` à direita do trilho (`left: calc(100% + 8px)`), por cima do conteúdo da página — sem mover nenhum outro item do menu. Esse é o padrão que Jackson mostrou de referência no app da B3 (coluna estreita de ícones + painel lateral com os itens, em vez de expansão inline).

Mudanças de comportamento:
- Estado único `openGroupKey: string | null` (antes era um `Set<string>`, permitindo vários grupos abertos ao mesmo tempo) — só um flyout aberto por vez.
- Fecha ao clicar fora (listener `mousedown` no `document`, verificando se o clique caiu fora do wrapper do grupo via `ref`), ao apertar **Esc**, ou **ao trocar de rota** (`useEffect` no `pathname`) — antes, o grupo que contivesse a rota ativa ficava sempre aberto automaticamente; agora se comporta como qualquer outro flyout.
- A seta deixou de alternar entre `expand_more`/`expand_less` (não precisa mais sinalizar aberto/fechado via ícone diferente, já que o flyout aparecer/desaparecer já é o sinal visual) e passou a ser um `chevron_right` fixo, apontando pro lado de onde o painel vai abrir — mesma linguagem visual da B3.

### Arquivos

- **`components/design-system/DesktopNav.jsx`** — `NavGroup` reescrito: o `<div className="fz-desktop-nav__flyout">` com os filhos agora é posicionado ao lado do botão (não mais embutido no fluxo vertical do menu), com `role="menu"`/`role="menuitem"` pra acessibilidade. `DesktopNav` (componente raiz) trocou o `Set` de grupos abertos por um único `openGroupKey`, com um `useEffect` que zera esse estado a cada mudança de `pathname`.
- **`styles/design-system.css`** — saíram `.fz-desktop-nav__group-children`/`.fz-desktop-nav__item--child` (lista inline + filhos reduzidos); entraram `.fz-desktop-nav__flyout` (painel absoluto, `min-width: 220px`, fundo/borda/raio/sombra dos tokens do projeto — `var(--bg2)`, `var(--border)`, `var(--radius-lg)`, `var(--shadow-lg)`, não a paleta azul-marinho da B3, que era só referência de interação) e `.fz-desktop-nav__flyout-item`/`--active` (itens do painel, 44px de altura, ícone 20px).

### Mockup atualizado

`Main.dc.html` no design canvas: os grupos "Finanças" e "Minha Vida" deixaram de mostrar os filhos sempre visíveis logo abaixo do título da seção (padrão da rodada anterior) e passaram a ser um botão com seta (`chevron_right`) que abre um painel flyout ao lado, com o conteúdo real do app (Minhas Finanças/Investimentos/Patrimônio; Jornada/Meu Diagnóstico — mantendo o cadeado nos 3 itens de Finanças quando `tier` é DESPERTAR, mesma regra de antes). Como é uma maquete estática, sem clique de verdade, virou um prop editável no painel do canvas (`openGroup`: nenhum/financas/vida, padrão "financas") pra Jackson escolher qual flyout aparece aberto ao visualizar.

### Validação

`npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é de UI/interação, sem lógica pura nova), `npm run build` sem erro.

## Etapa D (cont.) — Investimentos liberado pelo menu + confirmação do fluxo de Meu Diagnóstico (2026-12-05)

Jackson testou o menu lateral novo no preview e reportou dois comportamentos: "Investimentos" caindo no dashboard principal, e "Meu Diagnóstico" saindo pra uma página fora do dashboard.

### Investimentos — bloqueio por feature flag removido do middleware

A causa não estava no link do menu (`/financas/investimentos`, correto desde a rodada anterior) — estava em `middleware.js`:

```js
// Liberação controlada: alunos não acessam Investimentos até a flag pública
// ser ativada. Admin continua com acesso para QA pelas rotas do mentor.
if (!INVESTMENTS_ENABLED && !isAdmin) {
  if (isInvestmentsApi) return jsonError('feature_disabled', 404);
  if (isInvestmentsArea) return redirect(request, '/app');
}
```

`INVESTMENTS_ENABLED` vem de `NEXT_PUBLIC_FEATURE_INVESTMENTS` (`src/lib/features.js`) e estava desligada neste ambiente — então qualquer usuário não-admin que acessasse `/financas/investimentos` (por qualquer caminho, incluindo o menu) era silenciosamente mandado pro Início, e as próprias APIs (`/api/investments/*`) devolviam 404. Essa era uma liberação controlada deliberada (rollout gradual), documentada no próprio comentário acima do bloco.

Jackson confirmou que a tela ainda não está 100% implementada, mas que já pode liberar o acesso direto pelo menu assim mesmo. Removido o bloco inteiro de `middleware.js` e o import não usado de `INVESTMENTS_ENABLED`. Com isso, `/financas/investimentos` e suas APIs passam a seguir só a regra de tier que já existia mais abaixo no mesmo arquivo — a mesma do Patrimônio (`FINANCE_TIERS` = MOVIMENTO/ACELERACAO/AUTOGOVERNO, ou admin sem restrição). Não é um acesso "liberado pra todo mundo" — continua exigindo o mesmo tier que Patrimônio já exige, só não depende mais da flag de rollout.

`INVESTMENTS_ENABLED` continua existindo e sendo usado em outro lugar, sem mudança: `app/app/page.js` usa a mesma flag pra decidir se o card "Investimentos" aparece nas grades de ferramentas do Início (v1 e v2). Jackson falou especificamente do menu lateral, não do Início — então esses dois usos ficaram como estavam. Se ele quiser o card de volta no Início também, é só ligar `NEXT_PUBLIC_FEATURE_INVESTMENTS=true` na Vercel (afeta os dois lugares de uma vez) ou pedir pra tirar o gating do Início especificamente.

### Meu Diagnóstico — comportamento já existia, não precisou de mudança

Jackson descreveu o que a tela deveria fazer: checar se o usuário comprou o Diagnóstico Completo — se sim, mostrar o diagnóstico dele; se não, mostrar a página de compra. Investigando `app/diagnostico-completo/page.jsx`, `src/modules/irc/application/irc-access.js` e `components/irc/IrcExperience.jsx`, confirmei que é exatamente isso que já acontece, sem relação com a reorganização do menu:

1. `getIrcRequestContext()` consulta a tabela `product_access` por uma entitlement ativa do produto IRC (código em `IRC_PRODUCT_CODE`) pro usuário logado.
2. Sem entitlement (`ok: false`), a página renderiza um card de oferta — preço (R$ 47,90) e botão de compra (Kiwify) — ou redireciona pra `/acesso-restrito` no app nativo, por regra de loja (sem preço/compra dentro do app, App Store 3.1.1).
3. Com entitlement (`ok: true`), a página renderiza `<IrcExperience/>`, que por sua vez já checa o status do diagnóstico do usuário: se `report_ready`, mostra o relatório pronto (`<IrcReport/>`); senão, continua o fluxo de perguntas de onde ele parou.

A parte "sai do dashboard" é só visual, e não é nova: `/diagnostico-completo` nunca teve o shell `.fz-desktop-shell`/`DesktopNav` — é uma experiência de produto própria (oferta/checkout ou o fluxo de diagnóstico em si), com layout próprio, desde antes da reorganização do menu. Só ficou mais visível agora porque o link saiu de solto no menu antigo pra dentro do grupo "Minha Vida". Fica pendente de resposta do Jackson: manter assim (página de produto fora do shell, como sempre foi) ou trazer esse fluxo pra dentro do shell desktop também — isso sim seria uma mudança real, não feita nesta rodada.

### Validação

`npx eslint .` limpo (mesmo warning pré-existente de `app/layout.js`), 174 testes (nenhum novo — mudança é de gating de rota, sem lógica pura nova), `npm run build` sem erro.
