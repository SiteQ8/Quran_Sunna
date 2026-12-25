/* The words over the store pictures, in every language a store takes, and
   the name each store gives that language.

   Arabic is the app's own and its pictures stay where they always were:
   play/listing/phone, ios/screenshots/6.9-inch and ios/screenshots/ipad-13.
   Every other language keeps its own beside them, under the code its store
   knows it by: play/listing/<play>/phone, ios/screenshots/<appStore>/6.9-inch
   and ios/screenshots/<appStore>/ipad-13. Google Play takes Persian and the
   App Store does not; neither takes Hausa, so the app speaks it and no store
   page does.

   Each scene says what it is and what is worth knowing about it, shortly and
   truly, in the reader's language: the splash is a painting of the Gulf for
   every reader, so it promises no one their own country unless they are in
   it, and the mushaf's line names the meanings the reader will find under
   each verse in their own language. The App Store alone shows the lock screen
   and Google Play alone the small window, each phone its own. Figures are written as the app writes
   them in that language. */

export const STORES = {
  ar: { dir: 'rtl', locale: 'ar-KW', play: 'ar', appStore: 'ar-SA' },
  en: { dir: 'ltr', locale: 'en-US', play: 'en-US', appStore: 'en-US' },
  id: { dir: 'ltr', locale: 'id-ID', play: 'id', appStore: 'id' },
  ms: { dir: 'ltr', locale: 'ms-MY', play: 'ms', appStore: 'ms' },
  fr: { dir: 'ltr', locale: 'fr-FR', play: 'fr-FR', appStore: 'fr-FR' },
  tr: { dir: 'ltr', locale: 'tr-TR', play: 'tr-TR', appStore: 'tr' },
  ru: { dir: 'ltr', locale: 'ru-RU', play: 'ru-RU', appStore: 'ru' },
  bn: { dir: 'ltr', locale: 'bn-BD', play: 'bn-BD', appStore: 'bn-BD' },
  ur: { dir: 'rtl', locale: 'ur-PK', play: 'ur', appStore: 'ur-PK' },
  fa: { dir: 'rtl', locale: 'fa-IR', play: 'fa', appStore: null },
  ha: { dir: 'ltr', locale: 'ha-NG', play: null, appStore: null }
};

export const CAPTIONS = {
  ar: {
    splash: { top: 'شاشة بدء من بلدك', sub: 'لوحة من تراث بلدك بليله ونهاره، وترحيب بأهله' },
    home: { top: 'أوقات الصلاة والأذان', sub: 'تقويم العجيري للكويت، وحساب في جهازك لكل مكان' },
    ramadan: { top: 'رمضان يوما بيوم', sub: 'السحور والإفطار في مدينتك، وصيامك وختمة الشهر' },
    sky: { top: 'سماء الوقت', sub: 'تتبدل مع مواقيت الصلاة في مدينتك من الفجر إلى العشاء' },
    sections: { top: 'كل ما تحتاجه في يومك', sub: 'القبلة والمساجد والقضاء والعمرة والختمة والأدعية' },
    mushaf: { top: 'المصحف بألوان التجويد', sub: 'كامل بلا شبكة برواية حفص، ومعاني كلماته بلمسة على الآية' },
    tasmee: { top: 'التسميع', sub: 'اقرأ من حفظك والنص مغطى، فتظهر الكلمات مع صوتك' },
    lock: { top: 'على شاشة القفل', sub: 'تسبيحك أمامك وتزيده بلمسة، والتلاوة آية بآية' },
    float: { top: 'نافذة فوق تطبيقاتك', sub: 'التلاوة أو المسبحة تبقى أمامك إذا خرجت من التطبيق' },
    azkar: { top: 'أذكارك في وقتها', sub: 'الصباح والمساء وأذكار اليوم، بعداد يحفظ أين وصلت' },
    prayers: { top: 'صلاتي', sub: 'تابع فروضك وكيف أديتها' },
    qibla: { top: 'القبلة', sub: 'بوصلة تدور مع جهازك نحو الكعبة' },
    'mushaf-pad': { top: 'المصحف صفحتان متقابلتان', sub: 'برواية حفص بالرسم العثماني، ٦٠٤ صفحات وتفسير بلا شبكة' }
  },
  en: {
    splash: { top: 'A painted welcome', sub: 'A painting of the Gulf by day or by night, and a greeting to the people of your city' },
    home: { top: 'Prayer times and adhan', sub: 'The Al-Ojeiri calendar for Kuwait, and calculation on your device everywhere else' },
    ramadan: { top: 'Ramadan, day by day', sub: 'Suhoor and iftar in your town, your fasts, your khatmah and the last ten nights' },
    sky: { top: 'Sky of the hour', sub: 'It changes with the prayer times of your city, from Fajr to Isha' },
    sections: { top: 'All you need in your day', sub: 'Qibla, mosques, make-up prayers, Umrah, khatmah and duas' },
    mushaf: { top: 'The Mushaf in tajweed colours', sub: 'The full Quran offline, Hafs in the Uthmani script, with the meanings in English' },
    tasmee: { top: 'Recite from memory', sub: 'The text is covered, and each word appears as you say it' },
    lock: { top: 'On your lock screen', sub: 'Count your tasbih with a tap, and follow a recitation verse by verse' },
    float: { top: 'A window over your apps', sub: 'A recitation or your tasbih stays in sight when you leave the app' },
    azkar: { top: 'Your adhkar on time', sub: 'Morning, evening and daily adhkar, with a counter that keeps your place' },
    prayers: { top: 'My prayers', sub: 'Keep track of each prayer and how you prayed it' },
    qibla: { top: 'Qibla', sub: 'A compass that turns with your phone toward the Kaaba' },
    'mushaf-pad': { top: 'The Mushaf on two facing pages', sub: 'Hafs in the Uthmani script, 604\u00a0pages, with the meanings in English' }
  },
  id: {
    splash: { top: 'Salam pembuka', sub: 'Lukisan Teluk di siang atau malam hari, dan salam untuk warga kota Anda' },
    home: { top: 'Waktu salat dan azan', sub: 'Kalender Al-Ojeiri untuk Kuwait, dan dihitung di perangkat Anda untuk tempat lain' },
    ramadan: { top: 'Ramadan hari demi hari', sub: 'Sahur dan berbuka di kota Anda, puasa Anda, khatam, dan sepuluh malam terakhir' },
    sky: { top: 'Langit sesuai waktu', sub: 'Berubah mengikuti waktu salat di kota Anda, dari Subuh hingga Isya' },
    sections: { top: 'Kebutuhan harian Anda', sub: 'Kiblat, masjid, qada, umrah, khatam, dan doa' },
    mushaf: { top: 'Mushaf dengan warna tajwid', sub: 'Al-Qur\'an lengkap tanpa internet, riwayat Hafs, dengan terjemahan bahasa Indonesia' },
    tasmee: { top: 'Simak hafalan', sub: 'Teksnya tertutup, dan setiap kata muncul saat Anda membacanya' },
    lock: { top: 'Di layar kunci Anda', sub: 'Hitung tasbih dengan satu ketukan, dan ikuti bacaan ayat demi ayat' },
    float: { top: 'Jendela di atas aplikasi lain', sub: 'Bacaan atau tasbih tetap terlihat saat Anda keluar dari aplikasi' },
    azkar: { top: 'Zikir tepat pada waktunya', sub: 'Zikir pagi, petang, dan harian, dengan penghitung yang mengingat sampai mana Anda' },
    prayers: { top: 'Salat saya', sub: 'Catat setiap salat dan cara Anda menunaikannya' },
    qibla: { top: 'Kiblat', sub: 'Kompas yang berputar bersama ponsel Anda ke arah Ka\'bah' },
    'mushaf-pad': { top: 'Mushaf dua halaman berdampingan', sub: 'Riwayat Hafs, rasm Utsmani, 604\u00a0halaman, dengan terjemahan bahasa Indonesia' }
  },
  ms: {
    splash: { top: 'Salam pembuka', sub: 'Lukisan Teluk Arab pada waktu siang atau malam, dan salam buat penduduk bandar anda' },
    home: { top: 'Waktu solat dan azan', sub: 'Takwim Al-Ojeiri untuk Kuwait, dan dikira dalam peranti anda di tempat lain' },
    ramadan: { top: 'Ramadan hari demi hari', sub: 'Sahur dan berbuka di bandar anda, puasa anda, khatam dan sepuluh malam terakhir' },
    sky: { top: 'Langit mengikut waktu', sub: 'Berubah mengikut waktu solat di bandar anda, dari Subuh hingga Isyak' },
    sections: { top: 'Keperluan harian anda', sub: 'Kiblat, masjid, qada, umrah, khatam dan doa' },
    mushaf: { top: 'Mushaf dengan warna tajwid', sub: 'Al-Quran lengkap tanpa internet, riwayat Hafs, berserta terjemahan bahasa Melayu' },
    tasmee: { top: 'Tasmik hafalan', sub: 'Teksnya tertutup, dan setiap perkataan muncul apabila anda membacanya' },
    lock: { top: 'Pada skrin kunci anda', sub: 'Kira tasbih dengan satu ketikan, dan ikuti bacaan ayat demi ayat' },
    float: { top: 'Tetingkap di atas aplikasi lain', sub: 'Bacaan atau tasbih kekal kelihatan apabila anda keluar daripada aplikasi' },
    azkar: { top: 'Zikir tepat pada waktunya', sub: 'Zikir pagi, petang dan harian, dengan pembilang yang mengingati kedudukan anda' },
    prayers: { top: 'Solat saya', sub: 'Catat setiap solat dan cara anda menunaikannya' },
    qibla: { top: 'Kiblat', sub: 'Kompas yang berpusing bersama telefon anda ke arah Kaabah' },
    'mushaf-pad': { top: 'Mushaf dua halaman bersebelahan', sub: 'Riwayat Hafs, rasm Uthmani, 604\u00a0halaman, berserta terjemahan bahasa Melayu' }
  },
  fr: {
    splash: { top: 'Un accueil peint', sub: 'Un tableau du Golfe, de jour ou de nuit, et un salut aux habitants de votre ville' },
    home: { top: 'Horaires de prière et adhan', sub: 'Le calendrier d\'Al-Ojeiri au Koweït, et un calcul sur votre appareil partout ailleurs' },
    ramadan: { top: 'Le Ramadan jour par jour', sub: 'Sohour et iftar dans votre ville, vos jeûnes, votre khatma et les dix dernières nuits' },
    sky: { top: 'Ciel de l\'heure', sub: 'Il change avec les horaires de prière de votre ville, du Fajr à l\'Icha' },
    sections: { top: 'Tout pour votre journée', sub: 'Qibla, mosquées, rattrapage, omra, khatma et dou\'as' },
    mushaf: { top: 'Le Coran aux couleurs du tajwid', sub: 'Complet et hors ligne, lecture de Hafs, avec le sens en français' },
    tasmee: { top: 'Réciter de mémoire', sub: 'Le texte est masqué, et chaque mot apparaît quand vous le dites' },
    lock: { top: 'Sur l\'écran verrouillé', sub: 'Comptez votre tasbih d\'un geste et suivez la récitation verset par verset' },
    float: { top: 'Une fenêtre sur vos applis', sub: 'La récitation ou votre tasbih reste sous vos yeux quand vous sortez' },
    azkar: { top: 'Vos invocations à l\'heure', sub: 'Matin, soir et journée, avec un compteur qui retient où vous en êtes' },
    prayers: { top: 'Mes prières', sub: 'Notez chaque prière et la manière dont vous l\'avez accomplie' },
    qibla: { top: 'Qibla', sub: 'Une boussole qui tourne avec votre téléphone vers la Kaaba' },
    'mushaf-pad': { top: 'Le Coran en double page', sub: 'Lecture de Hafs, écriture uthmanie, 604\u00a0pages, avec le sens en français' }
  },
  tr: {
    splash: { top: 'Resimli bir karşılama', sub: 'Gündüz ya da gece bir Körfez tablosu ve şehrinizin halkına selam' },
    home: { top: 'Namaz vakitleri ve ezan', sub: 'Kuveyt için el-Uceyrî takvimi, başka her yerde cihazınızda hesaplama' },
    ramadan: { top: 'Gün gün Ramazan', sub: 'Şehrinizde sahur ve iftar, oruçlarınız, hatminiz ve son on gece' },
    sky: { top: 'Vaktin gökyüzü', sub: 'Şehrinizin namaz vakitleriyle birlikte sabahtan yatsıya değişir' },
    sections: { top: 'Gününüz için her şey', sub: 'Kıble, camiler, kaza borçları, umre, hatim ve dualar' },
    mushaf: { top: 'Tecvid renkleriyle Mushaf', sub: 'İnternetsiz ve eksiksiz, Hafs rivayeti ve Türkçe meal' },
    tasmee: { top: 'Ezberden okuma', sub: 'Metin kapalıdır, her kelime siz okudukça görünür' },
    lock: { top: 'Kilit ekranınızda', sub: 'Tesbihinizi tek dokunuşla sayın, tilaveti ayet ayet izleyin' },
    float: { top: 'Uygulamalarınızın üstünde', sub: 'Uygulamadan çıkınca tilavet ya da tesbihiniz küçük bir pencerede kalır' },
    azkar: { top: 'Zikirleriniz vaktinde', sub: 'Sabah, akşam ve günlük zikirler, kaldığınız yeri hatırlayan sayaçla' },
    prayers: { top: 'Namazlarım', sub: 'Her namazı ve nasıl kıldığınızı kaydedin' },
    qibla: { top: 'Kıble', sub: 'Telefonunuzla birlikte Kâbe\'ye dönen bir pusula' },
    'mushaf-pad': { top: 'Karşılıklı iki sayfa', sub: 'Hafs rivayeti, resm-i Osmânî, 604\u00a0sayfa ve Türkçe meal' }
  },
  ru: {
    splash: { top: 'Приветствие в красках', sub: 'Картина Залива днём или ночью и приветствие жителям вашего города' },
    home: { top: 'Время намазов и азан', sub: 'Календарь аль-Уджейри для Кувейта и расчёт на вашем устройстве для любого места' },
    ramadan: { top: 'Рамадан день за днём', sub: 'Сухур и ифтар в вашем городе, ваш пост, хатм и последние десять ночей' },
    sky: { top: 'Небо текущего часа', sub: 'Меняется вместе со временем намазов в вашем городе, от фаджра до иши' },
    sections: { top: 'Всё нужное на день', sub: 'Кибла, мечети, восполнение, умра, хатм и дуа' },
    mushaf: { top: 'Мусхаф с цветами таджвида', sub: 'Весь Коран без интернета, чтение Хафса и перевод смыслов на русский' },
    tasmee: { top: 'Чтение наизусть', sub: 'Текст закрыт, и каждое слово появляется, когда вы его читаете' },
    lock: { top: 'На экране блокировки', sub: 'Считайте тасбих одним касанием и следите за чтением аят за аятом' },
    float: { top: 'Окно поверх приложений', sub: 'Чтение или тасбих остаётся перед глазами, когда вы выходите из приложения' },
    azkar: { top: 'Азкары в своё время', sub: 'Утренние, вечерние и дневные, со счётчиком, который помнит, где вы остановились' },
    prayers: { top: 'Мои намазы', sub: 'Отмечайте каждый намаз и то, как вы его совершили' },
    qibla: { top: 'Кибла', sub: 'Компас, который поворачивается вместе с телефоном к Каабе' },
    'mushaf-pad': { top: 'Коран на развороте', sub: 'Чтение Хафса, усманское письмо, 604\u00a0страницы и перевод смыслов на русский' }
  },
  bn: {
    splash: { top: 'ছবিতে আঁকা স্বাগতম', sub: 'দিনে বা রাতে উপসাগরের একটি চিত্র, আর আপনার শহরের মানুষের প্রতি সালাম' },
    home: { top: 'নামাজের সময় ও আজান', sub: 'কুয়েতের জন্য আল-উজাইরি ক্যালেন্ডার, আর অন্য সব জায়গার হিসাব আপনার ডিভাইসেই' },
    ramadan: { top: 'রমজানের প্রতিটি দিন', sub: 'আপনার শহরের সেহরি ও ইফতার, আপনার রোজা, খতম ও শেষ দশক' },
    sky: { top: 'সময়ের আকাশ', sub: 'আপনার শহরের নামাজের সময়ের সাথে ফজর থেকে এশা পর্যন্ত বদলায়' },
    sections: { top: 'আপনার দিনের সব প্রয়োজন', sub: 'কিবলা, মসজিদ, কাজা, ওমরাহ, খতম ও দোয়া' },
    mushaf: { top: 'তাজবিদের রঙে কুরআন', sub: 'ইন্টারনেট ছাড়াই সম্পূর্ণ, হাফসের রেওয়ায়েত, সাথে বাংলা অর্থ' },
    tasmee: { top: 'মুখস্থ শোনানো', sub: 'লেখা ঢাকা থাকে, আর আপনি পড়লে প্রতিটি শব্দ দেখা দেয়' },
    lock: { top: 'আপনার লক স্ক্রিনে', sub: 'এক ছোঁয়ায় তাসবিহ গণনা করুন, আর তিলাওয়াত দেখুন আয়াত ধরে ধরে' },
    float: { top: 'অন্য অ্যাপের উপরে জানালা', sub: 'অ্যাপ থেকে বের হলেও তিলাওয়াত বা তাসবিহ চোখের সামনে থাকে' },
    azkar: { top: 'সময়মতো আপনার জিকির', sub: 'সকাল, সন্ধ্যা ও সারাদিনের জিকির, গণনা মনে রাখে আপনি কোথায় থেমেছেন' },
    prayers: { top: 'আমার নামাজ', sub: 'প্রতিটি নামাজ এবং কীভাবে আদায় করেছেন তা লিখে রাখুন' },
    qibla: { top: 'কিবলা', sub: 'আপনার ফোনের সাথে কাবার দিকে ঘোরে এমন একটি কম্পাস' },
    'mushaf-pad': { top: 'পাশাপাশি দুই পৃষ্ঠায় কুরআন', sub: 'হাফসের রেওয়ায়েত, উসমানি লিপি, ৬০৪\u00a0পৃষ্ঠা, সাথে বাংলা অর্থ' }
  },
  ur: {
    splash: { top: 'رنگوں بھرا استقبال', sub: 'دن یا رات میں خلیج کی ایک تصویر، اور آپ کے شہر کے لوگوں کو سلام' },
    home: { top: 'اوقاتِ نماز اور اذان', sub: 'کویت کے لیے العجیری کیلنڈر، اور ہر دوسری جگہ کا حساب آپ کے آلے میں' },
    ramadan: { top: 'رمضان، دن بہ دن', sub: 'آپ کے شہر میں سحری اور افطار، آپ کے روزے، ختمِ قرآن اور آخری عشرہ' },
    sky: { top: 'وقت کا آسمان', sub: 'آپ کے شہر کے اوقاتِ نماز کے ساتھ فجر سے عشاء تک بدلتا ہے' },
    sections: { top: 'آپ کے دن کی ہر ضرورت', sub: 'قبلہ، مساجد، قضا، عمرہ، ختمِ قرآن اور دعائیں' },
    mushaf: { top: 'تجوید کے رنگوں میں مصحف', sub: 'انٹرنیٹ کے بغیر مکمل، روایتِ حفص، اردو ترجمے کے ساتھ' },
    tasmee: { top: 'زبانی سنانا', sub: 'متن ڈھکا رہتا ہے، اور ہر لفظ آپ کے پڑھنے پر ظاہر ہوتا ہے' },
    lock: { top: 'آپ کی لاک اسکرین پر', sub: 'ایک لمس سے تسبیح گنیں، اور تلاوت آیت بہ آیت دیکھیں' },
    float: { top: 'ایپس کے اوپر ایک ونڈو', sub: 'ایپ سے باہر جانے پر بھی تلاوت یا تسبیح آپ کے سامنے رہتی ہے' },
    azkar: { top: 'اذکار اپنے وقت پر', sub: 'صبح، شام اور دن کے اذکار، ایسی گنتی کے ساتھ جو یاد رکھے آپ کہاں تک پہنچے' },
    prayers: { top: 'میری نمازیں', sub: 'ہر نماز اور اسے ادا کرنے کا طریقہ درج کریں' },
    qibla: { top: 'قبلہ', sub: 'ایک قطب نما جو آپ کے فون کے ساتھ کعبہ کی طرف گھومتا ہے' },
    'mushaf-pad': { top: 'آمنے سامنے دو صفحات', sub: 'روایتِ حفص، رسمِ عثمانی، 604\u00a0صفحات، اردو ترجمے کے ساتھ' }
  },
  fa: {
    splash: { top: 'خوشامدی رنگین', sub: 'تابلویی از خلیج در روز یا شب، و درود بر اهل شهر شما' },
    home: { top: 'اوقات نماز و اذان', sub: 'تقویم العجیری برای کویت، و محاسبه روی دستگاه شما برای هر جای دیگر' },
    ramadan: { top: 'رمضان، روز به روز', sub: 'سحری و افطار در شهر شما، روزه‌های شما، ختم قرآن و دههٔ آخر' },
    sky: { top: 'آسمان لحظه', sub: 'با اوقات نماز شهر شما از صبح تا عشا تغییر می‌کند' },
    sections: { top: 'هرآنچه روزتان لازم دارد', sub: 'قبله، مساجد، قضا، عمره، ختم قرآن و دعاها' },
    mushaf: { top: 'مصحف با رنگ‌های تجوید', sub: 'کامل و بدون اینترنت، روایت حفص، با ترجمهٔ فارسی' },
    tasmee: { top: 'خواندن از حفظ', sub: 'متن پوشیده است و هر کلمه با خواندن شما پدیدار می‌شود' },
    lock: { top: 'روی صفحهٔ قفل', sub: 'با یک لمس تسبیح بشمارید و تلاوت را آیه به آیه دنبال کنید' },
    float: { top: 'پنجره‌ای روی برنامه‌ها', sub: 'با خروج از برنامه هم تلاوت یا تسبیح پیش چشم شما می‌ماند' },
    azkar: { top: 'اذکار در وقت خودش', sub: 'اذکار صبح و شام و روزانه، با شمارنده‌ای که جای شما را به خاطر می‌سپارد' },
    prayers: { top: 'نمازهای من', sub: 'هر نماز و چگونگی ادای آن را ثبت کنید' },
    qibla: { top: 'قبله', sub: 'قطب‌نمایی که همراه گوشی شما به سوی کعبه می‌چرخد' },
    'mushaf-pad': { top: 'مصحف در دو صفحهٔ روبه‌رو', sub: 'روایت حفص، رسم عثمانی، ۶۰۴\u00a0صفحه، با ترجمهٔ فارسی' }
  }
};

/* the language a run is asked for, and where its pictures go; Arabic in the
   folders it always had */
export function target(lang) {
  const s = STORES[lang];
  if (!s) throw new Error('the app does not speak ' + lang + ': ' + Object.keys(STORES).join(', '));
  const words = CAPTIONS[lang];
  return {
    lang, dir: s.dir, locale: s.locale, words,
    phone: s.appStore ? (lang === 'ar' ? 'ios/screenshots/6.9-inch' : 'ios/screenshots/' + s.appStore + '/6.9-inch') : null,
    ipad: s.appStore ? (lang === 'ar' ? 'ios/screenshots/ipad-13' : 'ios/screenshots/' + s.appStore + '/ipad-13') : null,
    play: s.play ? (lang === 'ar' ? 'play/listing/phone' : 'play/listing/' + s.play + '/phone') : null
  };
}
