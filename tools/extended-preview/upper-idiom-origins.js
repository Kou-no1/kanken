// 辞書で確認した故事の独自要約と語の構成の説明。古典原文・公式の分類は未照合。
export const IDIOM_STORIES=Object.freeze([
 {"grade":"pre1","word":"四面楚歌","classic":"『史記』","story":"項羽の軍が漢軍に包囲され、敵の陣から楚の国の歌が響いた。故国まで敵に従ったのかと項羽が嘆いたという話。","lesson":"周りに頼れる味方がいない状況を表す。","url":"https://www.kanjipedia.jp/kotoba/0002720100","checked":"2026-12-12","primaryTextVerified":false},
 {"grade":"pre1","word":"孟母三遷","classic":"『列女伝』","story":"孟子の母は、幼い子が周囲から受ける影響を考え、墓地や市場のそばから、学ぶ場の近くへと住まいを変えたという話。","lesson":"教育を考えて環境を選ぶ大切さを表す。","url":"https://www.kanjipedia.jp/kotoba/0006725900","checked":"2026-12-12","primaryTextVerified":false},
 {"grade":"pre1","word":"羊頭狗肉","classic":"『無門関』","story":"羊の頭を店先に掲げて客を引きつけながら、実際には犬の肉を売るというたとえ。","lesson":"外からの印象と実際の内容の違いを表す。","url":"https://www.kanjipedia.jp/kotoba/0006932900","checked":"2026-12-12","primaryTextVerified":false},
 {"grade":"pre1","word":"捲土重来","classic":"杜牧の詩","story":"戦いに敗れた者が、土煙を巻き起こすほどの勢いで戻って来る姿にたとえた表現。","lesson":"失敗したあと力をつけて巻き返すことを表す。","url":"https://www.kanjipedia.jp/kotoba/0001927000","checked":"2026-12-12","primaryTextVerified":false},
 {"grade":"pre1","word":"臥薪嘗胆","classic":"『十八史略』ほか","story":"呉と越の争いを背景に、薪の上で寝ることと、苦い胆をなめることを結び付けた故事。悔しさを忘れず機会を待ったとされる。薪の上に寝た人物については異説もある。","lesson":"苦労を耐えながら目的を果たす機会を待つことを表す。","url":"https://www.kanjipedia.jp/kotoba/0000740700","checked":"2026-12-12","primaryTextVerified":false},
 {"grade":"one","word":"画竜点睛","classic":"『歴代名画記』","story":"画家が寺に描いた竜に瞳を入れずにいたところ、人々に求められて描き足すと竜が空へ飛び去ったという伝説。","lesson":"物事の完成を決める大切な仕上げを表す。","url":"https://www.kanjipedia.jp/kotoba/0000739900","checked":"2026-12-12","primaryTextVerified":false},
 {"grade":"one","word":"韋編三絶","classic":"『史記』","story":"孔子が『易経』を何度も読み返し、書物を束ねる革ひもが繰り返し切れたという話。","lesson":"読み返して学問に励むことを表す。","url":"https://www.kanjipedia.jp/kotoba/0000144700","checked":"2026-12-12","primaryTextVerified":false}
].map(Object.freeze));
export const IDIOM_STRUCTURES=Object.freeze([
 {"grade":"pre1","word":"捲土重来","left":"捲土","leftMeaning":"土ぼこりを巻き上げる","right":"重来","rightMeaning":"再び来る","explanation":"二つの動作をつなぎ、勢いを盛り返して戻るイメージを作る。","url":"https://www.kanjipedia.jp/kotoba/0001927000","checked":"2026-12-12","officialStructureVerified":false},
 {"grade":"pre1","word":"臥薪嘗胆","left":"臥薪","leftMeaning":"薪の上に寝る","right":"嘗胆","rightMeaning":"胆をなめる","explanation":"苦労や悔しさを忘れない二つの故事を結び付けた語。","url":"https://www.kanjipedia.jp/kotoba/0000740700","checked":"2026-12-12","officialStructureVerified":false},
 {"grade":"pre1","word":"羊頭狗肉","left":"羊頭","leftMeaning":"羊の頭","right":"狗肉","rightMeaning":"犬の肉","explanation":"看板と実際に売る品を対比して、見せかけと中身の違いを表す。","url":"https://www.kanjipedia.jp/kotoba/0006932900","checked":"2026-12-12","officialStructureVerified":false},
 {"grade":"one","word":"画竜点睛","left":"画竜","leftMeaning":"竜を描く","right":"点睛","rightMeaning":"瞳を描き入れる","explanation":"全体を作る動作と最後の重要な仕上げを結び付ける。","url":"https://www.kanjipedia.jp/kotoba/0000739900","checked":"2026-12-12","officialStructureVerified":false},
 {"grade":"one","word":"勇往邁進","left":"勇往","leftMeaning":"勇ましく前へ進む","right":"邁進","rightMeaning":"力強く突き進む","explanation":"近い意味を重ねて前進する勢いを強める。","url":"https://www.kanjipedia.jp/kotoba/0006857300","checked":"2026-12-12","officialStructureVerified":false},
 {"grade":"one","word":"疲労困憊","left":"疲労","leftMeaning":"疲れること","right":"困憊","rightMeaning":"苦しみ、疲れ果てること","explanation":"近い意味を重ね、疲れの程度を強調する。","url":"https://www.kanjipedia.jp/kotoba/0005824300","checked":"2026-12-12","officialStructureVerified":false}
].map(Object.freeze));
const text=v=>typeof v==='string'&&v.trim().length>0;
export function buildIdiomOrigins(byWord,grade){
 if(!(byWord instanceof Map)||!['pre1','one'].includes(grade))throw Error('故事・構成の条件不正');
 const find=r=>{const q=byWord.get(r.word);if(!q||q.grade!==grade||q.url!==r.url||r.checked!=='2026-12-12')throw Error('故事・構成の参照不一致 '+r.word);return q;};
 const story=IDIOM_STORIES.filter(r=>r.grade===grade).map(r=>{
  const q=find(r);
  if(r.primaryTextVerified!==false||![r.classic,r.story,r.lesson].every(text)||r.story.includes(r.word))throw Error('故事資料不正 '+r.word);
  return {mode:'story',prompt:r.story,examples:[q],intended:q.word,origin:r};
 });
 const structure=IDIOM_STRUCTURES.filter(r=>r.grade===grade).map(r=>{
  const q=find(r);
  if(r.officialStructureVerified!==false||Array.from(r.left).length!==2||Array.from(r.right).length!==2||r.left+r.right!==r.word||![r.leftMeaning,r.rightMeaning,r.explanation].every(text))throw Error('構成資料不正 '+r.word);
  return {mode:'structure',prompt:'「'+q.word+'」の前半・後半には、それぞれどんな意味があるでしょうか。',examples:[q],intended:q.word,structure:r};
 });
 return {story,structure};
}
