// 固定版JMdictから上位級向けの読み・一字書取を生成。外部辞書は開発時のみ取得する。
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SOURCE,makeScopes,collectWords,vocabularyCards} from './extended-preview/vocab-model.js';
const root=new URL('../',import.meta.url),dir='tools/extended-preview/data/',cache=new URL('tools/.cache/jmdict-extended-20261208.tgz',root);
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const args=process.argv.slice(2);
if(args.some(x=>!['--fetch','--build','--check'].includes(x))||args.includes('--build')===args.includes('--check'))throw Error('usage: node tools/build-extended-vocab.mjs --build|--check [--fetch]');
if(!await stat(cache).then(()=>true,()=>false)){
 if(!args.includes('--fetch'))throw Error('固定辞書未取得。--fetchを指定してください');
 const res=await fetch(SOURCE.url,{signal:AbortSignal.timeout(120000)});
 if(!res.ok)throw Error('辞書取得失敗 '+res.status);
 const bytes=Buffer.from(await res.arrayBuffer());
 if(bytes.length!==SOURCE.bytes||createHash('sha256').update(bytes).digest('hex')!==SOURCE.sha256)throw Error('辞書SHA-256不一致');
 await mkdir(new URL('tools/.cache/',root),{recursive:true});await writeFile(cache,bytes,{flag:'wx'});
}
const bytes=await readFile(cache);
if(bytes.length!==SOURCE.bytes||createHash('sha256').update(bytes).digest('hex')!==SOURCE.sha256)throw Error('固定辞書SHA-256不一致');
const archive=fileURLToPath(cache),names=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/);
if(names.length!==1||!/^([A-Za-z0-9_.+-]+\/)?jmdict-eng-[A-Za-z0-9_.+-]+\.json$/.test(names[0]))throw Error('固定アーカイブの構造不正 '+JSON.stringify(names));
const raw=JSON.parse(execFileSync('tar',['-xzOf',archive,names[0]],{encoding:'utf8',maxBuffer:300*1024*1024}));
if(raw.dictDate!==SOURCE.dictDate||!Array.isArray(raw.words)||raw.words.length!==SOURCE.entries||raw.commonOnly!==false||!Array.isArray(raw.languages)||!raw.languages.includes('eng'))throw Error('JMdictの版または収録範囲が不一致: '+JSON.stringify({date:raw.dictDate,count:raw.words?.length,commonOnly:raw.commonOnly,languages:raw.languages}));
const [joyo,pre1,one,prePractice,onePractice]=await Promise.all([json('data/source/常用漢字表本表.json'),json(dir+'pre1.json'),json(dir+'one.json'),json(dir+'pre1-practice.json'),json(dir+'one-practice.json')]);
const scopes=makeScopes(joyo,pre1,one);
const excluded={pre1:new Set(prePractice.questions.filter(q=>q.reviewStatus==='source-matched').map(q=>q.word)),one:new Set(onePractice.questions.filter(q=>q.reviewStatus==='source-matched').map(q=>q.word))};
const packs=collectWords(raw.words,scopes,excluded);
const summary={metadata:{version:1,source:SOURCE,gradeScopeVerified:false,answerEquivalenceVerified:false,releaseStatus:'development-only'},grades:{}};
const files={};
for(const g of ['pre1','one']){
 const pack=packs[g],cards=vocabularyCards(pack,g);
 files['vocab-'+g+'.json']=pack;
 summary.grades[g]={...pack.metrics,cards:cards.length};
}
files['vocab-summary.json']=summary;
for(const [name,data] of Object.entries(files)){
 const p=new URL(dir+name,root),value=JSON.stringify(data)+'\n';
 if(args.includes('--check')){if(await readFile(p,'utf8')!==value)throw Error('再生成不一致 '+name);}
 else await writeFile(p,value);
}
console.log('VOCAB SUMMARY '+JSON.stringify(Object.fromEntries(Object.entries(summary.grades).map(([g,m])=>[g,{...m,uncovered:m.uncovered.length}]))));
