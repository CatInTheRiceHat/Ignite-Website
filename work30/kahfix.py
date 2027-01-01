import json,re,html,os
LL='pt ru de it pl uk tr vi ko th ms ta te mr pa ha'.split()
T=json.load(open('text.json'));n=lambda s:re.sub(r'\s+',' ',html.unescape(s)).strip();row={}
for r in [r for r in T if 4622<=r['row']<=5426]+T: row.setdefault(n(r['en']),r['row'])
F={
'Costs':'Custos|Издержки|Kosten|Costi|Koszty|Видатки|Maliyetler|Chi phí|비용|ต้นทุน|Kos|செலவாகும் தொகை|వ్యయాలు|लागत|ਲਾਗਤ|Farashin kaya',
'Total':'Total (total)|Итог (Total)|Gesamt (total)|Totale (Total)|Razem (Total)|Разом (Total)|Toplam (total)|Total (Tổng cộng)|합계(Total)|รวม (Total)|Jumlah (total)|மொத்தம் (Total)|మొత్తం (Total)|एकूण (Total)|ਕੁੱਲ (Total)|Jimilla (total)',
'Saving':'Poupança (saving)|Накопления (Saving)|Sparen (saving)|Risparmio (Saving)|Oszczędzanie (Saving)|Заощадження (Saving)|Biriktirme (saving)|Saving (Tiết kiệm)|저축(Saving)|การออม (Saving)|Simpanan (saving)|சேமிப்பு (Saving)|పొదుపు (Saving)|बचत (Saving)|ਬੱਚਤ (Saving)|Ajiya (saving)',
'Voice':'Voz|Голос|Stimme|Voce|Głos|Голос|Ses|Giọng nói|목소리|น้ำเสียง|Suara|குரல்|స్వరం|आवाज|ਆਵਾਜ਼|Murya'}
X={'vi':{'Specific':'Specific (Cụ thể)','Time-bound':'Time-bound (Có thời hạn)','Tax':'Tax (Thuế)'},'it':{'Tax':'Tassa (Tax)'},'tr':{'Tax':'Vergi (tax)'},'ko':{'Tax':'세금(Tax)'},'ta':{'Tax':'வரி (Tax)'}}
for L in LL:
    f=f'tr/out/{L}/kahoot.tsv';d={}
    if os.path.exists(f):
        for l in open(f): 
            a,_,b=l.rstrip('\n').partition('\t')
            if a.isdigit(): d[int(a)]=b
    for w,v in F.items(): d[row[w]]=v.split('|')[LL.index(L)]
    for w,v in X.get(L,{}).items(): d[row[w]]=v
    for r in T:
        if 4622<=r['row']<=5426:
            if L=='ms' and r['en'].startswith('When you read my texts'): d[r['row']]='Apabila awak baca mesej saya, saya rasa terganggu. Saya perlukan privasi.'
            if L=='ta' and r['en'].startswith('Your soccer team knows'): d[r['row']]='அணிக்குப் பயிற்சிகள் நன்றாகத் தெரியும்; கேப்டன் ஒவ்வொரு வீரரையும் வார்ம்-அப் நடத்த விடுகிறார். இது எந்தப் பாணி?'
    open(f,'w').write(''.join(f'{k}\t{v}\n' for k,v in sorted(d.items())))
