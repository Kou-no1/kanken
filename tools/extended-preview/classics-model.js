// 底本付き古典抜粋と故事成語の学習案。原文・独自解説・辞書照合を区別する。
import {vocabularyCards} from './vocab-model.js';
const approvedSources={
 pillow:'https://ja.wikisource.org/wiki/枕草紙_(國文大觀)',
 oku:'https://ja.wikisource.org/wiki/おくのほそ道',
 tsure:'https://ja.wikisource.org/wiki/徒然草_(國文大觀)',
 tsureAnnotated:'https://ja.wikisource.org/wiki/徒然草_(校註日本文學大系)'
};
export function safeClassicSource(url){return Object.values(approvedSources).includes(url)?url:'';}
const text=(s,max=240)=>typeof s==='string'&&s.trim()===s&&s.length>0&&Array.from(s).length<=max;
const kana=s=>typeof s==='string'&&/^[ぁ-ゖー]+$/u.test(s);
const word=s=>typeof s==='string'&&/^[\p{Script=Han}ぁ-ゖ]+$/u.test(s)&&/\p{Script=Han}/u.test(s);
export function storyReferenceNotes(r){
 const note=r.usageNote;
 if(note!==undefined&&!text(note,180))throw Error('故事の補足不正 '+r.id);
 const extra=r.supplementalRef;
 if(extra!==undefined&&(typeof extra!=='string'||!/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/.test(extra)||extra===r.ref))throw Error('故事の追加参照不正 '+r.id);
 return {note:note||'',extra:extra||''};
}
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only'&&m.checkedAt==='2026-12-10';
export function classicsCards(data,index,dict,vocab,grade){
 if(!['pre1','one'].includes(grade)||!validMeta(data?.metadata)||!Array.isArray(data.classical?.[grade])||!Array.isArray(data.proverbs?.[grade])||!data.sources||index?.metadata?.grade!==(grade==='pre1'?1.5:1))throw Error('古典資料不正');
 vocabularyCards(vocab,grade);
 const lookup=new Map(vocab.items.map(r=>[r.word,r])),chars=new Set(index.items.map(r=>r.char)),ids=new Set(),cards=[];
 const common={reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false};
 const prefix='extended-'+(grade==='pre1'?1.5:1)+'-classics-';
 const add=(id,q)=>{if(ids.has(id))throw Error('古典ID重複');ids.add(id);cards.push({...common,id:prefix+id,...q});};
 for(const r of data.classical[grade]){
  const s=data.sources[r.source];
  if(!s||s.url!==approvedSources[r.source]||!safeClassicSource(s.url)||![s.author,s.title,s.edition,r.locator,r.modification].every(v=>text(v,180))||!/^[a-z][a-z-]+$/.test(r.id)||!text(r.text)||!word(r.word)||!kana(r.reading)||r.text.split(r.word).length!==2||![r.meaning,r.paraphrase].every(v=>text(v))||r.meaning.includes(r.word))throw Error('古典抜粋不正 '+r.id);
  let evidence;
  if(r.kind==='vocab'){const q=lookup.get(r.word);if(!q?.readings.includes(r.reading))throw Error('語の読み不一致 '+r.word);evidence='固定JMdict：'+q.readings.join('、')+'（ID '+q.sourceIds.join('、')+'）';}
  else if(r.kind==='kanji'){if(!chars.has(r.word)||!dict[r.word]?.kun.includes(r.reading))throw Error('単字の訓不一致 '+r.word);evidence='固定KANJIDIC2の訓：'+dict[r.word].kun.join('、');}
  else throw Error('読みの根拠不正');
  const [before,after]=r.text.split(r.word),source={author:s.author,title:s.title,edition:s.edition,locator:r.locator,url:s.url,modification:r.modification};
  const shared={word:r.word,passageTitle:s.title+'｜'+r.locator,passageKind:'classical-original',classicSource:source,sourceUrl:s.url};
  const explanation='語義：'+r.meaning+'　現代語の説明（独自編集）：'+r.paraphrase+'　読みの参照：'+evidence+'。底本：'+s.author+'『'+s.title+'』／'+s.edition+'／'+r.locator+'。出典：Wikisource。'+r.modification+'　原文の字形・仮名遣いを保つ。学習用の読みと現代語説明は校閲前。';
  add(r.id+'-read',{...shared,field:'classic-read',mode:'flashcard',passage:{before,focus:r.word,after},prompt:'原文の強調語を、この文脈で読みましょう。',answer:r.reading,explanation});
  add(r.id+'-write',{...shared,field:'classic-write',mode:'writing',passage:{before,focus:'〔'+r.reading+'〕',after},prompt:'強調された読みを、この底本の表記で書いてみましょう。',answer:r.word,completedPassage:r.text,explanation:explanation+'　底本表記の見本であり、他の表記を不正解としません。'});
  add(r.id+'-meaning',{...shared,field:'classic-meaning',mode:'flashcard',passage:{before:r.text,focus:'',after:''},prompt:'この一節がどのような情景・内容を表しているか、説明しましょう。',answer:r.paraphrase,explanation});
 }
 const classicCount=data.classical[grade].length;
 for(const r of data.proverbs[grade]){
  if(!r||!/^[a-z][a-z-]+$/.test(r.id)||!word(r.word)||!kana(r.reading)||![r.origin,r.meaning,r.story,r.example].every(v=>text(v))||r.example.split('□').length!==2||r.example.includes(r.word)||r.meaning.includes(r.word)||!/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/.test(r.ref))throw Error('故事成語資料不正 '+r.id);
  const {note,extra}=storyReferenceNotes(r);
  const shared={word:r.word,referenceUrl:r.ref};
  const explanation='意味：'+r.meaning+'　由来・たとえ：'+r.story+'　典拠：『'+r.origin+'』。漢字ペディアの表記・読み・由来を参照した独自要約。人的校閲前・出題級未確認。'+(note?'　辞書の関連表記・語句：'+note+'　公式の許容解答を示すものではありません。':'')+(extra?'　追加参照：'+extra+'。':'');
  add('story-'+r.id+'-read',{...shared,field:'story-read',mode:'flashcard',prompt:'「'+r.word+'」の読みを思い出しましょう。',answer:r.reading,explanation});
  add('story-'+r.id+'-origin',{...shared,field:'story-origin',mode:'flashcard',prompt:'「'+r.word+'」はどんな由来・たとえから生まれ、どんな意味で使われるでしょうか。',answer:r.meaning,explanation});
  add('story-'+r.id+'-write',{...shared,field:'story-write',mode:'writing',prompt:'読み：'+r.reading+'　'+r.example+'　□に入る故事成語・諺を書きましょう。',answer:r.word,explanation:explanation+'　別の適切な表記を誤りとしません。'});
 }
 return {cards,metrics:{classical:classicCount,proverbs:data.proverbs[grade].length,cards:cards.length}};
}
