import glob,re,json,os
from lxml import html as H
from lib import *
P=json.load(open(W+'pack.json'))
sq=lambda s:re.sub(r'[\s\u00a0\u000b¦~⏎\u200b]+','',s)
D={}
for k,v in P['seen'].items(): D.setdefault(sq(k),v)
miss={};tot=0
for f in sorted(glob.glob(W+'orig/*')):
    if f.endswith('.txt'): continue
    t=H.parse(f,H.HTMLParser(encoding='utf-8')).getroot()
    for e in t.xpath('//script|//style'): e.drop_tree()
    ps=[e for e in t.iter('p','h1','h2','h3','h4','h5','h6','li','title') if not e.xpath('.//p|.//li')]
    for e in ps:
        for b in e.xpath('.//br'): b.tail='\n'+(b.tail or '')
        s=e.text_content()
        if not re.search('[A-Za-z]{2}',s): continue
        tot+=1
        if sq(s) in D: continue
        if all(sq(x) in D or not re.search('[A-Za-z]{2}',x) for x in s.split('\n')): continue
        miss.setdefault(os.path.basename(f)[:12]+f[-4:],[]).append(s)
print(tot,sum(map(len,miss.values())))
for f in miss: print(f,len(miss[f]),[x[:90] for x in miss[f][:4]])
print('-----')
for f in miss:
    for x in dict.fromkeys(miss[f]):
        if not re.search(r'^\d+ of \d+$|- Google (Slides|Docs)$',x.strip()): print(f[:8],repr(x[:230]))
print('=====')
allk='\x01'.join(D)
for f in miss:
    for x in dict.fromkeys(miss[f]):
        y=re.sub(r'^(•|\d\.)\s+','',x.strip())
        if re.search(r'^\d+ of \d+$|- Google (Slides|Docs)$|^http',y) or sq(y) in D: continue
        print(f[:8],'PART' if sq(y) in allk else 'NONE',x[:100])
