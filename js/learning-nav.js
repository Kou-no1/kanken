// 初回の級選択と学習ナビ。既存の級別データは読み取り専用で判断する。
export function resolveGradeSelection(profiles,requested,saved,recorded=[]){
 const allowed=new Set(profiles.map(p=>p.grade));
 function valid(v){
  if(typeof v!=="string"&&typeof v!=="number")return null;
  const raw=String(v);
  if(!/^(?:10|[2-9]|2\.5)$/.test(raw))return null;
  const grade=Number(raw);
  return allowed.has(grade)?grade:null;
 }
 const target=valid(requested),previous=valid(saved);
 if(target!==null)return {grade:target,source:"explicit"};
 if(previous!==null)return {grade:previous,source:"saved"};
 const existing=[...new Set(recorded.map(valid).filter(g=>g!==null))];
 // 旧4級版など、選択キーがない端末でも唯一の既存級を維持する。
 if(existing.length===1)return {grade:existing[0],source:"legacy"};
 return {grade:null,source:"choose"};
}

export function gradeGroups(profiles){
 const all=[...profiles].sort((a,b)=>b.grade-a.grade);
 return [
  {id:"primary",label:"小学校の漢字",profiles:all.filter(p=>Number.isInteger(p.schoolYear)&&p.schoolYear>=1&&p.schoolYear<=6)},
  {id:"middle",label:"中学校の漢字",profiles:all.filter(p=>p.grade===4||p.grade===3)},
  {id:"higher",label:"高校・大学・一般",profiles:all.filter(p=>p.grade<=2.5)}
 ].filter(g=>g.profiles.length);
}

export function initialChoiceMode(profile,initial){
 return initial||Number.isInteger(profile?.schoolYear)?"school":"exam";
}

export function gradeCaption(profile,mode){
 if(mode==="school"&&Number.isInteger(profile.schoolYear))return "小学"+profile.schoolYear+"年生";
 return "漢検"+profile.label;
}

export function gradeReason(action,options){
 const n=Math.max(0,Math.floor(Number(options.urgentCount)||0)),due=Math.max(0,Math.floor(Number(options.dueCount)||0));
 if(action==="review")return n>0?"もう一度取り組む問題を先に確認しよう。":due>0?"忘れる前に、今日の復習を進めよう。":"復習の状況を確認しよう。";
 if(action==="step")return "今日の新しい漢字を少しずつ覚えよう。";
 if(action==="mock")return "保存した解答の続きから取り組もう。";
 if(action==="diagnostic")return "これまでに習った漢字の読みを確かめよう。";
 return "読み・書き取りなど、好きな分野を練習しよう。";
}
