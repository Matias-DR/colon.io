import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { fontNotice, uiAlias, uiBuild, uiPlugins } from './ui-build.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
export async function buildCoastHtml() {
  const bundle=await build({
    root, configFile:false, publicDir:false, logLevel:'warn',
    resolve:{alias:uiAlias}, plugins:uiPlugins(),
    define:{'process.env.NODE_ENV':JSON.stringify('production')},
    build:{
      ...uiBuild,
      write:false, cssCodeSplit:false, target:'es2022',
      lib:{entry:resolve(root,'prototype/coast-app.mjs'),name:'RiskonCoast',formats:['iife']},
    },
  });
  const output=[bundle].flat().flatMap(result=>result.output);
  const js=output.filter(x=>x.type==='chunk');
  const css=output.filter(x=>x.type==='asset'&&x.fileName.endsWith('.css'));
  if(js.length!==1 || css.length!==1 || output.length!==2) throw new Error('The offline game must bundle to one script and one stylesheet.');
  // Library mode can drop legal comments when it concatenates stylesheets.
  const style=(fontNotice + String(css[0].source)).replace(/<\/style/gi,'<\\/style');
  const script=js[0].code.replace(/<\/script/gi,'<\\/script');
  return `<!doctype html><html lang="es" class="dark"><meta charset="utf-8"><meta name="color-scheme" content="dark"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#101b23"><title>Costa Ámbar — Riskon.io</title><style>${style}</style><body><noscript>Activa JavaScript para jugar. Enable JavaScript to play.</noscript><script>${script}\nRiskonCoast.mountCoast();</script></body></html>`;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const dest=resolve(root,'dist','amber-coast.html');
  await mkdir(dirname(dest),{recursive:true});
  await writeFile(dest,await buildCoastHtml(),'utf8');
  console.log('Open '+dest+' in a browser. No server required.');
}
