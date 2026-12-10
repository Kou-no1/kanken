// 先に build-extended-vocab.mjs --check --fetch で取得・検証した固定辞書を再利用する。
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SOURCE} from './extended-preview/vocab-model.js';
import {anchorsFrom,collectSpellings,verifySpellings} from './extended-preview/spelling-model.js';
const root=new URL('../',import.meta.url),dir='tools/extended-preview/data/';
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const mode=process.argv[2];
if(process.argv.length!==3||!['--build','--check'].includes(mode))throw Error('usage: node tools/build-extended-spellings.mjs --build|--check');
const cache=new URL('tools/.cache/jmdict-extended-20261208.tgz',root),bytes=await readFile(cache);
if(bytes.length!==SOURCE.bytes||createHash('sha256').update(bytes).digest('hex')!==SOURCE.sha256)throw Error('固定辞書SHA-256不一致');
const archive=fileURLToPath(cache),names=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/);
if(names.length!==1||!/^([A-Za-z0-9_.+-]+\/)?jmdict-eng-[A-Za-z0-9_.+-]+\.json$/.test(names[0]))throw Error('固定アーカイブ構造不正');
const raw=JSON.parse(execFileSync('tar',['-xzOf',archive,names[0]],{encoding:'utf8',maxBuffer:300*1024*1024}));
if(raw.dictDate!==SOURCE.dictDate||raw.words?.length!==SOURCE.entries||raw.commonOnly!==false||!raw.languages?.includes('eng'))throw Error('固定辞書の版・範囲不一致');
const anchors={};
for(const g of ['pre1','one']){
 const [vocabulary,yoji,special]=await Promise.all(['vocab','yoji','special'].map(p=>json(dir+p+'-'+g+'.json')));
 anchors[g]=anchorsFrom({vocabulary,yoji,special},g);
}
const packs=collectSpellings(raw.words,anchors);
for(const g of ['pre1','one']){
 const data=verifySpellings(packs[g],anchors[g],g);
 if(!data.groups.length)throw Error('比較教材が空');
 const p=new URL(dir+'spellings-'+g+'.json',root),value=JSON.stringify(data)+'\n';
 if(mode==='--check'){if(await readFile(p,'utf8')!==value)throw Error('再生成不一致 '+g);}
 else await writeFile(p,value);
}
console.log('SPELLINGS SUMMARY '+JSON.stringify(Object.fromEntries(Object.entries(packs).map(([g,p])=>[g,p.metrics]))));
