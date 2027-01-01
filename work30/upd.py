import json,re,sys
R='/home/user/catinthericehat/ignite-website/src/translate/'
# OC label, OS label, colon, Start Here, 138 tail, 147 tail, Q1 sentence, (regex subject -> anyone)
X={
'ar':('تحدٍّ اختياري','دعم إضافي اختياري',':','يقوم الجميع بالعمل الأساسي نفسه. قسما التحدي والدعم الإضافي اختياريان، ويمكن لأي شخص استخدامهما.','قسم التحدي اختياري. وقسم الدعم الإضافي وبدايات الجمل متاحة لكل من يريدها.','قسم التحدي اختياري. ويمكن لأي شخص استخدام قسم الدعم الإضافي وتخطّي السؤال 4.','أسئلة التحدي اختيارية.',('ويمكن لطلاب الصفوف 4–5','ويمكن لأي شخص')),
'bn':('ঐচ্ছিক চ্যালেঞ্জ','ঐচ্ছিক বাড়তি সহায়তা',':','সবাই একই মূল কাজ করেন। চ্যালেঞ্জ আর বাড়তি সহায়তার অংশগুলো ঐচ্ছিক, যে কেউ সেগুলো ব্যবহার করতে পারেন।','চ্যালেঞ্জ অংশটি ঐচ্ছিক। বাড়তি সহায়তা অংশ আর বাক্য শুরুর নমুনাগুলো যে কেউ চাইলে ব্যবহার করতে পারেন।','চ্যালেঞ্জ অংশটি ঐচ্ছিক। যে কেউ বাড়তি সহায়তা অংশটি ব্যবহার করতে আর প্রশ্ন 4 বাদ দিতে পারেন।','চ্যালেঞ্জ প্রশ্নগুলো ঐচ্ছিক।',('গ্রেড 4–5-এর শিক্ষার্থীরা','যে কেউ')),
'es':('Reto opcional','Apoyo extra opcional',':','Todos hacen el mismo trabajo principal. Las partes de Reto y Apoyo extra son opcionales, y cualquiera puede usarlas.','La sección Reto es opcional. La sección de Apoyo extra y los inicios de oración están ahí para quien los quiera.','La sección Reto es opcional. Cualquiera puede usar la sección de Apoyo extra y saltarse la pregunta 4.','Las preguntas de Reto son opcionales.',('Los estudiantes de los grados 4–5 pueden','Cualquiera puede')),
'fa':('چالش اختیاری','کمک اضافی اختیاری',':','همه کار اصلیِ یکسانی انجام می‌دهند. بخش‌های چالش و کمک اضافی اختیاری‌اند و هر کسی می‌تواند از آن‌ها استفاده کند.','بخش چالش اختیاری است. بخش کمک اضافی و شروع جمله‌ها برای هر کسی است که بخواهد.','بخش چالش اختیاری است. هر کسی می‌تواند از بخش کمک اضافی استفاده کند و سؤال 4 را رد کند.','سؤال‌های چالش اختیاری‌اند.',('دانش‌آموزان کلاس‌های 4–5 می‌توانند از','هر کسی می‌تواند از')),
'fil':('Opsyonal na Challenge','Opsyonal na Extra Support (dagdag na tulong)',':','Pare-pareho ang pangunahing gawain ng lahat. Opsyonal ang mga bahaging Challenge at Extra Support, at puwede itong gamitin ng kahit sino.','Opsyonal ang bahaging Challenge. Nandiyan ang bahaging Extra support (dagdag na tulong) at ang mga panimulang pangungusap para sa sinumang gusto nito.','Opsyonal ang bahaging Challenge. Puwedeng gamitin ng kahit sino ang bahaging Extra support (dagdag na tulong) at laktawan ang Tanong 4.','Opsyonal ang mga tanong sa Challenge.',('Puwedeng gamitin ng mga estudyante sa Grade 4–5','Puwedeng gamitin ng kahit sino')),
'fr':('Défi facultatif','Aide en plus facultative',' :','Tout le monde fait le même travail principal. Les parties Défi et Aide en plus sont facultatives, et chacun peut les utiliser.','La section Défi est facultative. La section Aide en plus et les débuts de phrases sont là pour tous ceux qui en veulent.','La section Défi est facultative. Tout le monde peut utiliser la section Aide en plus et sauter la question 4.','Les questions Défi sont facultatives.',('Les élèves de niveaux 4–5 peuvent','Tout le monde peut')),
'hi':('वैकल्पिक चुनौती','वैकल्पिक अतिरिक्त मदद',':','सभी एक जैसा मुख्य काम करते हैं। चुनौती (Challenge) और अतिरिक्त मदद (Extra Support) वाले हिस्से वैकल्पिक हैं, और कोई भी उन्हें इस्तेमाल कर सकता है।','चुनौती वाला भाग (Challenge) वैकल्पिक है। अतिरिक्त मदद वाला भाग (Extra support) और वाक्य की शुरुआत वाले शब्द उन सबके लिए हैं जो उन्हें चाहें।','चुनौती वाला भाग (Challenge) वैकल्पिक है। कोई भी अतिरिक्त मदद वाला भाग (Extra support) इस्तेमाल कर सकता है और सवाल 4 छोड़ सकता है।','चुनौती वाले सवाल (Challenge) वैकल्पिक हैं।',('कक्षा 4–5 के छात्र','आप चाहें तो')),
'id':('Tantangan opsional','Dukungan tambahan opsional',':','Semua orang mengerjakan tugas utama yang sama. Bagian Tantangan dan Dukungan tambahan bersifat opsional, dan siapa pun boleh memakainya.','Bagian Tantangan bersifat opsional. Bagian Dukungan tambahan dan pembuka kalimat tersedia untuk siapa saja yang mau memakainya.','Bagian Tantangan bersifat opsional. Siapa pun boleh memakai bagian Dukungan tambahan dan melewati Pertanyaan 4.','Pertanyaan Tantangan bersifat opsional.',('Siswa kelas 4–5 boleh','Siapa pun boleh')),
'ja':('チャレンジ（やりたい人だけ）','追加サポート（使いたい人だけ）','：','メインの課題は全員同じです。「Challenge（チャレンジ）」と「Extra Support（追加サポート）」は自由参加で、だれでも使えます。','「Challenge（チャレンジ）」の部分はやりたい人だけで大丈夫です。「Extra support（追加サポート）」の部分と文の書き出し例は、使いたい人ならだれでも使えます。','「Challenge（チャレンジ）」の部分はやりたい人だけで大丈夫です。「Extra support（追加サポート）」の部分はだれでも使えて、その場合は質問4を飛ばしてもかまいません。','「Challenge（チャレンジ）」の質問はやりたい人だけで大丈夫です。',('4〜5年生は、','だれでも、')),
'ne':('ऐच्छिक चुनौती','ऐच्छिक थप सहयोग',':','सबैले उही मुख्य काम गर्छन्। चुनौती र थप सहयोगका भागहरू ऐच्छिक हुन्, र जो कोहीले पनि प्रयोग गर्न सक्छन्।','चुनौती खण्ड ऐच्छिक हो। थप सहयोग खण्ड र वाक्य सुरु गर्ने शब्दहरू चाहने जो कोहीका लागि हुन्।','चुनौती खण्ड ऐच्छिक हो। जो कोहीले पनि थप सहयोग खण्ड प्रयोग गर्न र प्रश्न 4 छोड्न सक्छन्।','चुनौती प्रश्नहरू ऐच्छिक हुन्।',('कक्षा 4–5 का विद्यार्थीले','जो कोहीले पनि')),
'sw':('Changamoto ya hiari','Msaada zaidi wa hiari',':','Kila mtu anafanya kazi kuu ileile. Sehemu za Changamoto na Msaada zaidi ni za hiari, na mtu yeyote anaweza kuzitumia.','Sehemu ya Changamoto ni ya hiari. Sehemu ya Msaada zaidi na vianzio vya sentensi vipo kwa yeyote anayevitaka.','Sehemu ya Changamoto ni ya hiari. Mtu yeyote anaweza kutumia sehemu ya Msaada zaidi na kuruka Swali la 4.','Maswali ya Changamoto ni ya hiari.',('Wanafunzi wa darasa la 4–5 wanaweza','Mtu yeyote anaweza')),
'ur':('اختیاری چیلنج','اختیاری اضافی مدد',':','سب ایک جیسا بنیادی کام کرتے ہیں۔ چیلنج اور اضافی مدد والے حصے اختیاری ہیں، اور کوئی بھی انہیں استعمال کر سکتا ہے۔','چیلنج والا حصہ اختیاری ہے۔ اضافی مدد والا حصہ اور جملے شروع کرنے کے نمونے ہر اس شخص کے لیے ہیں جو انہیں استعمال کرنا چاہے۔','چیلنج والا حصہ اختیاری ہے۔ کوئی بھی اضافی مدد والا حصہ استعمال کر سکتا ہے اور سوال 4 چھوڑ سکتا ہے۔','چیلنج والے سوال اختیاری ہیں۔',('گریڈ 4–5 کے طلبہ','آپ چاہیں تو')),
'zh':('选做的挑战','可选的额外帮助','：','每个人做的主要内容都一样。挑战 (Challenge) 和额外帮助 (Extra Support) 部分都是选做的，任何人都可以使用。','挑战部分 (Challenge) 是选做的。额外帮助部分 (Extra support) 和句子开头，谁想用都可以用。','挑战部分 (Challenge) 是选做的。任何人都可以使用额外帮助部分 (Extra support)，并跳过问题 4。','挑战题 (Challenge) 是选做的。',('4–5 年级的学生','任何人都')),
'am':('አማራጭ ፈተና (Challenge)','አማራጭ ተጨማሪ ድጋፍ (Extra Support)','፦','ሁሉም ሰው አንድ ዓይነት ዋና ሥራ ይሠራል። የፈተና (Challenge) እና የተጨማሪ ድጋፍ (Extra Support) ክፍሎች አማራጭ ናቸው፤ ማንኛውም ሰው ሊጠቀምባቸው ይችላል።','የፈተና ክፍሉ (Challenge) አማራጭ ነው። የተጨማሪ ድጋፍ (Extra support) ክፍሉና የዓረፍተ ነገር መጀመሪያዎቹ ለሚፈልግ ሁሉ የተዘጋጁ ናቸው።','የፈተና ክፍሉ (Challenge) አማራጭ ነው። ማንኛውም ሰው የተጨማሪ ድጋፍ (Extra support) ክፍሉን መጠቀምና ጥያቄ 4ን መዝለል ይችላል።','የፈተና ጥያቄዎቹ (Challenge) አማራጭ ናቸው።',('ከ4–5 ክፍል ተማሪዎች','ማንኛውም ሰው')),
}
bodies=[l.rstrip('\n') for l in open('new_en.txt') if l.strip()]
END=r'(?<=[.。।۔።])\s*'
def first2(s): # cut first sentence
    p=re.split(r'(?<=[.。።।۔])\s*',s,maxsplit=1); return p
out={}
for l,(OC,OS,col,S,T138,T147,Q1,(a,b)) in X.items():
    C=json.load(open(R+f'courses/{l}.json')); N={}
    oldch={};oldsu={}
    def find(st): 
        r=[k for k in C if k.startswith(st)]; assert len(r)==1,(st,len(r)); return r[0]
    for en in bodies:
        if en.startswith('Everyone does the same'): N[en]=S; continue
        if en.startswith('Answer all four'):
            skip='skip Question 4' in en
            o=C[find('Answer all four questions in the boxes. Grades 6–8: also complete the Challenge section. Grades 4–5: use the Extra support section and '+('skip' if skip else 'sentence'))]
            head=re.split(r'(?<=[.。।۔።])\s*',o,maxsplit=1)[0]
            N[en]=head+('' if l=='ja' or l=='zh' else ' ')+(T147 if skip else T138); continue
        if en.startswith('To start, open the document'):
            o=C[find('To start, open the document and make your own copy (File > Make a copy). Type your answers in the boxes. Students in grades 6–8 should also answer the Challenge questions. Students in grades 4–5 can use the '+('Extra' if 'animal' in en else 'fill-in'))]
            m=[x for x in re.split(r'(?<=[.。።।۔])',o)]
            i=[n for n,x in enumerate(m) if re.search(r'6[–〜]8',x)]; assert len(i)==1,(l,m)
            lead=re.match(r'\s*',m[i[0]])[0]; m[i[0]]=lead+Q1; o=''.join(m); assert a in o,(l,o); N[en]=o.replace(a,b); continue
        if en.startswith('Want some help'):
            o=C[find('Grades 4–5: look for the Extra')]; N[en]=o.replace('4〜5年生は、','ヒントがほしい人は、') if l=='ja' else re.sub(r'^.*?\s?[:：፦]',lambda m:OS+col,o,count=1); continue
        if en.startswith("Don't use real names"):
            o=C[find('Grades 4–5:¦Your poster')].split('¦')[1]; p=first2(o); assert len(p)==2; N[en]=p[1]; continue
        if en.startswith('Optional challenge: '):
            o=C[find('Grades 6–8: complete the Chall' if 'complete' in en else 'Grades 6–8: try the optional')]
            p=o.split('¦'); N[en]='¦'.join(re.sub(r'^.*?\s?[:：፦]',lambda m:x+col,q,count=1) for q,x in zip(p,(OC,OS))); continue
        lab,_,body=en.partition('¦')
        key=json.load(open('pairs.json'))[en]
        o=C[find(key)].split('¦',1)[1]
        if 'two red flags' in en: o=first2(o)[0]
        N[en]=(OC if 'challenge' in lab else OS)+col+'¦'+o
    for k,v in N.items():
        assert k.count('¦')==v.count('¦'),(l,k,v)
        if re.search(r'6[–〜]8|(?<![\d])4[–〜]5',v) and '4–6' not in k: print('GRADE?',l,v[:200])
    out[l]=N
json.dump(out,open('upd_courses.json','w'),ensure_ascii=False,indent=0); print({l:len(v) for l,v in out.items()})
if len(sys.argv)>1:
    for k,v in out[sys.argv[1]].items(): print(v)
