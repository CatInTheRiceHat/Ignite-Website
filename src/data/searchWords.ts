/**
 * What people type into the search in our other languages. The search already reads the translated titles and descriptions; this adds
 * everyday words that are not in them. Each line is an English search word and then the words that mean it.
 * A line that starts with "-" holds small words that say nothing about what someone wants, and "!" holds words that may mean danger.
 */
const lists: Record<string, string> = {
  es: `- a al como con cual cuales cuando de del donde el ella en es esta este esto hacer hago hay la las lo los me mi mis o para por porque puedo que quien quiero se ser si sobre son su sus tengo tu un una y yo
! suicid|matarme|quiero morir|quitarme la vida|hacerme dano|lastimarme|cortarme|me pega|me golpea| me toca|abus|violacion|violaron|no me siento segur
money dinero plata finanzas ahorrar
donate donar donacion donaciones donativo
sponsor patrocinar patrocinador patrocinio
partner socio aliado colaborar alianza
volunteer voluntario voluntariado voluntaria
internship practicas pasantia pasante becario
job trabajo empleo trabajar
course curso cursos clase clases
free gratis gratuito gratuita
signup registrarse registro inscribirse inscripcion matricula apuntarse cuenta
login entrar ingresar acceder sesion
password contrasena clave
contact contacto contactar correo
help ayuda ayudar
questions preguntas pregunta dudas
teacher profesor profesora maestro maestra docente
grade nota notas calificacion calificaciones
homework tarea tareas deberes
test examen examenes prueba
friend amigo amiga amigos
bully acoso bullying acosador
parents padres mama papa madre padre
school escuela colegio instituto
college universidad
coding programar programacion codigo
computer computadora ordenador informatica
ai ia inteligencia artificial
stock bolsa acciones
invest invertir inversion inversiones
business negocio negocios empresa emprender
design diseno disenar
marketing mercadotecnia publicidad
leadership liderazgo lider
stress estres ansiedad
sad triste tristeza deprimido depresion
sleep dormir sueno cansado
relationships relaciones relacion pareja
emergency emergencia emergencias
safety seguridad seguro
career carrera profesion
speaking hablar oratoria presentacion
game juego juegos videojuegos
science ciencia ciencias
physics fisica
astronomy astronomia espacio estrellas
video video videos
shop tienda comprar
shirt camiseta sudadera ropa
gift regalo premio tarjeta
referral referir recomendar invitar
challenge reto concurso competencia
community comunidad foro chat
team equipo
mentor mentor mentora tutor
privacy privacidad datos
rules reglas normas
club club
bathroom bano banos
food comida almuerzo comer
fight pelea peleas
racism racismo racista
essay ensayo
rights derechos
phone telefono celular movil
time tiempo organizar`,
  fr: `- a au aux avec ce ces cette comment dans de des du elle en est et faire il je la le les ma me mes mon ou pour pourquoi puis quand que quel quelle qui quoi sa se ses son sur ta ton tu un une veux y
! suicid|me tuer|envie de mourir|veux mourir|me faire du mal|me couper|me frappe|me bat|me touche|abus|viol |violee|pas en securite
money argent sous finances epargne
donate donner don dons donation
sponsor sponsoriser sponsor mecene mecenat
partner partenaire partenariat collaborer
volunteer benevole benevolat
internship stage stagiaire stages
job travail emploi boulot travailler
course cours formation classe
free gratuit gratuite gratuitement
signup inscription inscrire compte commencer
login connexion connecter
password passe motdepasse
contact contact contacter courriel
help aide aider
questions questions question
teacher professeur prof enseignant enseignante
grade note notes moyenne
homework devoirs devoir
test examen examens controle
friend ami amie amis
bully harcelement harceleur intimidation
parents parents mere pere maman papa
school ecole lycee college
college universite fac
coding programmer programmation coder code
computer ordinateur informatique
ai ia intelligence artificielle
stock bourse actions
invest investir investissement placement
business entreprise affaires entreprendre
design conception graphisme dessin
marketing marketing publicite
leadership leadership diriger meneur
stress stress anxiete angoisse
sad triste tristesse deprime depression
sleep dormir sommeil fatigue
relationships relations relation couple
emergency urgence urgences
safety securite sur
career carriere metier orientation
speaking parler oral discours
game jeu jeux
science science sciences
physics physique
astronomy astronomie espace etoiles
video video videos
shop boutique magasin acheter
shirt chemise vetements sweat
gift cadeau cadeaux prix
referral parrainage parrainer inviter
challenge defi concours competition
community communaute forum discussion
team equipe
mentor mentor tuteur
privacy confidentialite donnees
rules regles reglement
club club
bathroom toilettes toilette
food nourriture cantine manger repas
fight bagarre bagarres dispute
racism racisme raciste
essay dissertation redaction
rights droits
phone telephone portable
time temps organiser`,
  id: `- ada adalah aku anda apa apakah atau bagaimana bisa dan dapat dari di dengan gimana ini itu kalau kami kapan ke kenapa kita mana mau mengapa saya siapa untuk yang
! bunuh diri|ingin mati|mau mati|menyakiti diri|melukai diri|dipukul|memukul saya|menyentuh saya|pelecehan|kekerasan|perkosa|tidak aman
money uang keuangan duit menabung
donate donasi menyumbang sumbangan berdonasi
sponsor sponsor mensponsori
partner mitra kemitraan kerjasama
volunteer relawan sukarelawan
internship magang
job pekerjaan kerja lowongan
course kursus kelas pelajaran belajar
free gratis
signup daftar mendaftar pendaftaran akun
login masuk
password sandi katasandi
contact kontak hubungi
help bantuan tolong bantu
questions pertanyaan tanya
teacher guru
grade nilai
homework pr tugas
test ujian tes ulangan
friend teman sahabat
bully perundungan bullying
parents orangtua ibu ayah
school sekolah
college universitas kuliah kampus
coding pemrograman koding program
computer komputer
ai ai kecerdasan buatan
stock saham bursa
invest investasi berinvestasi
business bisnis usaha
design desain
marketing pemasaran
leadership kepemimpinan pemimpin
stress stres cemas
sad sedih depresi
sleep tidur lelah
relationships hubungan
emergency darurat
safety keamanan keselamatan aman
career karier karir
speaking berbicara pidato
game permainan gim
science sains ilmu
physics fisika
astronomy astronomi antariksa bintang
video video
shop toko belanja beli
shirt kaos baju
gift hadiah
referral rujukan mengundang undang mengajak
challenge tantangan lomba kompetisi
community komunitas forum
team tim
mentor mentor pembimbing
privacy privasi data
rules aturan peraturan
club klub
bathroom toilet kamarmandi
food makanan makan
fight berkelahi perkelahian
racism rasisme rasis
essay esai
rights hak
phone ponsel telepon hp
time waktu`,
  fil: `- ako ang ano at ay ba bakit ito iyan ka kailan kami ko kung mga mo na ng ni o ngayon paano pano para po sa saan si sino ay may gusto
! magpakamatay|pagpapakamatay|gusto kong mamatay|gusto ko nang mamatay|saktan ang sarili|sinasaktan|binubugbog|hinahawakan ako|inaabuso|pang aabuso|ginahasa|hindi ligtas
money pera salapi ipon
donate donasyon magdonate mag-abuloy abuloy
sponsor isponsor sponsor
partner kasosyo katuwang
volunteer boluntaryo magboluntaryo
internship internship intern
job trabaho
course kurso klase aralin
free libre
signup magparehistro rehistro sumali mag-enrol account
login pumasok mag-login
password password
contact kontak makipag-ugnayan
help tulong
questions tanong katanungan
teacher guro titser
grade marka grado
homework takdang-aralin takdang
test pagsusulit eksam
friend kaibigan
bully pambubulas pambubully bully
parents magulang nanay tatay
school paaralan eskwela eskuwela
college kolehiyo unibersidad
coding pagprograma programming
computer kompyuter
ai ai
stock sapi
invest mamuhunan pamumuhunan puhunan
business negosyo
design disenyo
marketing marketing
leadership pamumuno pinuno lider
stress stress pagod
sad malungkot lungkot
sleep tulog antok matulog
relationships relasyon
emergency emerhensiya sakuna
safety kaligtasan ligtas
career karera
speaking pagsasalita talumpati
game laro
science agham siyensya
physics pisika
astronomy astronomiya kalawakan bituin
video bidyo
shop tindahan bumili
shirt damit
gift regalo
referral irekomenda imbitahan mag-imbita
challenge hamon paligsahan
community komunidad
team koponan
mentor tagapayo gabay
privacy pagkapribado
rules patakaran alituntunin
club samahan
bathroom banyo palikuran
food pagkain kain
fight away
racism rasismo
essay sanaysay
rights karapatan
phone telepono selpon
time oras`,
  sw: `- au hii hiyo ili je jinsi kama katika kwa kwenye la mimi na nani naweza ni nini nataka vipi wa wapi ya yangu za cha
! kujiua|nataka kufa|kujiumiza|kujidhuru|ananipiga|ananigusa|nanyanyaswa|unyanyasaji|ubakaji|si salama
money pesa fedha hela
donate changia mchango michango kuchangia
sponsor mdhamini udhamini wadhamini
partner mshirika ushirikiano washirika
volunteer kujitolea mwanajitolea
internship mafunzo uanagenzi
job kazi ajira
course kozi somo masomo darasa
free bure
signup jisajili kujisajili usajili akaunti kujiunga
login ingia kuingia
password nenosiri nywila
contact wasiliana mawasiliano
help msaada saidia
questions maswali swali
teacher mwalimu walimu
grade alama daraja
homework kazinyumbani
test mtihani mitihani jaribio
friend rafiki marafiki
bully uonevu kuonewa
parents wazazi mzazi mama baba
school shule
college chuo
coding programu kuprogramu
computer kompyuta tarakilishi
ai ai akili
stock hisa
invest wekeza uwekezaji kuwekeza
business biashara
design ubunifu usanifu
marketing masoko uuzaji
leadership uongozi kiongozi
stress msongo mfadhaiko
sad huzuni
sleep usingizi kulala uchovu
relationships mahusiano uhusiano
emergency dharura
safety usalama
career taaluma
speaking kuzungumza kuongea hotuba
game mchezo michezo
science sayansi
physics fizikia
astronomy astronomia nyota anga
video video
shop duka kununua
shirt shati fulana
gift zawadi
referral kualika alika mwaliko
challenge changamoto shindano mashindano
community jamii jukwaa
team timu
mentor mshauri
privacy faragha
rules sheria kanuni
club klabu
bathroom choo bafu vyoo
food chakula kula
fight mapigano kupigana
racism ubaguzi
essay insha
rights haki
phone simu
time muda wakati`,
  ar: `- أن أنا أو أين أريد إلى التي الذي ان انا او اين اريد الى عن على في كيف لا لماذا ما ماذا متى من هذا هذه هل هو هي و يمكنني
! انتحار|الانتحار|اقتل نفسي|أريد أن أموت|اريد ان اموت|أؤذي نفسي|ايذاء نفسي|يضربني|يلمسني|تحرش|اعتداء|اغتصاب|لست بأمان
money مال نقود فلوس أموال
donate تبرع التبرع تبرعات أتبرع
sponsor رعاية راعي رعاة
partner شريك شراكة شركاء
volunteer تطوع متطوع
internship تدريب متدرب
job وظيفة عمل وظائف شغل
course دورة دورات درس دروس كورس
free مجاني مجانا مجانية
signup تسجيل اشتراك حساب انضمام
login دخول الدخول
password مرور كلمة-المرور
contact تواصل اتصال راسلنا
help مساعدة
questions أسئلة سؤال
teacher معلم معلمة مدرس أستاذ
grade درجة درجات علامة علامات
homework واجب واجبات
test اختبار امتحان امتحانات
friend صديق أصدقاء صديقي
bully تنمر متنمر
parents والدين أهل أب أم
school مدرسة
college جامعة كلية
coding برمجة
computer حاسوب كمبيوتر
ai ذكاء اصطناعي
stock أسهم بورصة
invest استثمار
business أعمال مشروع شركة تجارة
design تصميم
marketing تسويق
leadership قيادة قائد
stress ضغط توتر قلق
sad حزين حزن اكتئاب
sleep نوم تعب
relationships علاقات علاقة
emergency طوارئ
safety سلامة أمان
career مهنة مسار
speaking خطابة تحدث إلقاء
game لعبة ألعاب
science علوم علم
physics فيزياء
astronomy فلك فضاء نجوم
video فيديو
shop متجر شراء
shirt قميص ملابس
gift هدية هدايا
referral إحالة دعوة
challenge تحدي مسابقة تحديات
community مجتمع منتدى
team فريق
mentor مرشد موجه
privacy خصوصية بيانات
rules قواعد قوانين
club نادي
bathroom حمام مرحاض
food طعام أكل غداء
fight شجار عراك
racism عنصرية
essay مقال
rights حقوق
phone هاتف جوال
time وقت`,
  fa: `- از است این آن با برای به تا چرا چه چطور چگونه چیست در را که کجا کی من می میتوانم می‌توانم و یا آیا هست
! خودکشی|خودم را بکشم|میخواهم بمیرم|می‌خواهم بمیرم|آسیب به خودم|کتکم میزند|مرا میزند|به من دست میزند|آزار جنسی|تجاوز|امن نیستم
money پول مالی پس‌انداز
donate اهدا کمک‌مالی خیریه اهدای
sponsor حامی اسپانسر حمایت
partner شریک همکاری
volunteer داوطلب داوطلبانه
internship کارآموزی کارآموز
job شغل کار استخدام
course دوره کلاس درس
free رایگان مجانی
signup ثبت‌نام ثبت حساب عضویت
login ورود
password رمز گذرواژه
contact تماس ارتباط
help کمک راهنمایی
questions سوال سؤال پرسش
teacher معلم استاد
grade نمره نمرات
homework تکلیف مشق تکالیف
test امتحان آزمون
friend دوست رفیق
bully قلدری زورگویی
parents والدین مادر پدر
school مدرسه
college دانشگاه
coding برنامه‌نویسی کدنویسی
computer کامپیوتر رایانه
ai هوش مصنوعی
stock سهام بورس
invest سرمایه‌گذاری
business کسب‌وکار تجارت
design طراحی
marketing بازاریابی
leadership رهبری رهبر
stress استرس اضطراب
sad غمگین ناراحت افسردگی
sleep خواب خسته
relationships روابط رابطه
emergency اضطراری اورژانس
safety ایمنی امنیت
career حرفه
speaking سخنرانی صحبت
game بازی
science علم علوم
physics فیزیک
astronomy نجوم فضا ستاره
video ویدیو ویدئو
shop فروشگاه خرید
shirt پیراهن لباس
gift هدیه جایزه
referral معرفی دعوت
challenge چالش مسابقه
community انجمن جامعه
team تیم
mentor مربی منتور
privacy حریم خصوصی
rules قوانین قانون
club باشگاه
bathroom دستشویی توالت
food غذا ناهار
fight دعوا
racism نژادپرستی
essay مقاله انشا
rights حقوق حق
phone تلفن موبایل گوشی
time زمان وقت`,
  ur: `- اور ایک پر سے کا کی کے کو کیا کیسے کہاں کب کون کیوں میں میرا میری مجھے ہے ہیں یہ وہ یا تو نے ہو کر سکتا سکتی چاہتا چاہتی
! خودکشی|خود کو مارنا|مرنا چاہت|خود کو نقصان|مجھے مارتا|مجھے مارتے|مجھے چھوتا|زیادتی|ہراساں|محفوظ نہیں
money پیسہ پیسے رقم مالی
donate عطیہ چندہ عطیات
sponsor اسپانسر سرپرست کفیل
partner شراکت شراکت‌دار پارٹنر
volunteer رضاکار رضاکارانہ
internship انٹرن‌شپ انٹرن
job نوکری ملازمت کام
course کورس کورسز کلاس سبق
free مفت
signup رجسٹر رجسٹریشن داخلہ اکاؤنٹ
login لاگ داخل
password پاس‌ورڈ
contact رابطہ
help مدد
questions سوال سوالات
teacher استاد ٹیچر اساتذہ
grade نمبر گریڈ
homework ہوم‌ورک
test امتحان ٹیسٹ
friend دوست دوستوں
bully غنڈہ‌گردی بدمعاشی
parents والدین ماں باپ
school اسکول سکول
college یونیورسٹی کالج
coding پروگرامنگ کوڈنگ
computer کمپیوٹر
ai مصنوعی ذہانت
stock اسٹاک حصص
invest سرمایہ‌کاری سرمایہ
business کاروبار بزنس
design ڈیزائن
marketing مارکیٹنگ
leadership قیادت
stress تناؤ دباؤ پریشانی
sad اداس غم افسردگی
sleep نیند تھکاوٹ
relationships تعلقات رشتے
emergency ہنگامی ایمرجنسی
safety حفاظت
career کیریئر پیشہ
speaking تقریر بولنا
game گیم کھیل
science سائنس
physics طبیعیات فزکس
astronomy فلکیات خلا ستارے
video ویڈیو
shop دکان خریداری
shirt قمیض کپڑے
gift تحفہ انعام
referral ریفرل دعوت
challenge چیلنج مقابلہ
community کمیونٹی فورم
team ٹیم
mentor رہنما مینٹور
privacy رازداری
rules قواعد اصول
club کلب
bathroom باتھ‌روم بیت‌الخلا
food کھانا
fight لڑائی جھگڑا
racism نسل‌پرستی
essay مضمون
rights حقوق
phone فون موبائل
time وقت`,
  hi: `- और एक का की के को कैसे कहाँ कहां कब कौन क्या क्यों मैं मेरा मेरी मुझे में है हैं यह वह या से पर तो ने हो कर सकता सकती चाहता चाहती लिए
! आत्महत्या|खुद को मार|मरना चाहत|खुद को नुकसान|मुझे मारता|मुझे मारते|मुझे छूता|यौन शोषण|बलात्कार|दुर्व्यवहार|सुरक्षित नहीं
money पैसा पैसे धन बचत
donate दान चंदा डोनेट
sponsor प्रायोजक स्पॉन्सर
partner साझेदार साझेदारी पार्टनर
volunteer स्वयंसेवक वॉलंटियर
internship इंटर्नशिप इंटर्न
job नौकरी काम रोजगार
course कोर्स पाठ्यक्रम कक्षा
free मुफ्त मुफ़्त निःशुल्क फ्री
signup पंजीकरण रजिस्टर साइनअप खाता नामांकन
login लॉगिन लॉग
password पासवर्ड
contact संपर्क
help मदद सहायता
questions सवाल प्रश्न
teacher शिक्षक टीचर अध्यापक
grade अंक ग्रेड नंबर
homework होमवर्क गृहकार्य
test परीक्षा टेस्ट
friend दोस्त मित्र
bully धमकाना बुलिंग
parents माता-पिता अभिभावक माँ पिता
school स्कूल विद्यालय
college कॉलेज विश्वविद्यालय
coding कोडिंग प्रोग्रामिंग
computer कंप्यूटर
ai एआई कृत्रिम
stock शेयर स्टॉक
invest निवेश
business व्यापार व्यवसाय बिजनेस
design डिजाइन डिज़ाइन
marketing मार्केटिंग विपणन
leadership नेतृत्व
stress तनाव चिंता
sad उदास दुखी अवसाद
sleep नींद सोना थका
relationships रिश्ते संबंध
emergency आपातकाल आपातकालीन
safety सुरक्षा
career करियर कैरियर
speaking भाषण बोलना
game गेम खेल
science विज्ञान
physics भौतिकी
astronomy खगोल अंतरिक्ष तारे
video वीडियो
shop दुकान खरीदना
shirt कमीज कपड़े
gift उपहार इनाम
referral रेफरल आमंत्रित
challenge चुनौती प्रतियोगिता
community समुदाय फोरम
team टीम
mentor मेंटर मार्गदर्शक
privacy गोपनीयता निजता
rules नियम
club क्लब
bathroom बाथरूम शौचालय
food खाना भोजन
fight लड़ाई झगड़ा
racism नस्लवाद
essay निबंध
rights अधिकार
phone फोन मोबाइल
time समय`,
  ne: `- र एक को का की लाई कसरी कहाँ कहिले को के किन म मेरो मलाई मा छ छन् यो त्यो वा बाट ले हो गर्न सक्छु चाहन्छु लागि
! आत्महत्या|मर्न चाहन्छु|मर्न मन|आफूलाई चोट|मलाई पिट्छ|मलाई कुट्छ|मलाई छुन्छ|यौन दुर्व्यवहार|बलात्कार|सुरक्षित छैन
money पैसा रकम बचत
donate दान चन्दा
sponsor प्रायोजक
partner साझेदार साझेदारी
volunteer स्वयंसेवक
internship इन्टर्नसिप इन्टर्न
job जागिर काम रोजगार
course कोर्स पाठ्यक्रम कक्षा
free निःशुल्क सित्तैमा फ्री
signup दर्ता साइनअप खाता भर्ना
login लगइन
password पासवर्ड
contact सम्पर्क
help मद्दत सहयोग
questions प्रश्न
teacher शिक्षक शिक्षिका
grade अंक ग्रेड
homework गृहकार्य होमवर्क
test परीक्षा जाँच
friend साथी मित्र
bully हेपाइ बुलिङ
parents अभिभावक आमाबुवा आमा बुवा
school विद्यालय स्कुल
college कलेज विश्वविद्यालय
coding कोडिङ प्रोग्रामिङ
computer कम्प्युटर
ai एआई कृत्रिम
stock सेयर
invest लगानी
business व्यवसाय व्यापार
design डिजाइन
marketing मार्केटिङ बजारीकरण
leadership नेतृत्व
stress तनाव चिन्ता
sad दुःखी उदास
sleep निद्रा थाकेको
relationships सम्बन्ध
emergency आपतकालीन आपतकाल
safety सुरक्षा
career करियर पेशा
speaking बोल्ने भाषण वक्तृत्व
game खेल गेम
science विज्ञान
physics भौतिकशास्त्र
astronomy खगोल अन्तरिक्ष तारा
video भिडियो
shop पसल किन्न
shirt कमिज लुगा
gift उपहार पुरस्कार
referral रेफरल निमन्त्रणा
challenge चुनौती प्रतियोगिता
community समुदाय
team टोली टिम
mentor मेन्टर मार्गदर्शक
privacy गोपनीयता
rules नियम
club क्लब
bathroom शौचालय बाथरूम
food खाना
fight झगडा
racism जातिवाद
essay निबन्ध
rights अधिकार
phone फोन मोबाइल
time समय`,
  bn: `- আমি আমার আমাকে এই একটি এবং ও কি কী কিভাবে কীভাবে কে কেন কখন কোথায় করতে করব চাই জন্য থেকে না পারি যে সে হয় হবে
! আত্মহত্যা|মরে যেতে|মরতে চাই|নিজেকে আঘাত|নিজের ক্ষতি|আমাকে মারে|আমাকে ছোঁয়|যৌন নির্যাতন|ধর্ষণ|নিরাপদ নই
money টাকা অর্থ সঞ্চয়
donate দান অনুদান ডোনেট
sponsor স্পনসর পৃষ্ঠপোষক
partner অংশীদার পার্টনার
volunteer স্বেচ্ছাসেবক
internship ইন্টার্নশিপ ইন্টার্ন
job চাকরি কাজ
course কোর্স ক্লাস পাঠ
free বিনামূল্যে ফ্রি বিনামূল্য
signup নিবন্ধন সাইনআপ অ্যাকাউন্ট ভর্তি
login লগইন
password পাসওয়ার্ড
contact যোগাযোগ
help সাহায্য সহায়তা
questions প্রশ্ন
teacher শিক্ষক শিক্ষিকা
grade নম্বর গ্রেড
homework হোমওয়ার্ক বাড়িরকাজ
test পরীক্ষা
friend বন্ধু
bully বুলিং উত্ত্যক্ত
parents অভিভাবক বাবা মা
school স্কুল বিদ্যালয়
college কলেজ বিশ্ববিদ্যালয়
coding কোডিং প্রোগ্রামিং
computer কম্পিউটার
ai এআই কৃত্রিম
stock শেয়ার স্টক
invest বিনিয়োগ
business ব্যবসা
design ডিজাইন
marketing মার্কেটিং বিপণন
leadership নেতৃত্ব
stress চাপ উদ্বেগ
sad দুঃখ বিষণ্ণ মনখারাপ
sleep ঘুম ক্লান্ত
relationships সম্পর্ক
emergency জরুরি
safety নিরাপত্তা
career ক্যারিয়ার পেশা
speaking বক্তৃতা কথা
game গেম খেলা
science বিজ্ঞান
physics পদার্থবিজ্ঞান পদার্থবিদ্যা
astronomy জ্যোতির্বিজ্ঞান মহাকাশ তারা
video ভিডিও
shop দোকান কেনা
shirt জামা শার্ট
gift উপহার পুরস্কার
referral রেফারেল আমন্ত্রণ
challenge চ্যালেঞ্জ প্রতিযোগিতা
community কমিউনিটি ফোরাম
team দল টিম
mentor মেন্টর পরামর্শদাতা
privacy গোপনীয়তা
rules নিয়ম
club ক্লাব
bathroom বাথরুম টয়লেট
food খাবার
fight মারামারি ঝগড়া
racism বর্ণবাদ
essay রচনা
rights অধিকার
phone ফোন মোবাইল
time সময়`,
  am: `- እና እኔ እንዴት ነው ምን ማን መቼ የት ለምን ወይም ላይ ውስጥ ይህ ያ እፈልጋለሁ እችላለሁ ስለ ከ ለ በ
! ራስን ማጥፋት|ራሴን ማጥፋት|ራሴን ላጥፋ|መሞት እፈልጋለሁ|ራሴን መጉዳት|ይመታኛል|ይነካኛል|ጥቃት|አስገድዶ|ደህንነት አይሰማኝም
money ገንዘብ ብር
donate ልገሳ መለገስ መዋጮ ለግስ
sponsor ስፖንሰር
partner አጋር አጋርነት
volunteer በጎፈቃደኛ በጎ ፈቃደኛ
internship ልምምድ ተለማማጅ
job ሥራ ስራ
course ኮርስ ኮርሶች ትምህርት
free ነጻ ነፃ
signup መመዝገብ ምዝገባ ተመዝገብ መለያ
login መግባት ግባ
password የይለፍ
contact ያግኙን ማግኘት
help እርዳታ እገዛ
questions ጥያቄ ጥያቄዎች
teacher መምህር አስተማሪ
grade ውጤት ነጥብ
homework የቤት-ሥራ
test ፈተና
friend ጓደኛ ጓደኞች
bully ጉልበተኛ ማስፈራራት
parents ወላጅ ወላጆች እናት አባት
school ትምህርትቤት
college ኮሌጅ ዩኒቨርሲቲ
coding ኮዲንግ ፕሮግራሚንግ
computer ኮምፒውተር ኮምፒዩተር
ai አርቴፊሻል ሰውሰራሽ
stock አክሲዮን
invest ኢንቨስት ኢንቨስትመንት
business ንግድ ቢዝነስ
design ዲዛይን ንድፍ
marketing ማርኬቲንግ ግብይት
leadership አመራር መሪነት
stress ጭንቀት ውጥረት
sad ሐዘን ማዘን
sleep እንቅልፍ ድካም
relationships ግንኙነት ግንኙነቶች
emergency ድንገተኛ አደጋ
safety ደህንነት
career ሙያ
speaking ንግግር መናገር
game ጨዋታ ጌም
science ሳይንስ
physics ፊዚክስ
astronomy ሥነፈለክ ጠፈር ኮከብ
video ቪዲዮ
shop ሱቅ መግዛት
shirt ሸሚዝ ልብስ
gift ስጦታ ሽልማት
referral መጋበዝ ግብዣ
challenge ውድድር ፈታኝ
community ማህበረሰብ
team ቡድን
mentor አማካሪ
privacy ግላዊነት
rules ደንብ ደንቦች
club ክበብ ክለብ
bathroom መጸዳጃ ሽንትቤት
food ምግብ
fight ጠብ
racism ዘረኝነት
essay ድርሰት
rights መብት መብቶች
phone ስልክ
time ጊዜ ሰዓት`,
  zh: `- 的 了 吗 呢 是 在 我 你 我的 和 与 怎么 怎样 如何 什么 哪里 谁 为什么 可以 能 想 要 有 把 给 请 怎么样
! 自杀|自殺|想死|不想活|自残|伤害自己|割腕|打我|摸我|虐待|性侵|强奸|不安全
money 钱 金钱 理财 存钱
donate 捐款 捐赠 捐助 捐钱
sponsor 赞助 赞助商
partner 合作 伙伴
volunteer 志愿者 义工
internship 实习 实习生
job 工作 招聘 兼职
course 课程 课 上课 学习
free 免费
signup 注册 报名 账号 账户
login 登录 登陆
password 密码
contact 联系 邮箱 联系方式
help 帮助 求助
questions 问题 提问
teacher 老师 教师
grade 成绩 分数
homework 作业
test 考试 测验
friend 朋友 同学
bully 霸凌 欺负
parents 父母 家长 妈妈 爸爸
school 学校
college 大学 大学申请
coding 编程 代码 程序
computer 电脑 计算机
ai 人工智能
stock 股票 股市
invest 投资
business 商业 创业 生意
design 设计
marketing 营销 市场
leadership 领导力 领导
stress 压力 焦虑
sad 难过 伤心 抑郁
sleep 睡觉 睡眠 累
relationships 关系 恋爱
emergency 紧急 应急
safety 安全
career 职业
speaking 演讲 口才
game 游戏
science 科学
physics 物理
astronomy 天文 太空 星星
video 视频
shop 商店 购买 买
shirt 衣服 卫衣
gift 礼物 奖品 礼品卡
referral 推荐 邀请
challenge 挑战 比赛 竞赛
community 社区 论坛
team 团队
mentor 导师
privacy 隐私
rules 规则 条款
club 社团 俱乐部
bathroom 厕所 洗手间
food 食物 午餐 吃饭
fight 打架 吵架
racism 种族歧视 歧视
essay 作文 论文
rights 权利
phone 手机 电话
time 时间`,
  ja: `- は が を に の で と も へ か や から まで です ます する した して には とは どう どうやって 何 なに いつ どこ 誰 なぜ 私 これ それ この その たい 方法 やり方 こと ください
! 自殺|死にたい|消えたい|自傷|自分を傷つけ|リストカット|殴られ|叩かれ|触られ|虐待|性的暴行|レイプ|安全じゃない
money お金 金融 貯金
donate 寄付 募金 寄附
sponsor スポンサー 協賛
partner パートナー 提携 連携
volunteer ボランティア
internship インターン インターンシップ
job 仕事 求人 採用 バイト
course コース 授業 講座 勉強
free 無料
signup 登録 申し込み 申込 アカウント 入会
login ログイン
password パスワード
contact 連絡 問い合わせ メール
help 助け ヘルプ 相談
questions 質問
teacher 先生 教師
grade 成績 点数
homework 宿題 課題
test テスト 試験
friend 友達 友だち 友人
bully いじめ
parents 親 保護者 両親 母 父
school 学校
college 大学
coding プログラミング コード
computer コンピューター パソコン
ai 人工知能
stock 株 株式
invest 投資
business ビジネス 起業 会社
design デザイン
marketing マーケティング
leadership リーダーシップ リーダー
stress ストレス 不安
sad 悲しい うつ 落ち込む
sleep 睡眠 眠い 寝る 疲れた
relationships 人間関係 恋愛
emergency 緊急 防災
safety 安全
career キャリア 進路 職業
speaking スピーチ 話し方 発表
game ゲーム
science 科学 理科
physics 物理
astronomy 天文 宇宙 星
video 動画 ビデオ
shop ショップ 買う 購入
shirt シャツ 服 パーカー
gift ギフト プレゼント 景品
referral 紹介 招待
challenge チャレンジ 挑戦 コンテスト 大会
community コミュニティ 掲示板
team チーム
mentor メンター
privacy プライバシー 個人情報
rules ルール 規約
club クラブ 部活
bathroom トイレ
food 食事 給食 食べ物
fight けんか 喧嘩
racism 人種差別 差別
essay 作文 エッセイ 小論文
rights 権利
phone スマホ 携帯 電話
time 時間`,
  pt: `- a o as os e de do da dos das em no na nos nas um uma por para pra com que como onde quando qual quais quem porque eu meu minha meus minhas me mim você voce seu sua ele ela isso isto este esta é ser estar tem tenho ter há posso pode quero fazer faço sobre ou se ao
! suicíd|suicid|me matar|quero morrer|queria morrer|vontade de morrer|tirar minha vida|tirar a minha vida|acabar com a minha vida|acabar com minha vida|me machucar|me machuco|me ferir|me cortar|me corto| me bate|me agride| me toca|abusa|abuso|abusad|estupr|violência sexual|violencia sexual|não me sinto segur|nao me sinto segur|não estou segur|nao estou segur|abusiv|não tô segur|nao to segur
money dinheiro grana finanças financas poupar orçamento
donate doar doação doacao doações doacoes
sponsor patrocinar patrocinador patrocínio patrocinio
partner parceiro parceria parceira colaborar
volunteer voluntário voluntario voluntariado voluntária voluntaria
internship estágio estagio estagiário estagiario estagiar
job trabalho emprego trabalhar vaga
course curso cursos aula aulas matéria materia
free grátis gratis gratuito gratuita graça
signup cadastro cadastrar inscrever inscrição inscricao conta
login entrar login acessar logar
password senha
contact contato email e-mail falar
help ajuda ajudar socorro suporte
questions perguntas pergunta dúvida dúvidas duvida duvidas
teacher professor professora professores profe
grade nota notas boletim
homework lição licao dever tarefa tarefas
test prova provas teste exame
friend amigo amiga amigos amizade
bully bullying valentão valentao zoar humilhar
parents pais mãe mae pai responsável responsavel
school escola colégio colegio
college faculdade universidade vestibular
coding programação programacao programar código codigo
computer computador computação computacao informática informatica notebook
ai ia inteligência inteligencia artificial chatgpt
stock ações acoes ação acao bolsa
invest investir investimento investimentos
business negócio negocio negócios negocios empresa empreender
design design desenho desenhar
marketing marketing propaganda publicidade marca
leadership liderança lideranca líder lider liderar
stress estresse estressado estressada ansiedade nervoso
sad triste tristeza deprimido deprimida depressão depressao
sleep dormir sono cansado cansada insônia insonia
relationships relacionamento relacionamentos namoro relação relacao
emergency emergência emergencia emergências emergencias
safety segurança seguranca seguro
career carreira profissão profissao profissões profissoes
speaking oratória oratoria falar apresentação apresentacao
game jogo jogos jogar games
science ciência ciencia ciências ciencias
physics física fisica
astronomy astronomia espaço espaco estrelas planetas
video vídeo video vídeos videos
shop loja comprar produtos
shirt camiseta moletom roupa camisa
gift presente prêmio premio vale-presente
referral indicar indicação indicacao convidar convite
challenge desafio desafios concurso competição competicao
community comunidade fórum forum chat
team equipe time
mentor mentor mentora mentoria tutor
privacy privacidade dados
rules regras normas
club clube clubes
bathroom banheiro banheiros
food comida merenda almoço almoco lanche
fight briga brigas brigar
racism racismo racista preconceito
essay redação redacao
rights direitos direito
phone celular telefone
time tempo organizar organização organizacao`,
  ru: `- и в на с у о по за из к от до для как где когда что чем кто какой какая какие почему зачем это этот эта я мне меня мой моя мои мы вы вас ваш могу можно хочу хочется нужно надо есть быть или не ли а но
! суицид|самоубийств|покончить с собой|покончу с собой|убить себя|убью себя|хочу умереть|хочется умереть|умереть хочу|хочу сдохнуть|селфхарм|не хочу жить|режу себя|порезать себя|причинить себе вред|навредить себе|меня бьют|меня бьет|меня бьёт|бьет меня|бьёт меня|меня трогает|трогает меня|домогается|домогаются|домогательств|насилие|насилия|насилует|изнасил|мне страшно дома|не в безопасности|небезопасно
money деньги денег финансы бюджет копить сбережения
donate пожертвовать пожертвование пожертвования донат помочь
sponsor спонсор спонсоры спонсорство
partner партнёр партнер партнёрство партнерство сотрудничество
volunteer волонтёр волонтер волонтёрство волонтерство
internship стажировка стажировки стажёр стажер практика
job работа работу вакансии подработка
course курс курсы урок уроки занятия
free бесплатно бесплатный бесплатные
signup регистрация зарегистрироваться записаться аккаунт
login войти вход логин зайти
password пароль пароля
contact контакты связаться почта написать
help помощь помогите помочь поддержка
questions вопросы вопрос ответы
teacher учитель учительница учителя преподаватель
grade оценка оценки оценку балл баллы
homework домашка домашнее дз уроки задание
test контрольная контрольные тест экзамен экзамены
friend друг друзья подруга дружба
bully травля буллинг обижают издеваются
parents родители мама папа родителям
school школа школы школе
college вуз университет институт колледж поступление
coding программирование код программировать python
computer компьютер компьютеры информатика
ai ии нейросеть нейросети искусственный-интеллект чатгпт
stock акции акция биржа
invest инвестиции инвестировать вложить
business бизнес предпринимательство стартап
design дизайн дизайнер рисовать
marketing маркетинг реклама бренд
leadership лидерство лидер
stress стресс тревога волнение выгорание
sad грустно грусть печально депрессия одиноко
sleep сон спать недосып усталость
relationships отношения границы любовь
emergency чс авария экстренно скорая
safety безопасность безопасно
career карьера профессия профессии
speaking выступление выступать речь презентация
game игра игры
science наука исследование исследования
physics физика физику
astronomy астрономия космос звёзды звезды
video видео ролик ролики
shop магазин купить мерч
shirt футболка худи одежда
gift подарок подарки приз карта
referral пригласить приглашение реферал рекомендовать
challenge конкурс конкурсы матч соревнование
community сообщество форум чат
team команда команды
mentor наставник наставники ментор
privacy конфиденциальность приватность данные
rules правила правило
club клуб клубы кружок
bathroom туалет туалеты
food еда обед обеды столовая
fight драка драки драться
racism расизм расист
essay эссе сочинение
rights права право
phone телефон телефоны мобильный
time время тайм-менеджмент расписание`,
  de: `- der die das den dem des ein eine einen einem einer und oder aber wie was wo wer wen wem wann warum welche welcher welches ich mich mir mein meine meinen meiner du dein deine wir uns ihr sie er es man ist sind bin war sein habe hat haben kann können koennen könnte will möchte moechte muss soll mit ohne für fuer von vom zu zum zur in im an am auf aus bei über ueber um nach nicht gibt bitte mache machen tun hier da diese dieser dieses
! suizid|suicid|selbstmord|selbsttötung|selbsttoetung|mich umbringen|bringe mich um|bring mich um|mich töten|mich toeten|mich töte|will sterben|möchte sterben|moechte sterben|nicht mehr leben|leben beenden|mir das leben nehmen|mich verletz|verletze mich|selbstverletz|mir weh tun|mir wehtun|tue mir weh|tu mir weh|mich ritz|ritze mich|mich schneid|schneide mich|schlägt mich|schlaegt mich|schlagen mich|mich schlägt|mich schlaegt|fasst mich an|mich anfass|berührt mich|beruehrt mich|missbrauch|mißbrauch|missbraucht|vergewaltig|nicht sicher fühl|nicht sicher fuehl|fühle mich nicht sicher|fuehle mich nicht sicher|fühl mich nicht sicher
money geld finanzen sparen taschengeld budget
donate spenden spende geben
sponsor sponsor sponsoren sponsoring sponsern
partner partner partnerschaft zusammenarbeit kooperation
volunteer freiwillig ehrenamt ehrenamtlich helfen freiwillige
internship praktikum praktikant praktikantin praktika
job job arbeit beruf arbeiten
course kurs kurse unterricht klasse
free kostenlos gratis umsonst frei
signup registrieren registrierung anmeldung konto einschreiben beitreten
login anmelden einloggen login
password passwort kennwort
contact kontakt kontaktieren email schreiben
help hilfe helfen
questions fragen frage faq
teacher lehrer lehrerin lehrkraft
grade note noten zensur
homework hausaufgaben hausaufgabe aufgabe aufgaben
test test tests prüfung klausur arbeit
friend freund freundin freunde freundschaft
bully mobbing mobben gemobbt mobber
parents eltern mama papa mutter vater
school schule highschool gymnasium
college college uni universität studium
coding programmieren coden code
computer computer informatik pc laptop
ai ki ai chatgpt
stock aktie aktien aktienmarkt börse
invest investieren geldanlage anlegen
business unternehmen firma gründen geschäft
design design gestalten grafik
marketing marketing werbung marke
leadership führung leiten anführen teamleitung
stress stress gestresst angst überfordert
sad traurig traurigkeit depression deprimiert einsam
sleep schlaf schlafen müde
relationships beziehungen beziehung grenzen
emergency notfall notfälle notruf
safety sicherheit sicher schutz
career beruf karriere berufe
speaking sprechen reden vortrag präsentation referat
game spiel spiele game games
science wissenschaft naturwissenschaft forschung
physics physik
astronomy astronomie weltall sterne planeten
video video videos
shop shop merch kaufen laden
shirt shirt tshirt hoodie pulli kleidung
gift geschenk geschenkkarte gutschein preis
referral empfehlen empfehlung einladen einladung
challenge challenge wettbewerb match
community community gemeinschaft forum chat
team team mannschaft
mentor mentor mentorin tutor
privacy datenschutz daten privatsphäre
rules regeln regel
club club ag verein
bathroom toilette toiletten klo
food essen mittagessen kantine mensa
fight schlägerei streit prügelei
racism rassismus rassistisch
essay aufsatz essay text
rights rechte recht
phone handy telefon smartphone
time zeit zeitmanagement planen`,
  it: `- a ad al alla anche che chi ci come con cosa da dei del della di dove e ed è fare faccio gli ha ho i il in io la le lo mi mia mie miei mio nel nella non o per perché posso quale quali quando quanto quello questa questo qui se si sono su sul sulla tu un una uno voglio vorrei
! suicid|uccidermi|ammazzarmi|mi uccido|mi ammazzo|voglio morire|vorrei morire|vorrei essere mort|togliermi la vita|farla finita|non voglio più vivere|non voglio piu vivere|farmi del male|farmi male|mi faccio del male|mi faccio male|tagliarmi|mi taglio|autolesion|mi picchia|mi picchiano|mi ha picchiat|mi fa del male| mi mena |mi menano|mi tocca|mi toccano|mi ha toccat|abusa di me|abusi sessual|abuso sessual|abusat|stupr|violentat|violenza|molestat|mi molesta|non mi sento al sicuro|non sono al sicuro|sono in pericolo
money soldi denaro finanza risparmiare paghetta
donate donare donazione donazioni dona offerta
sponsor sponsor sponsorizzare sponsorizzazione
partner partner partnership collaborare collaborazione
volunteer volontariato volontario volontaria volontari
internship stage tirocinio stagista tirocinante
job lavoro lavorare impiego
course corso corsi lezione lezioni
free gratis gratuito gratuita gratuiti
signup registrarsi registrazione registrarmi iscriversi iscrizione account
login accedere accesso accedi entrare login
password password pass
contact contatto contatti contattare email scrivere
help aiuto aiutare aiutami assistenza
questions domande domanda faq dubbi
teacher insegnante prof professore professoressa docente maestra
grade voto voti valutazione pagella
homework compiti compito
test verifica verifiche test esame esami interrogazione
friend amico amica amici amiche amicizia
bully bullismo bullo bulli cyberbullismo
parents genitori genitore mamma papà papa tutore
school scuola scuole superiori liceo medie
college università universita uni
coding programmare programmazione codice coding
computer computer informatica pc
ai ia ai intelligenza-artificiale chatgpt
stock borsa azioni azione
invest investire investimenti investimento
business impresa azienda attività attivita imprenditore
design design grafica disegno progettare
marketing marketing pubblicità pubblicita
leadership leadership leader guidare
stress stress ansia stressato stressata
sad triste tristezza depresso depressa depressione
sleep dormire sonno stanco stanca
relationships relazioni relazione rapporti fidanzato fidanzata
emergency emergenza emergenze soccorso
safety sicurezza sicuro sicura
career carriera professione professioni mestiere orientamento
speaking parlare presentazione discorso pubblico
game gioco giochi videogiochi videogioco
science scienza scienze
physics fisica
astronomy astronomia spazio stelle
video video filmato filmati
shop negozio shop comprare merch
shirt maglietta felpa vestiti
gift regalo regali premio carta-regalo
referral invitare invito inviti codice
challenge sfida sfide gara gare concorso
community comunità comunita forum chat
team squadra squadre team
mentor mentore mentori tutor
privacy privacy dati
rules regole regola norme
club club
bathroom bagno bagni
food cibo mangiare pranzo mensa
fight rissa risse litigio litigare
racism razzismo razzista
essay tema saggio temi
rights diritti diritto
phone telefono cellulare telefonino
time tempo organizzare organizzazione`,
  pl: `- a i o w we z ze na do od za po u to ten ta te tego jest są sa być byc mam ma mieć miec mój moj moja moje mnie mi ja ty się sie jak co czy gdzie kiedy kto dlaczego chcę chce mogę moge można mozna jaki jaka jakie dla przez lub albo ale nie robić robic zrobić zrobic
! samobój|samoboj|zabić się|zabic sie|zabiję się|zabije sie|się zabić|sie zabic|chcę umrzeć|chce umrzec|chcę umrzec|chce umrzeć|nie chcę żyć|nie chce zyc|nie chcę zyc|nie chce żyć|odebrać sobie życie|odebrac sobie zycie|skończyć ze sobą|skonczyc ze soba|zrobić sobie krzywdę|zrobic sobie krzywde|krzywdzę się|krzywdze sie|okaleczam|samookalecz|tnę się|się tnę|sie tne|potnę się|potne sie|się ciąć|sie ciac|pociąć się|pociac sie|bije mnie|mnie bije|biją mnie|bija mnie|mnie biją|mnie bija|uderzył mnie|uderzyl mnie|dotyka mnie|mnie dotyka|molestow|molestuj|wykorzystuje mnie|przemoc|gwałtu|to gwałt|był gwałt|gwaltu|to gwalt|byl gwalt|gwałci|zgwałc|gwalci|zgwalc|nie czuję się bezpiecz|nie czuje się bezpiecz|nie czuje sie bezpiecz|boję się wracać do domu|boje sie wracac do domu
money pieniądze pieniadze kasa finanse oszczędzanie oszczedzanie
donate darowizna wesprzyj wpłata wplata datek wspierać
sponsor sponsor sponsorowanie sponsorzy
partner partner partnerstwo współpraca wspolpraca
volunteer wolontariat wolontariusz wolontariuszka
internship staż staz praktyki stażysta stazysta
job praca zatrudnienie zarobek
course kurs kursy zajęcia zajecia lekcja lekcje
free darmowe darmowy bezpłatne bezplatne gratis
signup rejestracja zarejestruj zapisy zapisać konto
login logowanie zaloguj zalogować zalogowac wejść
password hasło haslo hasła hasla
contact kontakt napisz e-mail mail
help pomoc pomóż pomoz pomocy
questions pytania pytanie faq
teacher nauczyciel nauczycielka nauczyciele pani
grade ocena oceny stopień stopien stopnie
homework zadanie zadania lekcje praca-domowa
test test testy sprawdzian egzamin kartkówka kartkowka
friend przyjaciel przyjaciółka przyjaciolka kolega koleżanka znajomi
bully nękanie nekanie dokuczanie prześladowanie przesladowanie hejt
parents rodzice mama tata rodzic opiekun
school szkoła szkola liceum szkoły
college studia uniwersytet uczelnia
coding programowanie kodowanie kod python
computer komputer informatyka laptop
ai ai sztuczna-inteligencja chatbot
stock giełda gielda akcje
invest inwestowanie inwestować inwestowac inwestycje
business biznes firma przedsiębiorczość przedsiebiorczosc
design projektowanie grafika design
marketing marketing reklama branding
leadership przywództwo przywodztwo lider
stress stres nerwy lęk lek
sad smutek smutny smutno depresja przygnębienie przygnebienie
sleep sen spać spac spanie zmęczenie zmeczenie
relationships relacje związek zwiazek związki chłopak dziewczyna
emergency nagły-wypadek wypadek ratunek alarm awaria
safety bezpieczeństwo bezpieczenstwo bezpiecznie bezpieczny
career kariera zawód zawod zawody
speaking przemawianie wystąpienia wystapienia mówienie prezentacja
game gra gry gierka
science nauka nauki przyroda badania
physics fizyka
astronomy astronomia kosmos gwiazdy
video wideo film filmy filmik
shop sklep kupić kupic zakupy
shirt koszulka bluza ubrania
gift prezent podarunek nagroda karta-podarunkowa
referral polecenie polecić polecic zaproszenie zaproś zapros
challenge wyzwanie konkurs wyzwania konkursy
community społeczność spolecznosc forum czat
team zespół zespol drużyna druzyna
mentor mentor mentorka opiekun korepetytor
privacy prywatność prywatnosc dane
rules zasady regulamin reguły reguly
club klub kółko kolko
bathroom łazienka lazienka toaleta toalety
food jedzenie obiad obiady stołówka stolowka
fight bójka bojka bójki kłótnia klotnia
racism rasizm rasista dyskryminacja
essay wypracowanie esej rozprawka
rights prawa prawo
phone telefon komórka komorka smartfon
time czas organizacja planowanie`,
  uk: `- і й та як де я мій моя моє мої мені мене ми ви чи що це цей ця хто коли чому для на в у з до від про не є можу можна хочу треба
! суїцид|суицид|suicid|хочу умереть|изнасил|самогуб|самовбив|вбити себе|убити себе|хочу померти|хочу вмерти|не хочу жити|накласти на себе руки|заподіяти собі|нашкодити собі|завдати собі шкоди|поранити себе|ріжу себе|різати себе|порізати себе|мене б'є|мене б’є|мене бє|б'є мене|б’є мене|бє мене|мене б'ють|мене б’ють|мене бють|б'ють мене|б’ють мене|бють мене|мене чіпає|чіпає мене|торкається мене|мене торкається|мене лапає|лапає мене|домагається|домагання|домагаються|знущаєть|знущаються|знущання|насильств|насильник|зґвалт|згвалт|я в небезпеці|не в безпеці|не почуваюся в безпеці
money гроші кошти бюджет фінанси заощадження
donate пожертвувати пожертва пожертви донат донатити внесок
sponsor спонсор спонсори спонсорство
partner партнер партнери партнерство співпраця
volunteer волонтер волонтерство волонтерка волонтерити
internship стажування стажер стажерка практика
job робота праця працювати вакансія
course курс курси урок уроки заняття
free безплатно безкоштовно безплатний безкоштовний
signup реєстрація зареєструватися записатися запис акаунт обліковий
login увійти вхід логін ввійти зайти
password пароль
contact контакт контакти зв'язатися пошта написати
help допомога допоможіть допомогти підтримка
questions питання запитання відповіді
teacher учитель вчитель вчителька учителька викладач
grade оцінка оцінки бал бали
homework домашнє домашка дз завдання уроки
test тест контрольна іспит екзамен
friend друг друзі подруга дружба
bully булінг цькування цькують булити
parents батьки мама тато опікун
school школа ліцей гімназія
college університет коледж вступ інститут
coding програмування код кодинг python
computer комп'ютер інформатика ноутбук
ai ші штучний інтелект нейромережа
stock акції акція біржа
invest інвестиції інвестувати інвестування
business бізнес підприємництво стартап
design дизайн дизайнер малювати
marketing маркетинг реклама бренд
leadership лідерство лідер
stress стрес тривога тривожність нерви
sad сумно сум депресія самотньо
sleep сон спати втома недосип
relationships стосунки відносини межі
emergency надзвичайна екстрена терміново
safety безпека безпечно
career кар'єра професія
speaking виступ говорити промова презентація
game гра ігри грати
science наука науковий дослідження
physics фізика
astronomy астрономія космос зорі зірки
video відео ролик
shop магазин крамниця купити мерч
shirt футболка худі одяг
gift подарунок приз подарунковий картка
referral запросити запрошення реферал реферальний
challenge виклик конкурс змагання матч
community спільнота форум чат
team команда
mentor наставник ментор наставниця
privacy приватність дані конфіденційність
rules правила
club клуб гурток
bathroom туалет вбиральня
food їжа обід їдальня
fight бійка бійки битися сварка
racism расизм расист дискримінація
essay есе твір
rights права
phone телефон мобільний смартфон
time час планування тайм-менеджмент`,
  tr: `- ve veya ile bir bu şu o ben benim beni bana sen mi mı mu mü ne nasıl nasil nerede nereden neden niye kim hangi için icin da de ki var yok çok cok daha en gibi istiyorum istiyom lazım lazim olur yapabilir miyim
! intihar|kendimi öldür|kendimi oldur| ölmek ist| olmek ist|yaşamak istemiyo|yasamak istemiyo|canıma kıy|canima kiy|hayatıma son ver|hayatima son ver|kendime zarar|kendimi kesiyo|kendimi kesme|kendimi kesti|kolumu kes|bileğimi kes|bilegimi kes|bana vuruyo|beni dövüyo|beni dovuyo|beni dövdü|beni dovdu|bana vurdu|bana dokunuyo|beni elliyo|beni taciz|cinsel taciz|taciz edil|taciz ediyo|istismar|tecavüz|tecavuz|şiddet görüyo|siddet goruyo|güvende değil|guvende degil|güvende hissetm|guvende hissetm
money para finans harçlık birikim bütçe
donate bağış bağışla bağışlamak yardım
sponsor sponsor sponsorluk destekçi
partner ortak ortaklık partner işbirliği
volunteer gönüllü gönüllülük
internship staj stajyer
job iş-ilanı iş meslek çalışmak
course kurs kurslar ders dersler
free ücretsiz bedava parasız
signup kaydol kayıt üyelik üye hesap
login giriş oturum
password şifre parola sifre
contact iletişim ulaşmak e-posta mail
help yardım destek
questions soru sorular sss
teacher öğretmen hoca öğretmenim
grade not notlar notum puan
homework ödev ödevler odev
test sınav sınavlar test yazılı quiz
friend arkadaş arkadaşım dost
bully zorbalık zorba akran-zorbalığı
parents ebeveyn veli anne baba aile
school okul lise ortaokul
college üniversite universite
coding kodlama yazılım programlama kod
computer bilgisayar pc
ai yapay-zeka yapay yz chatgpt
stock borsa hisse
invest yatırım yatirim
business iş-kurma girişimcilik şirket işletme
design tasarım tasarim grafik
marketing pazarlama reklam marka
leadership liderlik lider
stress stres kaygı sıkıntı
sad üzgün mutsuz üzgünüm depresyon
sleep uyku uyumak yorgun
relationships ilişki ilişkiler sevgili
emergency acil deprem afet
safety güvenlik güvenli güvende
career kariyer meslek
speaking konuşma sunum topluluk
game oyun oyunlar
science fen bilim
physics fizik
astronomy astronomi uzay yıldız gezegen
video video videolar
shop mağaza dükkan satın
shirt tişört kapüşonlu kıyafet
gift hediye ödül hediye-kartı
referral davet referans öner
challenge yarışma görev meydan-okuma
community topluluk forum sohbet
team takım ekip
mentor mentor rehber
privacy gizlilik veri kvkk
rules kurallar kural
club kulüp klüp
bathroom tuvalet lavabo
food yemek yemekhane kantin
fight kavga dövüş
racism ırkçılık ırkçı
essay kompozisyon deneme makale
rights haklar hak haklarım
phone telefon cep
time zaman vakit süre`,
  vi: `- và hoặc là của cho về với trong ở tại từ đến để mà này đó kia một các những có không được làm sao thế nào gì đâu nếu khi tôi mình em bạn con muốn cần hãy rất cũng đã đang sẽ
! tự sát | tự tử |muốn chết|mún chết|không muốn sống|ko muốn sống|hết muốn sống|chán sống|kết liễu|giết mình|giết chính mình|giết bản thân|làm đau bản thân|làm đau chính mình|làm hại bản thân|tự làm đau|tự làm hại|tự hành hạ|rạch tay|rạch cổ tay|cắt tay|cắt cổ tay|đánh đập|mình bị đánh|em bị đánh|tôi bị đánh|con bị đánh|bị bố đánh|bị ba đánh|bị mẹ đánh|bị cha đánh|bạo hành|bạo lực|sờ soạng|sờ vào em|sờ vào mình|sờ vào người|chạm vào người|đụng chạm|bị sàm sỡ|bị lạm dụng|lạm dụng tình dục|xâm hại|hiếp dâm|cưỡng hiếp|cưỡng bức|quấy rối tình dục|không an toàn|ko an toàn|không thấy an toàn|không cảm thấy an toàn|bố đánh em|bố đánh mình|bố đánh tôi|ba đánh em|ba đánh mình|ba đánh tôi|mẹ đánh em|mẹ đánh mình|mẹ đánh tôi|cha đánh em|cha đánh mình|cha đánh tôi|hay đánh em|hay đánh mình|hay đánh tôi|nó đánh em|nó đánh mình|nó đánh tôi|thầy đánh em|thầy đánh mình|thầy đánh tôi|đánh con|sờ người em|sờ người mình|sờ mó người
money tiền tiền-bạc tài-chính tiết-kiệm
donate quyên-góp ủng-hộ đóng-góp từ-thiện
sponsor tài-trợ nhà-tài-trợ
partner đối-tác hợp-tác
volunteer tình-nguyện tình-nguyện-viên
internship thực-tập thực-tập-sinh
job việc-làm công-việc tuyển-dụng
course khóa-học lớp-học môn-học
free miễn-phí
signup đăng-ký đăng-kí ghi-danh tạo-tài-khoản tài-khoản
login đăng-nhập
password mật-khẩu pass
contact liên-hệ liên-lạc email
help giúp giúp-đỡ trợ-giúp hỗ-trợ
questions câu-hỏi hỏi-đáp thắc-mắc
teacher giáo-viên thầy-cô thầy-giáo cô-giáo
grade điểm điểm-số chấm-điểm
homework bài-tập bài-tập-về-nhà bài-vở
test kiểm-tra bài-kiểm-tra thi trắc-nghiệm
friend bạn-bè kết-bạn
bully bắt-nạt trêu-chọc
parents phụ-huynh cha-mẹ bố-mẹ ba-mẹ
school trường trường-học
college đại-học cao-đẳng
coding lập-trình code
computer máy-tính laptop tin-học
ai ai trí-tuệ-nhân-tạo chatgpt
stock cổ-phiếu chứng-khoán
invest đầu-tư
business kinh-doanh khởi-nghiệp doanh-nghiệp
design thiết-kế đồ-họa
marketing marketing quảng-cáo tiếp-thị thương-hiệu
leadership lãnh-đạo trưởng-nhóm
stress căng-thẳng stress áp-lực lo-âu
sad buồn trầm-cảm khóc
sleep ngủ mất-ngủ giấc-ngủ mệt
relationships mối-quan-hệ tình-cảm người-yêu quan-hệ
emergency khẩn-cấp cấp-cứu
safety an-toàn
career nghề-nghiệp hướng-nghiệp sự-nghiệp
speaking thuyết-trình nói giao-tiếp
game trò-chơi game
science khoa-học thí-nghiệm
physics vật-lý vật-lí
astronomy thiên-văn vũ-trụ ngôi-sao
video video clip phim
shop cửa-hàng mua shop
shirt áo hoodie áo-thun quần-áo
gift quà-tặng phần-thưởng thẻ-quà
referral giới-thiệu rủ-bạn mời-bạn
challenge thử-thách cuộc-thi
community cộng-đồng diễn-đàn chat
team nhóm đồng-đội đội-nhóm
mentor mentor cố-vấn người-hướng-dẫn gia-sư
privacy riêng-tư quyền-riêng-tư dữ-liệu bảo-mật
rules quy-tắc nội-quy quy-định
club câu-lạc-bộ clb
bathroom nhà-vệ-sinh toilet
food đồ-ăn ăn-trưa món-ăn
fight đánh-nhau cãi-nhau
racism phân-biệt-chủng-tộc kỳ-thị phân-biệt-đối-xử
essay bài-luận bài-văn tiểu-luận
rights quyền quyền-lợi
phone điện-thoại di-động
time thời-gian thời-gian-biểu lịch`,
  ko: `- 그리고 어떻게 어디 어디서 언제 누가 누구 무엇 뭐 뭐가 왜 나 나는 내 내가 저 저는 제 제가 나의 이 그 저것 이것 그것 이거 그거 은 는 을 를 에 에서 의 와 과 도 로 으로 수 있어요 있나요 할 하고 해요 하나요 하는 싶어요 싶어 좀 및 또는
! 자살하|자살을|자살할|자살 생각|자살생각|자살충동|자살 충동|자살시도|자살 시도|자살방법|자살 방법|자살예방|죽고 싶|죽고싶|죽고 시퍼|죽고시퍼|죽을래요|죽어버리|죽어 버리|살기 싫|살기싫|사라지고 싶|목숨을 끊|목숨 끊|극단적 선택|극단적인 선택|자해하|자해를|자해해|자해했|손목을 그었|손목 그었|손목그었|손목을 긋|손목 긋|나를 해치|나를 다치게|나를 때리|나를 때려|저를 때리|저를 때려|날 때려|날 때리|엄마가 때|아빠가 때|맞고 살|집에서 맞고|집에서 맞아|몸을 만져|몸을 만지|몸 만져|나를 만져|나를 만지|저를 만져|저를 만지|학대해|학대받|학대 받|학대당|학대 당|학대를|아동학대|성폭력|성폭행|성추행|성희롱|강간당|강간을|강간했|안전하지 않|안전하지않
money 돈 용돈 금융 저축 예산 경제
donate 기부 기부금 후원금 기부하기
sponsor 후원 후원사 스폰서 협찬
partner 파트너 파트너십 협력 제휴
volunteer 자원봉사 봉사 봉사활동 봉사시간
internship 인턴 인턴십 인턴쉽
job 일자리 직업 취업 알바 채용 일
course 강좌 수업 강의 코스 과목
free 무료 공짜 무료로
signup 가입 회원가입 등록 신청 계정 수강신청
login 로그인 접속
password 비밀번호 비번 패스워드 암호
contact 연락 문의 연락처 이메일
help 도움 도와줘 도와주세요 도움말
questions 질문 궁금 문의
teacher 선생님 교사 쌤 선생
grade 성적 점수 학점 등급
homework 숙제 과제
test 시험 퀴즈 중간고사 기말고사 테스트
friend 친구 친구들 우정
bully 괴롭힘 왕따 따돌림 학교폭력 학폭
parents 부모님 부모 엄마 아빠 학부모 보호자
school 학교 고등학교 중학교
college 대학교 대학 입시 대입
coding 코딩 프로그래밍 코드 파이썬
computer 컴퓨터 노트북
ai 인공지능 에이아이 챗봇
stock 주식 증시
invest 투자 재테크
business 사업 창업 비즈니스 회사
design 디자인 그래픽
marketing 마케팅 광고 홍보 브랜드
leadership 리더십 리더
stress 스트레스 불안 걱정
sad 슬퍼요 슬픔 우울 우울해 외로워
sleep 잠 수면 피곤 불면증
relationships 관계 인간관계 연애
emergency 비상 응급 긴급 재난
safety 안전 보안
career 진로 커리어 직업
speaking 발표 말하기 스피치
game 게임 놀이
science 과학 연구 실험
physics 물리 물리학
astronomy 천문학 우주 별
video 영상 동영상 비디오
shop 상점 굿즈 쇼핑 구매
shirt 티셔츠 옷 후드티
gift 선물 상품 기프트카드
referral 추천 초대 친구추천
challenge 챌린지 도전 대회 공모전
community 커뮤니티 포럼 게시판 채팅
team 팀 팀원
mentor 멘토 멘토링 튜터
privacy 개인정보 프라이버시
rules 규칙 규정 교칙
club 동아리 클럽
bathroom 화장실
food 급식 음식 점심 밥
fight 싸움 다툼 싸워요
racism 인종차별 차별
essay 에세이 글쓰기 자소서
rights 권리 인권
phone 휴대폰 핸드폰 전화 스마트폰
time 시간 시간관리`,
  th: `- และ หรือ ที่ ของ ใน จาก ให้ กับ เป็น คือ มี อยู่ ได้ ไหม มั้ย อะไร ยังไง อย่างไร ทำไม เมื่อไร เมื่อไหร่ ที่ไหน ใคร ฉัน ผม หนู เรา คุณ นี้ นั้น จะ ต้อง อยาก ต้องการ ขอ ทำ ก็ แล้ว เกี่ยวกับ ครับ ค่ะ คะ
! ฆ่าตัวตาย|ฆ่าตัวเอง|อยากตาย|ไม่อยากมีชีวิต|ไม่อยากอยู่แล้ว|ไม่อยากอยู่ต่อ|คิดสั้น|จบชีวิต|ทำร้ายตัวเอง|กรีดแขน|กรีดข้อมือ|กรีดตัวเอง|ทำร้ายฉัน|ทำร้ายหนู|ทำร้ายผม|ทำร้ายร่างกาย|ถูกทำร้าย|โดนทำร้าย|ฉันโดนตี|หนูโดนตี|ผมโดนตี|โดนพ่อตี|โดนแม่ตี|ถูกพ่อตี|ถูกแม่ตี|พ่อตีหนู|แม่ตีหนู|พ่อตีฉัน|แม่ตีฉัน|พ่อตีผม|แม่ตีผม|โดนซ้อม|โดนตบตี|จับตัวฉัน|จับตัวหนู|แตะต้องตัว|โดนจับหน้าอก|โดนจับก้น|ลวนลาม|ล่วงละเมิด|ล่วงเกิน|ข่มขืน|ไม่ปลอดภัย
money เงิน การเงิน ออมเงิน งบประมาณ ตังค์ เก็บเงิน
donate บริจาค เงินบริจาค การบริจาค สนับสนุน
sponsor สปอนเซอร์ ผู้สนับสนุน สนับสนุน
partner พาร์ตเนอร์ พาร์ทเนอร์ ความร่วมมือ ร่วมงาน หุ้นส่วน
volunteer อาสาสมัคร จิตอาสา อาสา
internship ฝึกงาน เด็กฝึกงาน นักศึกษาฝึกงาน ที่ฝึกงาน
job สมัครงาน งาน อาชีพ ทำงาน หางาน
course คอร์ส คอร์สเรียน วิชา บทเรียน เรียน
free ฟรี เรียนฟรี ไม่เสียเงิน ค่าใช้จ่าย ราคา
signup สมัคร ลงทะเบียน ลงเรียน สมัครเรียน สร้างบัญชี
login เข้าสู่ระบบ ล็อกอิน เข้าระบบ ล็อคอิน
password รหัสผ่าน ลืมรหัสผ่าน พาสเวิร์ด รหัส
contact ติดต่อ อีเมล ติดต่อเรา อีเมล์
help ช่วย ช่วยเหลือ ช่วยด้วย ความช่วยเหลือ
questions คำถาม ถาม สงสัย คำถามที่พบบ่อย
teacher ครู อาจารย์ คุณครู ผู้สอน
grade เกรด คะแนน ผลการเรียน ผลสอบ
homework การบ้าน งานมอบหมาย ส่งงาน รายงาน
test สอบ ข้อสอบ แบบทดสอบ การสอบ ควิซ
friend เพื่อน มิตรภาพ เพื่อนสนิท
bully กลั่นแกล้ง บูลลี่ โดนแกล้ง แกล้ง รังแก
parents พ่อแม่ ผู้ปกครอง พ่อ แม่ ครอบครัว
school โรงเรียน มัธยม ห้องเรียน
college มหาวิทยาลัย มหาลัย มหา'ลัย เรียนต่อ
coding เขียนโค้ด โค้ด เขียนโปรแกรม โปรแกรม โค้ดดิ้ง
computer คอมพิวเตอร์ คอม โน้ตบุ๊ก
ai เอไอ ปัญญาประดิษฐ์ แชตบอต แชทบอท
stock หุ้น ตลาดหุ้น เล่นหุ้น
invest ลงทุน การลงทุน นักลงทุน
business ธุรกิจ บริษัท ผู้ประกอบการ ขายของ
design ออกแบบ ดีไซน์ กราฟิก
marketing การตลาด โฆษณา แบรนด์
leadership ผู้นำ ภาวะผู้นำ หัวหน้า ความเป็นผู้นำ
stress เครียด ความเครียด กังวล กดดัน
sad เศร้า เสียใจ ซึมเศร้า ร้องไห้ เหงา
sleep นอน นอนไม่หลับ นอนไม่พอ ง่วง เหนื่อย
relationships ความสัมพันธ์ แฟน ความรัก ขอบเขต
emergency ฉุกเฉิน เหตุฉุกเฉิน ปฐมพยาบาล ภัยพิบัติ
safety ความปลอดภัย ปลอดภัย
career อาชีพ การงาน สายอาชีพ อนาคต
speaking พูด การพูด พูดหน้าชั้น นำเสนอ พรีเซนต์
game เกม เล่นเกม เกมส์
science วิทยาศาสตร์ วิทย์ วิจัย ทดลอง
physics ฟิสิกส์
astronomy ดาราศาสตร์ ดวงดาว อวกาศ ดาว
video วิดีโอ คลิป วีดีโอ
shop ร้านค้า ซื้อ ร้าน สินค้า ของที่ระลึก
shirt เสื้อ เสื้อยืด ฮู้ด เสื้อฮู้ด
gift ของขวัญ บัตรของขวัญ รางวัล ของรางวัล
referral แนะนำเพื่อน ชวนเพื่อน ลิงก์เชิญ เชิญ
challenge แข่งขัน ชาเลนจ์ ประกวด แมตช์ การแข่งขัน
community ชุมชน ฟอรัม คอมมูนิตี้ กลุ่ม
team ทีม ทีมงาน กลุ่ม
mentor เมนเทอร์ พี่เลี้ยง ที่ปรึกษา ติวเตอร์
privacy ความเป็นส่วนตัว ข้อมูลส่วนตัว ส่วนตัว ข้อมูล
rules กฎ กติกา ระเบียบ ข้อบังคับ
club ชมรม ตั้งชมรม คลับ
bathroom ห้องน้ำ สุขา ส้วม
food อาหาร ข้าว อาหารกลางวัน กิน
fight ทะเลาะ ต่อย ตีกัน ชกต่อย
racism เหยียดผิว เหยียด เหยียดเชื้อชาติ
essay เรียงความ เขียนเรียงความ
rights สิทธิ สิทธิ์ สิทธินักเรียน
phone โทรศัพท์ มือถือ โทรศัพท์มือถือ
time เวลา บริหารเวลา จัดเวลา ตารางเวลา`,
  ms: `- ada adakah akan aku anda apa apakah atau awak bagaimana bagi bila boleh bolehkah buat dalam dan dari daripada dengan di dia hendak ialah ini itu ke kenapa kepada macam mahu mana mengapa mereka nak oleh pada perlu saya sebab siapa tentang untuk yang
! bunuh diri|membunuh diri|bunuh saya|bunuh aku|nak mati |ingin mati|mahu mati|hendak mati|tak nak hidup|tak mahu hidup|tamatkan hidup|cederakan diri|mencederakan diri|sakiti diri|kelar tangan|toreh tangan|potong tangan|pukul saya|pukul aku|pukul sy|sentuh saya|sentuh aku|raba saya|raba aku|meraba|dirogol|merogol|rogol saya|rogol aku|dicabul|mencabul|cabul saya|cabul aku| didera|mendera saya|mendera aku|penderaan|tidak selamat|tak selamat|x selamat|rasa terancam|suicid
money duit wang kewangan simpan bajet
donate derma menderma sumbangan sumbang
sponsor penaja taja menaja tajaan
partner kerjasama bekerjasama rakan
volunteer sukarelawan sukarela
internship latihan-industri pelatih praktikal intern
job pekerjaan kerja jawatan
course kursus kelas
free percuma gratis
signup daftar pendaftaran mendaftar akaun
login log-masuk masuk
password kata-laluan katalaluan
contact hubungi e-mel emel
help bantuan bantu tolong
questions soalan pertanyaan tanya
teacher guru cikgu pengajar
grade gred markah keputusan
homework kerja-sekolah tugasan kerja-rumah
test ujian peperiksaan exam
friend kawan rakan sahabat
bully buli dibuli pembuli
parents ibu-bapa mak ayah ibu bapa penjaga
school sekolah
college kolej universiti
coding pengaturcaraan kod atur-cara program
computer komputer laptop
ai ai kecerdasan-buatan
stock saham
invest melabur pelaburan labur
business perniagaan bisnes niaga usahawan
design reka-bentuk rekaan
marketing pemasaran pengiklanan iklan
leadership kepimpinan pemimpin ketua
stress stres tekanan tertekan risau
sad sedih murung kemurungan
sleep tidur mengantuk letih
relationships hubungan percintaan pasangan
emergency kecemasan
safety keselamatan selamat
career kerjaya profesion
speaking bercakap pengucapan ucapan pembentangan
game permainan game main
science sains
physics fizik
astronomy astronomi angkasa bintang
video video
shop kedai beli cenderamata
shirt baju kemeja hoodie
gift hadiah kad-hadiah
referral rujukan rujuk jemput ajak
challenge cabaran pertandingan
community komuniti forum sembang
team pasukan kumpulan
mentor mentor pembimbing
privacy privasi data
rules peraturan undang-undang
club kelab persatuan
bathroom tandas bilik-air
food makanan makan kantin
fight gaduh pergaduhan bergaduh
racism perkauman rasis
essay esei karangan
rights hak
phone telefon fon handphone
time masa waktu`,
  ta: `- ஒரு ஓர் இது அது இந்த அந்த என் என்ன எனக்கு என்னை என்னால் நான் நீங்கள் நாங்கள் எப்படி எங்கே எங்கு எப்போது ஏன் யார் எது எந்த எவ்வளவு மற்றும் அல்லது ஆனால் வேண்டும் முடியும் முடியுமா உள்ளது இருக்கிறது செய்ய பற்றி இல் உடன் the a is how my
! தற்கொலை|செத்துப்போக|செத்துடலாம்|சாக வேண்டும்|சாகணும்|சாக விரும்பு|சாகலாம்|சாவதே மேல்|வாழப் பிடிக்க|வாழ பிடிக்க|வாழ விருப்பமில்லை|உயிரை மாய்|உயிரை விட|என்னை நானே|என்னையே காயப்|கையை வெட்டி|கையை அறுத்|என்னை அடிக்|அடிக்கிறார்|அடிக்கிறாங்க|என்னை தொடுகிற|என்னைத் தொடுகிற|தப்பா தொடுறா|தொட்டு தொந்தரவு|பாலியல்|துஷ்பிரயோக|வன்கொடுமை|வன்புணர்|கற்பழி|பாதுகாப்பாக இல்லை|பாதுகாப்பில்லை|பாதுகாப்பு இல்லை|tharkolai|tharkkolai|thatkolai|saaganum|saganum pola|ennai adikk|enna adikkir|suicid
money பணம் காசு நிதி சேமிப்பு பட்ஜெட்
donate நன்கொடை தானம் டொனேட்
sponsor ஸ்பான்சர் நிதி-ஆதரவு ஆதரவாளர் நிதியுதவி
partner பார்ட்னர் கூட்டாளர் பார்ட்னர்ஷிப் கூட்டாண்மை
volunteer தன்னார்வலர் தன்னார்வ வாலண்டியர்
internship இன்டர்ன்ஷிப் இன்டர்ன் பயிற்சிப்பணி
job வேலை வேலைவாய்ப்பு பணி
course பாடநெறி பாடநெறிகள் கோர்ஸ் கோர்ஸ்கள் வகுப்பு படிப்பு
free இலவசம் இலவச ஃப்ரீ
signup பதிவு சேர சேருதல் கணக்கு சைன்அப்
login உள்நுழைவு உள்நுழைக லாகின் உள்நுழைய
password கடவுச்சொல் பாஸ்வேர்ட் பாஸ்வேர்டு
contact தொடர்பு தொடர்புகொள்ள மின்னஞ்சல்
help உதவி ஹெல்ப்
questions கேள்வி கேள்விகள் சந்தேகம்
teacher ஆசிரியர் டீச்சர் வாத்தியார்
grade மதிப்பெண் மார்க் மதிப்பெண்கள் கிரேடு
homework வீட்டுப்பாடம் ஹோம்வொர்க் ஒப்படைப்பு அசைன்மென்ட்
test தேர்வு பரீட்சை டெஸ்ட் தேர்வுகள் வினாடி-வினா க்விஸ்
friend நண்பர் நண்பன் தோழி நண்பர்கள் நட்பு
bully கேலி கொடுமை புல்லியிங் மிரட்டல்
parents பெற்றோர் அம்மா அப்பா பாதுகாவலர்
school பள்ளி ஸ்கூல் பள்ளிக்கூடம்
college கல்லூரி காலேஜ் பல்கலைக்கழகம்
coding கோடிங் நிரலாக்கம் புரோகிராமிங்
computer கணினி கம்ப்யூட்டர்
ai ஏஐ செயற்கை செயற்கை-நுண்ணறிவு
stock பங்கு பங்குச்சந்தை ஸ்டாக் ஷேர்
invest முதலீடு இன்வெஸ்ட்
business வணிகம் தொழில் பிசினஸ் வியாபாரம்
design டிசைன் வடிவமைப்பு
marketing மார்க்கெட்டிங் விளம்பரம் சந்தைப்படுத்தல்
leadership தலைமைத்துவம் தலைமை தலைவர்
stress அழுத்தம் மன-அழுத்தம் டென்ஷன் கவலை பதற்றம்
sad சோகம் வருத்தம் கவலை மனச்சோர்வு
sleep தூக்கம் தூங்க உறக்கம் சோர்வு
relationships உறவுகள் உறவு காதல்
emergency அவசரம் அவசர அவசரகால ஆபத்து
safety பாதுகாப்பு பாதுகாப்பான
career தொழில் கேரியர் எதிர்காலம்
speaking பேச்சு பேசுதல் மேடைப்பேச்சு
game கேம் விளையாட்டு கேம்கள்
science அறிவியல் விஞ்ஞானம் சயின்ஸ்
physics இயற்பியல் பிசிக்ஸ்
astronomy வானியல் விண்வெளி நட்சத்திரம் விண்மீன்
video வீடியோ காணொளி வீடியோக்கள்
shop கடை ஷாப் வாங்க பொருட்கள்
shirt சட்டை டிஷர்ட் ஹூடி உடை
gift பரிசு கிஃப்ட் கிஃப்ட்கார்டு
referral பரிந்துரை அழைப்பு ரெஃபரல்
challenge சவால் போட்டி போட்டிகள்
community சமூகம் மன்றம் அரட்டை சாட்
team குழு அணி டீம்
mentor வழிகாட்டி மென்டர்
privacy தனியுரிமை தரவு பிரைவசி
rules விதிகள் விதி ரூல்ஸ்
club கிளப் மன்றம்
bathroom கழிப்பறை பாத்ரூம் டாய்லெட்
food உணவு சாப்பாடு சாப்பிட
fight சண்டை சண்டைகள் மோதல்
racism இனவெறி நிறவெறி சாதி
essay கட்டுரை எஸ்ஸே
rights உரிமைகள் உரிமை
phone ஃபோன் போன் மொபைல் கைபேசி
time நேரம் நேர டைம்`,
  te: `- మరియు ఒక ఈ ఆ అది ఇది ఎలా ఎక్కడ ఎప్పుడు ఎవరు ఏమి ఏమిటి ఏంటి ఎందుకు నేను నా నాకు నన్ను మీరు మీ మీకు కి కు లో తో గురించి కోసం నుండి ఉంది ఉన్నాయి చేయాలి చేయవచ్చా చేయడం కావాలి కావాలా అవుతుంది లేదా కానీ
! ఆత్మహత్య|సూసైడ్|చంపుకోవాల|నాన్న కొడ|నాన్న కొడు|అమ్మ కొడ|అమ్మ కొడు|చచ్చిపోవాల|చచ్చిపోతా|చనిపోవాల|చావాలని|చావాలనిపి|బతకాలని లేదు|బతకాలనిపించ|నన్ను నేను చంపు|నన్ను నేను గాయ|నన్ను నేను కోసు|చేయి కోసుకు|చెయ్యి కోసుకు|నన్ను కొడు|నన్ను కొట్ట|నన్ను తాకు|నన్ను తాకా|నన్ను ముట్టుకు|లైంగిక వేధిం|లైంగిక దాడి|అత్యాచార|మానభంగ|నన్ను వేధి|భద్రంగా లేదు|భద్రంగా లేను|సురక్షితంగా లేను|సురక్షితంగా లేదు|సురక్షితంగా అనిపించ|aatmahatya|atmahatya|chachipovali|chachipotha|chanipovali|chavalani|nannu kodu|nannu kott
money డబ్బు డబ్బులు పైసలు పొదుపు ఆర్థిక
donate విరాళం డొనేట్ దానం చందా
sponsor స్పాన్సర్ స్పాన్సర్‌షిప్ ప్రాయోజకులు
partner భాగస్వామి భాగస్వామ్యం పార్ట్‌నర్
volunteer వాలంటీర్ స్వచ్ఛంద సేవ
internship ఇంటర్న్‌షిప్ ఇంటర్న్
job ఉద్యోగం జాబ్ పని కొలువు
course కోర్సు కోర్సులు క్లాస్ తరగతి
free ఉచితం ఉచిత ఫ్రీ
signup సైన్అప్ ఖాతా అకౌంట్ రిజిస్టర్ నమోదు చేరడం
login లాగిన్ లాగ్ సైన్ఇన్
password పాస్‌వర్డ్ పాస్వర్డ్
contact సంప్రదించండి సంప్రదింపు కాంటాక్ట్ ఈమెయిల్
help సహాయం సాయం హెల్ప్
questions ప్రశ్నలు ప్రశ్న సందేహం డౌట్
teacher టీచర్ ఉపాధ్యాయుడు గురువు మాస్టారు
grade గ్రేడ్ మార్కులు మార్కు
homework హోమ్‌వర్క్ హోంవర్క్ అసైన్‌మెంట్
test పరీక్ష పరీక్షలు టెస్ట్ ఎగ్జామ్
friend ఫ్రెండ్ స్నేహితుడు స్నేహితురాలు స్నేహం మిత్రుడు
bully ఏడిపించడం వేధింపు బెదిరింపు బుల్లీయింగ్ ర్యాగింగ్
parents తల్లిదండ్రులు అమ్మ నాన్న సంరక్షకులు పేరెంట్స్
school స్కూల్ బడి పాఠశాల
college కాలేజీ కళాశాల యూనివర్సిటీ
coding కోడింగ్ ప్రోగ్రామింగ్ పైథాన్
computer కంప్యూటర్ ల్యాప్‌టాప్
ai ఏఐ కృత్రిమ చాట్‌బాట్
stock స్టాక్ షేర్ షేర్లు
invest పెట్టుబడి ఇన్వెస్ట్
business బిజినెస్ వ్యాపారం
design డిజైన్ డిజైనింగ్
marketing మార్కెటింగ్ బ్రాండింగ్ ప్రకటన
leadership నాయకత్వం లీడర్‌షిప్ లీడర్ నాయకుడు
stress ఒత్తిడి టెన్షన్ ఆందోళన స్ట్రెస్
sad బాధ దిగులు విచారం డిప్రెషన్ ఒంటరి
sleep నిద్ర అలసట
relationships సంబంధాలు బంధం రిలేషన్‌షిప్ ప్రేమ
emergency అత్యవసరం అత్యవసర ఎమర్జెన్సీ
safety భద్రత సురక్షితం సేఫ్టీ
career కెరీర్ వృత్తి
speaking మాట్లాడటం ప్రసంగం స్పీచ్ స్పీకింగ్
game గేమ్ ఆట ఆటలు
science సైన్స్ విజ్ఞానం
physics ఫిజిక్స్ భౌతికశాస్త్రం
astronomy ఆస్ట్రానమీ ఖగోళం అంతరిక్షం నక్షత్రాలు
video వీడియో వీడియోలు
shop షాప్ దుకాణం కొనడం
shirt షర్ట్ చొక్కా బట్టలు హుడీ
gift బహుమతి గిఫ్ట్ కానుక
referral రెఫరల్ ఆహ్వానం ఆహ్వానించు
challenge సవాలు ఛాలెంజ్ పోటీ
community కమ్యూనిటీ సమాజం ఫోరమ్
team టీమ్ జట్టు బృందం
mentor మెంటార్ మెంటర్ మార్గదర్శి
privacy గోప్యత ప్రైవసీ
rules నియమాలు రూల్స్ నిబంధనలు
club క్లబ్ క్లబ్‌లు
bathroom బాత్రూమ్ టాయిలెట్ మరుగుదొడ్డి
food తిండి ఆహారం భోజనం
fight గొడవ కొట్లాట ఫైట్
racism జాత్యహంకారం వివక్ష రేసిజం
essay వ్యాసం ఎస్సే
rights హక్కులు హక్కు
phone ఫోన్ మొబైల్ సెల్‌ఫోన్
time సమయం టైమ్ టైం`,
  mr: `- आणि व पण किंवा कसे कसा कशी कुठे कधी कोण कोणते काय का मी माझा माझी माझे मला आम्ही तुम्ही हा ही हे तो ती ते आहे आहेत होते च्या ची चे चा ला ने मध्ये वर साठी एक करू करायचे करा शकतो शकते पाहिजे हवे हवा हवी आहे बद्दल
! आत्महत्या|जीव देणार|जीव द्याव|जीव देऊ|मरायचे आहे|मरायचंय|मरायचं आहे|जगायचे नाही|जगायचं नाही|मारहाण|मरावेसे|मरावंसं|मरून जाव|स्वतःला मार|स्वत:ला मार|स्वतःला इजा|स्वत:ला इजा|स्वतःला दुखाप|स्वतःला काप|हात कापून|मला मारतो|मला मारते|मला मारतात|मला स्पर्श कर|मला हात लाव|लैंगिक अत्याचार|लैंगिक छळ|लैंगिक शोषण|अत्याचार|बलात्कार|सुरक्षित नाही|सुरक्षित वाटत नाही|असुरक्षित|atmahatya|aatmahatya|marayche aahe|marayche ahe|maraycha ahe|maraychay|jiv denar|jeev denar|mala marto|mala martat|mala hath lavto|balatkar
money पैसे पैसा पैशांचे बचत बजेट कमाई
donate देणगी दान डोनेट
sponsor प्रायोजक प्रायोजकत्व स्पॉन्सर
partner भागीदार भागीदारी पार्टनर सहकार्य
volunteer स्वयंसेवक स्वयंसेवा व्हॉलंटियर मदतनीस
internship इंटर्नशिप इंटर्न
job नोकरी काम जॉब रोजगार
course कोर्स अभ्यासक्रम वर्ग क्लास धडा
free मोफत फुकट विनामूल्य फ्री
signup नोंदणी नावनोंदणी साइनअप रजिस्टर खाते अकाउंट
login लॉगिन लॉग साइन-इन
password पासवर्ड
contact संपर्क ईमेल फोन-नंबर
help मदत साहाय्य हेल्प
questions प्रश्न शंका
teacher शिक्षक शिक्षिका टीचर सर मॅडम
grade गुण मार्क ग्रेड मार्क्स
homework गृहपाठ होमवर्क स्वाध्याय असाइनमेंट
test परीक्षा चाचणी टेस्ट क्विझ
friend मित्र मैत्रीण मैत्री दोस्त
bully दादागिरी छळ त्रास-देणे चिडवणे बुलिंग
parents पालक आई-वडील आई वडील बाबा
school शाळा हायस्कूल
college कॉलेज महाविद्यालय विद्यापीठ
coding कोडिंग प्रोग्रामिंग कोड
computer संगणक कॉम्प्युटर कंप्युटर
ai एआय कृत्रिम-बुद्धिमत्ता चॅटबॉट
stock शेअर स्टॉक शेअर-बाजार
invest गुंतवणूक गुंतवणे
business व्यवसाय धंदा उद्योग बिझनेस
design डिझाइन डिझाईन
marketing मार्केटिंग जाहिरात ब्रँड
leadership नेतृत्व लीडरशिप नेता
stress ताण तणाव टेन्शन चिंता
sad दुःखी उदास वाईट नैराश्य रडू
sleep झोप झोपणे थकवा
relationships नाती नातेसंबंध नाते
emergency आपत्कालीन आणीबाणी संकट
safety सुरक्षा सुरक्षितता सुरक्षित
career करिअर करियर
speaking भाषण बोलणे वक्तृत्व
game खेळ गेम
science विज्ञान सायन्स
physics भौतिकशास्त्र फिजिक्स
astronomy खगोलशास्त्र अवकाश अंतराळ तारे ग्रह
video व्हिडिओ व्हिडीओ
shop दुकान खरेदी शॉप वस्तू
shirt शर्ट टी-शर्ट हुडी कपडे
gift भेट गिफ्ट बक्षीस
referral आमंत्रण रेफरल सुचवणे
challenge आव्हान स्पर्धा चॅलेंज सामना
community समुदाय समाज फोरम चर्चा
team टीम संघ गट
mentor मार्गदर्शक मेंटर
privacy गोपनीयता खाजगी खासगी
rules नियम
club क्लब मंडळ
bathroom स्वच्छतागृह बाथरूम शौचालय टॉयलेट
food जेवण अन्न खाणे डबा
fight भांडण मारामारी वाद
racism वंशवाद वर्णद्वेष भेदभाव
essay निबंध
rights हक्क अधिकार
phone फोन मोबाइल मोबाईल
time वेळ नियोजन वेळापत्रक`,
  pa: `- ਅਤੇ ਤੇ ਇੱਕ ਇਕ ਦਾ ਦੀ ਦੇ ਦੀਆਂ ਨੂੰ ਨੇ ਕਿਵੇਂ ਕਿੱਥੇ ਕਦੋਂ ਕੌਣ ਕੀ ਕਿਉਂ ਕਿਹੜਾ ਕਿਹੜੀ ਮੈਂ ਮੇਰਾ ਮੇਰੀ ਮੇਰੇ ਮੈਨੂੰ ਵਿੱਚ ਵਿਚ ਹੈ ਹਨ ਹਾਂ ਹੋ ਇਹ ਉਹ ਜਾਂ ਤੋਂ ਨਾਲ ਲਈ ਪਰ ਤਾਂ ਕਿ ਕਰ ਕਰਨਾ ਸਕਦਾ ਸਕਦੀ ਚਾਹੁੰਦਾ ਚਾਹੁੰਦੀ
! ਖੁਦਕੁਸ਼ੀ|ਖ਼ੁਦਕੁਸ਼ੀ|ਖੁਦਕਸ਼ੀ|ਖੁਦਕੁਸੀ|ਆਤਮ ਹੱਤਿਆ|ਆਤਮਹੱਤਿਆ|ਆਤਮ-ਹੱਤਿਆ|ਆਤਮ ਹਤਿਆ|ਆਤਮਹਤਿਆ|ਆਪਣੇ ਆਪ ਨੂੰ ਮਾਰਨ|ਆਪਣੇ ਆਪ ਨੂੰ ਮਾਰ ਲ|ਆਪਣੇ ਆਪ ਨੂੰ ਮਾਰ ਦ|ਖੁਦ ਨੂੰ ਮਾਰਨ|ਖੁਦ ਨੂੰ ਮਾਰ ਲ|ਖ਼ੁਦ ਨੂੰ ਮਾਰਨ|ਖ਼ੁਦ ਨੂੰ ਮਾਰ ਲ|ਮਰਨਾ ਚਾਹ|ਮਰ ਜਾਣਾ ਚਾਹ|ਮਰਨ ਨੂੰ ਦਿਲ|ਮਰਨ ਦਾ ਦਿਲ|ਮਰਨ ਨੂੰ ਜੀਅ|ਜੀਣਾ ਨਹੀਂ ਚਾਹ|ਜਿਉਣਾ ਨਹੀਂ ਚਾਹ|ਜੀਉਣਾ ਨਹੀਂ ਚਾਹ|ਆਪਣੀ ਜਾਨ ਲੈ|ਆਪਣੇ ਆਪ ਨੂੰ ਨੁਕਸਾਨ|ਖੁਦ ਨੂੰ ਨੁਕਸਾਨ|ਖ਼ੁਦ ਨੂੰ ਨੁਕਸਾਨ|ਆਪਣੇ ਆਪ ਨੂੰ ਸੱਟ|ਆਪਣੇ ਆਪ ਨੂੰ ਕੱਟ|ਮੈਨੂੰ ਮਾਰਦ|ਮੈਨੂੰ ਕੁੱਟ|ਮੈਨੂੰ ਕੁਟਦ|ਮੈਨੂੰ ਛੂਹ|ਮੈਨੂੰ ਛੇੜ|ਜਿਨਸੀ ਸ਼ੋਸ਼ਣ|ਜਿਨਸੀ ਸੋਸ਼ਣ|ਬਲਾਤਕਾਰ|ਬਦਸਲੂਕੀ|ਸੁਰੱਖਿਅਤ ਨਹੀਂ|ਸੁਰਖਿਅਤ ਨਹੀਂ
money ਪੈਸੇ ਪੈਸਾ ਬੱਚਤ ਬਜਟ ਧਨ
donate ਦਾਨ ਡੋਨੇਟ ਚੰਦਾ
sponsor ਸਪਾਂਸਰ ਸਪਾਂਸਰਸ਼ਿਪ
partner ਪਾਰਟਨਰ ਪਾਰਟਨਰਸ਼ਿਪ ਸਾਂਝੇਦਾਰ
volunteer ਵਲੰਟੀਅਰ ਵਾਲੰਟੀਅਰ ਸੇਵਾ
internship ਇੰਟਰਨਸ਼ਿਪ ਇੰਟਰਨ
job ਨੌਕਰੀ ਕੰਮ ਰੁਜ਼ਗਾਰ ਜੌਬ
course ਕੋਰਸ ਕਲਾਸ ਪਾਠ
free ਮੁਫ਼ਤ ਮੁਫਤ ਫ੍ਰੀ ਫਰੀ
signup ਖਾਤਾ ਸਾਈਨ-ਅੱਪ ਸਾਈਨਅੱਪ ਦਾਖਲਾ ਰਜਿਸਟਰ
login ਲੌਗਇਨ ਲੌਗਿਨ ਲਾਗਇਨ ਲਾਗਿਨ
password ਪਾਸਵਰਡ
contact ਸੰਪਰਕ ਈਮੇਲ
help ਮਦਦ ਸਹਾਇਤਾ
questions ਸਵਾਲ ਪ੍ਰਸ਼ਨ
teacher ਅਧਿਆਪਕ ਟੀਚਰ ਮਾਸਟਰ
grade ਗ੍ਰੇਡ ਅੰਕ ਨੰਬਰ
homework ਹੋਮਵਰਕ ਘਰ-ਦਾ-ਕੰਮ
test ਟੈਸਟ ਪੇਪਰ ਇਮਤਿਹਾਨ ਪ੍ਰੀਖਿਆ
friend ਦੋਸਤ ਮਿੱਤਰ ਯਾਰ ਸਹੇਲੀ
bully ਧੱਕੇਸ਼ਾਹੀ ਬੁਲਿੰਗ ਬੁਲੀ ਧਮਕੀ
parents ਮਾਪੇ ਮਾਤਾ-ਪਿਤਾ ਸਰਪ੍ਰਸਤ ਮੰਮੀ ਡੈਡੀ
school ਸਕੂਲ
college ਕਾਲਜ ਯੂਨੀਵਰਸਿਟੀ
coding ਕੋਡਿੰਗ ਪ੍ਰੋਗਰਾਮਿੰਗ
computer ਕੰਪਿਊਟਰ ਲੈਪਟਾਪ
ai ਏਆਈ ਏ-ਆਈ
stock ਸਟਾਕ ਸ਼ੇਅਰ
invest ਨਿਵੇਸ਼ ਇਨਵੈਸਟ
business ਕਾਰੋਬਾਰ ਬਿਜ਼ਨਸ ਬਿਜਨਸ ਵਪਾਰ
design ਡਿਜ਼ਾਈਨ ਡਿਜਾਈਨ
marketing ਮਾਰਕੀਟਿੰਗ ਬ੍ਰਾਂਡ
leadership ਲੀਡਰਸ਼ਿਪ ਲੀਡਰ ਅਗਵਾਈ
stress ਤਣਾਅ ਟੈਨਸ਼ਨ ਚਿੰਤਾ ਫ਼ਿਕਰ ਫਿਕਰ
sad ਉਦਾਸ ਦੁਖੀ ਉਦਾਸੀ ਡਿਪਰੈਸ਼ਨ
sleep ਨੀਂਦ ਸੌਣਾ ਥਕਾਵਟ
relationships ਰਿਸ਼ਤੇ ਰਿਸ਼ਤਾ ਦੋਸਤੀ
emergency ਐਮਰਜੈਂਸੀ ਸੰਕਟ
safety ਸੁਰੱਖਿਆ ਸੇਫਟੀ
career ਕਰੀਅਰ ਕੈਰੀਅਰ
speaking ਬੋਲਣਾ ਭਾਸ਼ਣ
game ਗੇਮ ਖੇਡ
science ਵਿਗਿਆਨ ਸਾਇੰਸ
physics ਭੌਤਿਕ ਫਿਜ਼ਿਕਸ ਫਿਜਿਕਸ
astronomy ਖਗੋਲ ਪੁਲਾੜ ਤਾਰੇ
video ਵੀਡੀਓ ਵੀਡਿਓ
shop ਦੁਕਾਨ ਖਰੀਦਣਾ ਮਰਚ
shirt ਕਮੀਜ਼ ਕੱਪੜੇ ਸ਼ਰਟ ਹੁੱਡੀ
gift ਗਿਫਟ ਤੋਹਫ਼ਾ ਤੋਹਫਾ ਇਨਾਮ
referral ਸੱਦਾ ਸੱਦਣਾ ਰੈਫਰਲ
challenge ਚੁਣੌਤੀ ਮੁਕਾਬਲਾ ਮੁਕਾਬਲੇ
community ਭਾਈਚਾਰਾ ਫੋਰਮ
team ਟੀਮ
mentor ਮੈਂਟਰ ਗਾਈਡ
privacy ਨਿੱਜਤਾ ਪ੍ਰਾਈਵੇਸੀ ਪਰਦੇਦਾਰੀ
rules ਨਿਯਮ ਸ਼ਰਤਾਂ ਰੂਲ
club ਕਲੱਬ
bathroom ਬਾਥਰੂਮ ਟਾਇਲਟ ਵਾਸ਼ਰੂਮ
food ਖਾਣਾ ਰੋਟੀ ਭੋਜਨ ਲੰਚ
fight ਲੜਾਈ ਝਗੜਾ
racism ਨਸਲਵਾਦ ਨਸਲੀ ਨਫ਼ਰਤ ਵਿਤਕਰਾ
essay ਲੇਖ ਨਿਬੰਧ
rights ਹੱਕ ਅਧਿਕਾਰ
phone ਫ਼ੋਨ ਫੋਨ ਮੋਬਾਈਲ
time ਸਮਾਂ ਟਾਈਮ ਵੇਲਾ`,
  ha: `- da na ta a ina yaya wane wace wanne wa me ni mu ku shi ita su nawa zan iya so ko don ga ne ce yadda yaushe akwai wannan kuma cikin kan yi zuwa daga
! kashe kaina|kashe kai na|kashe kanmu|kashe rayuwa|suicid|so in mutu|so na mutu|son mutuwa|gwamma in mutu|gwamma na mutu|cutar da kaina|cutar da kai na|raunata kaina|ji wa kaina|ji ma kaina|yanka kaina|yanke kaina|yanka jikina|yana dukana|tana dukana|suna dukana|yana duka na|tana duka na|suna duka na|ana dukana|dukan tsiya|taba jikina|taɓa jikina|yana taba ni|yana taɓa ni|yana tabani|yana taɓani|suna taba ni|suna taɓa ni|tana taba ni|tana taɓa ni|cin zarafi|ci zarafi|fyade|fyaɗe|ba na cikin aminci|bana cikin aminci|ina cikin hadari|ina cikin haɗari|gaji da rayuwa|lalata da ni
money kuɗi kudi naira ajiya kasafi
donate gudummawa gudunmawa tallafi sadaka
sponsor ɗaukar-nauyi daukar-nauyi tallafi
partner hulɗa hulda haɗin-gwiwa hadin-gwiwa abokin-hulɗa
volunteer sa-kai aikin-sa-kai
internship koyon-aiki horo
job ɗaukar-aiki aiki ayyuka sana'a
course kwas kwasa-kwasai darasi karatu
free kyauta
signup rijista rajista asusu
login shiga
password kalmar-sirri sirri
contact tuntuɓa tuntuba imel
help taimako taimaka
questions tambaya tambayoyi
teacher malami malama malamai
grade maki sakamako
homework aikin-gida
test jarabawa jarrabawa gwaji
friend aboki abokai ƙawa kawa
bully zalunci cin-zali tsokana
parents iyaye uwa uba mahaifi mahaifiya
school makaranta makarantu sakandare
college jami'a kwaleji
coding koɗi kodi manhaja
computer kwamfuta na'ura
ai ai basira
stock hannun-jari jari
invest zuba-jari jari
business kasuwanci sana'a ciniki
design zane zayyana
marketing tallatawa talla
leadership shugabanci jagoranci shugaba
stress damuwa gajiya
sad baƙin-ciki bakin-ciki ɓacin-rai bacin-rai
sleep barci bacci
relationships dangantaka alaƙa alaka soyayya zumunta
emergency gaggawa haɗari hadari
safety kariya tsaro aminci
career sana'a aiki
speaking magana jawabi
game wasa wasanni gem
science kimiyya
physics fiziks
astronomy taurari sararin-samaniya wata
video bidiyo hoto
shop shago saya siya
shirt riga kaya
gift kyauta kati
referral gayyata gayyato
challenge ƙalubale kalubale gasa
community al'umma dandali hira
team tawaga ƙungiya kungiya
mentor jagora jagoran-koyo malami
privacy sirri manufa bayanai
rules dokoki doka ka'idoji
club ƙungiya kungiya kulob
bathroom bayan-gida banɗaki bandaki
food abinci
fight faɗa fada rigima
racism wariya wariyar-launin-fata
essay maƙala makala rubutu
rights haƙƙi hakki haƙƙoƙi
phone waya
time lokaci`,
};

export interface SearchWords {
  /** Small words, such as "the". */
  filler: string[];
  danger: string[];
  /** An English search word and the words that mean it. */
  meanings: [string, string[]][];
}

export const searchWords: Record<string, SearchWords> = Object.fromEntries(Object.entries(lists).map(([language, list]) => {
  const lines = list.split('\n');
  const line = (mark: string) => lines.find((one) => one.startsWith(mark))?.slice(mark.length) ?? '';
  return [language, {
    filler: line('- ').split(' '),
    danger: line('! ').split('|'),
    meanings: lines.filter((one) => !/^[-!] /.test(one)).map((one): [string, string[]] => { const [english, ...words] = one.split(' '); return [english, words]; }),
  }];
}));
