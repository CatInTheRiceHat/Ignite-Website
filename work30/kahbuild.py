import json,glob,html,re,os
from lib import *
P=json.load(open('pack.json'));T=json.load(open('text.json'));seen=P['seen'];KT=[r for r in T if 4622<=r['row']<=5426]
n=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',s or '')).replace('\u00a0',' ')).strip()
row={}
for r in KT+T: row.setdefault(n(r['en']),r['row'])
FW={}
for k,v in seen.items(): FW.setdefault(n(k),v)
NEW='pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split()
miss=set();K={}
for f in sorted(glob.glob('kah/*-*.json')):
    d=json.load(open(f));d=d.get('kahoot',d)
    K[os.path.basename(f)[:-5]]=d
    for s in [d['title'],d.get('description','')]+[x for q in d['questions'] for x in [q['question']]+[c['answer'] for c in q['choices']]]:
        s=n(s)
        if s and s not in row and re.search('[A-Za-z]{2}',s): miss.add(s)
print('not in sheet:',miss)
long=[];out={}
for L in NEW:
    g=tr(L);kv=tsv(f'tr/out/{L}/kahoot.tsv') if os.path.exists(f'tr/out/{L}/kahoot.tsv') else {}
    def t(s):
        s=n(s)
        if s not in row: return s
        if row[s] in kv: return kv[row[s]]
        k=FW.get(s)
        if k is None: 
            assert not re.search('[A-Za-z]{3}',s),s
            return s
        return g[k]
    out[L]={}
    for i,d in K.items():
        qs=[]
        for q in d['questions']:
            Q=t(q['question']);A=[t(c['answer']) for c in q['choices']]
            if len(Q)>120: long.append((L,len(Q),Q))
            for a in A:
                if len(a)>75: long.append((L,len(a),a))
            if len(set(A))<len(A): long.append((L,'SAME',q['question'],A))
            qs.append([Q,A,q['time']//1000,[j+1 for j,c in enumerate(q['choices']) if c['correct']]])
        out[L][i]={'t':t(d['title']),'q':qs}
sh=[x for x in row if row[x]<4622 and any(x in [n(q['question'])]+[n(c['answer']) for c in q['choices']] for d in K.values() for q in d['questions'])]
open('new/shared.txt','w').write('\n'.join(sh))
json.dump(out,open('new/kahoots.json','w'),ensure_ascii=False)
print(len(long));[print(*x) for x in long]
print(json.dumps(out['pt'][list(K)[0]],ensure_ascii=False)[:600])
