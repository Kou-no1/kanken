// 辞書参照を記録した既存資料の抜粋を、採点・保存なしの自己確認に使う。
// 元の校閲前問題ID、正式採点、模試・復習対象には接続しない。
import {buildIdiomOrigins} from './upper-idiom-origins.js';
export const IDIOM_PAIRS=Object.freeze([
 {"grade":"pre1","id":"retry","a":"捲土重来","b":"臥薪嘗胆","contrast":"敗北から勢いを取り戻す巻き返しか、目標のために苦労を耐えながら機会を待つことかを区別する。","caseA":"一度敗退した選手が力を取り戻し、次の大会で見事な巻き返しを見せた。","caseB":"雪辱の機会を待ち、長い間つらい練習にも耐え続けた。"},
 {"grade":"pre1","id":"surprise","a":"呆然自失","b":"周章狼狽","contrast":"驚きで我を忘れ、ぼうっとしてしまう状態か、予期しない事態に慌てふためく状態かに注目する。驚いた直後に慌てるなど、両方に当てはまる場合もある。","caseA":"突然の知らせに衝撃を受け、声も出せず立ち尽くしていた。","caseB":"予定外の変更に大慌てし、書類を探したり人に尋ねたりして落ち着かない。"},
 {"grade":"pre1","id":"reason","a":"牽強付会","b":"自家撞着","contrast":"自分に都合のよいこじつけか、同じ人の発言や文章の前後の不整合かを比べる。両方に当てはまる場合もある。","caseA":"根拠のない主張を正当化するため、関係のない事実をつなぎ合わせた。","caseB":"同じ文章の冒頭では全員が対象だとしながら、末尾では理由もなく一部を対象外としている。"},
 {"grade":"pre1","id":"discussion","a":"甲論乙駁","b":"鳩首協議","contrast":"反論が続いて結論がまとまらない状態か、人が集まって熱心に相談する行為かを区別する。相談が長引くと両方に当てはまる場合もある。","caseA":"賛否の両派が相手の主張を退け続け、話がまとまらない。","caseB":"担当者が集まり、よりよい解決方法を協力して練っている。"},
 {"grade":"pre1","id":"energy","a":"獅子奮迅","b":"猪突猛進","contrast":"目覚ましい活躍を見せる勢いか、目標に向かってがむしゃらに進む勢いかを比べる。一つの行動を両方の語で表すこともあり得る。","caseA":"決勝で攻守にすさまじい働きを見せ、チームの勝利に貢献した。","caseB":"助言を聞かず、危険を確かめる前に目標へ向け突き進んだ。"},
 {"grade":"pre1","id":"clarity","a":"曖昧模糊","b":"暗中摸索","contrast":"事情や内容がはっきりしない状態か、手掛かりがない中で探りながら進める行為かを区別する。不明瞭な状況で探り続ける場合は両方に当てはまり得る。","caseA":"何を伝えたいのか分からないほど説明があやふやである。","caseB":"前例がないため、試作を何度も繰り返して方法を探り続ける。"},
 {"grade":"pre1","id":"feeling","a":"意気軒昂","b":"欣喜雀躍","contrast":"気力や意気込みの盛んさか、飛び跳ねるほどの喜びかを比べる。喜びによって意気込みが高まる場合は両方に当てはまり得る。","caseA":"まだ結果は出ていないが、挑戦を前に気力に満ちている。","caseB":"念願の合格を知り、思わず飛び上がって喜んだ。"},
 {"grade":"pre1","id":"rules","a":"杓子定規","b":"旧套墨守","contrast":"一つの基準を状況に関係なく適用することか、従来の方法を頑なに守ることかを比べる。意味が重なる場面もある。","caseA":"新設された規則でも、個別の事情を考えず同じ基準を機械的に当てはめる。","caseB":"今の事情に合う新しい方法があるのに、昔からの形式を変えようとしない。"},
 {"grade":"one","id":"money","a":"一攫千金","b":"一擲千金","contrast":"容易に大きな利益を得ることと、惜しまず大金を投じることの違い。後者には重大な決断を思い切って実行する意味もある。","caseA":"少しの労力で大きな利益を得られたらと夢見る。","caseB":"思い切って一度に大金を投じる。"},
 {"grade":"one","id":"drive","a":"一気呵成","b":"勇往邁進","contrast":"文章や仕事を一度に仕上げることか、目標に向けて勇ましく進むことかを比べる。進む勢いと完成の両方が当てはまる場合もある。","caseA":"集中を切らさず、その日のうちに原稿を最後まで書き上げた。","caseB":"何年も先の目標を目指し、困難にもひるまず前進を続ける。"},
 {"grade":"one","id":"debate","a":"侃侃諤諤","b":"喧喧囂囂","contrast":"遠慮のない発言と盛んな議論に重点があるか、大勢の騒々しさに重点があるかを比べる。活発な議論が騒がしくなる場合は両方に当てはまり得る。","caseA":"互いの立場を気にせず、落ち着いた声で率直な意見を述べ合う討論会。","caseB":"発表を待つ大勢の人のざわめきや叫びで、会場が騒々しい。"},
 {"grade":"one","id":"action","a":"拱手傍観","b":"右顧左眄","contrast":"何もせず見ている行動の状態か、周囲を気にして決断できない状態かを区別する。迷った末に何もしない場合は両方に当てはまり得る。","caseA":"手助けできると分かっているのに、何もせず見ているだけだった。","caseB":"周囲の反応ばかり気にして、どちらの案にするか決心できない。"},
 {"grade":"one","id":"manners","a":"慇懃無礼","b":"旁若無人","contrast":"過剰な礼儀や見かけだけの丁寧さが失礼になることか、周囲の人を無視した勝手な振る舞いかを区別する。どちらも無礼な態度となり得る。","caseA":"表面上は丁重な敬語を使うが、言葉の端々に相手を見下す態度が表れている。","caseB":"周りの迷惑を考えず、静かな公共の場で大声を出し続ける。"},
 {"grade":"one","id":"mix","a":"玉石混淆","b":"渾然一体","contrast":"優れたものと劣ったものの混在か、別々のものが溶け合って一つになることかを区別する。","caseA":"優れた情報と質の低い情報が入り交じっている。","caseB":"映像と音楽が溶け合い、一つの作品になっている。"},
 {"grade":"one","id":"path","a":"紆余曲折","b":"波瀾万丈","contrast":"経過や事情が複雑であることか、変化が激しく劇的であることかを区別する。長い経過に劇的変化があれば両方に当てはまり得る。","caseA":"小さな条件調整と交渉の行き来を重ねて、ようやく合意に至った。","caseB":"大きな成功と挫折が交互に訪れた、劇的な人生だった。"},
 {"grade":"one","id":"exhaust","a":"意気沮喪","b":"疲労困憊","contrast":"気力がくじけることか、疲れ果てることかを区別する。心身の疲れと落胆が同時に起これば両方に当てはまり得る。","caseA":"十分に休んでいたが、不合格の知らせで意欲を失ってしまった。","caseB":"目標への意欲はあるが、長時間の作業で力が尽き、休息が必要になった。"}
].map(Object.freeze));
const text=v=>typeof v==='string'&&v.trim().length>0;
export function buildIdiomPractice(rows,grade){
 if(!['pre1','one'].includes(grade)||!Array.isArray(rows)||rows.length!==19)throw Error('四字熟語自己確認の級・件数不正');
 const byWord=new Map();
 for(const r of rows){
  if(!r||r.grade!==grade||!text(r.word)||byWord.has(r.word)||r.editorialStatus!=='dictionary-referenced-supplement'||r.officialScope!=='unverified'||r.acceptedForms!=='unverified'||!text(r.meaning)||r.meaning.includes(r.word)||!text(r.example)||r.example.split(r.word).length!==2||!/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/.test(r.url))throw Error('四字熟語自己確認の資料不正');
  byWord.set(r.word,r);
 }
 const make=(mode,prompt,r)=>({mode,prompt,examples:[r],intended:r.word});
 const recall=rows.map(r=>make('recall',r.meaning,r));
 const context=rows.map(r=>make('context',r.example.replace(r.word,'□'),r));
 const compare=[];
 for(const p of IDIOM_PAIRS.filter(p=>p.grade===grade)){
  const a=byWord.get(p.a),b=byWord.get(p.b);
  if(!a||!b||a===b||!text(p.contrast)||!text(p.caseA)||!text(p.caseB)||p.caseA===p.caseB||[p.caseA,p.caseB].some(c=>c.includes(p.a)||c.includes(p.b)))throw Error('比較資料不正 '+p.id);
  compare.push({mode:'compare',prompt:p.caseA,examples:[a,b],intended:a.word,contrast:p.contrast,pairId:p.id},{mode:'compare',prompt:p.caseB,examples:[a,b],intended:b.word,contrast:p.contrast,pairId:p.id});
 }
 return {recall,context,compare,...buildIdiomOrigins(byWord,grade)};
}
const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const btn=(t,action,cls)=>{const b=el('button',t,cls);b.type='button';b.addEventListener('click',action);return b;};
const titles={recall:'意味から思い出す',context:'文脈の空欄を考える',compare:'似た四字熟語を比べる',story:'故事から思い出す',structure:'二字ずつの意味を考える'};
export function idiomPracticePanel({rows,grade}){
 const s=el('section',undefined,'diagnostic-row');s.dataset.idiomPractice='';
 let material;try{material=buildIdiomPractice(rows,grade);}catch{s.append(el('p','自己確認の資料を読み込めません。'));return s;}
 let mode=null,index=0,revealed=false,selected='';
 function focus(){const h=s.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true});}
 function menu(){
  mode=null;index=0;revealed=false;selected='';s.replaceChildren(el('h3','意味・用例の自己確認'),el('p','解答例を確認する練習です。自動採点や学習記録への保存は行いません。類義語や別表記もあり得ます。','hint'));
  const buttons=el('div',undefined,'learn-grid');
  for(const key of Object.keys(titles)){
   const b=btn(titles[key]+'（'+material[key].length+'問）',()=>{mode=key;index=0;revealed=false;selected='';draw(true);},'learn-action');b.dataset.idiomPracticeMode=key;buttons.append(b);
  }
  s.append(buttons);
 }
 function draw(moveFocus=false){
  const list=material[mode],r=list[index];
  s.replaceChildren(el('h3',titles[mode]),el('p','記録・採点なしの自己確認','hint'));
  const back=btn('練習メニューに戻る',()=>{menu();focus();});back.dataset.idiomPracticeBack='';s.append(back);
  if(!r){s.append(el('p',list.length+'問の解答例を確認しました。'),btn('同じ練習をもう一度',()=>{index=0;revealed=false;selected='';draw(true);},'learn-action'));if(moveFocus)focus();return;}
  const progress=el('p',(index+1)+' / '+list.length+'問','hint');progress.dataset.idiomPracticeProgress='';s.append(progress);
  const question=el('p',r.prompt,'learn-note');question.dataset.idiomPracticePrompt='';s.append(question);
  if(!revealed){
   if(mode==='compare'){
    s.append(el('p','この二つの語なら、どちらの用法に近いでしょうか。','hint'));
    const g=el('div',undefined,'learn-grid');
    for(const item of r.examples){const b=btn(item.word,()=>{selected=item.word;revealed=true;draw(true);});b.dataset.idiomPracticeChoice=item.word;g.append(b);}s.append(g);
   }else{
    const b=btn('解答例を見る',()=>{revealed=true;draw(true);},'learn-action');b.dataset.idiomPracticeReveal='';s.append(b);
   }
  }else{
   const answer=el('section',undefined,'learn-answer');answer.dataset.idiomPracticeAnswer='';
   if(selected)answer.append(el('p','選んだ語：'+selected));
   answer.append(el('h4','解答例：'+(r.structure?r.structure.left+'／'+r.structure.right:r.intended)));
   for(const item of r.examples){
    const block=el('div',undefined,'diagnostic-row');block.append(el('strong',item.word+'（'+item.readings.join('・')+'）'),el('p',item.meaning),el('p','用例：'+item.example),el('p',item.note,'hint'));
    const a=el('a','参照：漢字ペディア');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';block.append(a);answer.append(block);
   }
   if(r.contrast)answer.append(el('p',r.contrast,'learn-note'));
   if(r.origin){
    const d=el('div',undefined,'diagnostic-row');d.dataset.idiomOriginDetail='';
    d.append(el('h4','故事と意味のつながり'),el('p',r.origin.lesson),el('p','辞書が挙げる典拠：'+r.origin.classic),el('p','辞書の解説に基づく独自要約です。古典原文との直接照合は未実施。','hint'));answer.append(d);
   }
   if(r.structure){
    const d=el('div',undefined,'diagnostic-row');d.dataset.idiomStructureDetail='';
    const grid=el('div',undefined,'learn-grid');
    for(const [part,meaning] of [[r.structure.left,r.structure.leftMeaning],[r.structure.right,r.structure.rightMeaning]]){
     const block=el('div',undefined,'diagnostic-row');block.append(el('strong',part),el('p',meaning));grid.append(block);
    }
    d.append(el('h4','二字ずつの意味'),grid,el('p',r.structure.explanation),el('p','意味を理解するための分け方です。漢検の公式構成分類ではありません。','hint'));answer.append(d);
   }
   answer.append(el('p','想定した解答例です。文脈上の別解や公式の許容解答を否定するものではありません。','hint'));s.append(answer);
   const next=btn(index+1===list.length?'確認を終える':'次の問題',()=>{index++;revealed=false;selected='';draw(true);},'learn-action');next.dataset.idiomPracticeNext='';s.append(next);
  }
  if(moveFocus)focus();
 }
 menu();return s;
}
