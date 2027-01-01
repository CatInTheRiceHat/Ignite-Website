import sys,re,glob
D='/home/user/w/tr'; L,P=sys.argv[1:3]
def load(f):
    o={}
    for l in open(f,encoding='utf-8'):
        n,_,t=l.rstrip('\n').partition('\t')
        if n.strip().isdigit(): o[int(n)]=t.strip()
    return o
src=load(f'{D}/{P}.src.tsv'); tr={}
for f in sorted(glob.glob(f'{D}/out/{L}/{P}.[0-9]*.tsv'),key=lambda f:int(f.split('.')[-2])): tr.update(load(f))
nums=lambda t:sorted(x.rstrip('.,:') for x in re.findall(r'\d[\d.,:]*',t))
SC={'hi':'\u0900-\u097f','ne':'\u0900-\u097f','mr':'\u0900-\u097f','bn':'\u0980-\u09ff','pa':'\u0a00-\u0a7f','ta':'\u0b80-\u0bff','te':'\u0c00-\u0c7f','th':'\u0e00-\u0e7f','ko':'\uac00-\ud7a3','ru':'\u0400-\u04ff','uk':'\u0400-\u04ff','ar':'\u0600-\u06ff','fa':'\u0600-\u06ff','ur':'\u0600-\u06ff','am':'\u1200-\u137f','zh':'\u4e00-\u9fff','ja':'\u3040-\u30ff\u4e00-\u9fff'}
script=SC.get(L); ok=''.join({SC[x] for x in SC if script and SC[x]==script})
bad=[];warn=[]
for n,s in src.items():
    t=tr.get(n)
    if not t: bad.append((n,'MISSING',s,'')); continue
    if t.count('¦')!=s.count('¦'): bad.append((n,'PIECES',s,t))
    elif any(not p.strip() for p in t.split('¦')): bad.append((n,'EMPTY PIECE',s,t))
    if t.count('⏎')!=s.count('⏎'): bad.append((n,'LINE BREAKS',s,t))
    if sorted(re.findall(r'\{\w+\}',t))!=sorted(re.findall(r'\{\w+\}',s)): bad.append((n,'{} MARKS',s,t))
    if re.search('[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\u0a66-\u0a6f\u0be6-\u0bef\u0c66-\u0c6f\u0e50-\u0e59\uff10-\uff19]',t): bad.append((n,'DIGITS',s,t))
    elif nums(t)!=nums(s): warn.append((n,'NUMBERS DIFFER',s,t))
    words=len(re.findall('[A-Za-z]{2,}',s))
    if script and words>4 and not re.search(f'[{script}]',t): warn.append((n,'STILL ENGLISH',s,t))
    elif not script and words>5 and s==t: warn.append((n,'STILL ENGLISH',s,t))
    other=re.sub(f'[{script}]' if script else '$^','',t)
    if re.search('[\u0400-\u04ff\u0600-\u06ff\u0900-\u0e7f\u1200-\u137f\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7a3]',re.sub('[।॥،؛؟]','',other)) and not re.search('[\u0400-\uffff]',re.sub('[\u2000-\u2bff\ufe0f]','',s)): bad.append((n,'LETTERS OF ANOTHER LANGUAGE',s,t))
    if len(s)>60 and len(t)<len(s)*(0.22 if L in('zh','ja','ko') else 0.5): warn.append((n,'VERY SHORT',s,t))
    if P.startswith('kahoot') and len(t)>(120 if len(s)>75 or s.endswith(('?','…')) else 75) and len(s)<=120: warn.append((n,'TOO LONG FOR KAHOOT',s,t))
open(f'{D}/out/{L}/{P}.tsv','w').write(''.join(f'{n}\t{tr[n]}\n' for n in src if tr.get(n)))
for n,k,s,t in bad[:40]+warn[:30]: print(f'{k} {n}\n   {s[:300]}\n   {t[:300]}')
print(('FIX THESE: ' if bad else 'OK: ')+f'{L} {P}, {len(src)-sum(b[1]=="MISSING" for b in bad)} of {len(src)} lines, {len(bad)} broken, {len(warn)} to look at')
