# Phase43：既存HTMLから販売不可のPDFを作り、ページ・文字・版面を検証する。
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import argparse
import hashlib
import json
import fitz
import re
import shutil
import subprocess

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--source', type=Path, default=root/'tools/out')
parser.add_argument('--output', type=Path, default=root/'tools/out/note-pdfs-draft')
parser.add_argument('--chrome', default=shutil.which('google-chrome') or shutil.which('chromium'))
group = parser.add_mutually_exclusive_group()
group.add_argument('--school-packs', action='store_true')
group.add_argument('--lower-grade-packs', action='store_true')
group.add_argument('--middle-school-packs', action='store_true')
args = parser.parse_args()
if not args.chrome:
    raise RuntimeError('Chrome / Chromium が必要です')
css = (root/'tools/note-print.css').read_text(encoding='utf-8')
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=True)
files = [
    ('note-mini-pack-draft/mini-pack-full-DRAFT.html','manabitane_kanji_7days_draft.pdf',16),
    ('note-mini-pack-draft/mini-pack-sample-DRAFT.html','manabitane_kanji_7days_sample_draft.pdf',4),
    ('note-intensive-pack-draft/intensive-pack-full-DRAFT.html','manabitane_kanji_30days_draft.pdf',68),
    ('note-intensive-pack-draft/intensive-pack-sample-DRAFT.html','manabitane_kanji_30days_sample_draft.pdf',6),
]
if args.school_packs or args.lower_grade_packs:
    files = []
    folder = 'note-lower-grade-packs-draft' if args.lower_grade_packs else 'note-school-packs-draft'
    for grade in ((8,9,10) if args.lower_grade_packs else (6,7)):
        for kind,full_pages,sample_pages in (('mini-7d',16,4),('intensive-30d',68,6)):
            product=f'kanken-g{grade}-{kind}-01'
            prefix=f'manabitane_kanji_school{11-grade}_{kind}'
            files.extend([(f'{folder}/{product}/full-DRAFT.html',f'{prefix}_draft.pdf',full_pages),(f'{folder}/{product}/sample-DRAFT.html',f'{prefix}_sample_draft.pdf',sample_pages)])
if args.middle_school_packs:
    files = []
    for grade in (4,3):
        product=f'kanken-g{grade}-middle-30d-01'
        prefix=f'manabitane_kanji_grade{grade}_middle_30days'
        files.extend([(f'note-middle-school-draft/{product}/full-DRAFT.html',f'{prefix}_draft.pdf',68),(f'note-middle-school-draft/{product}/sample-DRAFT.html',f'{prefix}_sample_draft.pdf',6)])
labels={'cover':'表紙','guide':'使い方','tracker':'学習チェック','problem':'問題','answer':'解答','reflection':'振り返り'}
report=[]
def norm(s):
    return re.sub(r'\s+','',s)
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    page=browser.new_page(viewport={'width':695,'height':1018})
    page.route('http://**/*',lambda route:route.abort())
    page.route('https://**/*',lambda route:route.abort())
    for name,dest,expected in files:
        src=args.source/name
        original=src.read_text(encoding='utf-8')
        assert original.count('</style>')==1 and '校閲前の制作見本・販売不可' in original
        local_css=css
        # 小1・2は書字欄を22mmにし、指示文をかな中心にしたページを少し大きな字で組む。
        low_grade=args.lower_grade_packs and ('school1_' in dest or 'school2_' in dest)
        if low_grade:
            local_css += '\n[data-page-kind=problem] .response.square{width:22mm;height:22mm}[data-page-kind=problem] .task p{font-size:13pt;line-height:1.4}[data-page-kind=problem] .task{gap:1.15mm;padding:1.7mm 0 1mm}[data-page-kind=problem] .response.long{height:20mm}[data-page-kind=problem] .task-title{font-size:10.5pt}[data-page-kind=problem] .checks{font-size:9pt}\n'
        # 中学生版は複数マスを残したまま、長い分野別設問に十分な余白を取る。
        if args.middle_school_packs:
            local_css += '\n[data-page-kind=problem] .task{padding:1.6mm 0 1mm;gap:1.3mm}[data-page-kind=problem] .task p{font-size:12pt;line-height:1.4}[data-page-kind=problem] .response.long{height:20mm}[data-page-kind=problem] .task-title{font-size:10.5pt}[data-page-kind=problem] .checks{font-size:9pt}\n'
        html=original.replace('</style>','\n'+local_css+'\n</style>')
        html=re.sub(r'(<span>)(cover|guide|tracker|problem|answer|reflection) (\d+)(</span></footer>)',lambda m:m[1]+labels[m[2]]+' '+m[3]+m[4],html)
        soup=BeautifulSoup(original,'html.parser')
        sections=soup.select('.sheet')
        assert len(sections)==expected
        page.set_content(html)
        page.emulate_media(media='print')
        page.evaluate('document.fonts.ready')
        layout=page.evaluate("""()=>Array.from(document.querySelectorAll('.sheet')).map(s=>{const r=s.getBoundingClientRect(),foot=s.querySelector('footer').getBoundingClientRect();let bottom=-Infinity,right=-Infinity,left=Infinity;for(const e of s.querySelectorAll('*')){if(e.closest('footer'))continue;const x=e.getBoundingClientRect();bottom=Math.max(bottom,x.bottom);right=Math.max(right,x.right);left=Math.min(left,x.left);}return {page:+s.dataset.page,kind:s.dataset.pageKind,height:r.height,footerClear:foot.top-bottom,footerWithin:r.bottom-foot.bottom,overflowX:Math.max(right-r.right,r.left-left,0),boxWidth:(s.querySelector('.response.square')?.getBoundingClientRect().width||0)*25.4/96}})""")
        if args.middle_school_packs:
            counts=page.evaluate("""()=>Array.from(document.querySelectorAll('[data-write-length]')).map(r=>({n:+r.dataset.writeLength,boxes:Array.from(r.querySelectorAll('.square')).map(s=>{const b=s.getBoundingClientRect();return [b.width*25.4/96,b.height*25.4/96];})}))""")
            assert counts and all(x['n']==len(x['boxes']) and all(w>=17.9 and h>=17.9 for w,h in x['boxes']) for x in counts),(name,counts)
        bad=[x for x in layout if x['footerClear']<-.8 or x['footerWithin']<-.8 or x['overflowX']>1]
        assert not bad,(name,bad)
        pdf=out/dest
        page.pdf(path=str(pdf),prefer_css_page_size=True,print_background=True,display_header_footer=False)
        with fitz.open(pdf) as doc:
            assert len(doc)==expected,(dest,len(doc),expected)
            for i,(pdfp,sec) in enumerate(zip(doc,sections)):
                assert abs(pdfp.rect.width-595)<1 and abs(pdfp.rect.height-842)<1
                text=pdfp.get_text()
                assert '\ufffd' not in text and '校閲前' in text,(dest,i+1)
                if sec.select_one('.task'):
                    assert len(sec.select('.task'))==5 and not sec.select('.key')
                    for q in sec.select('.task p'):
                        assert norm(q.get_text()) in norm(text),(dest,i+1,q.get_text(),text)
                if sec.select_one('.key'):
                    assert not sec.select('.task')
                    for q in sec.select('.key h3 span'):
                        assert norm(q.get_text()) in norm(text),(dest,i+1,q.get_text(),text)
                for block in pdfp.get_text('blocks'):
                    if len(block)>6 and block[6]==0:
                        assert block[0]>=32 and block[1]>=32 and block[2]<=pdfp.rect.width-32 and block[3]<=pdfp.rect.height-32,(dest,i+1,block[:4])
        font_rows=subprocess.check_output(['pdffonts',str(pdf)],text=True).splitlines()[2:]
        assert font_rows and all(row.split()[-5]=='yes' and row.split()[-3]=='yes' for row in font_rows),(dest,'font embed / unicode')
        record={'file':dest,'pages':expected,'problemPages':len(soup.select('[data-page-kind=problem]')),'answerPages':len(soup.select('[data-page-kind=answer]')),'minFooterGapMm':round(min(x['footerClear'] for x in layout)*25.4/96,2),'writingBoxMm':round(min((x['boxWidth'] for x in layout if x['boxWidth']),default=0),2),'allFontsEmbeddedAndUnicode':True,'htmlSha256':digest(src),'pdfSha256':digest(pdf),'saleAllowed':False}
        assert record['writingBoxMm']>=(21.9 if low_grade else 17.9)
        report.append(record)
        print('NOTE PDF PASS '+json.dumps(record,ensure_ascii=False),flush=True)
    browser.close()
(out/'pdf-qa-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
assert sum(r['pages'] for r in report)==(148 if args.middle_school_packs else 282 if args.lower_grade_packs else 188 if args.school_packs else 94)
print(f'NOTE PDF PASS: {len(report)} files / {sum(r["pages"] for r in report)} A4 pages; text, bounds, answers separated, embedded fonts; NOT FOR SALE')
