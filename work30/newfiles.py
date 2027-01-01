import json,html
from lib import *
pk=json.load(open('pack.json'));seen=pk['seen'];tx=json.load(open('texts_main.json'))
need=set(t for c in tx['courses'].values() for t in c)
print('no number:',len([t for t in need if t not in seen]), 'unlinked ok:',sum(v in seen for v in tx['unlinked'].values()))
out={}
for L in 'pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split():
    g=tr(L); out[L]={t:g[seen[t]] for t in sorted(need) if t in seen and seen[t] in g}
    print(L,len(out[L]),'of',len(need))
json.dump({'t':out,'courses':tx['courses'],'unlinked':tx['unlinked']},open('new/in.json','w'),ensure_ascii=False)
