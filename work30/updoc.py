import json,re
R='/home/user/ignite-website/src/translate/documents/'
# CH, ES, OPT, P45 (regex prefix before colon), WITH, IF45 -> IFUSED, six(old,new), part7opt sentence, colon class
C='[ \u00a0]?[:：፦]'
X={
'ar':('التحدي','الدعم الإضافي','(اختياري)','الصفوف 4–5','مع الدعم الإضافي','إذا كنت في الصفوف 4–5','إذا استخدمت الدعم الإضافي',('يمكن للصفوف 4–5 تخطّي','مع الدعم الإضافي يمكن تخطّي'),'الجزء 7 اختياري.'),
'bn':('চ্যালেঞ্জ','বাড়তি সহায়তা','(ঐচ্ছিক)','গ্রেড 4–5','বাড়তি সহায়তা নিলে','গ্রেড 4–5 হলে','বাড়তি সহায়তা নিলে',('গ্রেড 4–5 মাথা ঠান্ডা করার অংশটি বাদ দিতে পারে','বাড়তি সহায়তা নিলে মাথা ঠান্ডা করার অংশটি বাদ দেওয়া যায়'),'অংশ 7 ঐচ্ছিক।'),
'es':('Reto','Apoyo extra','(opcional)','[Gg]rados 4–5','con Apoyo extra','si estoy en los grados 4–5','si usé el Apoyo extra',('en los grados 4–5 se puede','con Apoyo extra se puede'),'La Parte 7 es opcional.'),
'fa':('چالش','کمک اضافی','(اختیاری)','کلاس‌های 4–5','با کمک اضافی','اگر در کلاس‌های 4–5 هستم','اگر از کمک اضافی استفاده کردم',('کلاس‌های 4–5 می‌توانند روش آرام شدن را ننویسند','با کمک اضافی می‌توان روش آرام شدن را ننوشت'),'بخش 7 اختیاری است.'),
'fil':('Challenge','Extra support (dagdag na tulong)','(opsyonal)','Grade 4–5','gamit ang Extra support','kung nasa Grade 4–5 ako','kung ginamit ko ang Extra support',('puwedeng laktawan ng Grade 4–5 ang pagpapakalma','kung gamit ang Extra support, puwedeng laktawan ang pagpapakalma'),'Opsyonal ang Bahagi 7.'),
'fr':('Défi','Aide en plus','(facultatif)','[Nn]iveaux 4–5','avec l’Aide en plus','si je suis aux niveaux 4–5','si j’ai utilisé l’Aide en plus',('les niveaux 4–5 peuvent sauter','avec l’Aide en plus, on peut sauter'),'La partie 7 est facultative.'),
'hi':('चुनौती','अतिरिक्त मदद','(वैकल्पिक)','कक्षा 4–5','अतिरिक्त मदद के साथ','कक्षा 4–5 के लिए','अतिरिक्त मदद ली हो तो',('कक्षा 4–5 के स्टूडेंट शांत होने वाला हिस्सा छोड़ सकते हैं','अतिरिक्त मदद ली हो तो शांत होने वाला हिस्सा छोड़ सकते हैं'),'भाग 7 वैकल्पिक है।'),
'id':('Tantangan','Dukungan tambahan','(opsional)','[Kk]elas 4–5','dengan Dukungan tambahan','kalau aku kelas 4–5','kalau aku memakai Dukungan tambahan',('kelas 4–5 boleh melewati','dengan Dukungan tambahan, boleh melewati'),'Bagian 7 bersifat opsional.'),
'ja':('チャレンジ','追加サポート','（やりたい人だけ）','4〜5年生','追加サポートを使った人','4〜5年生は','追加サポートを使った人は',('4〜5年生は、','追加サポートを使った人は、'),'パート7は、やりたい人だけで大丈夫です。'),
'ne':('चुनौती','थप सहयोग','(ऐच्छिक)','कक्षा 4–5','थप सहयोग लिएमा','कक्षा 4–5 मा भए','थप सहयोग लिएको भए',('कक्षा 4–5 ले शान्त हुने उपाय छोड्न सक्छन्','थप सहयोग लिएमा शान्त हुने उपाय छोड्न सकिन्छ'),'भाग 7 ऐच्छिक हो।'),
'sw':('Changamoto','Msaada zaidi','(si lazima)','[Dd]arasa la 4–5','kwa Msaada zaidi','kama niko darasa la 4–5','kama nilitumia Msaada zaidi',('darasa la 4–5 wanaweza kuruka','ukitumia Msaada zaidi unaweza kuruka'),'Sehemu ya 7 si lazima.'),
'ur':('چیلنج','اضافی مدد','(اختیاری)','جماعت 4–5','اضافی مدد کے ساتھ','جماعت 4–5 کے لیے','اگر اضافی مدد لی ہو تو',('جماعت 4–5 غصہ ٹھنڈا کرنے والا حصہ چھوڑ سکتے ہیں','اضافی مدد کے ساتھ غصہ ٹھنڈا کرنے والا حصہ چھوڑا جا سکتا ہے'),'حصہ 7 اختیاری ہے۔'),
'zh':('挑战','额外帮助','（选做）','4–5 年级','使用额外帮助','4–5 年级','使用额外帮助时',('4–5 年级可以跳过','使用额外帮助时可以跳过'),'第 7 部分是选做的。'),
'am':('ፈተና (Challenge)','ተጨማሪ ድጋፍ (Extra support)','(አማራጭ)','ከ4–5ኛ ክፍል','በተጨማሪ ድጋፍ','ከ4–5ኛ ክፍል ከሆንኩ','ተጨማሪ ድጋፍን ከተጠቀምኩ',('ከ4–5ኛ ክፍል የመረጋጋት ዘዴውን መዝለል ይችላሉ','በተጨማሪ ድጋፍ የመረጋጋት ዘዴውን መዝለል ይቻላል'),'ክፍል 7 አማራጭ ነው።'),
}
EN={}
def en(k):
    if k=='Challenge (grades 6–8)' or k=='Grades 6–8': return 'Challenge (optional)'
    if k in('Extra support (grades 4–5)','Grades 4–5'): return 'Extra support (optional)'
    if 'Leadership Next' in k: return k.replace(' (grades 6–8)','')
    if k.startswith('5. Grades'): return '5. Part 7 is optional. You can skip'+k.split('you can skip')[1]
    if k.startswith('All six'): return 'All six parts are included (Part 7 is optional)'
    if k.endswith('(grades 6–8)'): return k.replace('(grades 6–8)','(optional)')
    k=k.replace("if I'm in grades 4–5",'if I used the Extra support').replace('Grades 4–5:','With Extra support:').replace('grades 4–5:','with Extra support:')
    return k.replace('grades 4–5 can skip','with Extra support, you can skip')
ALL={}
for l,(CH,ES,OPT,P45,W,IF,IFU,SIX,P7) in X.items():
    D=json.load(open(R+l+'.json')); ks=[k for k in D if re.search('4–5|6–8',k)]; out=[]
    sp='' if l in('ja','zh') else ' '
    cap=lambda s:s[0].upper()+s[1:]
    for k in ks:
        o=D[k]; e=en(k)
        if e=='Challenge (optional)': n=CH+sp+OPT
        elif e=='Extra support (optional)': n=ES+sp+(OPT.replace('facultatif','facultative').replace('やりたい','使いたい'))
        elif 'Leadership Next' in k: n=re.sub(r'\s*[（(][^（()）]*[)）]$','',o)
        elif k.startswith('5. Grades'):
            m=re.match(r'5\. (.*?'+C+r'.*?[.。।۔።]\s*)('+P45+C+r'\s*)(.*)$',o); assert m,(l,o); n='5. '+P7+sp+(cap(m[3]) if l not in('ja','zh') else m[3])
        elif k.startswith('All six'):
            op,cl=('（','）') if l in('ja','zh') else ('(',')'); n=re.sub(r'\s*[（(].*$','',o)+sp+op+(P7[0].lower()+P7[1:] if l in('es','fr','fil') else P7).rstrip('.。।۔።')+cl
            if l=='ja': n=re.sub('（.*','（パート7はやりたい人だけ）',n)
        elif k.endswith('(grades 6–8)'): n=re.sub(r'\s*[（(][^（()）]*[)）]$',lambda m:sp+OPT,o)
        elif "if I'm" in k: assert IF in o,(l,o); n=o.replace(IF,IFU)
        elif 'can skip the cool' in k: assert SIX[0] in o,(l,o); n=o.replace(*SIX)
        else:
            def f(m):
                up=re.search(r'\([A-Z]',k) and 'With' in e; w=cap(W) if up else W; return w+m[1]
            n,c=re.subn(P45+'('+C+('|は' if l=='ja' else '')+')',f,o); assert c==1,(l,o)
        assert not re.search(r'4[–〜]5(?! ?\d)|6[–〜]8',n) ,(l,n)
        assert k.count('¦')==n.count('¦')
        out.append((k,e,o,n))
    ALL[l]=out
json.dump(ALL,open('upd_docs.json','w'),ensure_ascii=False,indent=0)
for l in ALL:
    print('==',l)
    for i,(k,e,o,n) in enumerate(ALL[l]):
        if l=='ar': print(e)
        if i in(0,1,2,3,5,6,7,12,15,16,17,20,21): print(i,n)
