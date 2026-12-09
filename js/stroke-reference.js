// KanjiVG（Ulrich Apel）由来の筆順参照。資料の線を変更せず、採点・保存には接続しない。
export const SOURCE_REVISION="bd13ffbcc9d85cb86ae98bbbf001d9069220b901";
export function sourceStart(d){
 if(typeof d!=="string"||!/^M[0-9.,\sCcSsQqTtLlHhVvAaZzMm+-]+$/.test(d))throw Error("線の形式不正");
 const p=d.match(/^M\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))[\s,]+([+-]?(?:\d+(?:\.\d*)?|\.\d+))/);
 if(!p)throw Error("始点不正");
 const x=Number(p[1]),y=Number(p[2]);
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>109||y>109)throw Error("始点の範囲不正");
 return {x,y};
}

export function createStrokeIndex(packs,master){
 if(!Array.isArray(packs)||packs.length!==5||!Array.isArray(master)||master.length!==80)throw Error("10級の全教材が必要です。");
 const byChar=new Map(),expected=new Map(master.map(x=>[x.char,x]));
 if(expected.size!==80)throw Error("配当漢字が重複しています。");
 for(const pack of packs){
  const m=pack?.metadata;
  if(m?.source!=="KanjiVG"||m.revision!==SOURCE_REVISION||m.viewBox!==109||m.license!=="CC BY-SA 3.0"||m.licenseUrl!=="https://creativecommons.org/licenses/by-sa/3.0/"||!Array.isArray(pack.items)||!Array.isArray(pack.missing)||pack.missing.length)throw Error("筆順資料の出典または取得状況が不正です。");
  for(const row of pack.items){
   const x=expected.get(row.char);
   if(!x||byChar.has(row.char)||row.sourcePath!=="kanji/"+row.char.codePointAt(0).toString(16).padStart(5,"0")+".svg"||!/^[0-9a-f]{40}$/.test(row.blobSha)||!Array.isArray(row.strokes)||row.strokes.length!==x.strokes)throw Error("筆順と画数が一致しません："+row.char);
   const starts=row.strokes.map(sourceStart);
   byChar.set(row.char,{char:row.char,strokes:row.strokes.slice(),starts,sourcePath:row.sourcePath,blobSha:row.blobSha,on:(x.on||[]).slice(),kun:(x.kun||[]).slice()});
  }
 }
 if(byChar.size!==expected.size)throw Error("筆順資料が不足しています。");
 return {items:master.map(x=>byChar.get(x.char)),byChar};
}

export function strokeCount(value,total){
 const n=Number(value);
 return Math.min(total,Math.max(0,Number.isFinite(n)?Math.floor(n):0));
}

export function searchStrokes(index,query){
 const norm=s=>Array.from(String(s??"").trim()).map(c=>c>="ァ"&&c<="ヶ"?String.fromCodePoint(c.codePointAt(0)-96):c).join("").replace(/[\s・-]/g,"");
 const q=norm(query);
 return index.items.filter(x=>!q||[x.char,...x.on,...x.kun].some(s=>norm(s).includes(q)));
}
