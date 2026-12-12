# Phase43｜印刷用PDF制作・版面検証
2026-12-12。Phase42の教材原稿を変更せず、A4縦の制作版PDFを生成する。
- 7日版16頁・見本4頁、30日版68頁・見本6頁。計94頁、問題35＋150課題、解答は問題編の後に配置。
- Noto Sans CJK JPを優先、本文12.5pt、解説11.5pt、書き取り18mm角（中心の破線）、文づくり20mm二段、A4余白13mm、フッター日本語。藍色・緑・生成りを補助色、情報を色だけで表さない。
- 元のHTMLから印刷CSSを追加し、フッターのページ種別を日本語化するのみ。教材本文・ID・配当の変更なし。
- 手順: node tools/build-note-mini-pack.mjs → node tools/build-note-intensive-pack.mjs → python tools/render-note-pdfs.py。Pythonの依存 playwright, beautifulsoup4, PyMuPDF、およびChromium/Chrome、poppler-utils、Noto Sans CJK JPを使用。印刷結果はブラウザ・フォントの版に依存するため、各生成時に検証。
- 今回のローカル生成で全94頁のページ数・A4寸法・問題本文と解答の抽出・文字化け・フッターと文字領域・PDFフォント埋込とUnicode・18mm書字欄を確認。代表ページの描画も目視確認。全頁の目視による人的校閲や家庭用プリンタでの実測は別工程。
- 未校閲版には全頁に「校閲前の制作見本・販売不可」と記載。商品台帳のsaleAllowed=false、販売URL・見本URLは未登録。Phase40の本番を変更しない。人的校閲・販売権利・フォント条件・家庭プリンタ・承認を別途確認する。
- Phase44：成人向け紹介動画・投稿原稿。実物の制作版を素材とし、未承認の販売URL・学力向上や合格保証を掲げない。
