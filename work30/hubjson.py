import json,os
def tsv(f): return {int(n):t for n,_,t in (l.rstrip('\n').partition('\t') for l in open(f,encoding='utf-8')) if n.isdigit()}
src={**tsv('tr/huba.src.tsv'),**tsv('tr/hubb.src.tsv')}
O='/mnt/project-files/Translations/glossary/'
for l in 'pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split():
    g={**tsv(f'tr/out/{l}/huba.tsv'),**tsv(f'tr/out/{l}/hubb.tsv')}
    json.dump({src[n]:g[n] for n in src},open(O+f'hub-{l}.json','w'),ensure_ascii=False,indent=0)
    w=open(f'tr/words/{l}.tsv',encoding='utf-8').read(); assert w.count('\n')>=412,(l,w.count('\n')); open(O+l+'.tsv','w').write(w); print(l,len(g),w.count('\n'))
open(O+'RULES.md','w').write(open('RULES.md').read())
