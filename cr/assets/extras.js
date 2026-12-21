/* الإعدادات وإمكانية الوصول وجولة التعريف، للموقع والتطبيق */
(function(){
"use strict";
const APP_VERSION="1.0.2";
const IOS_ID="6846367101",PKG="com.eworldq8.childreads";
const SITE="https://alwaha-kholoud.3li.info/";
const doc=document.documentElement;
const S={get(k,d){try{const v=localStorage.getItem("cr_"+k);return v===null?d:JSON.parse(v)}catch(e){return d}},
         set(k,v){try{localStorage.setItem("cr_"+k,JSON.stringify(v))}catch(e){}}};
const osRM=()=>{try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}};
const inApp=()=>doc.classList.contains("in-app")||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const platform=()=>{try{return window.Capacitor.getPlatform()}catch(e){return "web"}};
const ICON={
  gear:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};

/* تطبيق التفضيلات المحفوظة فورًا */
function apply(){
  doc.dataset.fs=S.get("fs",0);
  doc.classList.toggle("hc",!!S.get("hc",false));
  doc.classList.toggle("rm",!!S.get("rm",osRM()));
}
apply();

/* زر الإعدادات بجانب زر الصوت */
function addGear(){
  if(document.getElementById("gearBtn"))return;
  const mute=document.getElementById("muteBtn");if(!mute)return;
  const b=document.createElement("button");
  b.className="iconbtn";b.id="gearBtn";b.type="button";b.setAttribute("aria-label","الإعدادات");b.textContent="⚙️";
  b.addEventListener("click",openSettings);
  mute.parentNode.insertBefore(b,mute);
}

function muted(){try{return JSON.parse(localStorage.getItem("mute"))===true}catch(e){return false}}
function setMuted(v){const mb=document.getElementById("muteBtn");if(mb&&muted()!==v)mb.click()}

/* نافذة نموذجية: تحبس التركيز وتغلق بالهروب وتعيد التركيز لمن فتحها */
function modal(root,onClose){
  const opener=document.activeElement;
  const bg=[...document.body.children].filter(n=>n!==root&&!n.classList.contains("toast2"));
  bg.forEach(n=>{n.inert=true});
  const prevOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
  const focusables=()=>[...root.querySelectorAll('button:not([disabled]),a[href],[tabindex="0"]')].filter(e=>e.offsetParent!==null);
  const onKey=e=>{
    if(e.key==="Escape"){e.preventDefault();close();return}
    if(e.key==="Tab"){const f=focusables();if(!f.length)return;const a=f[0],z=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}
      else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
  };
  document.addEventListener("keydown",onKey);
  let closed=false;
  function close(){
    if(closed)return;closed=true;
    document.removeEventListener("keydown",onKey);
    bg.forEach(n=>{n.inert=false});document.body.style.overflow=prevOverflow;
    onClose&&onClose();
    setTimeout(()=>{if(opener&&opener.focus&&document.contains(opener))opener.focus()},240);
  }
  return close;
}

/* بوابة الأهل قبل أي رابط يخرج من التطبيق */
function parentGate(go){
  if(!inApp()){go();return}
  const nums=["٣","٧","٥","٩"];for(let i=nums.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[nums[i],nums[j]]=[nums[j],nums[i]]}
  const g=document.createElement("div");g.className="xs-sheet xs-gate";g.setAttribute("role","dialog");g.setAttribute("aria-modal","true");g.setAttribute("aria-labelledby","gateT");
  g.innerHTML=`<div class="xs-box"><div class="xs-head"><h2 id="gateT">للأهل فقط</h2><button type="button" class="xs-x" aria-label="إغلاق">✕</button></div>
    <p class="xs-gate-q">لنتأكد أنكم من الأهل، اضغطوا الرقم سبعة</p>
    <div class="xs-gate-n">${nums.map(n=>`<button type="button" data-n="${n}">${n}</button>`).join("")}</div></div>`;
  document.body.appendChild(g);requestAnimationFrame(()=>g.classList.add("on"));
  const close=modal(g,()=>{g.classList.remove("on");setTimeout(()=>g.remove(),220)});
  g.addEventListener("click",e=>{if(e.target===g)close()});
  g.querySelector(".xs-x").onclick=close;
  g.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{close();if(b.dataset.n==="٧")setTimeout(go,260)});
  setTimeout(()=>g.querySelector("[data-n]").focus(),250);
}
window.crParentGate=parentGate;

/* الإعدادات */
let sheet,closeSheet;
function seg(name,opts,val){
  return `<div class="xs-seg" role="radiogroup" aria-label="${name}">`+opts.map((o,i)=>
    `<button type="button" role="radio" aria-checked="${i===val}" tabindex="${i===val?0:-1}" data-i="${i}" class="${i===val?"on":""}">${o}</button>`).join("")+`</div>`;
}
function sw(id,label,hint,on){
  return `<button type="button" class="xs-row" id="${id}" role="switch" aria-checked="${on}" aria-labelledby="${id}L" aria-describedby="${id}D">
    <span class="xs-txt"><b id="${id}L">${label}</b><small id="${id}D">${hint}</small></span><span class="xs-sw ${on?"on":""}" aria-hidden="true"><i></i></span></button>`;
}
function act(id,icon,label,hint,href){
  const inner=`<span aria-hidden="true">${icon}</span><b>${label}</b><small>${hint}</small>`;
  return href?`<a class="xs-act" id="${id}" href="${href}">${inner}</a>`:`<button type="button" class="xs-act" id="${id}">${inner}</button>`;
}
function openSettings(){
  if(sheet)return;
  const app=inApp(),plat=platform(),where=app?"التطبيق":"الموقع";
  sheet=document.createElement("div");sheet.className="xs-sheet";sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-labelledby","xsTitle");
  sheet.innerHTML=`<div class="xs-box">
    <div class="xs-head"><h2 id="xsTitle">الإعدادات</h2><button type="button" class="xs-x" aria-label="إغلاق">✕</button></div>
    <h3>القراءة والوضوح</h3>
    <div class="xs-card">
      <div class="xs-lab"><b>حجم النص</b><small>كبّروا النص ليسهل على الجميع قراءته</small></div>
      ${seg("حجم النص",["عادي","كبير","أكبر"],+S.get("fs",0))}
    </div>
    <div class="xs-card">
      ${sw("swHc","تباين أعلى","نص أغمق وحدود أوضح للبطاقات",!!S.get("hc",false))}
      ${sw("swRm","تقليل الحركة","إيقاف المؤثرات المتحركة في الصفحات",!!S.get("rm",osRM()))}
      ${sw("swSnd","الأصوات","أصوات الشخصيات والألعاب والتشجيع",!muted())}
    </div>
    <h3>${where}</h3>
    <div class="xs-list">
      ${act("xsTour","🧭","جولة التعريف",`شاهدوا كيف تستعملون ${where}`)}
      ${act("xsShare","📤","أرسلوا التطبيق إلى من تحبون","رابط واحد يفتح المتجر المناسب لكل هاتف")}
      ${app?act("xsRate","⭐","قيّموا التطبيق","رأيكم يساعد عائلات أخرى على اكتشافه")
           :act("xsGet","📱","حمّلوا التطبيق","على آيفون، وقريبًا على أندرويد","app.html")}
      ${act("xsMail","✉️","أرسلوا ملاحظاتكم","نسعد باقتراحاتكم لتطوير المبادرة")}
      ${act("xsPriv","🔒","سياسة الخصوصية","لا نجمع أي بيانات عن الأطفال أو الأهل","privacy.html")}
    </div>
    <p class="xs-foot">مبادرة طفل يقرأ من روضة الواحة، إعداد المعلمة خلود العنزي<br>الإصدار ${APP_VERSION}</p>
  </div>`;
  document.body.appendChild(sheet);
  requestAnimationFrame(()=>sheet.classList.add("on"));
  doc.classList.add("xs-open");
  const el=sheet;
  closeSheet=modal(el,()=>{el.classList.remove("on");doc.classList.remove("xs-open");setTimeout(()=>el.remove(),220);sheet=null});
  el.addEventListener("click",e=>{if(e.target===el)closeSheet()});
  el.querySelector(".xs-x").onclick=closeSheet;
  const radios=[...el.querySelectorAll(".xs-seg button")];
  const pick=b=>{S.set("fs",+b.dataset.i);apply();radios.forEach(x=>{const on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-checked",on);x.tabIndex=on?0:-1});b.focus()};
  radios.forEach((b,k)=>{b.onclick=()=>pick(b);b.onkeydown=e=>{
    const n=radios.length;let t=null;
    if(e.key==="ArrowLeft")t=radios[(k+1)%n];else if(e.key==="ArrowRight")t=radios[(k-1+n)%n];
    else if(e.key==="Home")t=radios[0];else if(e.key==="End")t=radios[n-1];
    if(t){e.preventDefault();pick(t)}}});
  const toggle=(id,fn)=>{const r=el.querySelector("#"+id);r.onclick=()=>{const on=r.getAttribute("aria-checked")!=="true";r.setAttribute("aria-checked",on);r.querySelector(".xs-sw").classList.toggle("on",on);fn(on)}};
  toggle("swHc",on=>{S.set("hc",on);apply()});
  toggle("swRm",on=>{S.set("rm",on);apply()});
  toggle("swSnd",on=>setMuted(!on));
  el.querySelector("#xsTour").onclick=()=>{closeSheet();setTimeout(()=>startTour(true),300)};
  el.querySelector("#xsShare").onclick=()=>parentGate(shareApp);
  const rate=el.querySelector("#xsRate");
  if(rate)rate.onclick=()=>parentGate(()=>{location.href=plat==="android"
      ?`https://play.google.com/store/apps/details?id=${PKG}`
      :`https://apps.apple.com/app/id${IOS_ID}?action=write-review`});
  el.querySelector("#xsMail").onclick=()=>parentGate(()=>{
    const dev=app?(plat==="android"?"أندرويد":"آيفون"):"الموقع";
    const sub=encodeURIComponent("ملاحظات حول طفل يقرأ"),body=encodeURIComponent(`\n\n\nالإصدار ${APP_VERSION}، ${dev}`);
    location.href=`mailto:site@hotmail.com?subject=${sub}&body=${body}`});
  setTimeout(()=>el.querySelector(".xs-x").focus(),250);
}

async function shareApp(){
  const title="طفل يقرأ",text="قصص مصورة بصوت دافئ وألعاب وتلوين لأطفال الروضة، من مبادرة طفل يقرأ في روضة الواحة",url=SITE+"app.html";
  try{const sh=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Share;
      if(sh){await sh.share({title,text,url,dialogTitle:"أرسلوا التطبيق"});return}}catch(e){return}
  if(navigator.share){try{await navigator.share({title,text,url})}catch(e){}return}
  location.href="https://wa.me/?text="+encodeURIComponent(text+"\n"+url);
}

/* جولة التعريف */
const STEPS=[
  {t:"أهلًا بكم في طفل يقرأ",d:"مكان تعيش فيه العائلة القصة مع طفلها، فتشاهدها وتتحاور فيها ثم تلعب وتلوّن.",icon:"📖"},
  {sel:'.nav a[href="stories.html"]',t:"القصص",d:"صديقة الشمس وصيادان في رحلة الأعداد والفكرة الشقية وعلي في مستشفى جابر، ولكل قصة شخصيات بأصواتها وتلوين."},
  {sel:'.nav a[href="play.html"]',t:"العب وتعلّم",d:"لعبة الذاكرة و«من أنا؟» و«ركّب الصورة» و«طبق علي الصحي» و«عُدّ مع الصيادين» و«فصول السنة»، وكتاب تلوين ولوحة رسم."},
  {sel:'.nav a[href="family.html"]',t:"ركن الأهل",d:"فكرة جديدة لكل يوم، وأسبوع قراءة عائلي، ونصائح بسيطة للقراءة في البيت."},
  {sel:"#muteBtn",t:"الصوت",d:"من هنا تشغّلون أصوات الشخصيات والألعاب أو تكتمونها."},
  {sel:"#gearBtn",t:"الإعدادات",d:"حجم النص والتباين وتقليل الحركة، والمشاركة والتقييم، وإعادة هذه الجولة."}
];
let tour;
function rectOf(sel){
  const els=[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length);
  if(!els.length)return null;
  const rs=els.map(e=>e.getBoundingClientRect());
  const r={l:Math.min(...rs.map(x=>x.left)),t:Math.min(...rs.map(x=>x.top)),r:Math.max(...rs.map(x=>x.right)),b:Math.max(...rs.map(x=>x.bottom))};
  return r.r-r.l>0?r:null;
}
function startTour(force){
  if(tour)return;
  if(!force&&S.get("tourDone",false))return;
  const steps=STEPS.filter(s=>!s.sel||rectOf(s.sel));
  let i=0;
  tour=document.createElement("div");tour.className="xs-tour";tour.setAttribute("role","dialog");tour.setAttribute("aria-modal","true");tour.setAttribute("aria-labelledby","tourT");
  tour.innerHTML=`<div class="xs-spot" aria-hidden="true"></div><div class="xs-tip" aria-live="polite"><div class="xs-ic" aria-hidden="true"></div><h3 id="tourT"></h3><p></p>
    <span class="sr-only" id="tourN"></span>
    <div class="xs-dots" aria-hidden="true">${steps.map(()=>"<i></i>").join("")}</div>
    <div class="xs-btns"><button type="button" class="xs-next">التالي</button><button type="button" class="xs-skip">إنهاء الجولة</button></div></div>`;
  document.body.appendChild(tour);
  const el=tour,spot=el.querySelector(".xs-spot"),tip=el.querySelector(".xs-tip");
  const onResize=()=>show();
  const close=modal(el,()=>{S.set("tourDone",true);removeEventListener("resize",onResize);el.classList.remove("on");setTimeout(()=>el.remove(),220);tour=null});
  function show(){
    const s=steps[i];
    tip.querySelector("h3").textContent=s.t;tip.querySelector("p").textContent=s.d;
    el.querySelector("#tourN").textContent=`الخطوة ${i+1} من ${steps.length}`;
    const ic=tip.querySelector(".xs-ic");ic.textContent=s.icon||"";ic.style.display=s.icon?"":"none";
    tip.querySelectorAll(".xs-dots i").forEach((d,k)=>d.classList.toggle("on",k===i));
    el.querySelector(".xs-next").textContent=i===steps.length-1?"لنبدأ":"التالي";
    const r=s.sel&&rectOf(s.sel);
    const vh=innerHeight,pad=8;
    if(r){
      const top=Math.max(4,r.t-pad),bottom=Math.min(vh-4,r.b+pad);
      spot.style.display="block";
      Object.assign(spot.style,{left:(r.l-pad)+"px",top:top+"px",width:(r.r-r.l+pad*2)+"px",height:(bottom-top)+"px"});
      el.classList.add("lit");
      const h=tip.offsetHeight||200;
      tip.style.top=(r.t>vh/2?Math.max(12,top-16-h):Math.min(vh-h-12,bottom+16))+"px";
      tip.classList.remove("mid");
    }else{
      spot.style.display="none";el.classList.remove("lit");tip.style.top="";tip.classList.add("mid");
    }
  }
  el.querySelector(".xs-next").onclick=()=>{if(i<steps.length-1){i++;show();el.querySelector(".xs-next").focus()}else close()};
  el.querySelector(".xs-skip").onclick=close;
  addEventListener("resize",onResize);
  requestAnimationFrame(()=>{el.classList.add("on");show();el.querySelector(".xs-next").focus()});
}

function init(){
  addGear();
  if(/(^|\/)(index\.html)?$/.test(location.pathname))setTimeout(()=>startTour(false),900);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.crSettings={open:openSettings,tour:()=>startTour(true)};
})();
