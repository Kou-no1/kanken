// 準1級・1級候補教材の再生成。
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {buildExtendedIndex} from './lib/extended-index.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFile(new URL(p,root),'utf8');
const json=async p=>JSON.parse(await read(p));
export async function generateExtended(){
 const [csv,appendix,drafts,manifest]=await Promise.all([read('data/source/漢検漢字辞典漢字.csv'),json('data/source/常用漢字表付表.json'),json('data/source/extended-practice-drafts.json'),json('data/source/manifest.json')]);
 return buildExtendedIndex(csv,appendix,drafts,manifest.source);
}
const out=await generateExtended();
const dir=new URL('tools/extended-preview/data/',root);await mkdir(dir,{recursive:true});
const files={'summary.json':out.summary,'pre1.json':out.byGrade[1.5],'one.json':out.byGrade[1],'variants.json':out.variants,'pre1-practice.json':out.pools[1.5],'one-practice.json':out.pools[1]};
const verify=process.argv.includes('--check');
for(const [name,obj] of Object.entries(files)){
 const path=new URL(name,dir),content=JSON.stringify(obj)+'\n';
 if(verify){if(await readFile(path,'utf8')!==content)throw Error('再生成不一致 '+name);}else await writeFile(path,content);
}
process.stdout.write(JSON.stringify(out.summary,null,2)+'\n');
