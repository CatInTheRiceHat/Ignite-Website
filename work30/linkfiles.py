# Kahoot spreadsheets and the data of the footer block ignite-translated-links (flashcards, video notes) for the new languages
import json,re,html,os
from lib import *
LL='pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split()
P=json.load(open('pack.json'));T={r['row']:r for r in json.load(open('text.json'))};n=lambda s:re.sub(r'\s+',' ',html.unescape(s)).strip()
FW={}
for k,v in P['seen'].items(): FW.setdefault(n(k),v)
V=json.load(open('/mnt/project-files/Translations/videos/en.json'))
UI={'note':"This opens in your language. The translation is automatic and may have small mistakes.",'en':"Open the English version",'tap':"Tap the card to see the answer.",'prev':"Previous",'next':"Next",'vid':"Key ideas from the video"}
CC=next(k for k in P['seen'] if k.startswith('The video is in English. To see'));AN=next(k for k in P['seen'] if k.startswith('Slides, Kahoots, flashcards and Google Docs now'))
# flashcard sets in sheet order: title, then question and answer in turn
sets=[];cur=None
rows=[T[r] for r in range(5427,5887)]
json.dump([(r['row'],r['key'],n(r['en'])) for r in rows],open('new/cards_rows.json','w'),ensure_ascii=False,indent=0)
out={};ann={}
for L in LL:
    g=tr(L);t=lambda s:g[FW[n(s)]]
    out[L]={'u':{**{k:t(v) for k,v in UI.items()},'cc':t(CC)},'v':{v['id']:{'t':t(v['t']),'p':[t(x) for x in v['p']]} for v in V}}
    ann[L]=t(AN)
    for r in rows: 
        if n(r['en']) not in FW and re.search('[A-Za-z]',r['en']): print('no',L,r['row'],r['en'][:60])
json.dump(out,open('new/links.json','w'),ensure_ascii=False);json.dump(ann,open('new/ann.json','w'),ensure_ascii=False)
print({L:len(out[L]['v']) for L in LL}); print(out['pt']['u'],ann['pt'])
for r in rows:
    if not re.search(r'[?.]$',r['en']) and len(r['en'])<60: print(r['row'],r['key'],r['en'])
