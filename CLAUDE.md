# Frames

App desktop (Electron) de geração de imagem e vídeo. Código aberto, GPL-3.0.

## Arquitetura

- **Motor**: ComfyUI intacto, usado como dependência (não é fork). Fica fora do repositório, na pasta de dados (`FRAMES_HOME`, ou `Frames` no disco com mais espaço; neste PC, `D:\Frames`). A versão é fixada em `ENGINE_TAG` (`src/engine/install.mjs`).
- **Casca**: Electron. O processo principal instala e liga o motor só em 127.0.0.1, numa porta livre, e fala com ele pela API HTTP/WebSocket (`src/engine/`).
- **Interface**: própria do Frames (React + Vite em `src/renderer`). Lateral com Início, Histórico e Modelos; abas Imagem, Vídeo e Fluxo. O modo Fluxo embute a interface web do motor numa `WebContentsView` dentro da janela, com o logo do motor oculto por CSS (`NODES_CSS` em `src/main.mjs`), até o canvas de nós do Frames existir. As medidas `TOP`, `SIDE` e `FOOT` em `src/main.mjs` têm de bater com `--top`, `--side` e `--foot` em `styles.css`.
- Imagens geradas são servidas ao renderer por `frames://output/<arquivo>`; o histórico fica em `<FRAMES_HOME>/data/frames-history.json`.
- A ponte do preload é `window.api` (`window.frames` é propriedade nativa do navegador).
- Marca: o usuário não deve ver o nome ComfyUI no app. A atribuição exigida pela GPL-3 fica em `NOTICE.md`.
- Nunca editar arquivos dentro de `<FRAMES_HOME>/engine`: atualizar o motor é trocar a tag.

## Comandos

- `npm start`: abre o app.
- `npm run engine:install`: instala o motor (pode rodar de novo; retoma do que faltou).
- `npm test` e `npm run typecheck`: checks do projeto.
- `npm run verify`: abre o app real, gera imagens e salva prints em `.verify/`. Mudança visual só está pronta com esses prints.

## Regras

- Texto da interface em português do Brasil.
- Todo número na tela vem do motor ou do disco. Nada decorativo ou inventado.
- `scripts/verify.mjs` precisa falhar quando um seletor some: uma checagem que não acha o elemento não pode passar em silêncio.
- Suporte a placa NVIDIA e AMD é requisito: a escolha do PyTorch por placa mora em `torchArgs` e tem teste.
- Armadilhas conhecidas: `.claude/footguns.md`.
