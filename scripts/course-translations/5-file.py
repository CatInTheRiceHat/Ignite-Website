# Step 5. python3 5-file.py <course> ... (every finished course): files the finished parts in the repo: src/translate/courses/texts.json (texts of each course) and <language>.json (English -> translation).
import json,glob,os,sys
D=''; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/translate/courses/')
def tsv(f): return {int(n):t for n,_,t in (l.rstrip('\n').partition('\t') for l in open(f,encoding='utf-8')) if n.isdigit()}
src={}
for f in glob.glob(D+'tr/*.src.tsv'): src.update(tsv(f))
num={t:n for n,t in src.items()}
ids=[int(a) for a in sys.argv[1:]]
texts={}; used={}
for c in ids:
    rows=json.load(open(f'{D}strings/{c}.json')); texts[c]=[r['text'] for r in rows]
    # A sentence with an automatic link in it looks different to a student who cannot open that activity yet.
    for r in rows:
        if r.get('plain'): used[r['plain']]=r['text']
        # Home and the course list show every course's name and description.
        if r['area']=='coursesummary' or r['area'].endswith('name') and 'chapter' not in r['area'] and 'page' not in r['area'].split('/')[-1]: texts.setdefault(1,[]).append(r['text'])
SHORT={31:('Intro to investing','Introduction to the Stock Market and Investing'),22:('Productivity & Time Management','Productivity, Time Management & Organization')}
for c,(a,_) in SHORT.items():
    if c in texts: texts[c].append(a)
# The words on the course cards: the choices of the course settings Audience and Topic, and the line with the developer's name.
CARDS=['For everyone','Technology & Design','Science','Money & Business','Civics & Careers','Life Skills','Course Developer:']
texts[1]=list(dict.fromkeys(texts.get(1,[])+CARDS)); need=set(t for v in texts.values() for t in v)
json.dump({'courses':{str(k):texts[k] for k in sorted(texts)},'unlinked':used},open(O+'texts.json','w'),ensure_ascii=False,indent=0)
for L in 'ar bn es fa fil fr hi id ja ne sw ur zh am'.split():
    got={}
    for f in glob.glob(f'{D}tr/out/{L}/*.tsv'):
        if os.path.basename(f).count('.')==1: got.update(tsv(f))
    old=json.load(open(O+L+'.json')) if os.path.exists(O+L+'.json') else {} # What is filed already stays.
    d={t:got[num[t]] if num.get(t) in got else old[t] for v in texts.values() for t in v if num.get(t) in got or t in old}
    m=json.load(open(O+'../'+L+'.json')); d.update({a:m[b] for c,(a,b) in SHORT.items() if c in texts and b in m})
    # An arrow alone in a card points to the next card, and the cards keep their left to right order in every language.
    for t in d:
        a,b=t.split('¦'),d[t].split('¦')
        if len(a)==len(b) and set(a)&{'→','←'}: d[t]='¦'.join(x if x in ('→','←') else y for x,y in zip(a,b))
    json.dump(d,open(O+L+'.json','w'),ensure_ascii=False,indent=0); print(L,len(d),'of',len(need))
