/* خاص بتطبيق الآيفون: المشاركة وحفظ الصور والملفات من داخل التطبيق */
(function(){
  const SITE="https://alwaha-kholoud.3li.info/";
  const P=()=>(window.Capacitor&&window.Capacitor.Plugins)||{};
  const page=()=>{const f=location.pathname.split("/").pop()||"";return f==="index.html"?"":f};
  const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]);r.onerror=no;r.readAsDataURL(blob)});
  async function shareBlob(blob,name){
    const {Filesystem,Share}=P();
    try{
      if(Filesystem&&Share){
        const w=await Filesystem.writeFile({path:name,data:await b64(blob),directory:"CACHE"});
        await Share.share({files:[w.uri]});return;
      }
    }catch(e){if(String(e&&e.message).match(/cancel/i))return}
    try{const f=new File([blob],name,{type:blob.type});if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]})}catch(e){}
  }
  window.appSaveCanvas=(cv,name)=>cv.toBlob(b=>shareBlob(b,name.replace(/\s+/g,"-")),"image/png");
  window.addEventListener("click",async e=>{
    const d=e.target.closest&&e.target.closest("a[download]");
    if(d){e.preventDefault();e.stopImmediatePropagation();
      try{const r=await fetch(d.getAttribute("href"));const b=await r.blob();await shareBlob(b,d.getAttribute("href").split("/").pop())}catch(err){}
      return}
    const s=e.target.closest&&e.target.closest("[data-share]");
    if(s){e.preventDefault();e.stopImmediatePropagation();
      const idea=document.querySelector("#ideaText");
      const extra=s.closest(".famcard")&&idea&&idea.dataset.set?"\n💡 "+idea.textContent:"";
      const title=document.title,url=SITE+page();
      const go=async()=>{const {Share}=P();
        try{if(Share){await Share.share({title,text:title+extra,url,dialogTitle:"أرسلوا"});return}}catch(err){return}
        try{await navigator.share({title,text:title+extra,url})}catch(err){}};
      if(window.crParentGate)window.crParentGate(go);else go();
    }
  },true);
  document.documentElement.classList.add("in-app");

  /* زر الرجوع في أندرويد يغلق النوافذ المفتوحة أولًا */
  try{const {App}=P();if(App&&App.addListener)App.addListener("backButton",()=>{
    const open=document.querySelector(".xs-tour,.xs-sheet.on,.sheet.on");
    if(open){const x=open.querySelector(".xs-skip,.xs-x,.x");if(x){x.click();return}}
    if(history.length>1)history.back();else App.exitApp&&App.exitApp()})}catch(e){}

  /* لمسة اهتزاز خفيفة مثل التطبيقات الأصلية */
  window.appHaptic=function(kind){
    const {Haptics}=P();if(!Haptics)return;
    try{
      if(kind==="success")Haptics.notification({type:"SUCCESS"});
      else if(kind==="warning")Haptics.notification({type:"WARNING"});
      else if(kind==="select")Haptics.selectionChanged();
      else Haptics.impact({style:"LIGHT"});
    }catch(e){}
  };

  /* هيكل التطبيق: المحتوى يتحرك داخل حاوية، والشريط السفلي ثابت لا يتحرك */
  document.addEventListener("DOMContentLoaded",()=>{
    const keep=n=>n.nodeType===1&&(n.matches("nav.nav,.sheet,.xs-sheet,.xs-tour,#toast,.toast,.toast2,#conf,script")||n.id==="appScroll");
    const box=document.createElement("div");box.id="appScroll";
    [...document.body.childNodes].forEach(n=>{if(!keep(n))box.appendChild(n)});
    const nav=document.querySelector("nav.nav");
    document.body.insertBefore(box,nav||document.body.firstChild);
    window.scrollTo=function(a,b){if(typeof a==="object")box.scrollTo(a);else box.scrollTo(a||0,b||0)};
    /* الانتقال بين الصفحات بنعومة */
    document.addEventListener("click",e=>{
      const a=e.target.closest&&e.target.closest("a[href]");if(!a||a.hasAttribute("download")||a.target==="_blank")return;
      const u=new URL(a.getAttribute("href"),location.href);
      if(u.origin!==location.origin||u.pathname===location.pathname)return;
      e.preventDefault();appHaptic("light");document.documentElement.classList.add("leaving");
      setTimeout(()=>{location.href=u.href},130);
    });
    document.addEventListener("pointerdown",e=>{
      if(e.target.closest&&e.target.closest("button,.btn,.gcard,.cc,.mc,.tabs button,.step,[data-voice]"))appHaptic("light");
    },{passive:true});
  });
  window.addEventListener("pageshow",()=>document.documentElement.classList.remove("leaving"));
})();
