# kshared.py L : Kahoot lines whose text comes from another part, with the lines around them
import sys,json;from lib import *
L=sys.argv[1];s,p=src();t=tr(L);P=json.load(open(W+'pack.json'));T=[r for r in json.load(open(W+'text.json')) if 4622<=r['row']<=5426]
import html;num=[P['seen'].get(' '.join(html.unescape(r['en']).split())) for r in T]
last=-9
for i,r in enumerate(T):
    if p.get(num[i])!='kahoota':
        for j in range(max(i-3,last+1),i): print('      ',T[j]['row'],T[j]['en'][:110],'=>',t.get(num[j],'?')[:110])
        print('SHARED',r['row'],r['en'],'=>',t.get(num[i],'?'));last=i
