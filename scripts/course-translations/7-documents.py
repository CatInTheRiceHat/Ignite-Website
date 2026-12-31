#!/usr/bin/env python3
"""Translated copies of the Google Docs and slide templates that students fill in. Needs lxml.

  7-documents.py texts WORK          reads WORK/list.json ([{id, kind, cmid, name}], kind "document" or "presentation") and
                                     WORK/orig/<id>.docx or .pptx (Google's own export), and writes WORK/texts.json
  7-documents.py build WORK LANG     writes WORK/built/LANG/<cmid>.docx or .pptx from src/translate/documents/LANG.json

Upload each built file to Google Drive as a Google Doc, share it with anyone who has the link, and put its ID in
moodle/local/ignite/documents.json. rules.txt says how to translate. Here "¦" marks where a sentence passes into or out of
bold or italic words, and "~" beside it means no space at that place.
"""
import json,os,re,sys,zipfile
from lxml import etree
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'; A='http://schemas.openxmlformats.org/drawingml/2006/main'
def parts(z,kind): return ['word/document.xml'] if kind=='document' else sorted((n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml',n)),key=lambda n:int(re.search(r'\d+',n)[0]))
def paragraphs(root,kind): return list(root.iter('{%s}p'%(W if kind=='document' else A)))
def runs(p,kind):
    ns=W if kind=='document' else A; out=[]
    for r in p.iter('{%s}r'%ns):
        ts=r.findall('{%s}t'%ns); br=r.find('{%s}br'%ns) if kind=='document' else None
        if not ts: 
            if br is not None: out.append([r,None,None]) # a line break inside a paragraph
            continue
        rp=r.find('{%s}rPr'%ns); look=etree.tostring(rp) if rp is not None else b''
        par=r.getparent(); link=par.tag.endswith('hyperlink') and id(par) or 0
        out.append([r,''.join(t.text or '' for t in ts),(re.sub(rb' (lang|dirty|err)="[^"]*"',b'',look),link)])
    return out
def groups(p,kind):
    g=[]
    for r,t,look in runs(p,kind):
        if t is None: g.append([[r],None,None]); continue
        if g and g[-1][2]==look and g[-1][1] is not None: g[-1][0].append(r); g[-1][1]+=t
        else: g.append([[r],t,look])
    # Blank pieces belong to the piece before them.
    out=[]
    for x in g:
        if x[1] is not None and not x[1].strip() and out and out[-1][1] is not None: out[-1][0]+=x[0]; out[-1][1]+=x[1]
        else: out.append(x)
    return out
def lines(p,kind):
    # A paragraph with line breaks is several texts.
    cur=[]; out=[cur]
    for x in groups(p,kind):
        if x[1] is None: cur=[]; out.append(cur)
        else: cur.append(x)
    return [l for l in out if any(re.search(r'\w',x[1]) for x in l)]
norm=lambda s:re.sub(r'[\s\u00a0\u000b]+',' ',s).strip()
def text(l): return '¦'.join(norm(x[1]) for x in l if norm(x[1]))

D=sys.argv[2].rstrip('/')+'/'; LANG=sys.argv[3] if len(sys.argv)>3 else ''; RTL=LANG in('ar','fa','ur')
T=json.load(open(os.path.dirname(os.path.abspath(__file__))+f'/../../src/translate/documents/{LANG}.json')) if LANG else {}
LOC={'ar':'ar-SA','bn':'bn-BD','es':'es-US','fa':'fa-IR','fil':'fil-PH','fr':'fr-FR','hi':'hi-IN','id':'id-ID','ja':'ja-JP','ne':'ne-NP','sw':'sw-KE','ur':'ur-PK','zh':'zh-CN','am':'am-ET'}.get(LANG)
w=lambda t:'{%s}%s'%(W,t); a=lambda t:'{%s}%s'%(A,t); SP='{http://www.w3.org/XML/1998/namespace}space'; left=[]
ORDER='rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang'.split()
PORDER='pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi'.split()
def put(parent,el,order):
    old=parent.find(el.tag)
    if old is not None: parent.remove(old)
    n=etree.QName(el).localname; i=0
    for k,c in enumerate(parent):
        cn=etree.QName(c).localname
        if cn in order and order.index(cn)<order.index(n): i=k+1
    parent.insert(i,el)
def setrun(r,t,kind):
    ts=r.findall((w if kind=='document' else a)('t'))
    ts[0].text=t
    if kind=='document': ts[0].set(SP,'preserve')
    for x in ts[1:]: r.remove(x)
def apply(l,kind):
    src=text(l)
    if not re.search('[A-Za-z]{2}',src): return
    tr=T.get(src)
    if tr is None: left.append(src); return
    p=tr.split('¦'); real=[x for x in l if norm(x[1])]
    assert len(p)==len(real),(src,tr)
    # One space at each joint, unless a mark there says otherwise or the translator wrote "~". Chinese and Japanese get none.
    p=[x if LANG in('zh','ja') else x.strip() for x in p]
    for i in range(len(p)-1):
        l1,r1=p[i],p[i+1]; tight=l1.endswith('~') or r1.startswith('~') or LANG in('zh','ja')
        if not tight:
            tight=bool(re.match(r'[.,;:!?)\]}»”’…،؛؟।։፣።፤፥፧%]',r1.strip()) or re.search(r'[(\[{«“‘¿¡/]$',l1) or re.match(r'["\'](?=[\s.,;:!?)]|$)',r1) or re.search(r'(?:^|[\s(])["\']$',l1))
            if LANG=='fr' and re.match(r'[;:!?»]',r1): tight=False
        p[i]=l1.rstrip('~'); p[i+1]=r1.lstrip('~')
        if not tight: p[i]+='\u00a0' if LANG=='fr' and re.match(r'[;:!?»]',p[i+1]) else ' '
    first=re.match(r'\s*',real[0][1])[0]; last=re.search(r'\s*$',real[-1][1])[0]
    for i,(x,t) in enumerate(zip(real,p)):
        setrun(x[0][0],(first if i==0 else '')+t+(last if i==len(p)-1 else ''),kind)
        for r in x[0][1:]: setrun(r,'',kind)
def build(o):
    k=o['kind']; ext='docx' if k=='document' else 'pptx'; z=zipfile.ZipFile(D+f"orig/{o['id']}.{ext}"); out=D+f"built/{LANG}"; os.makedirs(out,exist_ok=True)
    y=zipfile.ZipFile(f"{out}/{o['cmid']}.{ext}",'w',zipfile.ZIP_DEFLATED); mine=set(parts(z,k)); WIDE=0 if k=='document' else int(re.search(r'<p:sldSz[^>]*cx="(\d+)"',z.read('ppt/presentation.xml').decode())[1])
    for n in z.namelist():
        b=z.read(n)
        if n in mine:
            root=etree.fromstring(b)
            for p in paragraphs(root,k):
                for l in lines(p,k): apply(l,k)
                if k=='document':
                    for r in p.iter(w('r')):
                        rp=r.find(w('rPr'))
                        if rp is None: rp=etree.Element(w('rPr')); r.insert(0,rp)
                        e=etree.Element(w('lang')); e.set(w('bidi' if RTL else 'eastAsia' if LANG in('zh','ja') else 'val'),LOC); put(rp,e,ORDER)
                        if RTL and re.search(r'[\u0600-\u06ff]',''.join(t.text or '' for t in r.findall(w('t')))):
                            e=etree.Element(w('rtl')); e.set(w('val'),'1'); put(rp,e,ORDER)
                    if RTL:
                        pp=p.find(w('pPr'))
                        if pp is None: pp=etree.Element(w('pPr')); p.insert(0,pp)
                        e=etree.Element(w('bidi')); e.set(w('val'),'1'); put(pp,e,PORDER)
                elif RTL:
                    pp=p.find(a('pPr'))
                    if pp is None: pp=etree.Element(a('pPr')); p.insert(0,pp)
                    pp.set('rtl','1'); al=pp.get('algn','l'); pp.set('algn',{'l':'r','r':'l'}.get(al,al))
            if RTL and k!='document':
                # A right-to-left slide is the mirror of the English one: its boxes, and the columns of its table.
                PP='{http://schemas.openxmlformats.org/presentationml/2006/main}'
                tree=root.find(f'{PP}cSld/{PP}spTree')
                for shape in tree:
                    xf=shape.find(f'{PP}xfrm') if shape.find(f'{PP}xfrm') is not None else shape.find(f'{PP}spPr/'+a('xfrm'))
                    if xf is not None:
                        # Google writes a made-up width for a table: its columns tell the real one.
                        off,cols=xf.find(a('off')),[int(c.get('w')) for c in shape.iter(a('gridCol'))]
                        off.set('x',str(WIDE-int(off.get('x'))-(sum(cols) or int(xf.find(a('ext')).get('cx')))))
                for tb in root.iter(a('tbl')):
                    g=tb.find(a('tblGrid')); cols=list(g); [g.remove(c) for c in cols]; [g.append(c) for c in reversed(cols)]
                    for tr in tb.findall(a('tr')):
                        cs=tr.findall(a('tc')); at=list(tr).index(cs[0]); [tr.remove(c) for c in cs]; [tr.insert(at+i,c) for i,c in enumerate(reversed(cs))]
            if RTL and k=='document':
                for tp in root.iter(w('tblPr')):
                    e=etree.Element(w('bidiVisual')); e.set(w('val'),'1')
                    if tp.find(e.tag) is None: i=[j for j,c in enumerate(tp) if etree.QName(c).localname in('tblStyle','tblpPr','tblOverlap')]; tp.insert(i[-1]+1 if i else 0,e)
            b=etree.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True)
        y.writestr(z.getinfo(n),b)
    y.close()

if sys.argv[1]=='texts':
    seen=[]; per={}
    for o in json.load(open(D+'list.json')):
        z=zipfile.ZipFile(D+f"orig/{o['id']}."+('docx' if o['kind']=='document' else 'pptx'))
        per[o['cmid']]=[t for n in parts(z,o['kind']) for p in paragraphs(etree.fromstring(z.read(n)),o['kind']) for l in lines(p,o['kind']) for t in [text(l)] if re.search('[A-Za-z]{2}',t)]
        seen+=per[o['cmid']]
    json.dump({'texts':list(dict.fromkeys(seen)),'docs':per},open(D+'texts.json','w'),ensure_ascii=False,indent=0); print(len(set(seen)),'texts')
else:
    files=json.load(open(D+'list.json'))
    for o in files: build(o)
    print(LANG,len(files),'files built; left in English:',len(left),left[:3])
