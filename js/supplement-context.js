// 既存教材と独自下書きを参照する自己確認専用。正式問題や採点には接続しない。
export function isKanji(c){return /^[\u3400-\u9fff\uf900-\ufaff]$/.test(c);}

export function within(value,scope){return Array.from(value).filter(isKanji).every(c=>scope.has(c));}

export function singleDifference(a,b){
 const x=Array.from(a),y=Array.from(b);
 if(x.length!==y.length)return -1;
 const diff=x.map((c,i)=>c===y[i]?-1:i).filter(i=>i>=0);
 return diff.length===1&&isKanji(x[diff[0]])&&isKanji(y[diff[0]])?diff[0]:-1;
}

export function validateContextDrafts(data){
 if(data?.metadata?.status!=="original-draft"||data.metadata.version!==1||!Array.isArray(data.idioms)||!Array.isArray(data.corrections))throw Error("参考教材の形式不正");
 const ids=new Set(),idioms=new Set(),corrections=new Set(),text=s=>typeof s==="string"&&s.trim().length>0,kana=s=>typeof s==="string"&&/^[ぁ-ゖー]+$/.test(s);
 const id=(r,p)=>{if(typeof r.id!=="string"||!new RegExp("^"+p+"[0-9]{3}$").test(r.id)||ids.has(r.id))throw Error("ID不正・重複");ids.add(r.id);};
 for(const r of data.idioms){
  id(r,"i");if(!text(r.word)||Array.from(r.word).length!==4||!Array.from(r.word).every(isKanji)||!kana(r.reading)||!text(r.meaning)||!text(r.scene)||idioms.has(r.word))throw Error("四字熟語不正 "+r.id);idioms.add(r.word);
 }
 for(const r of data.corrections){
  id(r,"c");if(!text(r.word)||!text(r.wrong)||singleDifference(r.word,r.wrong)<0||!kana(r.reading)||!text(r.meaning)||!text(r.scene)||r.scene.split("【】").length!==2||corrections.has(r.word))throw Error("表記不正 "+r.id);corrections.add(r.word);
 }
 return true;
}

export function buildContextSupplement(data,sources,atlas,grade){
 validateContextDrafts(data);
 if(atlas.loaded.size!==10||!atlas.loaded.has(grade))throw Error("全級の配当字が必要です");
 if(sources.context?.metadata?.status!=="original-draft"||sources.usage?.metadata?.status!=="original-draft"||!Array.isArray(sources.titles?.titles))throw Error("既存参考教材の版が不正");
 const scope=new Set(atlas.chars.filter(c=>c.grade>=grade).map(c=>c.char)),pool={yojiBlank:[],yojiMeaning:[],goji:[]};
 const seenIdiom=new Set(),seenCorrection=new Set();
 const idioms=[
  ...sources.titles.titles.map((t,i)=>({id:"title-"+(i+1),word:t.word,reading:t.reading,meaning:t.meaning,scene:t.example,sceneKind:"例文",source:"既存称号教材"})),
  ...sources.context.idioms.map(([word,reading,meaning,scene],i)=>({id:"context-"+(i+1),word,reading,meaning,scene,sceneKind:"場面",source:"既存独自文脈教材"})),
  ...data.idioms.map(r=>({...r,sceneKind:"場面",source:"追加独自教材"}))
 ];
 for(const r of idioms){
  const letters=Array.from(r.word);
  if(letters.length!==4||!letters.every(isKanji)||!within(r.word,scope)||!/^[ぁ-ゖー]+$/.test(r.reading)||!r.meaning||!r.scene||seenIdiom.has(r.word))continue;
  seenIdiom.add(r.word);
  const pos=Array.from(r.id).reduce((n,c)=>n+c.codePointAt(0),0)%4,answer=letters[pos];letters[pos]="□";
  const shared={word:r.word,reading:r.reading,meaning:r.meaning,scene:r.scene,sceneKind:r.sceneKind,source:r.source,review:"unreviewed"};
  pool.yojiBlank.push({id:"extra-yb-"+r.id,field:"yojiBlank",...shared,display:letters.join(""),answer,answerWord:r.word,explanation:r.meaning});
  pool.yojiMeaning.push({id:"extra-ym-"+r.id,field:"yojiMeaning",...shared,display:r.word,answer:r.meaning,explanation:r.scene});
 }
 const corrections=[
  ...sources.usage.corrections.map(([word,wrong,scene,meaning],i)=>({id:"usage-"+(i+1),word,wrong,scene,meaning,source:"既存独自用法教材"})),
  ...data.corrections.map(r=>({...r,source:"追加独自教材"}))
 ];
 for(const r of corrections){
  const pos=singleDifference(r.word,r.wrong);
  if(pos<0||typeof r.scene!=="string"||r.scene.split("【】").length!==2||!r.meaning)continue;
  const prompt=r.scene.replace("【】",r.wrong),corrected=r.scene.replace("【】",r.word);
  const key=r.word+"|"+r.wrong+"|"+r.scene;
  if(seenCorrection.has(key)||!within(prompt+corrected,scope))continue;
  seenCorrection.add(key);
  const right=Array.from(r.word)[pos],wrong=Array.from(r.wrong)[pos];
  pool.goji.push({id:"extra-gj-"+r.id,field:"goji",word:r.word,display:prompt,wrongWord:r.wrong,wrongChar:wrong,answer:right,answerWord:r.word,corrected,reading:r.reading||"",explanation:r.meaning,source:r.source,review:"unreviewed"});
 }
 return pool;
}
