// 固定版KANJIDIC2の完全一致照合。採点には使わない。
export function parseRadicalNames(csv){
 const lines=csv.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean),header=lines.shift().split(',');
 const ri=header.indexOf('部首'),ni=header.indexOf('名称');
 if(ri<0||ni<0)throw Error('radical columns');
 const result={};
 for(const line of lines){
  const cells=line.split(','),glyph=cells[ri],n=glyph?.codePointAt(0)-0x2f00+1;
  if(n>=1&&n<=214)result[n]={glyph:glyph.normalize('NFKC'),name:cells[ni]||null};
 }
 if(Object.keys(result).length!==213||result[35])throw Error('unexpected radical table');
 return result;
}

export function buildDictionarySnapshots(raw,pre,one,variants,radicals,source){
 const index=new Map();
 for(const k of raw.kanji){if(typeof k.character!=='string'||index.has(k.character))throw Error('dictionary duplicate');index.set(k.character,k);}
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const readings=(values,pattern)=>[...new Set((Array.isArray(values)?values:[]).filter(s=>typeof s==='string'&&pattern.test(s)))];
 function entry(c){
  const x=index.get(c);if(!x)return null;
  const on=readings(x.readings?.on,/^[ァ-ヶー]+$/u),kun=readings(x.readings?.kun,/^-?[ぁ-ゖー]+(?:\.[ぁ-ゖー]+)?-?$/u);
  const strokes=int(x.stroke_count,1,100)?x.stroke_count:null;
  const alternateStrokes=[...new Set((x.stroke_count_variants||[]).filter(n=>int(n,1,100)&&n!==strokes))];
  const classical=int(x.radical?.classical,1,214)?x.radical.classical:null,nelson=int(x.radical?.nelson,1,214)?x.radical.nelson:null;
  const radical=classical?{number:classical,glyph:radicals[classical]?.glyph||null,name:radicals[classical]?.name||null,nelson}:null;
  return {char:c,on,kun,strokes,alternateStrokes,radical,variantReferences:Array.isArray(x.variants)?x.variants.length:0,excludedReadings:Math.max(0,(x.readings?.on?.length||0)+(x.readings?.kun?.length||0)-on.length-kun.length)};
 }
 const eligible=[...new Set([...pre.items,...one.items,...variants].map(x=>x.char).filter(Boolean))];
 const entries=Object.fromEntries(eligible.map(c=>[c,entry(c)]).filter(([,x])=>x!==null));
 function group(rows){
  return {rows:rows.length,text:rows.filter(r=>r.char).length,matched:rows.filter(r=>r.char&&entries[r.char]).length,withOn:rows.filter(r=>entries[r.char]?.on.length).length,withKun:rows.filter(r=>entries[r.char]?.kun.length).length,withStroke:rows.filter(r=>Number.isInteger(entries[r.char]?.strokes)).length,withRadical:rows.filter(r=>entries[r.char]?.radical).length,withRadicalName:rows.filter(r=>entries[r.char]?.radical?.name).length,missing:rows.filter(r=>r.char&&!entries[r.char]).map(r=>({id:r.id,char:r.char}))};
 }
 return {metadata:{source,license:'CC BY-SA 4.0 (EDRDG KANJIDIC2; transformed by jkindrix/japanese-language-data)',upstreamCount:index.size,exactMatchOnly:true,gradeScopeVerified:false,answerEquivalenceVerified:false,notes:['辞書の日本語音訓・標準画数・古典部首番号を抽出。名乗り・SKIP・他言語語義は収録しない。','単純な仮名表記以外は除外件数を残す。点は送り仮名の境界、ハイフンは結合形。','部首一覧にない第35分類は番号のみ表示し、名称や字形は推測で補わない。','級別読み範囲・許容字体・漢検の部首採点は未確認。']},entries,coverage:{pre1:group(pre.items),one:group(one.items),variants:group(variants)}};
}
