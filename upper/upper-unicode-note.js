// Unicodeの符号位置の対応だけを記録する。漢検の字体・別解の許容判定には使わない。
export const UPPER_UNICODE_EVIDENCE=Object.freeze({
 grade:'one',word:'屮',codepoint:'U+FA3C',normalized:'屮',normalizedCodepoint:'U+5C6E',
 source:'https://www.unicode.org/L2/L2007/07071-verify-ucd.html',checked:'2026-12-12',
 acceptedForms:'unverified',officialScope:'unverified'
});
export function upperUnicodeEvidence(q,grade){
 const e=UPPER_UNICODE_EVIDENCE;
 if(grade!==e.grade||q?.word!==e.word||q.sourceEvidence!=='kanjidic2'||!['dict-on','dict-kun','dict-strokes','dict-radical'].includes(q.field)||!q.id.startsWith('extended-one-dict-CE-004634-'))return null;
 if(q.word.normalize('NFKC')!==e.normalized)throw Error('Unicode対応の不一致');
 return e;
}
export function upperUnicodeNote(q,grade){
 const e=upperUnicodeEvidence(q,grade);if(!e)return null;
 const p=document.createElement('p');p.className='learn-note';p.dataset.unicodeNote='';
 p.append(document.createTextNode('収録字 '+e.word+'（'+e.codepoint+'）は、Unicode上では '+e.normalized+'（'+e.normalizedCodepoint+'）に対応します。文字コード上の対応であり、漢検の許容字体や別解を保証するものではありません。 '));
 const a=document.createElement('a');a.href=e.source;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Unicode資料';p.append(a);return p;
}
