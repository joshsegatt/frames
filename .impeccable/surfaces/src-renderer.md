---
version: 1
slug: "src-renderer"
primary_target: "src/renderer"
related_targets: []
---

# Tela Criar (src/renderer)

Modo: Operate. Público: criadores sem técnica primeiro, avançados a um clique. Tarefa: escrever um prompt, gerar imagem (vídeo em seguida), acompanhar o progresso e rever resultados. Não inventar métricas, preços nem modelos que não estão no disco.

## Direction contract

THESIS: a organização que todo usuário de ComfyUI já conhece (trilho de modos à esquerda, área de trabalho no centro, ajustes à direita), com o acabamento de Revolut e Apple no lugar do visual de ferramenta. Recusa o painel cinza cheio de campos soltos.

OWN-WORLD: fundo quase preto neutro, superfícies em três degraus de cinza frio (o terceiro só para o item selecionado), cantos de 10px nos controles e 14 a 20px nas superfícies, fonte do sistema com pesos fortes e numerais tabulares, ação principal em pílula branca, um azul só para foco e seleção. A imagem gerada é a única cor forte da tela.

STORY: o usuário entende em segundos onde escreve, onde aperta e onde o resultado aparece; confia porque o app mostra a placa, o modelo e o tempo reais.

FIRST VIEWPORT: barra superior com o nome e, à direita, a placa e a memória reais (o trilho de 76px é estreito demais para esse texto). Trilho à esquerda com os modos Criar e Nós; o modo Nós embute o editor de nós do motor na mesma janela. Centro: palco com o resultado grande, tira de histórico abaixo, e o compositor fixo embaixo com o prompt, o seletor Imagem/Vídeo e a pílula "Gerar" (fica junto do prompt, onde a mão já está, e não na barra superior). Direita: painel de 300px com modelo, formato, passos e seed.

FORM: padrão da categoria, escolhido pelo usuário (saída permanente da rodada); referências: ComfyUI na estrutura, Revolut e Apple no acabamento. seed:18eb99ba07e1b353

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Assinatura: o progresso da geração como contagem de passos em numeral grande sobre o palco, com a barra fina na borda inferior do palco.

Em aberto: geração de vídeo (falta escolher e baixar o modelo), galeria persistente entre sessões, formato de arquivo do Frames.
