// 漢字ペディアで国字と確認した候補字の読み・国字指定書き取り。自動採点しない。
const hiragana=s=>typeof s==='string'&&/^[ぁ-ゖ]+$/u.test(s);
const nonempty=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<160;
export function kokujiCards(data,index,grade){
 const m=data?.metadata,list=data?.grades?.[grade];
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.gradeScopeVerified!==false||m.answerEquivalenceVerified!==false||m.releaseStatus!=='development-only'||index?.metadata?.grade!==(grade==='pre1'?1.5:1)||!Array.isArray(list))throw Error('国字資料の版・級不一致');
 const known=new Map(index.items.filter(r=>r.char).map(r=>[r.char,r])),seen=new Set(),cards=[];
 for(const r of list){
  if(typeof r.character!=='string'||Array.from(r.character).length!==1||seen.has(r.character)||!known.has(r.character)||known.get(r.character).ref!==r.url||!/^https:\/\/www\.kanjipedia\.jp\/kanji\/\d+$/.test(r.url)||typeof r.word!=='string'||!r.word.startsWith(r.character)||!/^[ぁ-ゖ]*$/u.test(r.word.slice(r.character.length))||!hiragana(r.reading)||!nonempty(r.hint)||!nonempty(r.context)||r.hint.includes(r.character)||r.context.split(r.word).length!==2)throw Error('国字教材不正 '+r.character);
  seen.add(r.character);
  const id='extended-'+grade+'-kokuji-'+r.character.codePointAt(0).toString(16)+'-';
  const common={word:r.word,referenceUrl:r.url,sourceEvidence:'kanjipedia',reviewStatus:'source-matched',gradeScopeVerified:false};
  const note='国字の表示・掲載読みを漢字ペディアで確認。説明・例文は独自編集。級別の出題・許容表記は未確認。';
  cards.push({...common,id:id+'read',field:'kokuji-read',mode:'flashcard',prompt:'例文：'+r.context+'　「'+r.word+'」の読みを思い出しましょう。',answer:r.reading,explanation:r.hint+'。'+note});
  cards.push({...common,id:id+'write',field:'kokuji-write',mode:'writing',prompt:'読み：'+r.reading+'　意味：'+r.hint+'。例文：'+r.context.replace(r.word,'〔'+r.reading+'〕')+'　この語を国字を使って書きましょう。',answer:r.word,explanation:'国字の見本：'+r.character+'。他の表記を誤りとは断定しません。'+note});
 }
 return {cards,characters:seen.size};
}
