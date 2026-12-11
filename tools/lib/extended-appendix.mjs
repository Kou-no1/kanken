// 常用漢字表付表の元転記を保持し、根拠のある訂正を適用する。
import {APPENDIX_CORRECTIONS} from '../extended-preview/upper-appendix-corrections.js';
export {APPENDIX_SOURCE,APPENDIX_CHECKED,APPENDIX_CORRECTIONS} from '../extended-preview/upper-appendix-corrections.js';
// 元転記は保存する。行順を固定し、想定外の変更を黙って補正しない。
export function correctedUpperAppendix(rows){
 if(!Array.isArray(rows)||rows.length!==116)throw Error('付表の行数不一致');
 const result=rows.map(r=>({...r,'語':[...r['語']],'読み':[...r['読み']]}));
 for(const c of APPENDIX_CORRECTIONS){
  const r=result[c.row-1];
  if(r['語'].length!==1||r['読み'].length!==1||r['語'][0]!==c.beforeWord||r['読み'][0]!==c.beforeReading)throw Error('付表転記補正の前提不一致 '+c.row);
  r['語']=[c.word];r['読み']=[c.reading];
 }
 return result;
}
