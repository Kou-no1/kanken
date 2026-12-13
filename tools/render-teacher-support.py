# Phase50：授業サポート教材のA4 PDFを生成し、ページ・文字・余白・記入欄を検証する。
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import argparse, hashlib, json, re, shutil, subprocess
import fitz

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser()
parser.add_argument('--source',type=Path,default=root/'tools/out/teacher-support-draft')
parser.add_argument('--output',type=Path,default=root/'tools/out/teacher-support-pdfs')
parser.add_argument('--chrome',default=shutil.which('google-chrome') or shutil.which('chromium'))
args=parser.parse_args()
assert args.chrome
out=args.output.resolve()
out.mkdir(parents=True,exist_ok=True)
index=json.loads((args.source/'teacher-support-page-index.json').read_text(encoding='utf-8'))
assert index['saleAllowed'] is False and index['targetCount']==18 and index['taskCount']==42
def norm(s):return re.sub(r'\s+','',s)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
report=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    page=browser.new_page(viewport={'width':695,'height':1018})
    page.route('http://**/*',lambda route:route.abort())
    page.route('https://**/*',lambda route:route.abort())
    for kind,expected in [('full',40),('sample',7)]:
        src=args.source/f'teacher-support-{kind}-DRAFT.html'
        html=src.read_text(encoding='utf-8')
        soup=BeautifulSoup(html,'html.parser')
        sections=soup.select('.sheet')
        assert len(sections)==expected
        assert [s['data-sheet-id'] for s in sections]==[s['id'] for s in index[kind]]
        page.set_content(html)
        page.emulate_media(media='print')
        page.evaluate('document.fonts.ready')
        metrics=page.evaluate("""()=>Array.from(document.querySelectorAll('.sheet')).map(s=>{const r=s.getBoundingClientRect(),foot=s.querySelector('footer').getBoundingClientRect();let bottom=-Infinity,left=Infinity,right=-Infinity;for(const el of s.querySelectorAll('*')){if(el.closest('footer'))continue;const x=el.getBoundingClientRect();bottom=Math.max(bottom,x.bottom);left=Math.min(left,x.left);right=Math.max(right,x.right);}return{id:s.dataset.sheetId,kind:s.dataset.kind,footerGapMm:(foot.top-bottom)*25.4/96,footerWithin:r.bottom-foot.bottom,overflowX:Math.max(r.left-left,right-r.right,0),cells:Array.from(s.querySelectorAll('.square')).map(e=>{const r=e.getBoundingClientRect();return[r.width*25.4/96,r.height*25.4/96]})}})""")
        bad=[x for x in metrics if x['footerGapMm']<-.15 or x['footerWithin']<-.8 or x['overflowX']>1]
        assert not bad,(kind,bad)
        for s,m in zip(sections,metrics):
            k=s['data-kind']
            if k in ('standard','recall'):
                school=int(s['data-sheet-id'].split('-')[1][1:])
                assert len(m['cells'])==1
                assert all(abs(v-(24 if school<=2 else 18))<.1 for v in m['cells'][0])
                assert not s.select('.model,[data-answer-id]')
                assert len(s.select('[data-task-id]'))==(4 if k=='standard' else 3)
            elif k=='support':
                assert len(m['cells'])==3 and all(abs(v-30)<.1 for cell in m['cells'] for v in cell)
                assert len(s.select('.model'))==1 and not s.select('[data-task-id],[data-answer-id]')
            elif k=='answer':
                assert len(s.select('[data-answer-id]'))==7 and not s.select('[data-task-id]')
        dest=out/f'manabitane_teacher_support_{kind}_DRAFT.pdf'
        page.pdf(path=str(dest),prefer_css_page_size=True,print_background=True,display_header_footer=False)
        with fitz.open(dest) as doc:
            assert len(doc)==expected,(kind,len(doc),expected)
            for n,(pdfp,s) in enumerate(zip(doc,sections)):
                assert abs(pdfp.rect.width-595)<1 and abs(pdfp.rect.height-842)<1
                text=pdfp.get_text()
                assert '\ufffd' not in text and '校閲前' in text and s['data-sheet-id'] in text,(kind,n)
                for el in s.select('[data-task-id] p,[data-answer-id] strong'):
                    assert norm(el.get_text()) in norm(text),(kind,n,el.get_text())
                for b in pdfp.get_text('blocks'):
                    if len(b)>6 and b[6]==0:
                        assert b[0]>=32 and b[1]>=32 and b[2]<=pdfp.rect.width-32 and b[3]<=pdfp.rect.height-32,(kind,n,b[:4])
            # 目次から授業単元または共通シートに移動できるようにする。
            toc=[]
            for row in index[kind]:
                level=1 if row['kind'] in ('cover','guide','template','plan') else 2
                toc.append([level,row['title'],row['page']])
            doc.set_toc(toc)
            doc.set_metadata({'title':'まなびたね 漢字のつまずき 授業・個別支援サポートBOX（校閲前）','author':'まなびたね','subject':'独自参考教材・販売不可'})
            tmp=dest.with_suffix('.tmp.pdf')
            doc.save(tmp,garbage=4,deflate=True)
        tmp.replace(dest)
        with fitz.open(dest) as final:
            assert final.get_toc()==toc and len(final)==expected
        fonts=subprocess.check_output(['pdffonts',str(dest)],text=True).splitlines()[2:]
        assert fonts and all(row.split()[-5]=='yes' and row.split()[-3]=='yes' for row in fonts),(kind,'font embed/Unicode')
        record={'file':dest.name,'pages':expected,'units':len([s for s in sections if s['data-kind']=='plan']),'independentTasks':len(soup.select('[data-task-id]')),'answerIds':len(soup.select('[data-answer-id]')),'commonPages':len([s for s in sections if s['data-sheet-id'].startswith('T50-COM')]),'minFooterGapMm':round(min(x['footerGapMm'] for x in metrics),2),'fontsEmbeddedAndUnicode':True,'writingGridsVerified':True,'pdfSha256':sha(dest),'saleAllowed':False}
        report.append(record)
        print('TEACHER PDF PASS '+json.dumps(record,ensure_ascii=False),flush=True)
    browser.close()
assert report[0]['independentTasks']==42 and report[0]['answerIds']==42
(out/'teacher-support-pdf-qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
shutil.copyfile(args.source/'teacher-support-page-index.json',out/'teacher-support-page-index.json')
print('PHASE50 PDF PASS: 40 full + 7 sample A4 pages; six grade units; separate guided / independent / answer sheets; NOT FOR SALE')
