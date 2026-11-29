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

**Risco: baixo-médio** (dependência nova + 3 componentes novos, ainda não usados em tela real).

- Escolher e instalar a lib (Chart.js + `react-chartjs-2`, ou recriar com SVG puro como no mockup — decidir nesta fase, não antes).
- Componente único de gráfico (`ChartWrapper`) com os 3 tipos: meia-rosca de composição, barras mensais, linha/área de evolução — com modo privacidade e tema claro/escuro.

## Fase 4 — Piloto: 1 tela desktop real

**Risco: médio** (primeira vez que algo disso aparece pra usuário de verdade — mas isolado a 1 rota).

- Escolher 1 rota (sugestão: `/app` ou `/financas`) e construir o shell desktop real (trilho lateral + grid 2/3+1/3 + barra-resumo sticky) usando os componentes da Fase 2/3.
- Publicar só nessa rota, validar na Preview da Vercel, aprovação explícita antes de generalizar.

## Fase 5 — Generalização + toggle de tema

**Risco: médio-alto** (maior superfície tocada do projeto todo).

- Levar o shell desktop pro resto das rotas relevantes (`/financas/*`, `/jornada`, `/conteudo`, etc.), mantendo mobile como está (Bottom Nav).
- Implementar o toggle light/dark de verdade (contexto + persistência por usuário), com light como padrão.

## Fase 6 — QA, acessibilidade e performance

- Contraste (mínimo 4.5:1 nos textos novos), `:focus-visible`, `prefers-reduced-motion`.
- Checar peso de payload das fontes novas (Inter/IBM Plex Sans/Inter Tight/Manrope somados) — considerar carregar só os pesos realmente usados.
- Reavaliar nesse ponto se `Sora`/`Playfair Display` ainda são usados em algum lugar (ex. emails) antes de remover o carregamento deles.

---

## Ordem de execução recomendada

Fase 0 e Fase 1 podem andar em paralelo (não dependem uma da outra). Fases 2 e 3 são aditivas e de baixo risco, podem começar assim que a Fase 1 estiver validada. Fase 4 depende de 1+2+3 prontas. Fase 5 só depois do piloto da Fase 4 aprovado. Fase 6 fecha o projeto.

Cada fase = 1 PR separado, revisado na Preview da Vercel antes do próximo.
