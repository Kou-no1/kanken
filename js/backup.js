// バックアップの級・版・構造を確認し、破損した記録で上書きしない。
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const owns=(v,key)=>Object.prototype.hasOwnProperty.call(v,key);
const badKeys=new Set(['__proto__','prototype','constructor']);
export const BACKUP_LIMIT=32*1024*1024;
export function stateFromBackup(value,profile){
 if(!obj(value))throw Error('invalid');
 let state=value;
 if(value.format==='kanken-grade-backup'){
  if(value.version!==1)throw Error('invalid-version');
  if(Number(value.grade)!==Number(profile.grade))throw Error('grade:'+value.grade);
  state=value.state;
 }else{
  if(owns(value,'format'))throw Error('invalid-format');
  if(Number(profile.grade)!==4)throw Error('grade:unknown');
 }
 if(!obj(state))throw Error('invalid');
 if(owns(state,'grade')&&Number(state.grade)!==Number(profile.grade))throw Error('grade:'+state.grade);
 if(owns(state,'version')&&![1,2,3].includes(state.version))throw Error('invalid-version');
 if(!['srs','learning','diagnostic','mockScores','stats','gamify','retryQueue'].some(k=>owns(state,k)))throw Error('invalid-state');
 const stack=[{value:state,depth:0}];
 while(stack.length){
  const {value:v,depth}=stack.pop();
  if(v===null||typeof v!=='object')continue;
  if(depth>50)throw Error('invalid-depth');
  for(const key of Object.keys(v)){
   if(badKeys.has(key))throw Error('invalid-key');
   stack.push({value:v[key],depth:depth+1});
  }
 }
 for(const key of ['srs','learning','diagnostic','stats','gamify','settings','sync','streak']){
  if(owns(state,key)&&!obj(state[key]))throw Error('invalid-state');
 }
 for(const key of ['mockScores','retryQueue','requireRelearn']){
  if(owns(state,key)&&(!Array.isArray(state[key])||!state[key].every(obj)))throw Error('invalid-state');
 }
 if(state.stats&&owns(state.stats,'sessions')&&(!Array.isArray(state.stats.sessions)||!state.stats.sessions.every(obj)))throw Error('invalid-state');
 if(state.learning&&owns(state.learning,'today')&&!obj(state.learning.today))throw Error('invalid-state');
 if(state.learning&&owns(state.learning,'completedSteps')&&(!Number.isInteger(state.learning.completedSteps)||state.learning.completedSteps<0))throw Error('invalid-state');
 if(state.diagnostic)for(const k of ['known','holes','correctAnswers','wrongAnswers'])if(owns(state.diagnostic,k)&&!Array.isArray(state.diagnostic[k]))throw Error('invalid-state');
 if(state.sync)for(const k of ['gasUrl','syncToken'])if(owns(state.sync,k)&&typeof state.sync[k]!=='string')throw Error('invalid-state');
 return state;
}
