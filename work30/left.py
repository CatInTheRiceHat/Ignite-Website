import glob,re,sys
def tsv(f):
    o={}
    for l in open(f,encoding='utf-8'):
        n,_,t=l.rstrip('\n').partition('\t')
        if n.isdigit() and t.strip(): o[int(n)]=t
    return o
parts=sorted(f[3:-8] for f in glob.glob('tr/*.src.tsv') if 'glossary' not in f); src={p:tsv(f'tr/{p}.src.tsv') for p in parts}
tot=sum(len(t.split()) for p in parts for t in src[p].values())
def left(L):
    r={}
    for p in parts:
        g=set()
        for f in glob.glob(f'tr/out/{L}/{p}.[0-9]*.tsv'): g|=set(tsv(f))
        m=[n for n in src[p] if n not in g]
        if m: r[p]=(len(m),sum(len(src[p][n].split()) for n in m))
    return r
if __name__=='__main__':
    for L in (sys.argv[1:] or 'pt ru tr vi ko uk de it pl th ms ta te mr pa ha'.split()):
        r=left(L); print(L,f'{100-100*sum(x[1] for x in r.values())/tot:.0f}%',' '.join(f'{p}:{b}' for p,(a,b) in r.items()) if len(r)<30 else len(r))
