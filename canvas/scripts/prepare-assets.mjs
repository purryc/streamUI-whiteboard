import {cp,mkdir,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
await mkdir(path.join(root,'public/components'),{recursive:true});
await cp(path.join(root,'../components'),path.join(root,'public/components'),{recursive:true});
await cp(path.join(root,'node_modules/@excalidraw/excalidraw/dist/prod/fonts'),path.join(root,'public/fonts'),{recursive:true});
await copyFile(path.join(root,'THIRD-PARTY-NOTICES.md'),path.join(root,'public/excalidraw-license.txt'));
console.log('Local component previews, fonts and license ready.');
