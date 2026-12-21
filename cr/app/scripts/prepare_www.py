"""ينسخ الموقع إلى مجلد www داخل التطبيق ويعدل الأشياء الخاصة بالويب فقط."""
import os, pathlib, re, shutil
APP = pathlib.Path(__file__).resolve().parent.parent
SITE = APP.parent
WWW = APP / "www"
if WWW.exists():
    shutil.rmtree(WWW)
WWW.mkdir()
for name in ["index.html", "idea.html", "ali.html", "sun.html", "fish.html", "stories.html", "play.html", "family.html", "privacy.html"]:
    shutil.copy(SITE / name, WWW / name)
shutil.copytree(SITE / "assets", WWW / "assets")
shutil.copy(APP / "web" / "app.js", WWW / "assets" / "app.js")
shutil.copy(APP / "web" / "app.css", WWW / "assets" / "app.css")
DEMO = bool(os.environ.get("DEMO"))
if DEMO:
    shutil.copy(APP / "web" / "demo.js", WWW / "assets" / "demo.js")

for f in WWW.glob("*.html"):
    h = f.read_text(encoding="utf-8")
    # لا نحتاج service worker ولا manifest داخل التطبيق
    h = re.sub(r'<link rel="manifest"[^>]*>', "", h)
    h = h.replace('navigator.serviceWorker.register("sw.js")', "Promise.resolve()")
    # سكربت التطبيق قبل باقي السكربتات
    h = h.replace("</head>", '<link rel="stylesheet" href="assets/app.css">\n<script src="assets/app.js"></script>\n</head>', 1)
    # لا تكبير ولا تصغير بالأصابع داخل التطبيق
    h = re.sub(r'name="viewport" content="[^"]*"', 'name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"', h)
    # بطاقة تحميل التطبيق للموقع فقط، فلا تظهر داخل التطبيق ولا يُذكر فيه متجر آخر
    h = re.sub(r'\s*<section class="get">.*?</section>', "", h, flags=re.S)
    if DEMO:
        h = h.replace("</body>", '<script src="assets/demo.js"></script>\n</body>', 1)
    if f.name == "family.html":
        # قسم تثبيت الموقع كتطبيق ما له معنى داخل التطبيق
        h = re.sub(r'\s*<section>\s*<div class="sec-h rv"><div class="dot"[^>]*>📲</div>.*?</section>', "", h, count=1, flags=re.S)
    if f.name == "play.html":
        h = h.replace("function download(cv,name){", "function download(cv,name){if(window.appSaveCanvas)return appSaveCanvas(cv,name);", 1)
        h = h.replace("const yay=()=>{", "const yay=()=>{window.appHaptic&&appHaptic('success');", 1)
        h = h.replace("function playClip(k){", "function playClip(k){if(window.appHaptic&&(k==='try'||k==='food_no'))appHaptic('warning');", 1)
    f.write_text(h, encoding="utf-8")

js = WWW / "assets" / "site.js"
s = js.read_text(encoding="utf-8").replace('navigator.serviceWorker.register("sw.js")', "Promise.resolve()")
# في نسخة أندرويد يُشغَّل الفيلمان الطويلان من الموقع حتى يبقى حجم الحزمة ضمن الحد المسموح
if os.environ.get("STREAM_FILMS"):
    for n in ("sun-animated", "fish-animated"):
        f = WWW / "assets" / "video" / (n + ".mp4")
        if f.exists(): f.unlink()
    W = "${/^(sun|fish)-animated$/.test(%s)?'https://alwaha-kholoud.3li.info/':''}assets/video/${%s}.mp4"
    s = s.replace('src="assets/video/${v.dataset.v}.mp4"', 'src="' + W % ("v.dataset.v", "v.dataset.v") + '"')
    s = s.replace('src="assets/video/${h}.mp4"', 'src="' + W % ("h", "h") + '"')
js.write_text(s, encoding="utf-8")
print("www جاهز:", sum(1 for _ in WWW.rglob("*") if _.is_file()), "ملف")
