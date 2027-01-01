# find.py L "English words" : every English line with these words and its translation
import sys;from lib import *
L,q=sys.argv[1],sys.argv[2].lower();s,p=src();t=tr(L)
h=[n for n in sorted(s) if q in s[n].replace('¦','').lower()]
print(len(h),'lines')
for n in h[:int(sys.argv[3]) if len(sys.argv)>3 else 40]: print(p[n],n,s[n][:160],'=>',t.get(n,'(none)')[:220])
