# Armadilhas do Frames

- Electron + Node 26: o `postinstall` do Electron sai com código 0 mas extrai só `dist/locales` (o extrator de zip falha em silêncio). Conserto: extrair o zip de `%LOCALAPPDATA%\electron\Cache\*\electron-v*.zip` para `node_modules/electron/dist` com `Expand-Archive` e gravar `electron.exe` em `node_modules/electron/path.txt`.
- npm 11 bloqueia scripts de instalação: o Electron precisa de `npm install-scripts approve electron` (já registrado em `allowScripts` no package.json).
- `Win32_VideoController.AdapterRAM` trava em 4 GB (campo de 32 bits). Para VRAM real, perguntar ao motor (`/system_stats`), não ao Windows.
- git com `core.autocrlf=true` (padrão do Windows) troca LF por CRLF no checkout e quebra edições por texto exato. O `.gitattributes` fixa `eol=lf`; se reaparecer CRLF, rodar `git add --renormalize .`.
- React Flow 13: em `fitView({ padding })` um número é **pixel**, não fração (0.12 vira 0). Use pixels ou "10%".
