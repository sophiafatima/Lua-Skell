import {mkdir, readdir, readFile, writeFile, cp, rm} from 'node:fs/promises';
import {extname, join, relative} from 'node:path';
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.pdf':'application/pdf'};
const assets={};
async function visit(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const file=join(dir,entry.name); if(entry.isDirectory())await visit(file);else {const path='/'+relative('site',file).replaceAll('\\','/');const type=mime[extname(file)];if(!type)throw Error('Unexpected asset '+path);assets[path]=[type,(await readFile(file)).toString('base64')];}}}
await visit('site');
await rm('dist',{recursive:true,force:true});
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
const code=await readFile('worker/index.js','utf8');
await writeFile('dist/server/index.js','const ASSETS = '+JSON.stringify(assets)+';\n'+code);
await cp('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Worker construído com '+Object.keys(assets).length+' arquivos.');
