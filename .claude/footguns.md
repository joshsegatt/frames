# Armadilhas do Frames

- Electron + Node 26: o `postinstall` do Electron sai com código 0 mas extrai só `dist/locales` (o extrator de zip falha em silêncio). Conserto: extrair o zip de `%LOCALAPPDATA%\electron\Cache\*\electron-v*.zip` para `node_modules/electron/dist` com `Expand-Archive` e gravar `electron.exe` em `node_modules/electron/path.txt`.
- npm 11 bloqueia scripts de instalação: o Electron precisa de `npm install-scripts approve electron` (já registrado em `allowScripts` no package.json).
- `Win32_VideoController.AdapterRAM` trava em 4 GB (campo de 32 bits). Para VRAM real, perguntar ao motor (`/system_stats`), não ao Windows.
- git com `core.autocrlf=true` (padrão do Windows) troca LF por CRLF no checkout e quebra edições por texto exato. O `.gitattributes` fixa `eol=lf`; se reaparecer CRLF, rodar `git add --renormalize .`.
- React Flow 13: em `fitView({ padding })` um número é **pixel**, não fração (0.12 vira 0). Use pixels ou "10%".
- Teste automatizado no Windows: com a tela apagada ou a janela coberta, o Chromium marca a página como oculta, pausa medições e o editor de nós não desenha ligações. O `scripts/verify.mjs` liga o Electron com `--disable-features=CalculateNativeWinOcclusion` e sem throttling.
- Vídeo servido por protocolo próprio (`frames://`) só toca com `stream: true` em `registerSchemesAsPrivileged`.
- Classes do React Flow colidem com classes do app: as alças de redimensionar têm `top`/`left`/`right`/`bottom`. Estilo de layout do app nunca vai numa classe genérica solta (a `.top` da barra dava `-webkit-app-region: drag` às alças e engolia o clique); escopar como `.app > .top`.
- Teste do editor de nós: o React Flow lê teclas pelo `keydown`/`keyup` do documento. Mandar só o `keydown` (ou só o modificador junto do mouse) deixa a tecla "presa" e quebra Shift+arrastar e outros atalhos. Em teste, apertar e soltar a tecla de verdade (CDP `Input.dispatchKeyEvent`).
- Motor: trabalho cancelado enquanto ainda está na fila (`/api/jobs/{id}/cancel`) não manda nenhum aviso pelo WebSocket. Quem espera o resultado precisa do próprio sinal de cancelar (`runGraph` aceita `signal`).
- Tela apagando por inatividade (ex.: nos 4 min de geração de vídeo do `npm run verify`) deixa a página `hidden` e o navegador pausa o desenho: as ligações do editor só aparecem depois. A flag de oclusão não cobre isso. `scripts/cdp.mjs` mantém a tela ligada durante o teste (`SetThreadExecutionState`). Provado pelo diagnóstico da falha: 9 ligações salvas, página `hidden`.
