// 先に build-extended-vocab.mjs --check --fetch で取得・検証した固定辞書を再利用する。
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SOURCE,makeScopes} from './extended-preview/vocab-model.js';
import {collectSpecial,specialCards} from './extended-preview/special-reading-model.js';
import {vocabularyCards} from './extended-preview/vocab-model.js';
const root=new URL('../',import.meta.url),dir='tools/extended-preview/data/';
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const mode=process.argv[2];
if(process.argv.length!==3||!['--build','--check'].includes(mode))throw Error('usage: node tools/build-extended-special.mjs --build|--check');
const cache=new URL('tools/.cache/jmdict-extended-20261208.tgz',root),bytes=await readFile(cache);
if(bytes.length!==SOURCE.bytes||createHash('sha256').update(bytes).digest('hex')!==SOURCE.sha256)throw Error('固定辞書SHA-256不一致');
const archive=fileURLToPath(cache),names=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/);
if(names.length!==1||!/^([A-Za-z0-9_.+-]+\/)?jmdict-eng-[A-Za-z0-9_.+-]+\.json$/.test(names[0]))throw Error('固定アーカイブ構造不正');
const raw=JSON.parse(execFileSync('tar',['-xzOf',archive,names[0]],{encoding:'utf8',maxBuffer:300*1024*1024}));
if(raw.dictDate!==SOURCE.dictDate||raw.words?.length!==SOURCE.entries||raw.commonOnly!==false||!raw.languages?.includes('eng'))throw Error('固定辞書の版・範囲不一致');
const [joyo,pre1,one,p1,p2,v1,v2,y1,y2]=await Promise.all([json('data/source/常用漢字表本表.json'),json(dir+'pre1.json'),json(dir+'one.json'),json(dir+'pre1-practice.json'),json(dir+'one-practice.json'),json(dir+'vocab-pre1.json'),json(dir+'vocab-one.json'),json(dir+'yoji-pre1.json'),json(dir+'yoji-one.json')]);
const excluded={pre1:new Set([...p1.questions.filter(q=>q.reviewStatus==='source-matched').map(q=>q.word),...y1.items.map(q=>q.word)]),one:new Set([...p2.questions.filter(q=>q.reviewStatus==='source-matched').map(q=>q.word),...y2.items.map(q=>q.word)])};
const vocab={pre1:v1,one:v2},scopes=makeScopes(joyo,pre1,one),packs=collectSpecial(raw.words,scopes,excluded,vocab);
const summary={metadata:{version:1,source:SOURCE,gradeScopeVerified:false,answerEquivalenceVerified:false,releaseStatus:'development-only'},grades:{}},files={};
for(const g of ['pre1','one']){
 const pack=packs[g],result=specialCards(pack,g,vocabularyCards(vocab[g],g));
 if(!pack.items.length||!pack.metrics.gikun||!pack.metrics.ateji)throw Error('特殊読みが空: '+g);
 files['special-'+g+'.json']=pack;summary.grades[g]=result.metrics;
}
files['special-summary.json']=summary;
for(const [name,data] of Object.entries(files)){
 const p=new URL(dir+name,root),value=JSON.stringify(data)+'\n';
 if(mode==='--check'){if(await readFile(p,'utf8')!==value)throw Error('再生成不一致 '+name);}
 else await writeFile(p,value);
}
console.log('SPECIAL SUMMARY '+JSON.stringify(summary.grades));
