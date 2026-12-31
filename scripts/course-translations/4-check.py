# Step 4. In the work folder: python3 4-check.py <language> <part>: joins out/<language>/<part>.N.tsv and lists what is missing or broken.
import sys,re,glob,os
D='tr'; L,P=sys.argv[1:3]
def load(f):
    o={}
    for l in open(f,encoding='utf-8'):
        n,_,t=l.rstrip('\n').partition('\t')
        if n.strip().isdigit(): o[int(n)]=t.strip()
    return o
src=load(f'{D}/{P}.src.tsv'); tr={}
for f in sorted(glob.glob(f'{D}/out/{L}/{P}.[0-9]*.tsv'),key=lambda f:int(f.split('.')[-2])): tr.update(load(f))
nums=lambda t:sorted(x.rstrip('.,:') for x in re.findall(r'\d[\d.,:]*',t))
script={'hi':'\u0900-\u097f','ne':'\u0900-\u097f','bn':'\u0980-\u09ff','ar':'\u0600-\u06ff','fa':'\u0600-\u06ff','ur':'\u0600-\u06ff','am':'\u1200-\u137f','zh':'\u4e00-\u9fff','ja':'\u3040-\u30ff\u4e00-\u9fff'}.get(L)
bad=[];warn=[]
for n,s in src.items():
    t=tr.get(n)
    if not t: bad.append((n,'MISSING',s,'')); continue
    if t.count('¦')!=s.count('¦'): bad.append((n,'PIECES',s,t))
    elif any(not p.strip() for p in t.split('¦')): bad.append((n,'EMPTY PIECE',s,t))
    if re.search('[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\uff10-\uff19]',t): bad.append((n,'DIGITS',s,t))
    elif nums(t)!=nums(s): warn.append((n,'NUMBERS DIFFER',s,t))
    if script and len(s.split())>4 and not re.search(f'[{script}]',t): warn.append((n,'STILL ENGLISH',s,t))
    elif not script and len(s.split())>5 and s==t: warn.append((n,'STILL ENGLISH',s,t))
open(f'{D}/out/{L}/{P}.tsv','w').write(''.join(f'{n}\t{tr[n]}\n' for n in src if tr.get(n)))
for n,k,s,t in bad[:40]+warn[:25]: print(f'{k} {n}\n   {s[:300]}\n   {t[:300]}')
print(('FIX THESE: ' if bad else 'OK: ')+f'{L} {P}, {len(src)-sum(b[1]=="MISSING" for b in bad)} of {len(src)} lines, {len(bad)} broken, {len(warn)} to look at (a number difference can be right, for example "two" for 2)')
