/* الإعدادات وإمكانية الوصول وجولة التعريف، للموقع والتطبيق */
(function(){
"use strict";
const APP_VERSION="1.0.2";
const IOS_ID="6846367101",PKG="com.eworldq8.childreads";
const SITE="https://alwaha-kholoud.3li.info/";
const doc=document.documentElement;
const S={get(k,d){try{const v=localStorage.getItem("cr_"+k);return v===null?d:JSON.parse(v)}catch(e){return d}},
         set(k,v){try{localStorage.setItem("cr_"+k,JSON.stringify(v))}catch(e){}}};
const inApp=()=>doc.classList.contains("in-app")||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const platform=()=>{try{return window.Capacitor.getPlatform()}catch(e){return "web"}};
const tap=()=>{};  /* app.js already gives a light haptic on every button */

/* تطبيق التفضيلات المحفوظة فورًا */
function apply(){
  doc.dataset.fs=S.get("fs",0);
  doc.classList.toggle("hc",!!S.get("hc",false));
  doc.classList.toggle("rm",!!S.get("rm",false));
}
apply();

/* زر الإعدادات بجانب زر الصوت */
function addGear(){
  if(document.getElementById("gearBtn"))return;
  const mute=document.getElementById("muteBtn");if(!mute)return;
  const b=document.createElement("button");
  b.className="iconbtn";b.id="gearBtn";b.type="button";b.setAttribute("aria-label","الإعدادات");b.textContent="⚙️";
  b.addEventListener("click",()=>{tap();openSettings()});
  mute.parentNode.insertBefore(b,mute);
}

function muted(){try{return JSON.parse(localStorage.getItem("mute"))===true}catch(e){return false}}
function setMuted(v){
  const mb=document.getElementById("muteBtn");
  if(mb&&muted()!==v)mb.click(); /* يمر عبر منطق الصفحة نفسها */
}

/* الإعدادات */
let sheet;
function seg(name,opts,val){
  return `<div class="xs-seg" role="radiogroup" aria-label="${name}">`+opts.map((o,i)=>
    `<button type="button" role="radio" aria-checked="${i===val}" data-i="${i}" class="${i===val?"on":""}">${o}</button>`).join("")+`</div>`;
}
function sw(id,label,hint,on){
  return `<button type="button" class="xs-row" id="${id}" role="switch" aria-checked="${on}">
    <span class="xs-txt"><b>${label}</b><small>${hint}</small></span><span class="xs-sw ${on?"on":""}"><i></i></span></button>`;
}
function openSettings(){
  if(sheet)sheet.remove();
  const app=inApp(),plat=platform();
  sheet=document.createElement("div");sheet.className="xs-sheet";sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","الإعدادات");
  sheet.innerHTML=`<div class="xs-box">
    <div class="xs-grab"></div>
    <div class="xs-head"><h2>الإعدادات</h2><button type="button" class="xs-x" aria-label="إغلاق">✕</button></div>
    <h3>القراءة والوضوح</h3>
    <div class="xs-card">
      <div class="xs-lab"><b>حجم النص</b><small>كبّروا النص ليسهل على الجميع قراءته</small></div>
      ${seg("حجم النص",["عادي","كبير","أكبر"],+S.get("fs",0))}
    </div>
    <div class="xs-card">
      ${sw("swHc","تباين أعلى","ألوان أغمق للنص وحدود أوضح للبطاقات",!!S.get("hc",false))}
      ${sw("swRm","تقليل الحركة","إيقاف الحركات والانتقالات في الصفحات",!!S.get("rm",false))}
      ${sw("swSnd","الأصوات","أصوات الشخصيات والألعاب والتشجيع",!muted())}
    </div>
    <h3>التطبيق</h3>
    <div class="xs-list">
      <button type="button" class="xs-act" id="xsTour"><span>🧭</span><b>جولة التعريف</b><small>شاهدوا كيف تستعملون التطبيق</small></button>
      <button type="button" class="xs-act" id="xsShare"><span>📤</span><b>شارك التطبيق</b><small>أرسلوه إلى العائلة والأصدقاء</small></button>
      ${app?`<button type="button" class="xs-act" id="xsRate"><span>⭐</span><b>قيّم التطبيق</b><small>رأيكم يساعد عائلات أخرى على اكتشافه</small></button>`
           :`<a class="xs-act" href="app.html"><span>📱</span><b>حمّل التطبيق</b><small>للآيفون، وقريبًا لأندرويد</small></a>`}
      <button type="button" class="xs-act" id="xsMail"><span>✉️</span><b>أرسل ملاحظاتك</b><small>نسعد باقتراحاتكم لتطوير المبادرة</small></button>
      <a class="xs-act" href="privacy.html"><span>🔒</span><b>سياسة الخصوصية</b><small>لا نجمع أي بيانات عن الأطفال أو الأهل</small></a>
    </div>
    <p class="xs-foot">مبادرة طفل يقرأ من روضة الواحة، إعداد المعلمة خلود العنزي<br>الإصدار ${APP_VERSION}</p>
  </div>`;
  document.body.appendChild(sheet);
  requestAnimationFrame(()=>sheet.classList.add("on"));
  const close=()=>{sheet.classList.remove("on");setTimeout(()=>{sheet&&sheet.remove();sheet=null},220)};
  sheet.addEventListener("click",e=>{if(e.target===sheet)close()});
  sheet.querySelector(".xs-x").onclick=close;
  sheet.querySelectorAll(".xs-seg button").forEach(b=>b.onclick=()=>{
    tap();S.set("fs",+b.dataset.i);apply();
    b.parentNode.querySelectorAll("button").forEach(x=>{const on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-checked",on)});
  });
  const toggle=(id,fn)=>{const r=sheet.querySelector("#"+id);r.onclick=()=>{tap();const on=r.getAttribute("aria-checked")!=="true";r.setAttribute("aria-checked",on);r.querySelector(".xs-sw").classList.toggle("on",on);fn(on)}};
  toggle("swHc",on=>{S.set("hc",on);apply()});
  toggle("swRm",on=>{S.set("rm",on);apply()});
  toggle("swSnd",on=>setMuted(!on));
  sheet.querySelector("#xsTour").onclick=()=>{close();setTimeout(()=>startTour(true),260)};
  sheet.querySelector("#xsShare").onclick=shareApp;
  const rate=sheet.querySelector("#xsRate");
  if(rate)rate.onclick=()=>{tap();location.href=plat==="android"
      ?`https://play.google.com/store/apps/details?id=${PKG}`
      :`https://apps.apple.com/app/id${IOS_ID}?action=write-review`};
  sheet.querySelector("#xsMail").onclick=()=>{tap();
    const sub=encodeURIComponent("ملاحظات على طفل يقرأ"),body=encodeURIComponent(`\n\n\nالإصدار ${APP_VERSION}، ${app?plat:"الموقع"}`);
    location.href=`mailto:site@hotmail.com?subject=${sub}&body=${body}`};
  setTimeout(()=>sheet.querySelector(".xs-x").focus(),250);
}

async function shareApp(){
  tap();
  const title="طفل يقرأ",text="قصص مصورة بصوت دافئ وألعاب وتلوين لأطفال الروضة، من مبادرة طفل يقرأ في روضة الواحة",url=SITE+"app.html";
  try{const sh=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Share;
      if(sh){await sh.share({title,text,url,dialogTitle:"شارك التطبيق"});return}}catch(e){return}
  if(navigator.share){try{await navigator.share({title,text,url})}catch(e){}return}
  location.href="https://wa.me/?text="+encodeURIComponent(text+"\n"+url);
}

/* جولة التعريف */
const STEPS=[
  {t:"أهلًا بكم في طفل يقرأ",d:"مكان تعيش فيه العائلة القصة مع طفلها: تشاهدها وتتحاور فيها ثم تلعب وتلوّن.",icon:"📖"},
  {sel:'.nav a[href="idea.html"],.nav a[href="ali.html"]',t:"القصتان",d:"الفكرة الشقية وعلي في مستشفى جابر، ولكل قصة فيديوهات وشخصيات بأصواتها."},
  {sel:'.nav a[href="play.html"]',t:"العب وتعلّم",d:"ألعاب الذاكرة ومن أنا وركّب الصورة، وكتاب تلوين ولوحة رسم."},
  {sel:'.nav a[href="family.html"]',t:"ركن الأهل",d:"فكرة جديدة لكل يوم، وأسبوع قراءة عائلي، ونصائح بسيطة في البيت."},
  {sel:"#muteBtn",t:"الصوت",d:"من هنا تشغّلون أصوات الشخصيات والألعاب أو تكتمونها."},
  {sel:"#gearBtn",t:"الإعدادات",d:"حجم النص والتباين وتقليل الحركة، والمشاركة والتقييم، وإعادة هذه الجولة."}
];
let tour;
function rectOf(sel){
  const els=[...document.querySelectorAll(sel)].filter(e=>e.offsetParent!==null||e.getClientRects().length);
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
  tour=document.createElement("div");tour.className="xs-tour";tour.setAttribute("role","dialog");tour.setAttribute("aria-modal","true");tour.setAttribute("aria-label","جولة التعريف");
  tour.innerHTML=`<div class="xs-spot"></div><div class="xs-tip" aria-live="polite"><div class="xs-ic"></div><h3></h3><p></p>
    <div class="xs-dots">${steps.map(()=>"<i></i>").join("")}</div>
    <div class="xs-btns"><button type="button" class="xs-next">التالي</button><button type="button" class="xs-skip">تخطي</button></div></div>`;
  document.body.appendChild(tour);
  const spot=tour.querySelector(".xs-spot"),tip=tour.querySelector(".xs-tip");
  const end=()=>{S.set("tourDone",true);tour.classList.remove("on");setTimeout(()=>{tour&&tour.remove();tour=null},220)};
  function show(){
    const s=steps[i];tap();
    tip.querySelector("h3").textContent=s.t;tip.querySelector("p").textContent=s.d;
    const ic=tip.querySelector(".xs-ic");ic.textContent=s.icon||"";ic.style.display=s.icon?"":"none";
    tip.querySelectorAll(".xs-dots i").forEach((d,k)=>d.classList.toggle("on",k===i));
    tour.querySelector(".xs-next").textContent=i===steps.length-1?"لنبدأ":"التالي";
    const r=s.sel&&rectOf(s.sel);
    const vh=innerHeight,pad=8;
    if(r){
      spot.style.display="block";
      Object.assign(spot.style,{left:(r.l-pad)+"px",top:(r.t-pad)+"px",width:(r.r-r.l+pad*2)+"px",height:(r.b-r.t+pad*2)+"px"});
      tour.classList.add("lit");
      const below=r.b+pad+16, h=tip.offsetHeight||200;
      tip.style.top=(r.t>vh/2?Math.max(12,r.t-pad-16-h):Math.min(vh-h-12,below))+"px";
      tip.classList.remove("mid");
    }else{
      spot.style.display="none";tour.classList.remove("lit");tip.style.top="";tip.classList.add("mid");
    }
  }
  tour.querySelector(".xs-next").onclick=()=>{if(i<steps.length-1){i++;show()}else end()};
  tour.querySelector(".xs-skip").onclick=end;
  addEventListener("resize",()=>tour&&show());
  requestAnimationFrame(()=>{tour.classList.add("on");show()});
}

function init(){
  addGear();
  const home=/(^|\/)(index\.html)?$/.test(location.pathname);
  if(home)setTimeout(()=>startTour(false),900);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.crSettings={open:openSettings,tour:()=>startTour(true)};
})();
