// 上位級の教材を固定資料から再生成する。
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildUpper} from './lib/upper-data.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFile(resolve(root,p),'utf8'),json=async p=>JSON.parse(await read(p));
export async function generateUpper(){
 return buildUpper({registry:await json('data/grades.json'),specs:await json('data/grade_exam_specs.json'),kankenCsv:await read('data/source/漢検漢字辞典漢字.csv'),table:await json('data/source/常用漢字表本表.json'),radicalCsv:await read('data/source/部首一覧.csv'),kanjidic:await json('data/source/upper_kanjidic.json'),schoolJmdict:await json('data/source/school_jmdict.json'),jukugo:await json('data/jukugo_readings.json'),titles:await json('data/titles.json'),curated:await json('data/source/upper-reading-drafts.json'),referenceReadings:(await json('data/source/upper-reference-readings.json')).items,contextDrafts:await json('data/source/upper-context-drafts.json'),usageDrafts:await json('data/source/upper-usage-drafts.json')});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await generateUpper();
 for(const [p,c] of Object.entries(result.files)){const path=resolve(root,p);await mkdir(dirname(path),{recursive:true});await writeFile(path,c);}
 process.stdout.write(JSON.stringify(result.summary,null,2)+'\n');
}
