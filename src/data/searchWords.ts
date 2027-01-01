/**
 * What people type into the search in our other languages. The search already reads the translated titles and descriptions; this adds
 * everyday words that are not in them. Each line is an English search word and then the words that mean it.
 * A line that starts with "-" holds small words that say nothing about what someone wants, and "!" holds words that may mean danger.
 */
const lists: Record<string, string> = {
  es: `- a al como con cual cuales cuando de del donde el ella en es esta este esto hacer hago hay la las lo los me mi mis o para por porque puedo que quien quiero se ser si sobre son su sus tengo tu un una y yo
! suicid|matarme|quiero morir|quitarme la vida|hacerme dano|lastimarme|cortarme|me pega|me golpea|me toca|abus|violacion|violaron|no me siento segur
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
