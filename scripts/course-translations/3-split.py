# Step 3. python3 3-split.py <course> ...: numbers the texts that are not translated yet, about 8000 words a part, and
# lists beside each part the words the site already uses: tr/<part>.src.tsv and tr/words/<language>-<part>.tsv.
import glob,json,os,re,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/translate/'); LANGS='ar bn es fa fil fr hi id ja ne sw ur zh am'.split()
done=set(json.load(open(R+'courses/hi.json'))); os.makedirs('tr/words',exist_ok=True); n=0
for f in glob.glob('tr/*.src.tsv'): n=max([n]+[int(l.split('\t')[0]) for l in open(f)])
K=[k for k in json.load(open(R+'strings.json')) if 3<len(k)<70 and '¦' not in k and '{' not in k and k[0].isupper() and k not in ('With','Your','This','That','From','Have','Then','They','There','What','When')]
main={L:json.load(open(R+L+'.json')) for L in LANGS}
def write(name,rows):
    text=''.join(f'{i}\t{t}\n' for i,t in rows); open(f'tr/{name}.src.tsv','w').write(text); print(name,len(rows),'lines',len(text.split()),'words')
    use=[k for k in K if re.search(r'(?<!\w)'+re.escape(k)+r'(?!\w)',text)]
    for L in LANGS:
        os.makedirs(f'tr/out/{L}',exist_ok=True); open(f'tr/words/{L}-{name}.tsv','w').write(''.join(f'{k}\t{main[L][k]}\n' for k in use if k in main[L]))
for c in sys.argv[1:]:
    rows=[x for x in json.load(open(f'strings/{c}.json')) if x['text'] not in done and not re.fullmatch(r'(https?://|www\.)\S+',x['text'])]
    words=sum(len(x['text'].split()) for x in rows); size=words/max(1,round(words/8000)); cur=[];w=0;p=0;last=None;left=words
    for x in rows:
        # A part ends between two activities, or inside a very long one such as a book.
        if w>=size and (x['cmid']!=last or w>=1.2*size) and left>size/2: write(c+'abcdefghijkl'[p],cur); cur=[];w=0;p+=1
        n+=1; done.add(x['text']); cur.append((n,x['text'])); w+=len(x['text'].split()); left-=len(x['text'].split()); last=x['cmid']
    if cur: write(c+'abcdefghijkl'[p],cur)
