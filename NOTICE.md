# Avisos de terceiros

O Frames é distribuído sob a GPL-3.0 (veja `LICENSE`).

## Motor

O Frames usa como motor de geração o **ComfyUI** (https://github.com/Comfy-Org/ComfyUI), de comfyanonymous e colaboradores, licenciado sob a GPL-3.0. O Frames baixa o código do motor sem modificá-lo, na versão fixada em `ENGINE_TAG` (`src/engine/install.mjs`), e o executa como processo local. O modo Nós exibe a interface web do próprio motor, com o logotipo oculto por CSS; nenhum arquivo do motor é alterado.

Os avisos de direitos autorais e a licença do motor permanecem intactos na pasta `<FRAMES_HOME>/engine`.

## Fonte

A interface usa a fonte **Geist** (Vercel, em colaboração com basement.studio), licenciada sob a SIL Open Font License 1.1. A licença acompanha o arquivo em `src/renderer/assets/fonts/Geist-OFL.txt`.
