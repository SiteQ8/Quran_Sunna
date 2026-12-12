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
      const {Share}=P();
      try{if(Share){await Share.share({title,text:title+extra,url,dialogTitle:"شارك"});return}}catch(err){return}
      try{await navigator.share({title,text:title+extra,url})}catch(err){}
    }
  },true);
  document.documentElement.classList.add("in-app");
})();
