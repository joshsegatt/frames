---
version: 1
slug: "src-renderer"
primary_target: "src/renderer"
related_targets: []
---

# Interface do Frames (src/renderer)

Modo: Operate. Público: criadores sem técnica primeiro, avançados a um clique. Tarefa: escrever um prompt, gerar imagem, acompanhar o progresso, rever e reusar resultados. Todo número na tela vem do motor ou do disco; nada inventado.

## Direction contract

THESIS: a estrutura que o dono trouxe como referência (barra lateral de seções, abas Imagem/Vídeo/Fluxo no topo, palco e compositor no centro, ajustes Básico/Avançado à direita, rodapé de estado), executada em preto 3D estilizado no nível de acabamento da Revolut. Recusa o roxo com gradiente da referência e qualquer métrica decorativa.

OWN-WORLD: preto puro de fundo; peças em relevo (degradê de cinza muito escuro, fio de luz no topo, sombra funda embaixo) para o que se aperta ou está ativo; cavidades afundadas para o que se preenche (campos, compositor, trilho de abas). Ação principal em pílula branca com volume. Um único acento laranja (#ff6a1a) para foco, progresso, preenchimento de controle e o ícone do item ativo. Fonte do sistema, pesos fortes, numerais tabulares. As imagens geradas e a arte do início são a única outra cor.

STORY: o usuário abre, entende onde escreve e onde aperta, e confia porque placa, memória de vídeo em uso, fila e espaço em disco são os reais.

FIRST VIEWPORT: lateral de 224px (marca, Início, Histórico, Modelos; espaço livre em disco embaixo). Topo de 56px com as abas Imagem, Vídeo, Fluxo e a fila. Centro: palco com a arte de molduras pretas e o título "Crie imagens com IA, no seu computador."; abaixo o compositor com a pílula "Gerar", os atalhos de estilo e os Recentes. Direita: painel de 320px Básico/Avançado. Rodapé de 32px: GPU pronta, placa, VRAM em uso, versão.

FORM: direção fixada pelo dono (referência enviada mais "nível Revolut, 3D black estilizado, sem roxo"); a rodada de sorteio não se aplica. seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Assinatura: o relevo preto (peça levantada contra cavidade) e a contagem de passos em numeral grande com a barra laranja.

Fora deste corte, ainda não construído: vídeo, espaços de trabalho, favoritos, LoRAs, controladores, importar, tamanho de cada modelo. O modo Fluxo embute o editor de nós do motor, cujo visual não pertence a este sistema.
