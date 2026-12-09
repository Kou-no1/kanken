// 開発限定の辞書参照カード。
export function dictionaryCards(rows,entries,grade){
 const out=[];
 for(const row of rows){
  const k=entries[row.char];if(!k)continue;
  const make=(field,answers,prompt,explanation)=>{
   if(!answers.length)return;
   out.push({id:'extended-'+grade+'-dict-'+row.id+'-'+field,field,word:row.char,prompt,answer:answers.join('、'),answers,mode:'flashcard',sourceEvidence:'kanjidic2',reviewStatus:'dictionary-matched',gradeScopeVerified:false,explanation});
  };
  make('dict-on',k.on,`「${row.char}」の辞書に載っている音読みを一つ思い出しましょう。`,'辞書の音読み一覧。掲載される読みがすべて検定範囲とは限りません。');
  make('dict-kun',k.kun,`「${row.char}」の辞書に載っている訓読みを一つ思い出しましょう。`,'点は送り仮名の境界、ハイフンは語の一部としての読みです。検定範囲・別解は未確認です。');
  make('dict-strokes',k.strokes===null?[]:[String(k.strokes)+'画'],`辞書で「${row.char}」の基本画数は何画でしょう。`,k.alternateStrokes.length?'辞書には別画数 '+k.alternateStrokes.join('、')+'画も記載されています。':'辞書の基本画数です。字体ごとの違いに注意しましょう。');
  make('dict-radical',k.radical?.glyph&&k.radical?.name?[k.radical.glyph+'（'+k.radical.name+'）']:[],`「${row.char}」の辞書の古典部首を思い出しましょう。`,'KANJIDIC2の古典部首分類。漢検の採点上の部首とは照合していません。');
 }
 return out;
}

export function dictionaryFiles(snapshot,pre,one,variants){
 const files={},counts={};
 for(const [key,rows] of [['pre1',pre.items],['one',one.items],['variants',variants]]){
  files['dictionary-'+key+'.json']=Object.fromEntries(rows.filter(row=>row.char&&snapshot.entries[row.char]).map(row=>[row.char,snapshot.entries[row.char]]));
  if(key==='variants')continue;
  const cards=dictionaryCards(rows,snapshot.entries,key);
  if(new Set(cards.map(q=>q.id)).size!==cards.length)throw Error('duplicate card');
  counts[key]={total:cards.length,byField:Object.fromEntries(['dict-on','dict-kun','dict-strokes','dict-radical'].map(f=>[f,cards.filter(q=>q.field===f).length]))};
 }
 files['dictionary-summary.json']={metadata:snapshot.metadata,coverage:{...snapshot.coverage,cards:counts}};
 return files;
}
