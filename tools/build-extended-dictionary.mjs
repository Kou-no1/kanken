// 固定辞書の照合と開発用カードの生成。
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {parseRadicalNames,buildDictionarySnapshots} from './lib/extended-dictionary.mjs';
import {dictionaryFiles} from './extended-preview/dictionary-cards.js';
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8'),json=async p=>JSON.parse(await read(p));
const source={"repository":"https://github.com/jkindrix/japanese-language-data","revision":"04014e06019fc9d4af76e6dbb64ec709fe863c4d","path":"data/core/kanji.json","blobSha":"bf15382e4968ed795f5c2861007e5b847b67733a","upstream":"KANJIDIC2 / EDRDG","upstreamDate":"2026-04-06","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"};
const response=await fetch('https://raw.githubusercontent.com/jkindrix/japanese-language-data/'+source.revision+'/'+source.path);
if(!response.ok)throw Error('固定辞書取得失敗 '+response.status);
const bytes=Buffer.from(await response.arrayBuffer());
const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
if(hash!==source.blobSha)throw Error('辞書のGit blob SHA不一致');
const dir='tools/extended-preview/data/';
const [pre,one,variants,radicals]=await Promise.all([json(dir+'pre1.json'),json(dir+'one.json'),json(dir+'variants.json'),read('data/source/部首一覧.csv')]);
const snapshot=buildDictionarySnapshots(JSON.parse(bytes.toString('utf8')),pre,one,variants,parseRadicalNames(radicals),source);
const files=dictionaryFiles(snapshot,pre,one,variants);
for(const [name,data] of Object.entries(files)){
 const path=dir+name,value=JSON.stringify(data)+'\n';
 if(process.argv.includes('--check')){if(await read(path)!==value)throw Error('再生成不一致 '+name);}
 else await writeFile(new URL(path,root),value);
}
process.stdout.write(JSON.stringify(files['dictionary-summary.json'].coverage,null,2)+'\n');
