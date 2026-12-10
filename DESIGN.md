---
name: Frames
description: App desktop de geração de imagem por IA em preto 3D; peças em relevo, lajes de trabalho, cavidades para preencher e um único acento laranja.
colors:
  bg: "#000000"
  well: "#000000"
  s1: "#0b0b0d"
  s2: "#141417"
  s3: "#1f1f24"
  raised-top: "#2a2a30"
  raised-bottom: "#17171a"
  line: "rgb(255 255 255 / 0.07)"
  text: "#f4f4f6"
  text-2: "#a6a6ae"
  text-3: "#86868f"
  white-top: "#ffffff"
  white-bottom: "#d4d4da"
  accent: "#ff6a1a"
  ok: "#35d07f"
  danger: "#ff7b72"
typography:
  display:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "88px"
    fontWeight: 650
    lineHeight: 1
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  hero:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "44px"
    fontWeight: 650
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "28px"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 650
    letterSpacing: "-0.01em"
  section:
    fontFamily: "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 650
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
  control:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 600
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
rounded:
  s: "10px"
  m: "14px"
  l: "22px"
  pill: "99px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.white-top}"
    textColor: "{colors.bg}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 28px"
  button-primary-disabled:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.text-3}"
  button-raised:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 20px"
  button-raised-small:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
  link:
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
    rounded: "{rounded.s}"
    padding: "4px 2px"
  link-hover:
    textColor: "{colors.text}"
  tabs:
    backgroundColor: "{colors.well}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.m}"
    padding: "4px"
  tabs-item-selected:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text}"
    rounded: "{rounded.s}"
    padding: "7px 16px"
  nav-item:
    textColor: "{colors.text-2}"
    typography: "{typography.body}"
    rounded: "{rounded.m}"
    padding: "10px 12px"
  nav-item-hover:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.text}"
  nav-item-current:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text}"
  queue-readout:
    textColor: "{colors.text-2}"
    typography: "{typography.control}"
  style-chip:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.pill}"
    padding: "7px 14px"
  style-chip-selected:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text}"
  input-field:
    backgroundColor: "{colors.well}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.s}"
    padding: "11px 12px"
  format-option:
    backgroundColor: "{colors.s3}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.s}"
    padding: "10px 0 8px"
  format-option-selected:
    backgroundColor: "{colors.raised-top}"
    textColor: "{colors.text}"
  composer:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.text}"
    rounded: "{rounded.l}"
    padding: "10px"
  composer-field:
    backgroundColor: "{colors.well}"
    textColor: "{colors.text}"
    typography: "{typography.prompt}"
    rounded: "{rounded.m}"
    padding: "12px 14px"
  stage:
    backgroundColor: "{colors.s2}"
    rounded: "{rounded.l}"
  panel:
    backgroundColor: "{colors.s2}"
    rounded: "{rounded.l}"
    padding: "12px 14px 20px"
  rows:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.text}"
    rounded: "{rounded.l}"
    padding: "4px 16px"
  tile:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.text}"
    typography: "{typography.control}"
    rounded: "{rounded.l}"
    padding: "8px 8px 12px"
  disk-readout:
    backgroundColor: "{colors.well}"
    textColor: "{colors.text-3}"
    typography: "{typography.caption}"
    rounded: "{rounded.m}"
    padding: "12px 14px"
---

# Design System: Frames

## Overview

**Direção (fixada pelo dono): nível Revolut, 3D black estilizado, sem roxo.**

Este registro descreve a interface construída em `src/renderer`, não um plano. O fundo é preto puro, e sobre preto puro a profundidade vem de luz, não de sombra projetada: cada material tem uma face em degradê e uma aresta iluminada em cima. São três materiais com papéis fixos. O relevo é a peça mais clara, para o que se aperta ou está ativo. A laje é o plano de trabalho, um grafite baixo onde o conteúdo e os controles ficam apoiados. A cavidade é preto puro afundado, para o que se preenche. A luz vem sempre de cima. Não há desfoque de fundo, vidro nem brilho colorido.

A estrutura é a de um app de criação conhecido: barra lateral de seções, abas de modo no topo, palco e compositor no centro, ajustes à direita e rodapé de estado. A densidade é de ferramenta (corpo de 14px, rótulos de 12.5px). Cor fora do preto e do grafite só aparece em três lugares: o laranja de acento, o verde e o vermelho de status, e as imagens (as geradas e a arte de abertura, molduras pretas com fio laranja, gerada pelo próprio motor do Frames). Todo número na tela vem do motor ou do disco.

**Key Characteristics:**
- Preto puro de fundo; três materiais (relevo, laje, cavidade) com luz de cima.
- Um único acento laranja para foco, progresso, seleção de opção e ícone ativo.
- Ação principal em pílula branca com volume, uma por tela.
- Pesos fortes (650 nos títulos, 600 nos controles) e numerais tabulares em todo dado.
- Movimento curto com desaceleração longa, sem quique.
- Sem roxo, sem gradiente colorido, sem vidro.

## Colors

Oito funções nomeadas, servidas por dezesseis tokens. Os valores normativos estão no frontmatter; aqui fica o papel de cada função.

### Primary
- **Laranja** (`accent`): o único acento. Anel de foco do teclado (2px, afastado 2px), fio de 1px em volta de campo em foco e de opção selecionada (atalho de estilo, formato), preenchimento da barra de passos e do trilho do slider, ícone do item ativo na lateral, contorno da marca, cursor de texto e seleção de texto (o mesmo laranja a 35%, `rgb(255 106 26 / 0.35)`).

### Secondary
- **Branco de volume** (`white-top`, `white-bottom`): degradê vertical de branco a cinza claro, reservado ao que é a ação ou o pegador: a pílula "Gerar" (`#ffffff` a `#d4d4da`) e o polegar do slider (`#ffffff` a `#cfcfd6`). O texto sobre ele é `bg`.

### Tertiary
- **Ok** (`ok`): "GPU pronta" no rodapé, texto e ponto de 7px.
- **Perigo** (`danger`): texto da mensagem de erro e origem do fundo dela (16% de `danger` misturado em `bg` por `color-mix`).

### Neutral
- **Preto** (`bg`, `well`): `bg` é a janela e a barra superior. `well` é o fundo das cavidades e tem o mesmo valor: nada afunda abaixo de preto puro, então a cavidade só se lê quando está sobre algo mais claro. É também a cor de toda sombra e de todo véu, sempre com alfa (ver Elevation & Depth).
- **Grafite** (`s1`, `s2`, `s3`, `raised-top`, `raised-bottom`): `s1` é a lateral, o rodapé e o fundo das miniaturas de Recentes. `s2` é o hover dos itens da lateral e a pílula principal desabilitada. `s2` e `s1`, nessa ordem, são também as duas pontas do degradê da laje. `s3` é a opção de formato em repouso, o trilho vazio do slider e da barra de passos e o polegar da barra de rolagem. `raised-top` e `raised-bottom` são as duas pontas do degradê do relevo, o grafite mais claro do sistema.
- **Linha** (`line`): branco a 7%. Divisa da lateral e do rodapé e entre linhas de lista (sombra interna de 1px, não borda), fio em volta das miniaturas e da imagem gerada, contorno da pílula desabilitada. As arestas iluminadas dos materiais são o mesmo branco em 5%, 6%, 8%, 10% e 18%.
- **Texto** (`text`, `text-2`, `text-3`): `text` é conteúdo, títulos, item ativo e o contorno da miniatura selecionada. `text-2` é rótulo de campo, item em repouso, parágrafo de apoio e ação em texto. `text-3` é placeholder, dica, metadado, rodapé e ícone de linha de lista.

### Named Rules
**A Regra do Laranja Único.** Há um acento, e ele marca estado: foco, progresso, quanto do controle está preenchido, qual opção está escolhida, qual seção está ativa. Na interface construída ele nunca preenche botão nem pinta texto. Roxo está fora por decisão do dono.

**A Regra do Branco Único.** Uma pílula branca por tela: a ação que faz o trabalho acontecer. Enquanto gera, ela dá lugar ao "Cancelar" em relevo escuro.

## Typography

**Display Font:** Segoe UI Variable Display (com Segoe UI, system-ui, -apple-system)
**Body Font:** Segoe UI Variable Text (com Segoe UI, system-ui, -apple-system)

**Character:** A interface usa a fonte da plataforma nos dois cortes ópticos, com o caráter vindo do peso 650 e do espaçamento negativo nos tamanhos grandes. Isto é o estado do que foi construído, registrado para que telas novas combinem com as atuais; não é uma escolha de face de exibição confirmada pelo dono.

### Hierarchy
- **Display** (650, 88px, 1, -0.04em, tabular): o passo atual durante a geração. O total ao lado cai para 28px em `text-3`.
- **Hero** (650, 44px, 1.05, -0.03em, até 20ch, `text-wrap: balance`): o título sobre a arte de abertura do palco.
- **Headline** (650, 28px, 1.15, -0.02em): título das páginas Histórico e Modelos e dos avisos de estado (motor ligando, vídeo indisponível). Avisos ficam em bloco de até 30rem.
- **Title** (650, 17px): a marca na lateral (com -0.01em) e o número de espaço livre em disco.
- **Section** (650, 15px): título de seção dentro da área de trabalho ("Recentes").
- **Prompt** (400, 15px, 1.5): o texto que o usuário escreve no compositor e o parágrafo sob o título de abertura.
- **Body** (400, 14px, 1.45): padrão. Itens da lateral usam 14px em 500; botões e nomes de modelo, 14px em 600.
- **Control** (600, 13px): a leitura da fila. Atalhos de estilo usam 13px em 500; a legenda do azulejo do histórico e a mensagem de erro, 13px em 400.
- **Label** (600, 12.5px): rótulos dos campos em `text-2`, ações em texto e os botões pequenos do resultado. Metadados do resultado usam 12.5px em 400.
- **Caption** (400, 12px, `text-3`): dicas sob os campos, aviso do compositor, nota do estilo escolhido, metadados do azulejo, rodapé, rótulo do espaço em disco.

Parágrafos de apoio nas páginas ficam limitados a 60ch.

### Named Rules
**A Regra do Numeral Fixo.** Todo número que muda ou se compara (passos, seed, dimensões, segundos, memória, fila, espaço em disco) usa `font-variant-numeric: tabular-nums`.

## Layout

Grade fixa que ocupa a janela inteira, sem rolagem de página: três linhas (topo de 56px, área flexível, rodapé de 32px) e três colunas (lateral de 224px, área de trabalho flexível, painel de ajustes de 320px). A lateral ocupa topo e meio; o rodapé atravessa tudo. Abaixo de 1240px de largura a coluna do painel encolhe para 280px. O painel só existe no modo Imagem; nas outras vistas a área de trabalho toma a largura dele. As medidas de topo, lateral e rodapé são custom properties (`--top`, `--side`, `--foot`) porque o processo principal usa as mesmas para encaixar o modo Fluxo, cujo editor de nós não pertence a este sistema.

A barra superior é a região de arrastar da janela e reserva 156px à direita para os botões nativos. A área de trabalho rola na vertical. O palco tem altura `clamp(280px, 52vh, 620px)`; abaixo dele vêm o compositor, os atalhos de estilo (com a nota do que o estilo acrescenta, quando há um escolhido) e os Recentes. O painel de ajustes é uma laje que tem a altura do próprio conteúdo, alinhada ao topo, com 16px de margem à direita, e rola por dentro se passar da altura disponível.

Há duas grades de imagem. Recentes: preenchimento automático com colunas de no mínimo 150px, proporção 4:3 e 10px de intervalo. Histórico: azulejos com colunas de no mínimo 280px e 16px de intervalo, cada imagem na proporção real. A lista de modelos tem largura máxima de 720px.

O ritmo de espaçamento é de base 4 (4, 8, 12, 16, 20), em valores literais no CSS. Usos recorrentes: 4 entre itens da lateral e dentro do trilho de abas; 8 entre rótulo e controle, entre atalhos de estilo e dentro do azulejo; 12 entre ícone e texto e nas margens da lateral; 16 nas margens da área de trabalho, do topo e do rodapé e entre azulejos; 20 entre blocos da lateral e entre itens do rodapé. Passos ópticos frequentes e deliberados: 10 de margem interna da laje do compositor e entre miniaturas, 14 entre palco, compositor e atalhos, e 22 entre campos do painel. A arte de abertura respira 36px 40px; a barra de passos fica recuada 28px das bordas do palco.

## Elevation & Depth

O sistema é de relevo por luz. Sobre preto puro uma sombra projetada não aparece, então os três materiais se definem pela face (um degradê vertical, mais claro em cima) e pelas arestas (fio iluminado em cima, contorno fino em volta). Toda aresta clara é branco com alfa; toda sombra é preto com alfa; nenhuma tem cor. Sombra projetada fica reservada a quatro objetos que flutuam sobre uma superfície mais clara: a pílula branca, o polegar do slider, a imagem gerada e as miniaturas de Recentes.

### Shadow Vocabulary
- **Relevo** (`--raised` + `--raised-shadow`): face `linear-gradient(180deg, #2a2a30 0%, #17171a 100%)` com `box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.18), inset 0 -1px 0 rgb(0 0 0 / 0.6), inset 0 0 0 1px rgb(255 255 255 / 0.06)`: aresta iluminada em cima, aresta escura embaixo, fio de 6% em volta, sem sombra projetada. Para o que se aperta e para o que está ativo: botões, atalhos de estilo, item atual da lateral, aba selecionada, formato selecionado.
- **Laje** (`--slab` + `--slab-shadow`): face `linear-gradient(180deg, #141417 0%, #0b0b0d 100%)` com `box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.1), inset 0 0 0 1px rgb(255 255 255 / 0.05)`. O plano de trabalho: palco, compositor, painel de ajustes, lista de modelos e azulejos do histórico. É onde as cavidades e as peças em relevo ficam apoiadas.
- **Cavidade** (`--well` + `--well-shadow`): fundo `#000000` com `box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.9), inset 0 0 0 1px rgb(255 255 255 / 0.06)`. Para o que se preenche: o campo de texto do compositor, os campos e o seletor do painel, o trilho de abas. Fica dentro de uma laje; duas cavidades construídas ficam fora dela, direto na moldura (o trilho de abas do topo, sobre `bg`, e o mostrador de disco, sobre `s1`), e ali só o contorno de 6% as desenha.
- **Tecla** (`background: var(--s3)`; `box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08)`): a opção de formato em repouso, um degrau abaixo do relevo, apoiada na laje.
- **Pílula branca** (`background: linear-gradient(180deg, #ffffff 0%, #d4d4da 100%)`; `box-shadow: inset 0 1px 0 #fff, inset 0 -2px 0 rgb(0 0 0 / 0.14), 0 8px 22px rgb(0 0 0 / 0.6)`): a ação principal. Luz em cima, quina escura de 2px embaixo, sombra projetada sobre a laje do compositor.
- **Polegar do slider** (`background: linear-gradient(180deg, #ffffff, #cfcfd6)`; `box-shadow: 0 2px 6px rgb(0 0 0 / 0.7)`): o mesmo branco de volume em um círculo de 18px.
- **Imagem gerada** (`box-shadow: 0 0 0 1px var(--line), 0 24px 60px rgb(0 0 0 / 0.7)`): fio que segura a borda de imagens escuras mais a sombra mais larga do sistema, sobre a laje do palco.
- **Miniatura** (`box-shadow: 0 0 0 1px var(--line), 0 8px 20px rgb(0 0 0 / 0.6)`): miniaturas de Recentes. Elas ficam direto sobre `bg`, onde só o fio aparece.
- **Fio de foco e de seleção** (`0 0 0 1px var(--accent)`, somado à sombra do material): campo em foco (sobre a cavidade), atalho de estilo e formato selecionados (sobre o relevo).
- **Divisa** (`inset -1px 0 0 var(--line)` na lateral, `inset 0 1px 0 var(--line)` no rodapé e entre linhas de lista): separa sem usar borda.

### Véus sobre imagem
A arte de abertura recebe duas máscaras de preto com alfa para o título ficar legível: `mask-image: linear-gradient(90deg, rgb(0 0 0 / 0.25) 0%, #000 55%)`, que apaga a imagem à esquerda, e por cima `linear-gradient(0deg, rgb(0 0 0 / 0.85) 0%, transparent 55%)`, que escurece a base.

### Named Rules
**A Regra dos Três Materiais.** Relevo para o que se aperta ou está ativo; laje para o plano de trabalho; cavidade para o que se preenche. A ordem de claridade é fixa: relevo acima da laje, laje acima do fundo, cavidade em preto puro.

**A Regra da Luz de Cima.** A aresta clara fica sempre na borda superior e a escura embaixo; na cavidade, a sombra interna cai do topo. Nenhuma peça inverte essa direção.

**A Regra da Luz no Lugar da Sombra.** Sobre preto puro, o volume se desenha com face mais clara e aresta iluminada. Sombra projetada só existe sob o que flutua em cima de uma laje.

## Shapes

Cantos generosos em três passos mais a pílula. Grande (22px) para as lajes: palco, compositor, painel de ajustes, lista de modelos e azulejos do histórico. Médio (14px) para itens da lateral, trilho de abas, campo de texto do compositor, miniaturas, imagens dentro de palco e azulejo, e mostrador de disco. Pequeno (10px) para campos, abas dentro do trilho, opções de formato, ações em texto e a mensagem de erro. Pílula (99px) para botões, atalhos de estilo, barra de passos, trilho do slider e polegar da barra de rolagem. Círculo para o ponto de status e o polegar do slider. O raio diminui um passo a cada nível de encaixe: laje 22, o que está dentro dela 14 ou 10.

Não há borda desenhada: contornos são sombras de 1px (`line`, aresta de luz ou `accent`). Ícones são SVG de traço 1.5px com pontas e junções arredondadas, desenhados em caixa de 20 e exibidos em 18px, na cor do texto. A marca são três quadrados arredondados empilhados em diagonal (26px), os dois de trás em branco a 35% e 65% e o da frente com contorno `accent`. Os glifos de formato são retângulos de contorno 1.5px com canto de 3px, na proporção real de cada formato.

## Components

Controles com peso físico: o que se aperta tem volume, o que se preenche tem fundo, e os dois ficam apoiados em uma laje.

### Buttons
- **Shape:** pílula (99px), 14px em peso 600, ícone opcional à esquerda com 8px de intervalo.
- **Primary:** pílula branca (ver Elevation & Depth), texto `bg`, padding 9px 28px. Hover clareia 6% (`brightness(1.06)`). Desabilitada: `s2` liso, contorno `line`, texto `text-3`, sem volume.
- **Em relevo:** material relevo, texto `text`, padding 9px 20px. Hover clareia 25% (`brightness(1.25)`). Usada em "Cancelar", "Tentar de novo", "Ir para imagem", "Abrir pasta de modelos".
- **Em relevo, pequena:** o mesmo botão em 12.5px, padding 6px 14px. São as ações do resultado sob a imagem ("Usar seed", "Copiar imagem", "Mostrar na pasta").
- **Ação em texto:** sem fundo, 12.5px em 600, `text-2` que passa a `text` no hover. "Ver tudo" em Recentes e "Usar" na lista de modelos.
- **Hover / Focus:** ao pressionar, as pílulas descem 1px e encolhem para 98%. Foco do teclado com anel `accent` de 2px afastado 2px, em todo elemento focável.

### Chips
- **Atalho de estilo:** pílula em relevo, 13px em 500, `text-2`, padding 7px 14px. Hover: `text`. Selecionado: `text` mais fio `accent` de 1px. Com um estilo escolhido, uma nota de 12px em `text-3` logo abaixo diz o que ele acrescenta ao prompt.
- **Leitura da fila:** texto plano à direita da barra superior, sem material: ícone e "Fila" em `text-2` (13px, 600), contagem em `text` tabular. Não é clicável, por isso não tem relevo.

### Cards / Containers
- **Palco:** laje com canto de 22px, conteúdo recortado. Mostra um de três estados: arte de abertura com título, contagem de passos ou resultado.
- **Resultado:** imagem contida no palco, canto de 14px, sombra de imagem. Abaixo, em uma linha centralizada: metadados em `text-3` tabular (dimensões, passos, seed, segundos) e os botões pequenos em relevo, com 10px entre eles.
- **Miniatura (Recentes):** botão 4:3, canto de 14px, fundo `s1`, fio `line`. Hover sobe 2px. Selecionada: contorno de 2px em `text`, afastado 2px.
- **Azulejo (Histórico):** botão em laje, canto de 22px, padding 8px 8px 12px. Imagem na proporção real com canto de 14px; abaixo, o prompt em 13px cortado em duas linhas e os metadados em 12px `text-3` tabular. Hover sobe 2px.
- **Lista de modelos:** uma laje única (canto de 22px, padding 4px 16px) com as linhas separadas por divisa `line`. Cada linha: ícone em `text-3`, nome em 600 com reticências, estado em `text-3` (12.5px) e ação em texto à direita.
- **Painel de ajustes:** laje com canto de 22px e padding 12px 14px 20px; dentro, o trilho de abas Básico e Avançado e os campos, com 22px entre eles.
- **Mostrador de disco:** cavidade com canto de 14px no pé da lateral; rótulo de 12px em `text-3` sobre o número em Title.

### Inputs / Fields
- **Style:** cavidade, canto de 10px, padding 11px 12px, sem borda. Rótulo de 12.5px em 600 acima, com o valor atual em `text` tabular alinhado à direita quando existe; dica de 12px em `text-3` abaixo.
- **Focus:** fio `accent` de 1px somado à sombra da cavidade.
- **Disabled:** 50% de opacidade. O painel trava enquanto gera.
- **Seletor:** a mesma cavidade, com seta própria de 12px em traço 1.5px a 12px da borda direita.
- **Slider:** trilho de 4px em `s3`, preenchido em `accent` até o valor; polegar de branco de volume, 18px.
- **Compositor:** laje com canto de 22px e 10px de padding. Em cima, o campo do prompt em cavidade (canto de 14px, padding 12px 14px), que recebe o fio `accent` em foco; embaixo, sobre a própria laje, uma linha com o aviso em `text-3` (cortado com reticências se faltar espaço) e o botão de ação à direita.

### Navigation
- **Lateral:** itens em linha, ícone de 18px e rótulo de 14px em 500, canto de 14px, padding 10px 12px, `text-2`. Hover: fundo `s2` e `text`. Atual: relevo, `text`, ícone em `accent`. "Início" continua atual nos modos Vídeo e Fluxo.
- **Abas (trilho segmentado):** cavidade com canto de 14px e 4px de padding; cada aba tem canto de 10px, 13.5px em 600, padding 7px 16px, `text-2`. A selecionada vira relevo com `text`. Desabilitada: 40% de opacidade. No topo as abas têm ícone e largura natural; no painel (Básico e Avançado) dividem a largura por igual.
- **Rodapé de estado:** faixa de 32px em `s1`, 12px tabular em `text-3`; "GPU pronta" em `ok` com ponto, placa, memória em uso e versão à direita.

### Opções de formato
Cinco botões em grade com 6px de intervalo, cada um com o glifo da proporção sobre o rótulo numérico tabular. Repouso: tecla em `s3` com aresta de luz e `text-2`. Selecionado: relevo com `text` e fio `accent` de 1px.

### Contagem de passos (assinatura)
Durante a geração o palco mostra o passo atual em Display de 88px, o total ao lado em 28px `text-3` e, abaixo, "passos" com o tempo decorrido. Uma barra em pílula de 4px, recuada 28px das laterais e da base do palco, com trilho `s3` e preenchimento `accent`, acompanha o avanço. Antes do primeiro passo, o numeral dá lugar a "Carregando o modelo" em 28px.

### Mensagem de erro
Faixa ancorada na base do palco, a 16px das bordas: canto de 10px, padding 10px 14px, texto `danger` de 13px sobre o fundo derivado de `danger`. Texto selecionável.

### Superfícies do navegador
Seleção de texto em `accent` a 35%, cursor em `accent`, barra de rolagem de 10px com polegar `s3` em pílula. Texto da interface não é selecionável, exceto mensagens de erro e metadados do resultado.

### Movimento
- **Curva única:** `cubic-bezier(0.16, 1, 0.3, 1)` (token `--ease`), desaceleração longa, sem ultrapassar o alvo.
- **Estado (0.2s):** cor, fundo, sombra, brilho e a pressão dos botões.
- **Elevação de imagem (0.3s):** miniatura e azulejo sobem 2px no hover.
- **Progresso (0.4s):** largura da barra de passos.
- **Revelação (0.7s na imagem gerada, 0.9s na arte de abertura):** a imagem entra saindo de desfoque de 14px e escala 1.015. É o único movimento de entrada.
- **Movimento reduzido:** com `prefers-reduced-motion`, animações e transições são desligadas.

## Do's and Don'ts

### Do:
- **Do** usar `--raised` com `--raised-shadow` no que se aperta ou está ativo, `--slab` com `--slab-shadow` no plano de trabalho, e `--well` com `--well-shadow` no que se preenche.
- **Do** apoiar cavidades e peças em relevo em uma laje; a cavidade é preto puro e precisa de algo mais claro em volta para aparecer.
- **Do** manter a aresta de luz em cima e a escura embaixo em toda peça.
- **Do** escrever sombra como preto com alfa e aresta de luz como branco com alfa, reaproveitando os valores listados em Elevation & Depth.
- **Do** reduzir o raio a cada nível de encaixe: 22px na laje, 14px ou 10px no que está dentro.
- **Do** manter uma única pílula branca por tela, na ação principal.
- **Do** usar `accent` para foco, progresso, preenchimento de controle, opção escolhida e ícone do item ativo.
- **Do** deixar sem material o que só se lê (fila, rodapé, metadados).
- **Do** usar `tabular-nums` em todo número que atualiza ou se compara.
- **Do** usar a curva `--ease` com 0.2s para mudança de estado.
- **Do** desenhar contorno e divisa com sombra de 1px (`line` ou `accent`), como o resto do sistema.
- **Do** derivar tons de status dos tokens (`color-mix` com `bg`) em vez de escrever um hex novo.
- **Do** mostrar só números reais, vindos do motor ou do disco.

### Don't:
- **Don't** usar roxo nem gradiente colorido; a direção do dono exclui os dois.
- **Don't** introduzir um segundo acento; laranja, `ok` e `danger` são toda a cor da interface.
- **Don't** usar `accent` como fundo de botão ou cor de texto.
- **Don't** dar cor a sombra ou criar brilho em volta de peça.
- **Don't** usar sombra projetada para levantar peça sobre preto puro; ali o volume vem da face e da aresta.
- **Don't** usar desfoque de fundo ou superfície translúcida; o material é opaco.
- **Don't** inverter a luz (aresta clara embaixo, escura em cima) nem dar relevo ao que se preenche.
- **Don't** usar curva com quique ou que ultrapasse o alvo.
