(function(){
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const AR=n=>String(n).replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);

// sound on/off (remembered on this phone)
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let muted=store.get("mute",false);
const ICO={sound:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',mute:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>'};
const mb=$("#muteBtn");const paintMute=()=>{if(mb){mb.textContent=muted?"🔇":"🔊";mb.setAttribute("aria-label",muted?"تشغيل الصوت":"كتم الصوت");mb.setAttribute("aria-pressed",muted)}};paintMute();
if(mb)mb.onclick=()=>{muted=!muted;store.set("mute",muted);paintMute();if(muted&&cur)cur.pause();toast(muted?"الصوت مكتوم":"الصوت يعمل")};

// story voice clips
let cur;function voice(k){if(muted)return;try{if(cur){cur.pause();cur.currentTime=0}cur=new Audio(`assets/voice/${k}.mp3`);cur.play().catch(()=>{})}catch(e){}}
window.storyVoice=voice;

// video / photo sheet
const sheet=document.createElement("div");sheet.className="sheet";sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","عرض");
sheet.innerHTML='<div class="box"><button class="x" aria-label="إغلاق">✕</button><div class="sb"></div><div class="tt"></div></div>';
document.body.appendChild(sheet);
let opener=null;
function open(html,t){opener=document.activeElement;if(cur)cur.pause();$(".sb",sheet).innerHTML=html;$(".tt",sheet).textContent=t||"";sheet.classList.add("on");document.body.style.overflow="hidden";const v=$("video",sheet);if(v){if(muted)v.muted=true;v.play().catch(()=>{})}setTimeout(()=>{const x=$(".x",sheet);x&&x.focus()},60)}
function close(){if(!sheet.classList.contains("on"))return;sheet.classList.remove("on");$(".sb",sheet).innerHTML="";document.body.style.overflow="";if(location.hash)history.replaceState(null,"",location.pathname+location.search);if(opener&&opener.focus)opener.focus()}
document.addEventListener("click",e=>{
  const v=e.target.closest("[data-v]");if(v){open(`<video src="assets/video/${v.dataset.v}.mp4" poster="assets/poster/${v.dataset.v}.jpg" controls playsinline autoplay></video>`,v.dataset.t);return}
  const g=e.target.closest("[data-img]");if(g){open(`<img src="${g.dataset.img}" alt="">`,"");return}
  if(e.target===sheet||e.target.closest(".sheet .x"))close();
  const c=e.target.closest(".cc");if(c){c.classList.remove("hop");void c.offsetWidth;c.classList.add("hop");if(c.dataset.voice)voice(c.dataset.voice);if(navigator.vibrate)navigator.vibrate(12)}
});
addEventListener("keydown",e=>{if(e.key==="Escape")close();const t=e.target.closest&&e.target.closest("[data-v],[data-img]");if(t&&(e.key==="Enter"||e.key===" ")&&!/^(A|BUTTON)$/.test(t.tagName)){e.preventDefault();t.click()}});
$$("[data-v],[data-img]").forEach(el=>{if(!/^(A|BUTTON)$/.test(el.tagName)){el.setAttribute("role","button");el.tabIndex=0}if(!el.getAttribute("aria-label"))el.setAttribute("aria-label",el.dataset.t?"شاهدوا: "+el.dataset.t:"عرض الصورة")});
// open a video straight from a shared link (e.g. idea.html#idea-show)
function openFromHash(){const h=decodeURIComponent(location.hash.slice(1));if(!/^[a-z0-9-]+$/.test(h))return;const v=document.querySelector(`[data-v="${h}"]`);if(v)open(`<video src="assets/video/${h}.mp4" poster="assets/poster/${h}.jpg" controls playsinline autoplay></video>`,v.dataset.t)}
openFromHash();addEventListener("hashchange",openFromHash);

// small toast
let tt;function toast(t){let el=$(".toast2");if(!el){el=document.createElement("div");el.className="toast2";document.body.appendChild(el)}el.textContent=t;el.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>el.classList.remove("on"),1800)}

// share (WhatsApp friendly)
document.addEventListener("click",async e=>{const s=e.target.closest("[data-share]");if(!s)return;
  const idea=$("#ideaText");const extra=s.closest(".famcard")&&idea&&idea.dataset.set?`\n💡 ${idea.textContent}`:"";
  const title=document.title,url=location.href.split("#")[0].split("?")[0],text=`${title}${extra}`;
  if(navigator.share){try{await navigator.share({title,text,url})}catch(err){}}
  else{location.href=`https://wa.me/?text=${encodeURIComponent(text+"\n"+url)}`}});

// family idea of the day
const IDEAS=["اسمعوا قصة صديقة الشمس معًا، ثم اسألوا طفلكم: في أي فصل نحن الآن؟ 🌻","عدّوا مع طفلكم الأطباق على مائدة العشاء كما فعل الصيادان 🍽️","ابحثوا في البيت عن خمسة أشياء زرقاء مثل البحر 🐬","اطلبوا من طفلكم أن يحكي لكم قصة الفكرة الشقية بصوته 🎙️","حضّروا طبق عليٍّ الصحي على العشاء، ودعوا الطفل يختار ألوانه 🥗","عند غسل اليدين تخيّلوا أن الصابون هو لمعة تطارد الجراثيم 🧼","اصنعوا مسرح عرائس من صندوق كرتون ومثّلوا القصة 🎭","لوّنوا صفحة من كتاب التلوين وعلّقوها على الثلاجة 🖍️","العبوا لعبة الذاكرة معًا وانظروا من يفوز 🃏","اسألوا طفلكم: لو جاءت الفكرة الشقية إلى بيتنا، إلى أين ستذهب؟ 💡","شاهدوا الفيديو المتحرك لقصة علي قبل النوم 🌙","ارسموا نهاية جديدة للقصة في صفحة الرسم ✏️","اذهبوا إلى المخبز وتحدثوا عن الخباز في القصة 🥖","دعوا طفلكم يقلّد صوت الخباز وصوت الخياط 😄","عدّوا مع طفلكم الفواكه والخضار التي في الثلاجة 🍎","حمّلوا شهادة القارئ الصغير باسم طفلكم 🏆","اسألوا طفلكم: ما أجمل ما فعلته لمعة؟ ولماذا؟ 💧","اقرؤوا كتاب قصة عليٍّ صفحة صفحة، ودعوا الطفل يقلّب الصفحات 📚","اصنعوا قبعة خباز من الورق ودعوا الطفل يرتديها 👨‍🍳"];
const ib=$("#ideaBtn");if(ib){const day=Math.floor(Date.now()/864e5);let deck=[],first=true;ib.onclick=()=>{const el=$("#ideaText");let i;if(first){i=day%IDEAS.length;first=false}else{if(!deck.length){deck=IDEAS.map((_,k)=>k);for(let a=deck.length-1;a>0;a--){const b=Math.random()*(a+1)|0;[deck[a],deck[b]]=[deck[b],deck[a]]}}i=deck.pop()}el.classList.add("swap");setTimeout(()=>{el.textContent=IDEAS[i];el.dataset.set=1;el.classList.remove("swap")},220);if(navigator.vibrate)navigator.vibrate(10)}}

// install as app
let deferred;addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;const b=$("#installBtn");if(b){b.hidden=false;b.onclick=async()=>{deferred.prompt();deferred=null;b.hidden=true}}});
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

// reveal on scroll
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.1});
$$(".rv").forEach(el=>io.observe(el));

// book reader
const book=$("#book");
if(book){const N=+book.dataset.pages,dir=book.dataset.dir,vk=book.dataset.voice;let i=0;const im=$("img",book),auto=$("#bAuto");
  $("#bDots").innerHTML=Array.from({length:N},()=>"<i></i>").join("");
  const pad=n=>String(n).padStart(2,"0");
  const read=()=>{if(!vk)return;if(muted){if(auto&&auto.checked&&i<N-1)setTimeout(()=>{if(auto.checked){show(i+1);read()}},6000);return}voice(`read/${vk}${pad(i+1)}`);if(cur)cur.onended=()=>{if(auto&&auto.checked&&i<N-1)setTimeout(()=>{if(auto.checked){show(i+1);read()}},700)}};
  const show=k=>{i=Math.max(0,Math.min(N-1,k));im.src=`${dir}/${pad(i+1)}.webp`;im.style.animation="none";void im.offsetWidth;im.style.animation="";
    $("#bNum").textContent=`صفحة ${AR(i+1)} من ${AR(N)}`;$$("#bDots i").forEach((d,k)=>d.classList.toggle("on",k===i));
    new Image().src=`${dir}/${pad(Math.min(N,i+2))}.webp`;$("#bPrev").disabled=i===0;$("#bNext").disabled=i===N-1};
  const go=d=>{const playing=cur&&!cur.paused&&vk;show(i+d);if(playing||(auto&&auto.checked))read()};
  $("#bNext").onclick=()=>go(1);$("#bPrev").onclick=()=>go(-1);
  const L=$("#bListen");if(L)L.onclick=read;if(auto)auto.onchange=()=>{if(auto.checked)read();else if(cur)cur.pause()};
  let sx=null,sy=null;book.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
  book.addEventListener("touchend",e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>40&&Math.abs(dx)>1.5*Math.abs(dy))go(dx>0?1:-1);sx=null});
  show(0)}

// مسابقة القصة
$$(".squiz").forEach(box=>{let Q;try{Q=JSON.parse($("script",box).textContent)}catch(e){return}let k=0,score=0,busy=false;const body=$(".sq-body",box);
  const draw=()=>{if(k>=Q.length){body.innerHTML=`<div class="sq-end"><div class="big">🏆</div><h3>أحسنت! جمعت ${AR(score)} من ${AR(Q.length)} نجوم</h3><button class="btn" type="button">🔄 العب مرة أخرى</button></div>`;voice("squiz_win");$("button",body).onclick=()=>{k=0;score=0;draw()};return}
    const q=Q[k];busy=false;
    body.innerHTML=`<div class="sq-top"><span class="sq-n">السؤال ${AR(k+1)} من ${AR(Q.length)}</span><span class="sq-stars">${"⭐".repeat(score)||"&nbsp;"}</span></div>${q.img?`<img class="sq-img" src="${q.img}" alt="">`:""}<h3 class="sq-q">${q.q}</h3><div class="sq-opts">${q.o.map((t,n)=>`<button type="button" data-n="${n}">${t}</button>`).join("")}</div>`;
    $(".sq-opts",body).onclick=e=>{const b=e.target.closest("button");if(!b||busy)return;
      if(+b.dataset.n===q.a){busy=true;b.classList.add("good");score++;voice(["wow","nice","great"][k%3]);setTimeout(()=>{k++;draw()},1300)}
      else if(!b.classList.contains("bad")){b.classList.add("bad");voice("try")}}};
  draw()});
})();

/* مقدمة الصفحة الرئيسية: مشاهد القصتين تتحرك بلا صوت ما دامت ظاهرة، وبالضغط تعمل المقدمة كاملة بالصوت */
(function(){
  const box=document.querySelector(".intro"),v=box&&box.querySelector("video.prev");if(!v)return;
  const root=document.documentElement,calm=()=>root.classList.contains("rm")||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seen=false,held=false;
  const go=()=>{if(held||!seen||calm()||document.hidden)return;if(!v.src)v.src=v.dataset.src;v.play().then(()=>box.classList.add("live")).catch(()=>{})};
  const stop=()=>{v.pause()};
  if("IntersectionObserver" in window)new IntersectionObserver(es=>{seen=es[0].isIntersecting;seen?go():stop()},{threshold:.35}).observe(box);else{seen=true;go()}
  document.addEventListener("visibilitychange",()=>document.hidden?stop():go());
  new MutationObserver(()=>{if(calm()){stop();box.classList.remove("live")}else go()}).observe(root,{attributes:true,attributeFilter:["class"]});
  box.addEventListener("click",()=>{held=true;stop();box.classList.remove("live")});
})();
