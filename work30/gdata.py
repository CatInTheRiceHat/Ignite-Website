# English text (pieces joined by ¦) -> translation in all 30 languages, for every worksheet and deck. Tab T30 of the Translation List.
import json,re,html,os,glob
from lib import *
P=json.load(open('pack.json'));seen=P['seen'];NEW='pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split();OLD='ar bn es fa fil fr hi id ne sw ur am ja zh'.split()
R='/home/user/ignite-website/src/translate/'
need=list(dict.fromkeys(list(P['docs'].values())+[v[0] for v in P['SL'].values() if v[3]<=4621]))
need=[t for t in need if t in seen and re.search('[A-Za-z]{2}',t)]
nos=[v[0] for v in P['SL'].values() if v[3]<=4621 and v[0] not in seen and re.search('[A-Za-z]{2}',v[0])]
sq=lambda s:re.sub(r'[\s¦~⏎]+','',s)
S={sq(t) for t in need}; print('need',len(need),'sheet texts covered by another split',sum(sq(x) in S for x in nos),'not',[x for x in nos if sq(x) not in S and not x.startswith('http')][:10])
V={};hole={}
nk=lambda s:re.sub(r"[’‘]","'",re.sub(r'[“”]','"',s))
T=json.load(open('text.json'))
for L in NEW: V[L]=tr(L)
for L in OLD:
    g=tr(L);o={}
    src_={}
    for f in (f'{R}{L}.json',f'{R}courses/{L}.json',f'{R}documents/{L}.json'):
        if os.path.exists(f): src_.update(json.load(open(f)))
    back={v:k for k,v in P['docs'].items()}
    od={r[1]:r[3] for r in json.load(open('upd_docs.json')).get(L,[])}
    for t in need:
        n=seen[t]
        x=g.get(n) or od.get(t) or src_.get(t) or src_.get(back.get(t,''))
        if x: o[n]=x
        else: hole.setdefault(L,[]).append(t)
    V[L]=o
print({L:len(hole.get(L,[])) for L in OLD}); print(hole.get('es',[])[:12])
ALL=OLD+NEW; rows=[['en']+ALL]
from lxml import html as H
blob=''
for f in glob.glob('orig/*.html'):
    r_=H.parse(f,H.HTMLParser(encoding='utf-8')).getroot()
    for e in r_.xpath('//script|//style'): e.drop_tree()
    blob+=re.sub(r'[\s\u200b]+','',r_.text_content())
titles={v[0] for v in P['SL'].values() if v[3]<=4621 and ('Slideshow' in v[0] or 'Template' in v[0] or 'Stock Market' in v[0])}
deck=[t in titles or all(re.sub(r'[\s~]+','',x) in blob for y in t.split('¦') for x in y.split('⏎')) for t in need]; print('used in decks',sum(deck))
for t,k in zip(need,deck): rows.append([t]+[V[L].get(seen[t],'') if k or L in NEW else '' for L in ALL])
bad=[(t,L) for r in rows[1:] for t in [r[0]] for L,x in zip(ALL,r[1:]) if x and x.count('¦')!=t.count('¦')]
print('piece mismatch',len(bad),bad[:3])
s=P['docs'];extra='3. I suggested a better style with a reason, and I included a cool-down strategy for Maya (not needed if I used the Extra support).'
b=[r for r in rows if r[0].startswith('3. I suggested a better style with a reason')][0]; rows.append([extra]+b[1:])
assert not any('\t' in x or '\n' in x for r in rows for x in r)

for p,(a,b) in enumerate([(1,9),(9,15),(15,19),(19,23),(23,27),(27,31)],1):
    cols=([0] if p==1 else [])+list(range(a,b)); d='\n'.join('\t'.join(r[c] for c in cols) for r in rows)+'\n'; open(f'new/T30-{p}.tsv','w').write(d); print(p,[rows[0][c] for c in cols],len(d),len(d.encode()))
json.dump(rows,open('new/T30.json','w'),ensure_ascii=False)
