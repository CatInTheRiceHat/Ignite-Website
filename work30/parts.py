import json,re,html,os,pickle
R='/home/user/ignite-website/src/translate/'
import updoc_en
S=json.load(open(R+'strings.json')); C=json.load(open(R+'courses/texts.json'))['courses']; DO=json.load(open(R+'documents/es.json'))
T=json.load(open('text.json')); V=json.load(open('/mnt/project-files/Translations/videos/en.json'))
os.chdir('/home/user/ignite-website')
def blob(ds):
    o=''
    for d in ds:
        for p,_,f in os.walk(d):
            if 'translate' in p: continue
            for x in f:
                if re.search(r'\.(jsx?|tsx?|html|php|mustache|css|json|md)$',x): o+=html.unescape(open(os.path.join(p,x),errors='ignore').read())
    return re.sub(r"[’‘]","'",re.sub(r'\\','',re.sub(r'\s+',' ',o)))
site=blob(['src']);hub=blob(['moodle'])
inn=lambda s,b:max((p for p in re.split(r'¦|\{\w+\}',re.sub(r"[’‘]","'",s))),key=len).strip() in b
HUB=[s for s in S if inn(s,hub) or not inn(s,site)]
os.chdir('/home/user/w')
GR={'FOR GRADES 6–8: ':'OPTIONAL CHALLENGE: ','GRADES 6–8: PART 7':'OPTIONAL: PART 7','Grades 4–5: your':'Optional extra support: your','(plus Part 7 for grades 6–8)':'(Part 7 is optional)','FOR GRADES 6–8':'OPTIONAL CHALLENGE'}
def seg(h):
    ps=re.findall(r'<i id="(\d+)">(.*?)</i>',h,re.S) or [('-1',h)]
    out=[]
    for i,t in ps:
        t=html.unescape(t.replace('<br>',' ⏎ ')); 
        if not t.strip() and out: out[-1][1]+=t; continue
        out.append([int(i),t])
    return out
SL={} # sheet key -> [text,[run ids]]
nrm=lambda s:re.sub(r'\s+',' ',s).strip()
docs=[updoc_en.en(k) if re.search('4–5|6–8',k) else k for k in DO]
dn={re.sub(r'[\s¦~]+','',k) for k in DO}|{re.sub(r'[\s¦~]+','',k) for k in docs}
slides=[];kah=[];cards=[]
for r in T:
    p=seg(r['en']); t='¦'.join(nrm(x[1]) for x in p)
    for a,b in GR.items(): t=t.replace(a,b)
    SL[r['key']]=[t,[x[0] for x in p],r['en'],r['row']]
    if re.sub(r'[\s¦~⏎]+','',t) in dn: continue
    (slides if r['row']<=4621 else kah if r['row']<=5426 else cards).append(t)
vid=[x for v in V for x in [v['t']]+v['p']]
UI=["This opens in your language. The translation is automatic and may have small mistakes.","Open the English version","Tap the card to see the answer.","Previous","Next","Key ideas from the video","The video is in English. To see subtitles on a computer, open the video on YouTube, press the CC button, then Settings > Subtitles > Auto-translate, and choose your language.","Slides, Kahoots, flashcards and Google Docs now open in your language too. Videos are in English, with the key points in your language below them."]
seen={};num=0;PARTS={}
def put(name,texts,size):
    global num
    rows=[]
    for t in texts:
        if t in seen or re.fullmatch(r'(https?://|www\.)\S+',t) or not re.search('[A-Za-z]',t): continue
        num+=1;seen[t]=num;rows.append((num,t))
    W=sum(len(t.split()) for _,t in rows);k=max(1,round(W/size));cur=[];w=0;p=0
    for x in rows:
        if w>=W/k and p<k-1: PARTS[name+'abcdefghijklmnop'[p]]=cur;cur=[];w=0;p+=1
        cur.append(x);w+=len(x[1].split())
    PARTS[name+'abcdefghijklmnop'[p]]=cur
put('hub',HUB,6500)
put('c1',C['1'],6500)
for c in '25 11 16 22 31 33'.split(): put('c'+c,C[c],6500)
put('docs',docs,6500)
put('slides',slides,6500)
put('kahoot',kah,9000)
put('cards',cards+UI,9000)
put('video',vid,9000)
for n,rows in PARTS.items():
    open(f'tr/{n}.src.tsv','w').write(''.join(f'{i}\t{t}\n' for i,t in rows)); assert all('\t' not in t and '\n' not in t for _,t in rows),n
    print(n,len(rows),sum(len(t.split()) for _,t in rows),sum(len(t) for _,t in rows))
json.dump({'seen':seen,'SL':SL,'docs':dict(zip(DO,docs)),'hub':HUB},open('pack.json','w'),ensure_ascii=False)
print(len(PARTS),sum(len(t.split()) for t in seen),sum(map(len,seen)))
