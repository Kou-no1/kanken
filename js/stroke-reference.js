// KanjiVG（Ulrich Apel）由来の筆順参照。資料の線を変更せず、採点・保存には接続しない。
export const SOURCE_REVISION="bd13ffbcc9d85cb86ae98bbbf001d9069220b901";
export const SCHOOL_COUNTS={"5":191,"6":193,"7":202,"8":200,"9":160,"10":80};
export function packPaths(grade){
 if(!Object.prototype.hasOwnProperty.call(SCHOOL_COUNTS,grade))throw Error("対応外の級です。");
 return Array.from({length:Math.ceil(SCHOOL_COUNTS[grade]/16)},(_,i)=>"data/strokes/grade"+grade+"-"+String(i+1).padStart(2,"0")+".json");
}

export function validateStrokeManifest(data){
 if(data?.version!==1||data.sourceRevision!==SOURCE_REVISION||!Array.isArray(data.grades))throw Error("筆順台帳の版が不正です。");
 const seen=new Set();
 for(const g of data.grades){
  if(!Number.isInteger(g.grade)||!Object.prototype.hasOwnProperty.call(SCHOOL_COUNTS,g.grade)||seen.has(g.grade)||g.characters!==SCHOOL_COUNTS[g.grade]||!Number.isInteger(g.strokes)||g.strokes<g.characters||!Array.isArray(g.paths)||JSON.stringify(g.paths)!==JSON.stringify(packPaths(g.grade)))throw Error("筆順台帳の級・件数・パック名が不正です。");
  seen.add(g.grade);
 }
 if(!seen.has(10))throw Error("10級の既存資料がありません。");
 return data;
}

export function pickStrokeGrade(manifest,requested,appGrade){
 const available=new Set(manifest.grades.map(g=>g.grade));
 return available.has(requested)?requested:available.has(appGrade)?appGrade:10;
}

export function sourceStart(d){
 if(typeof d!=="string")throw Error("線の形式不正");
 const s=d.trim(),numeric="[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?";
 const lexer=new RegExp(numeric+"|[MmLlHhVvCcSsQqTtAaZz]","g");
 // 固定原資料のSVG数値・コマンドのみを許容。座標を書き換えない。
 const tokens=s.match(lexer)||[];
 if(s.replace(lexer,"").replace(/[\s,]/g,"")!==""||!["M","m"].includes(tokens[0])||tokens.length<3||!new RegExp("^"+numeric+"$").test(tokens[1])||!new RegExp("^"+numeric+"$").test(tokens[2]))throw Error("線の形式不正");
 const x=Number(tokens[1]),y=Number(tokens[2]);
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>109||y>109)throw Error("始点の範囲不正");
 return {x,y};
}

export function createStrokeIndex(packs,master,grade=10){
 const total=SCHOOL_COUNTS[grade];
 if(!total||!Array.isArray(packs)||packs.length!==packPaths(grade).length||!Array.isArray(master)||master.length!==total)throw Error("級別の全教材が必要です。");
 const byChar=new Map(),expected=new Map(master.map(x=>[x.char,x]));
 if(expected.size!==total)throw Error("配当漢字が重複しています。");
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
