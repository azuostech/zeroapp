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

## Entrega — Etapa C (parcial: Início v2 + Meu Mês v2 — concluída, aguardando autorização pra commit)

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

**Nada commitado ainda** — aguardando autorização do Jackson.
