# English slips to correct in Moodle -> same translations filed under the corrected text
import json,re
from lib import *
s,p=src();F={}
def fx(n,new): F[n]=new
fx(6091,'An 8 ounce bag of pretzels costs $2.40. What is the unit price?')
for n in (6960,6964,6968,6972): fx(n,s[n][:-1])
for n in (6965,6966,6967,6969,6970,6971,6973,6974,6975): fx(n,s[n][:-1])
for n in (7156,7219,7266,7829,7957): fx(n,re.sub(r'\s*38002-1','',s[n]))
fx(9794,s[9794].replace('Amazons subscribe and save','Amazon’s Subscribe and Save'))
C=json.load(open('texts_main.json'))['courses']
out={'fix':[[n,[c for c in C if c!='1' and s[n] in C[c]],s[n],F[n]] for n in F],'tr':{}}
NEW='pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split();OLD='ar bn es fa fil fr hi id ne sw ur am ja zh'.split()
for L in NEW+OLD:
    g=tr(L) if L in NEW else {n:json.load(open(f'/home/user/ignite-website/src/translate/courses/{L}.json')).get(s[n]) for n in F} if 0 else None
    if g is None:
        c=json.load(open(f'/home/user/ignite-website/src/translate/courses/{L}.json'));g={n:c.get(s[n]) for n in F}
    o={}
    for n in F:
        t=g.get(n)
        if not t: continue
        t=re.sub(r'\s*38002-1','',t)
        if n==6091: a,b=t.split('¦'); t=(a+b) if L in('th','zh','ja') else a.strip()+' '+b.strip()
        o[F[n]]=t
    out['tr'][L]=o
json.dump(out,open('new/enfix.json','w'),ensure_ascii=False)
for x in out['fix']: print(x[0],x[1],x[2][:70],'=>',x[3][:70],'|',x[3][-30:])
print({L:len(o) for L,o in out['tr'].items()}); print(out['tr']['zh'][F[6091]],out['tr']['es'][F[6091]],out['tr']['es'][F[6960]])
