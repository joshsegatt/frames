---
name: Frames
description: App desktop de geração de imagem por IA; bancada escura e neutra onde a imagem gerada é a única cor forte.
colors:
  bg: "#0a0a0c"
  surface-1: "#131316"
  surface-2: "#1c1c21"
  surface-3: "#26262d"
  line: "rgb(255 255 255 / 0.08)"
  line-strong: "rgb(255 255 255 / 0.16)"
  text: "#f3f3f6"
  text-2: "#a4a4ae"
  text-3: "#8b8b96"
  accent: "#5b96ff"
  ok: "#3ecf8e"
  danger: "#ff7a7a"
typography:
  display:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "88px"
    fontWeight: 650
    lineHeight: 1
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  headline:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "28px"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  prompt:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.45
  caption:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
  micro:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.45
rounded:
  s: "10px"
  m: "14px"
  l: "20px"
  pill: "99px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    rounded: "{rounded.pill}"
    padding: "9px 26px"
  button-primary-hover:
    backgroundColor: "#ffffff"
    textColor: "{colors.bg}"
  button-primary-disabled:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text-3}"
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "9px 20px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-3}"
  link:
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
    rounded: "{rounded.s}"
  link-hover:
    textColor: "{colors.text}"
  segmented:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.pill}"
    padding: "3px"
  segmented-item-selected:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "5px 14px"
  input-field:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.s}"
    padding: "10px 12px"
  format-option:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.s}"
    padding: "10px 0 8px"
  format-option-selected:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
  rail-item:
    textColor: "{colors.text-2}"
    typography: "{typography.micro}"
    rounded: "{rounded.m}"
    padding: "10px 0 8px"
  rail-item-hover:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.text}"
  rail-item-current:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
  stage:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.l}"
  composer:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.text}"
    typography: "{typography.prompt}"
    rounded: "{rounded.l}"
    padding: "14px 14px 12px 18px"
  history-thumb:
    rounded: "{rounded.s}"
    size: "56px"
---

# Design System: Frames

## Overview

**Creative North Star: "A Sala Escura"**

_Nome proposto pelo registro do sistema; a confirmar com o dono._

O Frames é uma bancada de revelação: tudo em volta fica apagado para que a imagem gerada seja a única coisa colorida na tela. O fundo é quase preto com um traço frio, as superfícies sobem em degraus curtos de cinza, e o que é interativo se distingue por tom, não por cor. A organização é a que o usuário de ComfyUI já conhece (trilho à esquerda, trabalho no centro, ajustes à direita); o acabamento é que muda: cantos generosos, pílulas, numerais tabulares e nenhuma moldura sobrando.

A densidade é de ferramenta, não de vitrine: texto de 14px, rótulos de 12.5px, um único título por estado do palco. O app fala a verdade em números reais (placa, memória, passos, seed, segundos) e os trata como tipografia, não como enfeite.

**Key Characteristics:**
- Escuro neutro e frio; a imagem gerada é a única cor forte.
- Interface plana, em degraus de tom; só a imagem gerada flutua.
- Ação principal em pílula branca, uma por tela.
- Seleção em cinza mais claro; azul reservado para foco.
- Fonte do sistema Windows, peso 650 nos títulos, numerais tabulares em todo dado.
- Movimento curto com desaceleração longa, sem quique.

## Colors

Sete funções nomeadas, servidas por doze tokens: Texto, Acento, Ok, Perigo, Fundo, Superfície e Linha. Os valores normativos estão no frontmatter; aqui fica o papel de cada função.

### Primary
- **Texto** (`text`, `text-2`, `text-3`): três degraus. `text` é o conteúdo e também o preenchimento do que conduz a ação: a pílula "Gerar", a barra de progresso, o trecho preenchido e o polegar do slider, o contorno da miniatura selecionada. `text-2` serve rótulos de campo, parágrafos de apoio, status da placa, ações em texto e itens não selecionados. `text-3` serve placeholder, dicas, metadados da legenda e texto de botão desabilitado.

### Secondary
- **Acento** (`accent`): foco, e só foco. Anel do teclado (2px, afastado 2px), borda dos campos e do compositor quando estão em foco, cursor de texto e seleção de texto (a 35% de opacidade). Nunca preenche botão nem marca item selecionado.

### Tertiary
- **Ok** (`ok`): o ponto de 7px ao lado do nome da placa, indicando motor ligado. Único uso.
- **Perigo** (`danger`): texto da mensagem de erro, e a origem do fundo dela (16% de `danger` misturado em `bg` por `color-mix`).

### Neutral
- **Fundo** (`bg`): a janela, a barra superior, o trilho e o painel de ajustes. Também é a cor do texto sobre a pílula branca.
- **Superfície** (`surface-1`, `surface-2`, `surface-3`): três degraus. O primeiro é o palco, o compositor e as opções de formato em repouso. O segundo são os campos, o botão secundário, a base do seletor segmentado e o item atual do trilho. O terceiro é o estado selecionado, o hover do botão secundário e os trilhos do slider e da barra de progresso.
- **Linha** (`line`, `line-strong`): `line` é a borda do compositor em repouso e o fio de 1px em volta da imagem gerada. `line-strong` está definida e hoje não tem uso.

### Named Rules
**A Regra da Única Cor.** A imagem gerada é a única cor forte da tela. Verde e vermelho só aparecem como status (um ponto, uma mensagem de erro); azul só aparece como foco.

**A Regra do Degrau.** Selecionado é um degrau de cinza acima, com texto em `text`. Hover também sobe um degrau. Cor nunca indica seleção.

**A Regra do Branco Único.** Só uma pílula branca por tela: a ação que faz o trabalho acontecer. Enquanto gera, ela some e dá lugar ao "Cancelar" em cinza.

## Typography

**Display Font:** Segoe UI Variable Display (com Segoe UI, system-ui)
**Body Font:** Segoe UI Variable Text (com Segoe UI, system-ui)

**Character:** A fonte nativa do Windows nos dois cortes ópticos: o Display para títulos e numerais grandes, o Text para todo o resto. O app parece parte do sistema; o caráter vem do peso 650 e do espaçamento negativo nos tamanhos grandes.

### Hierarchy
- **Display** (650, 88px, 1, -0.04em, tabular): a contagem de passos durante a geração. O total ao lado cai para 28px em `text-3`.
- **Headline** (650, 28px, 1.15, -0.02em, `text-wrap: balance`): o único título de cada estado do palco ("O que você quer ver?", "Ligando o motor"). Bloco limitado a 30rem, com o parágrafo de apoio em `text-wrap: pretty`.
- **Prompt** (400, 15px, 1.5): o texto que o usuário escreve no compositor. Um ponto acima do corpo porque é o conteúdo principal.
- **Body** (400, 14px, 1.45): padrão da interface. Botões usam o mesmo tamanho em peso 600.
- **Label** (600, 12.5px, `text-2`): rótulos dos campos do painel e ações em texto da legenda. Status da placa e metadados do resultado usam 12.5px em peso 400.
- **Caption** (400, 12px, `text-3`): dicas abaixo dos campos, aviso e atalho no compositor, linha de log.
- **Micro** (500, 11px): rótulo dos itens do trilho.

A marca "Frames" na barra superior usa o corte Display em 650, 15px, -0.01em.

### Named Rules
**A Regra do Numeral Fixo.** Todo número que muda ou se compara (passos, seed, dimensões, segundos, memória) usa `font-variant-numeric: tabular-nums`, para não dançar enquanto atualiza.

**A Regra do Título Único.** O palco mostra um título por vez, e mais nada acima do corpo. Sem subtítulo, sem etiqueta acima do título.

## Layout

Grade fixa de três colunas e duas linhas, ocupando a janela inteira sem rolagem de página: barra superior de 48px atravessando tudo; abaixo, trilho de 76px, área de trabalho flexível e painel de ajustes de 300px. Abaixo de 1120px de largura o painel encolhe para 256px. A barra superior é a região de arrastar da janela e reserva 156px à direita para os botões nativos.

O trilho troca entre dois modos. Em Criar, a área de trabalho é uma coluna: palco (ocupa o que sobra), tira de histórico (miniaturas de 56px, só quando há mais de um resultado) e compositor fixo embaixo; o painel é uma coluna de campos com rótulo em cima, controle e dica embaixo. Em Nós, a área de trabalho e o painel saem de cena e o editor do motor ocupa esse espaço; só a barra superior e o trilho continuam sendo deste sistema.

O ritmo de espaçamento é de base 4: 4, 8, 12, 16, 20, 24. São valores literais no CSS, sem custom properties. Usos recorrentes: 4 entre itens do trilho; 8 entre rótulo e controle e entre miniaturas; 12 entre palco, histórico e compositor; 16 na barra superior; 20 nas margens internas do resultado e do painel; 24 no bloco de aviso. Entre campos do painel o respiro é de 22px, entre itens da legenda 18px, e a barra de progresso fica recuada 28px das bordas do palco. Paddings internos de controles usam ajustes ópticos (10px 12px nos campos, 9px 20px nos botões).

## Elevation & Depth

A interface é plana: a profundidade vem de quatro degraus de tom (`bg`, `surface-1`, `surface-2`, `surface-3`), e quanto mais interativo ou mais selecionado, mais claro. Nenhum contêiner, campo ou botão tem sombra, e não há desfoque de fundo. A exceção é o conteúdo: a imagem gerada é o único objeto que flutua sobre o palco.

### Shadow Vocabulary
- **Imagem gerada** (`box-shadow: 0 0 0 1px var(--line), 0 24px 60px rgb(0 0 0 / 0.5)`): fio de 1px que segura a borda de imagens escuras, mais uma sombra larga e difusa que solta a imagem do palco.
- **Polegar do slider** (`box-shadow: 0 2px 6px rgb(0 0 0 / 0.5)`): destaca o círculo branco sobre o trilho.

### Named Rules
**A Regra do Tom.** Para separar ou levantar parte da interface, suba um degrau de cinza. Sombra é reservada à imagem gerada; linha divisória não é ferramenta deste sistema.

## Shapes

Cantos generosos em três passos mais a pílula. Grande (20px) para os dois contêineres principais, palco e compositor. Médio (14px) para os itens do trilho e para a imagem gerada. Pequeno (10px) para campos, opções de formato, miniaturas e a mensagem de erro. Pílula (99px) para tudo que se aperta para agir ou alternar e para as duas barras: botões, seletor segmentado, trilho do slider, barra de progresso. Círculo perfeito para o ponto de status e o polegar do slider.

Borda quase não existe: só o compositor tem uma linha de 1px. Os ícones são traço de 1.5px em caixa de 20px, pontas e junções arredondadas, na cor do texto; a seta do seletor de modelo segue o mesmo traço em 12px. Os glifos de formato são retângulos de contorno 1.5px com canto de 3px (30% do raio pequeno), desenhados na proporção real de cada formato.

## Components

Controles calmos e táteis: preenchimento por tom, sem contorno, resposta rápida.

### Buttons
- **Shape:** pílula (99px), texto de 14px em peso 600.
- **Primary:** fundo `text`, texto `bg`, padding 9px 26px. Hover vai a branco puro. Desabilitado cai para `surface-2` com texto `text-3`.
- **Secondary:** fundo `surface-2`, texto `text`, padding 9px 20px. Hover sobe para `surface-3`. Usado em "Cancelar", "Tentar de novo" e "Voltar para imagem".
- **Ação em texto:** sem fundo, 12.5px em peso 600, `text-2` que passa a `text` no hover. Usada nas ações da legenda do resultado ("Usar seed", "Copiar", "Mostrar na pasta").
- **Hover / Focus:** ao pressionar, as pílulas encolhem para 97% (`scale(0.97)`). Foco do teclado com anel `accent` de 2px afastado 2px.

### Segmented control
- **Style:** trilho em pílula `surface-2` com 3px de padding; cada opção é uma pílula de 13px em peso 500, padding 5px 14px, texto `text-2`.
- **State:** a opção ativa ganha fundo `surface-3` e texto `text`.

### Cards / Containers
- **Palco:** `surface-1`, canto de 20px, sem borda, conteúdo centralizado e recortado.
- **Resultado:** a imagem ocupa o palco com margem de 20px, canto de 14px, fio e sombra (ver Elevation & Depth). Abaixo, uma legenda centralizada em uma linha: metadados em `text-3` tabular (dimensões, passos, seed, segundos) seguidos das ações em texto, com 18px entre os itens.
- **Compositor:** `surface-1`, canto de 20px, borda de 1px `line` que passa a `accent` quando o foco está dentro, padding 14px 14px 12px 18px. Em cima o texto do prompt; embaixo uma linha com seletor segmentado, aviso e atalho em `text-3` (cortado com reticências se faltar espaço) e o botão de ação à direita.

### Inputs / Fields
- **Style:** fundo `surface-2`, canto de 10px, padding 10px 12px, borda de 1px transparente. Rótulo de 12.5px em peso 600 acima, com o valor atual alinhado à direita quando existe; dica de 12px em `text-3` abaixo.
- **Focus:** a borda passa a `accent`.
- **Disabled:** 50% de opacidade. O painel inteiro trava enquanto gera e enquanto o modo Vídeo está escolhido.
- **Seletor:** mesma caixa dos campos, com seta própria de 12px a 12px da borda direita no lugar da seta nativa.
- **Slider:** trilho de 4px em `surface-3`, preenchido em `text` até a posição do valor; polegar branco de 18px.

### Navigation
- **Trilho:** dois modos empilhados, Criar e Nós, cada um com ícone de 20px sobre rótulo de 11px em peso 500, canto de 14px, texto `text-2`. Hover: fundo `surface-1` e texto `text`. Atual: fundo `surface-2` e texto `text`. Desabilitado: 40% de opacidade.

### Opções de formato
Cinco botões em grade, cada um com o glifo da proporção sobre o rótulo numérico (11.5px tabular). Repouso em `surface-1` com `text-2`; selecionado em `surface-3` com `text`.

### Tira de histórico
Miniaturas quadradas de 56px, canto de 10px, a 55% de opacidade. Hover e selecionada vão a 100%; a selecionada ganha contorno de 2px em `text`, afastado 1px.

### Contagem de passos (assinatura)
Durante a geração o palco esvazia e mostra o passo atual em Display de 88px, o total ao lado em 28px `text-3` e, abaixo, "passos" com o tempo decorrido em segundos. Uma barra em pílula de 4px, recuada 28px das laterais e da base do palco, com trilho `surface-3` e preenchimento `text`, acompanha o avanço. Antes do primeiro passo, o numeral dá lugar ao texto "Carregando o modelo" em 28px.

### Mensagem de erro
Faixa ancorada na base do palco, a 16px das bordas: canto de 10px, padding 10px 14px, texto `danger` de 13px sobre o fundo derivado de `danger`. Texto selecionável.

### Movimento
- **Curva única:** `cubic-bezier(0.16, 1, 0.3, 1)` (token `--ease`), desaceleração longa e sem ultrapassar o alvo.
- **Estado (0.2s):** fundo, cor, borda e opacidade em hover, seleção e foco.
- **Progresso (0.4s):** largura da barra de passos.
- **Revelação (0.7s):** a imagem nova entra saindo de desfoque de 14px e escala 1.015. É o único movimento de entrada do app.
- **Movimento reduzido:** com `prefers-reduced-motion`, todas as animações e transições são desligadas.

## Do's and Don'ts

### Do:
- **Do** separar áreas da interface subindo um degrau de tom (`bg`, `surface-1`, `surface-2`, `surface-3`).
- **Do** marcar seleção com `surface-3` e texto `text`.
- **Do** manter uma única pílula branca por tela, na ação principal.
- **Do** usar `accent` na borda de todo campo em foco, inclusive o compositor.
- **Do** usar `tabular-nums` em todo número que atualiza ou se compara.
- **Do** usar a curva `--ease` com 0.2s para mudança de estado.
- **Do** usar pílula para o que se aperta e canto de 10px para o que se preenche.
- **Do** derivar tons de status dos tokens (`color-mix` com `bg`) em vez de escrever um hex novo.
- **Do** respeitar `prefers-reduced-motion` desligando animação e transição.

### Don't:
- **Don't** usar `accent` como preenchimento de botão ou como marca de selecionado; ele é só foco, cursor e seleção de texto.
- **Don't** colocar sombra em contêiner, campo ou botão; sombra é da imagem gerada e do polegar do slider.
- **Don't** introduzir cor nova na interface; cor forte é a da imagem, e `ok` e `danger` são só status.
- **Don't** usar curva com quique ou que ultrapasse o alvo.
- **Don't** empilhar mais de um título no palco.
