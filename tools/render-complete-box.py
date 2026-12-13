# Phase48：6学年の索引・補完編を印刷し、既存の2冊と合冊する。販売処理は行わない。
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
parser.add_argument('--source', type=Path, default=root/'tools/out/note-complete-box-draft')
parser.add_argument('--base6', type=Path, default=root/'tools/out/box-base-school6')
parser.add_argument('--base45', type=Path, default=root/'tools/out/box-base-school45')
parser.add_argument('--base123', type=Path, default=root/'tools/out/box-base-school123')
parser.add_argument('--output', type=Path, default=root/'tools/out/note-complete-box-pdfs')
parser.add_argument('--chrome', default=shutil.which('google-chrome') or shutil.which('chromium'))
args = parser.parse_args()
assert args.chrome, 'Chrome / Chromium is required'
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=True)
data = json.loads((args.source/'box-index.json').read_text(encoding='utf-8'))
assert data['saleAllowed'] is False and data['coverage'] == {'assigned':1026,'existing':545,'supplement':481,'existingTasks':1110,'supplementTasks':962}
labels = {'cover':'表紙','index':'索引','read':'読み','write':'書き取り','answer':'解答'}
report = []
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def norm(s):
    return re.sub(r'\s+','',s)
def fonts(path):
    rows = subprocess.check_output(['pdffonts',str(path)],text=True).splitlines()[2:]
    assert rows and all(row.split()[-5]=='yes' and row.split()[-3]=='yes' for row in rows),(str(path),'font embed / Unicode')
def page_size(p):
    assert abs(p.rect.width-595)<1 and abs(p.rect.height-842)<1
def verify_margin(p,name):
    for b in p.get_text('blocks'):
        if len(b)>6 and b[6]==0:
            assert b[0]>=32 and b[1]>=32 and b[2]<=p.rect.width-32 and b[3]<=p.rect.height-32,(name,p.number+1,b[:4])
def original_files(school):
    if school==6:
        return args.base6/'manabitane_kanji_7days_draft.pdf', args.base6/'manabitane_kanji_30days_draft.pdf'
    base=args.base45 if school>=4 else args.base123
    return base/f'manabitane_kanji_school{school}_mini-7d_draft.pdf',base/f'manabitane_kanji_school{school}_intensive-30d_draft.pdf'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    page=browser.new_page(viewport={'width':695,'height':1018})
    page.route('http://**/*',lambda route:route.abort())
    page.route('https://**/*',lambda route:route.abort())
    for b in data['boxes']:
        school=b['schoolYear']
        src=args.source/f'school{school}-supplement-DRAFT.html'
        original=src.read_text(encoding='utf-8')
        html=re.sub(r'(<span>)(cover|index|read|write|answer) (\d+)(</span></footer>)',lambda m:m[1]+labels[m[2]]+' '+m[3]+m[4],original)
        soup=BeautifulSoup(original,'html.parser')
        sections=soup.select('.sheet')
        assert len(sections)==b['frontPages']+b['supplementPages']
        assert len(soup.select('[data-index-char]'))==b['targetCount']
        for attr in ('data-read-id','data-write-id','data-key-id'):
            actual=[x[attr] for x in soup.select('['+attr+']')]
            assert len(actual)==b['supplementTargets'] and set(actual)=={r['id'] for r in b['rows']}
        page.set_content(html)
        page.emulate_media(media='print')
        page.evaluate('document.fonts.ready')
        layout=page.evaluate("""()=>Array.from(document.querySelectorAll('.sheet')).map(s=>{const r=s.getBoundingClientRect(),foot=s.querySelector('footer').getBoundingClientRect();let bottom=-Infinity,right=-Infinity,left=Infinity;for(const e of s.querySelectorAll('*')){if(e.closest('footer'))continue;const x=e.getBoundingClientRect();bottom=Math.max(bottom,x.bottom);right=Math.max(right,x.right);left=Math.min(left,x.left);}return {page:+s.dataset.page,kind:s.dataset.kind,footerClear:foot.top-bottom,footerWithin:r.bottom-foot.bottom,overflowX:Math.max(right-r.right,r.left-left,0),boxWidth:(s.querySelector('.square')?.getBoundingClientRect().width||0)*25.4/96}})""")
        bad=[x for x in layout if x['footerClear']<-.8 or x['footerWithin']<-.8 or x['overflowX']>1]
        assert not bad,(school,bad)
        supplement=out/f'manabitane_school{school}_index_and_supplement_DRAFT.pdf'
        page.pdf(path=str(supplement),prefer_css_page_size=True,print_background=True,display_header_footer=False)
        fonts(supplement)
        with fitz.open(supplement) as doc:
            assert len(doc)==len(sections),(school,len(doc),len(sections))
            for i,(pdfp,sec) in enumerate(zip(doc,sections)):
                page_size(pdfp)
                txt=pdfp.get_text()
                assert '\ufffd' not in txt and '校閲前' in txt,(school,i+1)
                verify_margin(pdfp,supplement.name)
                if sec['data-kind']=='index':
                    for c in sec.select('[data-index-char]'):
                        assert c['data-index-char'] in txt,(school,i+1,c['data-index-char'])
                if sec['data-kind']=='read':
                    for x in sec.select('[data-read-id] p'):
                        assert norm(x.get_text()) in norm(txt),(school,i+1,x.get_text())
                if sec['data-kind']=='write':
                    for x in sec.select('[data-write-id] p'):
                        assert norm(x.get_text()) in norm(txt),(school,i+1,x.get_text())
                if sec['data-kind']=='answer':
                    for x in sec.select('[data-key-id] strong'):
                        assert norm(x.get_text()) in norm(txt),(school,i+1,x.get_text())
            box=out/f'manabitane_school{school}_complete_box_DRAFT.pdf'
            mini,intensive=original_files(school)
            with fitz.open(mini) as m,fitz.open(intensive) as q,fitz.open() as merged:
                assert len(m)==16 and len(q)==68
                for old in (m,q):
                    for old_page in old:
                        page_size(old_page)
                        assert '校閲前' in old_page.get_text()
                front=b['frontPages']
                merged.insert_pdf(doc,from_page=0,to_page=front-1)
                merged.insert_pdf(m)
                merged.insert_pdf(q)
                if b['supplementPages']:
                    merged.insert_pdf(doc,from_page=front,to_page=len(doc)-1)
                toc=[[1,'表紙・全字索引',1],[2,'学年配当漢字の索引',2],[1,'7日間ミニパック',front+1],[1,'30日間集中学習パック',front+17]]
                if b['supplementPages']:
                    offset=front+84
                    groups=len(b['groups'])
                    toc.extend([[1,'補完編：読み',offset+1],[1,'補完編：書き取り',offset+groups+1],[1,'補完編：解答',offset+groups*2+1]])
                merged.set_toc(toc)
                merged.set_metadata({'title':f'まなびたね 教育漢字コンプリートBOX 小学{school}年生（校閲前）','author':'まなびたね','subject':'独自家庭学習教材・販売不可'})
                assert len(merged)==b['boxPages']
                merged.save(box,garbage=4,deflate=True)
        with fitz.open(box) as result,fitz.open(mini) as m,fitz.open(intensive) as q:
            assert len(result)==b['boxPages']
            assert result.get_toc()==toc
            # 合冊後も既存ワークの各ページの内容を変えない。
            for start,old in [(b['frontPages'],m),(b['frontPages']+16,q)]:
                for i,old_page in enumerate(old):
                    assert result[start+i].get_text()==old_page.get_text(),(school,start+i)
            assert all('校閲前' in x.get_text() for x in result)
        fonts(box)
        sample=out/f'manabitane_school{school}_complete_box_sample_DRAFT.pdf'
        with fitz.open(box) as source,fitz.open() as preview:
            # 表紙、索引1枚、既存7日編の初日問題/解答。補完がある学年は最初の読み/書き/解答も追加。
            picks=[0,1,b['frontPages']+2,b['frontPages']+9]
            if b['supplementPages']:
                offset=b['frontPages']+84
                picks += [offset,offset+len(b['groups']),offset+2*len(b['groups'])]
            for n in picks:
                preview.insert_pdf(source,from_page=n,to_page=n)
            preview.set_metadata({'title':f'教育漢字コンプリートBOX 小学{school}年生 見本案（販売不可）'})
            preview.save(sample,garbage=4,deflate=True)
        fonts(sample)
        minbox=round(min((x['boxWidth'] for x in layout if x['boxWidth']),default=0),2)
        if b['supplementTargets']:
            assert minbox>=(21.9 if school<=2 else 17.9)
        record={'schoolYear':school,'targetCount':b['targetCount'],'existingTargets':b['existingTargets'],'supplementTargets':b['supplementTargets'],'tasks':b['existingTasks']+b['supplementTasks'],'boxPages':b['boxPages'],'frontPages':b['frontPages'],'supplementPages':b['supplementPages'],'samplePages':len(picks),'writingBoxMm':minbox,'minFooterGapMm':round(min(x['footerClear'] for x in layout)*25.4/96,2),'boxFile':box.name,'boxSha256':digest(box),'sampleFile':sample.name,'sampleSha256':digest(sample),'indexAndSupplementFile':supplement.name,'indexAndSupplementSha256':digest(supplement),'sourceMiniSha256':digest(mini),'sourceIntensiveSha256':digest(intensive),'fontsEmbeddedAndUnicode':True,'saleAllowed':False}
        report.append(record)
        print('BOX PDF PASS '+json.dumps(record,ensure_ascii=False),flush=True)
    browser.close()
assert len(report)==6 and sum(r['targetCount'] for r in report)==1026 and sum(r['supplementTargets'] for r in report)==481
(out/'box-pdf-qa-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
shutil.copyfile(args.source/'box-index.json',out/'box-index.json')
print(f'PHASE48 COMPLETE BOX PASS: 6 workbooks, {sum(r["boxPages"] for r in report)} full A4 pages, {sum(r["tasks"] for r in report)} tasks; all 1026 targets indexed; NOT FOR SALE')
