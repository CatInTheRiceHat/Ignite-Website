import sys,re;from lib import *
L=sys.argv[1];s,p=src();z=tsv(f'{W}tr/out/{L}/zfix.tsv');b=0
for n,t in z.items():
    if n not in s or s[n].count('¦')!=t.count('¦') or s[n].count('⏎')!=t.count('⏎') or not t.strip() or any(not x.strip() for x in t.split('¦')) or re.findall(r'\{\w+\}',s[n])!=re.findall(r'\{\w+\}',t) and sorted(re.findall(r'\{\w+\}',s[n]))!=sorted(re.findall(r'\{\w+\}',t)): print('FIX',n,s.get(n),'=>',t);b+=1
    if '\t' in t: print('TAB',n);b+=1
print('OK' if not b else 'FIX THESE',len(z),'lines')
