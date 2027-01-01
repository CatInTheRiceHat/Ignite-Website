import glob,os,re
W='/home/user/w/'
def tsv(f): return {int(n):t for n,_,t in (l.rstrip('\n').partition('\t') for l in open(f,encoding='utf-8')) if n.isdigit()}
def src():
    d={};p={}
    for f in sorted(glob.glob(W+'tr/*.src.tsv')):
        q=os.path.basename(f)[:-8]
        for n,t in tsv(f).items(): d[n]=t;p[n]=q
    return d,p
def tr(L):
    d={}
    s,p=src()
    for q in set(p.values()):
        f=f'{W}tr/out/{L}/{q}.tsv'
        if os.path.exists(f): d.update(tsv(f))
    f=f'{W}tr/out/{L}/zfix.tsv'
    if os.path.exists(f): d.update(tsv(f))
    return d
