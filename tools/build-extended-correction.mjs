// 先に build-extended-vocab.mjs --check --fetch で取得・検証した固定辞書を再利用する。
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SOURCE,makeScopes} from './extended-preview/vocab-model.js';
import {compileCorrections,correctionCards} from './extended-preview/correction-model.js';
const root=new URL('../',import.meta.url),dir='tools/extended-preview/data/';
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const mode=process.argv[2];
if(process.argv.length!==3||!['--build','--check'].includes(mode))throw Error('usage: node tools/build-extended-correction.mjs --build|--check');
const cache=new URL('tools/.cache/jmdict-extended-20261208.tgz',root),bytes=await readFile(cache);
if(bytes.length!==SOURCE.bytes||createHash('sha256').update(bytes).digest('hex')!==SOURCE.sha256)throw Error('固定辞書SHA-256不一致');
const archive=fileURLToPath(cache),names=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/);
if(names.length!==1||!/^([A-Za-z0-9_.+-]+\/)?jmdict-eng-[A-Za-z0-9_.+-]+\.json$/.test(names[0]))throw Error('固定アーカイブ構造不正');
const raw=JSON.parse(execFileSync('tar',['-xzOf',archive,names[0]],{encoding:'utf8',maxBuffer:300*1024*1024}));
if(raw.dictDate!==SOURCE.dictDate||raw.words?.length!==SOURCE.entries||raw.commonOnly!==false||!raw.languages?.includes('eng'))throw Error('固定辞書の版・範囲不一致');
const [drafts,v1,v2,y1,y2,audit]=await Promise.all([json(dir+'correction-drafts.json'),json(dir+'vocab-pre1.json'),json(dir+'vocab-one.json'),json(dir+'yoji-pre1.json'),json(dir+'yoji-one.json'),json(dir+'glyph-audit.json')]);
const packs={pre1:{vocabulary:v1,yoji:y1},one:{vocabulary:v2,yoji:y2}},result=compileCorrections(drafts,raw.words,packs,audit),files={};
for(const g of ['pre1','one']){
 const pack=result[g];correctionCards(pack,packs[g].vocabulary,packs[g].yoji,audit,g);files['correction-'+g+'.json']=pack;
}
for(const [name,data] of Object.entries(files)){
 const p=new URL(dir+name,root),value=JSON.stringify(data)+'\n';
 if(mode==='--check'){if(await readFile(p,'utf8')!==value)throw Error('再生成不一致 '+name);}
 else await writeFile(p,value);
}
console.log('CORRECTION SUMMARY '+JSON.stringify(Object.fromEntries(Object.entries(result).map(([g,p])=>[g,p.metrics]))));
