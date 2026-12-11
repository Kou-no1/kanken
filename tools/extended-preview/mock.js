// 開発版の練習検定。共有UIに固定教材のローダーを渡す。
import {buildStudyPool} from './learn-model.js';
import {startMockUI} from './mock-ui.js';
const cache=new Map(),get=p=>{if(!cache.has(p))cache.set(p,fetch('data/'+p).then(r=>{if(!r.ok)throw Error('教材取得失敗');return r.json();}).catch(e=>{cache.delete(p);throw e;}));return cache.get(p);};
startMockUI(async key=>{
 const [index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji]=await Promise.all([get(key+'.json'),get('dictionary-'+key+'.json'),get(key+'-practice.json'),get('summary.json'),get('dictionary-summary.json'),get('vocab-'+key+'.json'),get('yoji-'+key+'.json'),get('special-'+key+'.json'),get('kokuji-reference.json')]);
 return buildStudyPool(key,{index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji});
});
