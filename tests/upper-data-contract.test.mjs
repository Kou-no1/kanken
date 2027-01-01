// 準1級・1級の模試データの形式検査（読み取り専用）。読み・語義・字体・別解の正しさは判定しない。
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hydrateReferencePool} from '../upper/upper-candidate-pool.js';
import {rounds,buildExam} from '../upper/exam-model.js';
import {content} from '../upper/exam-content.js';

const grades={pre1:'準1級',one:'1級'};
const hira=s=>/^[ぁ-ゖー]+$/.test(s);
const kata=s=>/^[ァ-ヶー]+$/.test(s);
const kanji=s=>/^[\p{Script=Han}々]+$/u.test(s);
const hasKanji=s=>/\p{Script=Han}/u.test(s);
const brackets=s=>(s.match(/[【】]/g)||[]).length;
const marks=s=>[...s.matchAll(/【([^【】]*)】/g)].map(m=>m[1]);

// 大問名ごとの【　】の中身と解答の文字種。現行の出題指示と実データに合わせる。
const marked={
 '読み':[hasKanji,hira],
 '表外の読み':[hasKanji,hira],
 '書き取り':[kata,kanji],
 '故事・成語・諺':[kata,kanji]
};
// 【　】を使わない大問の解答。i は大問内の0始まりの番号。
const oneKanji=a=>kanji(a)&&[...a].length===1;
const unmarked={
 '誤字訂正':oneKanji,
 '語選択書き取り':kanji,
 '対義語・類義語':kanji,
 '四字熟語':(a,i)=>i<10?kanji(a)&&[...a].length===2:hira(a)
};

// 第1回の文章題は解答キーが本文と別管理。余分なキーは buildExam が黙って捨てる。
function passageKeyErrors(grade,form){
 const blanks=marks(form.passage).length,keys=form.passageKey.split(' ').length;
 return blanks===keys?[]:[grades[grade]+' 第1回 文章題 passageKey: 空欄'+blanks+'件に対して解答'+keys+'件'];
}

// 出題指示は「送り仮名を含む語」だが、現行データに送り仮名のない設問が1件ある。
// 教材の扱いは人の校閲で決める。それ以外の欠落は検出する。
const noOkurigana=new Set(['pre1 3 三-10 雅 みやび']);

function examErrors(exam){
 const errors=[];
 const at=(s,q,field,reason)=>errors.push(grades[exam.grade]+' 第'+exam.round+'回 '+q.no+'（'+s.name+'） '+field+': '+reason);
 for(const s of exam.sections)s.questions.forEach((q,i)=>{
  if(!marked[s.name]&&brackets(q.prompt))at(s,q,'prompt','使わない大問に【　】がある');
  if(unmarked[s.name]&&!unmarked[s.name](q.answer,i))at(s,q,'answer','解答の文字種が不正');
  if(marked[s.name]){
   const [inside,answer]=marked[s.name],found=marks(q.prompt);
   if(brackets(q.prompt)!==2||found.length!==1||!inside(found[0]))at(s,q,'prompt','【　】の出題箇所が不正');
   if(!answer(q.answer))at(s,q,'answer','解答の文字種が不正');
  }
  if(s.name==='文章題'){
   const [kind,word]=q.prompt.split('　');
   const ok=kind==='書き'?kata(word)&&kanji(q.answer)&&q.points===2:
    kind==='読み'&&hasKanji(word)&&hira(q.answer)&&q.points===1;
   if(!ok)at(s,q,'answer','読み書きの区分と解答が対応しない');
  }
  if(s.name==='熟字訓・当て字'&&!(i<5?hira:kata)(q.answer))at(s,q,'answer',i<5?'ひらがなの解答が必要':'片仮名の解答が必要');
  if(s.name==='共通の漢字'){
   const parts=q.prompt.split('｜');
   if(parts.length!==2||parts.some(p=>p.split('□').length!==2))at(s,q,'prompt','二つの文に□が一つずつ必要');
   if(!oneKanji(q.answer))at(s,q,'answer','漢字一字が必要');
  }
  if(s.name==='熟語と一字訓'){
   if(!hira(q.answer))at(s,q,'answer','解答の文字種が不正');
   if(i%2){
    const [head,...rest]=q.prompt,okurigana=rest.join('');
    if(!s.questions[i-1].prompt.includes(head))at(s,q,'prompt','直前の熟語にない漢字');
    if(!hira(okurigana)&&!noOkurigana.has([exam.grade,exam.round,q.no,q.prompt,q.answer].join(' ')))at(s,q,'prompt','送り仮名がない、または仮名でない');
    else if(!q.answer.endsWith(okurigana))at(s,q,'answer','送り仮名が設問と一致しない');
   }
  }
 });
 // 文章題の本文は組み立て後に〔　〕へ置き換わるため、【　】が残れば対応の崩れ。
 for(const s of exam.sections)if(brackets(s.extra))errors.push(grades[exam.grade]+' 第'+exam.round+'回 '+s.name+' extra: 【　】が残っている');
 return errors;
}

const exams=Object.fromEntries(Object.keys(grades).map(grade=>{
 const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url))),grade);
 return [grade,rounds.map(n=>buildExam(grade,pool,n))];
}));

for(const grade of Object.keys(grades))test(grade+' 全10回の形式ごとの必須要素と解答の対応',()=>{
 assert.deepEqual(passageKeyErrors(grade,content[grade]),[]);
 assert.deepEqual(exams[grade].flatMap(examErrors),[]);
});

// 正常なデータの複製を1か所だけ壊し、意図した理由と場所だけが報告されることを確認する。
test('第1回の文章題に余分な解答キーがあれば検出',()=>{
 const form=structuredClone(content.pre1);
 form.passageKey+=' よぶん';
 assert.deepEqual(passageKeyErrors('pre1',form),['準1級 第1回 文章題 passageKey: 空欄15件に対して解答16件']);
});

const broken=[
 ['文章題の書き取りの解答が読みに入れ替わる','pre1',1,'文章題',0,q=>q.answer='おうか','answer: 読み書きの区分と解答が対応しない'],
 ['出題箇所の【】が欠ける','one',2,'読み',0,q=>q.prompt=q.prompt.replace(/[【】]/g,''),'prompt: 【　】の出題箇所が不正'],
 ['書き取りの解答が仮名になる','pre1',7,'書き取り',3,q=>q.answer='かな','answer: 解答の文字種が不正'],
 ['当て字の片仮名解答がひらがなになる','one',4,'熟字訓・当て字',5,q=>q.answer='かな','answer: 片仮名の解答が必要'],
 ['共通の漢字の□が欠ける','pre1',5,'共通の漢字',0,q=>q.prompt=q.prompt.replace('□',''),'prompt: 二つの文に□が一つずつ必要'],
 ['一字訓の漢字が直前の熟語と対応しない','one',3,'熟語と一字訓',1,q=>q.prompt='山'+q.prompt.slice(1),'prompt: 直前の熟語にない漢字'],
 ['一字訓の送り仮名が解答と合わない','pre1',3,'熟語と一字訓',1,q=>q.answer+='ん','answer: 送り仮名が設問と一致しない'],
 ['開き括弧が重複する','pre1',1,'読み',0,q=>q.prompt='【'+q.prompt,'prompt: 【　】の出題箇所が不正'],
 ['送り仮名がすべて欠ける','pre1',1,'熟語と一字訓',1,q=>q.prompt=q.prompt[0],'prompt: 送り仮名がない、または仮名でない'],
 ['書き取りの解答に数字が混じる','pre1',1,'故事・成語・諺',0,q=>q.answer+='123','answer: 解答の文字種が不正'],
 ['文章題の解答に英字が混じる','pre1',1,'文章題',0,q=>q.answer+='A','answer: 読み書きの区分と解答が対応しない'],
 ['四字熟語の解答に数字が混じる','one',1,'四字熟語',0,q=>q.answer+='1','answer: 解答の文字種が不正']
];
for(const [name,grade,round,section,index,damage,expected] of broken)test('壊した複製を検出: '+name,()=>{
 const exam=structuredClone(exams[grade][round-1]);
 const q=exam.sections.find(s=>s.name===section).questions[index];
 damage(q);
 assert.deepEqual(examErrors(exam),[grades[grade]+' 第'+round+'回 '+q.no+'（'+section+'） '+expected]);
 assert.deepEqual(examErrors(exams[grade][round-1]),[]);
});
