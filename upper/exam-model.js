import {content} from './exam-content.js';
import {wordDrills} from './word-drills.js';
import {IDIOM_CONTEXT} from './upper-idiom-context.js';

export const duration=3600000;
const katakana=s=>s.replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
const rows=s=>s.split('／').map(line=>line.split(' '));
const lines=(s,points)=>s.split('\n').map(line=>{
 const [prompt,answer]=line.split(' ');
 return {prompt,answer,points};
});
const bank=list=>list.slice().sort().join('　');
export function buildExam(grade,pool){
 const x=content[grade],pre=grade==='pre1';
 if(!['pre1','one'].includes(grade))throw Error('級不正');
 const sections=[],items=[];
 function add(page,name,guide,questions,extra=''){
  const kanji='一二三四五六七八九十'[sections.length];
  const total=questions.reduce((a,q)=>a+q.points,0);
  const section={page,name,guide,extra,kanji,total,questions};
  sections.push(section);
  questions.forEach((q,i)=>{
   q.index=items.length;q.no=kanji+'-'+(i+1);
   items.push(q);
  });
 }
 const corrections=wordDrills(pool,grade,'correction');
 const get=w=>corrections.find(q=>q.word===w);
 const relations=wordDrills(pool,grade,'relations');
 const idioms=IDIOM_CONTEXT.filter(q=>q.grade===grade);
 add(1,'読み','【　】の部分を現代仮名遣いで書く。1〜20は音読み、21〜30は訓読み。各1点。',lines(x.on+'\n'+x.kun,1));
 function pair(page){
  add(page,'熟語と一字訓','奇数は熟語、偶数は送り仮名を含む語全体の読みを書く。各1点。',
   rows(x.pairs).flatMap(([a,b,c,d])=>[{prompt:a,answer:b,points:1},{prompt:c,answer:d,points:1}]));
 }
 if(pre){
  add(2,'表外の読み','【　】の部分だけをひらがなで書く。各1点。',lines(x.outside,1));
  pair(2);
  add(2,'共通の漢字','左右の□に共通して入る漢字一字を書く。各2点。',rows(x.common).map(([prompt,answer])=>({prompt,answer,points:2})));
 }
 add(pre?3:2,'書き取り','【　】を文意に合う漢字で書く。各2点。',x.write.split(' ').map(word=>{
  const q=get(word);
  return {prompt:q.line.replace('＿','【'+katakana(q.card.answer)+'】'),answer:word,points:2};
 }));
 if(pre){
  add(3,'誤字訂正','文中の誤字を探し、正しい漢字一字だけを書く。各2点。',x.correct.split(' ').map(word=>{
   const q=get(word);
   return {prompt:q.line.replace('＿',q.wrong),answer:word[q.position],note:q.wrong+' → '+word,points:2};
  }));
 }else{
  const select=rows(x.select);
  add(2,'語選択書き取り','意味に合う語を語群から選び、漢字で書く。各2点。',select.map(([prompt,answer])=>({prompt,answer,points:2})),bank([...select.map(q=>q[2]),'しょうけい','こうよう','しゅうれん']));
 }
 const yoji=x.idiom.split(' ').map((word,i)=>{
  const start=i<5?0:2,answer=word.slice(start,start+2);
  return {prompt:word.replace(answer,'□□'),answer,points:2};
 });
 const meanings=x.meanings.split(' ').map(word=>{
  const q=idioms.find(y=>y.word===word);
  return {prompt:q.meaning,answer:q.readings[0],note:word,points:2};
 });
 add(pre?4:3,'四字熟語','1〜10は語群Ａから選んで□□を漢字二字で埋める。11〜15は意味に合う四字熟語を語群Ｂから選び、全体の読みを書く。各2点。',[...yoji,...meanings],
 'Ａ　'+bank((pre?'しゅうしょう けんど しゃくし けんきょう ようとう しょうたん じしつ けんこう もこ じゃくやく きかい しんき':'いっき かんかん きょうしゅ ぎょくせき がりゅう きょくせつ せんきん まいしん さべん そそう けんご しゅうちゅう').split(' '))+'\nＢ　'+bank((x.meanings+' '+x.distract).split(' ')));
 if(!pre){
  add(4,'熟字訓・当て字','読みを書く。1〜5はひらがな、6〜10は片仮名で答える。各1点。',rows(x.special).map(([prompt,answer])=>({prompt,answer,points:1})));
  pair(4);
 }
 const pairs=x.relations.split(' ').map(word=>relations.find(q=>q.word===word));
 add(5,'対義語・類義語','1〜5は対義語、6〜10は類義語。語群から選んで漢字で書く。各2点。',pairs.map(q=>({prompt:q.kind+'　'+q.prompt,answer:q.word,points:2})),bank([...pairs.map(q=>q.card.answer),'しんちょう','そぼく']));
 add(5,'故事・成語・諺','【　】を漢字で書く。送り仮名は含めない。各2点。',lines(x.sayings,2));
 const key=x.passageKey.split(' '),passage=[];
 const text=x.passage.replace(/【(.*?)】/g,(_,word)=>{
  const write=/^[ァ-ヶー]+$/.test(word),num=passage.length+1;
  passage.push({prompt:(write?'書き　':'読み　')+word,answer:key[num-1],points:write?2:1});
  return '〔'+(pre?'十':'九')+'-'+num+' '+word+'〕';
 });
 add(6,'文章題','〔　〕内の片仮名は漢字で書き（各2点）、漢字は読みを書く（各1点）。送り仮名は含めない。',passage,text);
 const totals=pre?[30,10,10,10,40,10,30,20,20,20]:[30,40,10,30,10,10,20,20,30];
 if(items.length!==130||sections.length!==totals.length||sections.some((s,i)=>s.total!==totals[i])||items.some(q=>!q.answer||!q.prompt||q.prompt.includes('＿')))throw Error('模試の構成が不正です');
 return {grade,label:(pre?'準1級':'1級')+'　第1回',id:grade+'-01-v1',items,sections};
}
export function score(exam,marks){
 const bySection=exam.sections.map(s=>s.questions.reduce((sum,q)=>sum+(marks[q.index]===true?q.points:0),0));
 return {bySection,total:bySection.reduce((a,b)=>a+b,0)};
}
export function newAttempt(exam,now){
 return {id:exam.id,end:now+duration,mode:'taking',section:0,answers:exam.items.map(()=>''),marks:exam.items.map(()=>null)};
}
export function restore(exam,raw){
 if(raw===null)return null;
 const s=JSON.parse(raw);
 if(s?.id!==exam.id||!Number.isSafeInteger(s.end)||s.end<duration||!Number.isInteger(s.section)||!exam.sections[s.section]||
 !['taking','marking','result'].includes(s.mode)||![s.answers,s.marks].every(a=>Array.isArray(a)&&a.length===exam.items.length)||
 s.answers.some(v=>typeof v!=='string'||v.length>40)||s.marks.some(v=>![null,true,false].includes(v))||
 (s.mode==='result'&&s.marks.includes(null)))throw Error('答案の形式が不正です');
 return s;
}
export function submit(exam,state){
 if(state.mode!=='taking')return;
 state.mode='marking';state.section=0;
 state.marks=exam.items.map(q=>{
  const value=state.answers[q.index].trim();
  return !value?false:value===q.answer?true:null;
 });
}
