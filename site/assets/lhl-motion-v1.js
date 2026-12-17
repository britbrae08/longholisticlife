(() => {
  "use strict";
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const mq=window.matchMedia("(prefers-reduced-motion: reduce)");
  const motion=()=>!mq.matches;
  const page=document.body.dataset.page||"";
  const home=!page&&location.pathname==="/";
  const reduced=()=>mq.matches;
  function pulse(el){if(!el||!motion())return;el.classList.remove("lhl-feedback");void el.offsetWidth;el.classList.add("lhl-feedback");}
  // Progressive enhancement: no content is hidden while waiting for JS or an observer.
  function reveal(){
    if(!motion()||!("IntersectionObserver" in window))return;
    const selector=home?".hero-copy h1,.hero-copy .hero-lead,.story-section .narrow,.benefits-section .section-heading,.benefit-card,.framework-intro,.framework-list > *,.guide-inside,.audience-heading,.audience-list li,.coaching-card,.faq-heading,.faq-list details,.final-cta-inner":page==="dashboard"?".hero-inner,.progress-card,.section-title,.grid .tile,.support":".lesson-hero,.lesson-nav,.accordion,.privacy,.complete";
    const els=$$(selector);
    const obs=new IntersectionObserver(entries=>{for(const item of entries){if(!item.isIntersecting)continue;const el=item.target;obs.unobserve(el);if(!motion()||el.contains(document.activeElement))continue;el.classList.add("lhl-motion-reveal");if(el.matches(".section-title,.section-heading,.framework-intro,.faq-heading")){const h=$("h2",el);if(h)h.classList.add("lhl-motion-heading");}}},{threshold:.06,rootMargin:"0px 0px -24px 0px"});
    for(const el of els){const siblings=el.parentElement?Array.from(el.parentElement.children):[];const delay=el.matches(".tile,.benefit-card,.framework-list > *,.audience-list li")?Math.min(Math.max(0,siblings.indexOf(el))%4,3)*65:0;el.style.setProperty("--lhl-motion-delay",delay+"ms");obs.observe(el);}
    if(mq.addEventListener)mq.addEventListener("change",()=>{if(reduced()){obs.disconnect();for(const e of els)e.classList.remove("lhl-motion-reveal");}});
  }
  function framework(){
    const list=$(".framework-list");if(!list)return;
    const old=$$(":scope > span",list);
    const descriptions=[
      "Nourish your body with wisdom, gratitude and consistent, affordable meals.",
      "Notice what restores your energy and respond to fatigue wisely.",
      "Recognize how physical, emotional, mental, spiritual and relational needs are connected.",
      "Make intentional choices that fit your real life.",
      "Receive restoration as a gift, not a reward for exhaustion.",
      "Shape your surroundings to make health-supporting choices easier.",
      "Build strength through purposeful movement that respects your body's capacity.",
      "Practice faithful dependence on God alongside wise, responsible action.",
      "Cultivate meaningful connection, honest communication and healthy boundaries.",
      "Develop realistic hope, gratitude and a more compassionate way of thinking.",
      "Establish sustainable daily rhythms and return to them when life interrupts."
    ];
    if(old.length!==descriptions.length)return;
    const hint=document.createElement("p");hint.className="lhl-framework-hint";hint.textContent="Select a foundation to discover what it means for your life.";
    list.before(hint);
    const panel=document.createElement("div");panel.className="lhl-framework-description";panel.id="lhl-framework-description";panel.setAttribute("role","region");panel.setAttribute("aria-label","Selected NEW CREATION foundation");panel.setAttribute("aria-live","polite");
    const title=document.createElement("h3"),copy=document.createElement("p");panel.append(title,copy);list.after(panel);
    const buttons=old.map((el,i)=>{const btn=document.createElement("button");btn.type="button";btn.className="lhl-framework-choice";btn.innerHTML=el.innerHTML;const letter=$("b",btn);const name=Array.from(btn.childNodes).filter(n=>n!==letter).map(n=>n.textContent).join("").trim();btn.dataset.name=name;btn.setAttribute("aria-pressed","false");btn.setAttribute("aria-controls",panel.id);if(letter)letter.setAttribute("aria-hidden","true");el.replaceWith(btn);return btn});
    function select(i,animate){buttons.forEach((btn,j)=>btn.setAttribute("aria-pressed",String(i===j)));title.textContent=buttons[i].dataset.name;copy.textContent=descriptions[i];if(animate)pulse(panel)}
    buttons.forEach((btn,i)=>btn.addEventListener("click",()=>select(i,true)));select(0,false);
  }
  function dashboard(){
    const native=$("#progress-meter");if(!native)return;
    const visual=document.createElement("div");visual.className="lhl-progress-visual";visual.setAttribute("aria-hidden","true");const fill=document.createElement("div");fill.className="lhl-progress-fill";visual.append(fill);native.after(visual);native.classList.add("lhl-native-progress-hidden");
    let milestone=null;
    function update(){
      const target=Math.max(0,Math.min(1,native.value/(native.max||11)));
      fill.style.setProperty("--lhl-progress",String(target));
      if(native.value===native.max&&native.max>0){
        if(!milestone){milestone=document.createElement("div");milestone.className="lhl-milestone";const strong=document.createElement("strong");strong.textContent="Eleven foundations. Meaningful progress.";const p=document.createElement("span");p.textContent="Celebrate your journey and choose the next rhythm you want to carry forward.";milestone.append(strong,p);visual.after(milestone);try{const k="lhl-workbook-v1:milestone-celebrated";if(!localStorage.getItem(k)){pulse(milestone);localStorage.setItem(k,"1")}}catch{}}
      }else if(milestone){milestone.remove();milestone=null;}
      for(const card of $$(".tile[data-unit]")){const mark=$(".status",card);if(mark){if(card.classList.contains("done"))mark.setAttribute("aria-label","Unit completed");else mark.removeAttribute("aria-label");}}
    }
    if("MutationObserver" in window)new MutationObserver(update).observe(native,{attributes:true,attributeFilter:["value","max"]});
    if(motion())requestAnimationFrame(()=>requestAnimationFrame(update));else update();
  }
  // Preserve native details semantics and existing hash / expand-all behavior.
  // Only individual pointer or keyboard toggles animate height; programmatic toggles remain immediate.
  function accordions(){
    const details=$$("details.accordion, .faq-list details, .lesson-nav");
    for(const d of details){const summary=$(":scope > summary",d);if(!summary)continue;let anim=null;
      function cancel(){if(anim){anim.cancel();anim=null;}d.style.removeProperty("height");d.style.removeProperty("overflow");}
      summary.addEventListener("click",e=>{
        if(e.defaultPrevented||!motion()||typeof d.animate!=="function"||e.target.closest("a,button,input,select,textarea"))return;
        if(anim){cancel();return;}
        e.preventDefault();
        const closing=d.open,start=d.getBoundingClientRect().height;
        if(!closing)d.open=true;
        const end=closing?summary.getBoundingClientRect().height+(d.offsetHeight-d.clientHeight):d.getBoundingClientRect().height;
        if(Math.abs(start-end)<2){d.open=!closing;return}
        d.style.overflow="hidden";d.style.height=start+"px";
        const a=d.animate([{height:start+"px"},{height:end+"px"}],{duration:Math.min(330,180+Math.abs(end-start)/9),easing:"cubic-bezier(.22,.61,.36,1)"});
        anim=a;a.onfinish=()=>{if(anim!==a)return;if(closing)d.open=false;cancel()};a.oncancel=()=>{};
      });
      d.addEventListener("toggle",()=>{if(anim&&!d.open)cancel();});
      if(mq.addEventListener)mq.addEventListener("change",()=>{if(reduced())cancel()});
    }
  }
  function lessonFeedback(){
    const fields=$$("[data-answer]");
    const save=$("#save-status"),complete=$("#complete-status"),completeBox=$(".complete");
    function syncSave(animate){if(!save)return;const ok=/^Saved (on this device|responses restored)/.test(save.textContent);save.classList.toggle("lhl-saved",ok);if(ok&&animate)pulse(save)}
    function syncComplete(animate){if(!complete||!completeBox)return;const yes=complete.textContent.startsWith("✓");completeBox.classList.toggle("lhl-completed",yes);if(yes&&animate)pulse(completeBox)}
    syncSave(false);syncComplete(false);
    if("MutationObserver" in window){
      if(save){let prior=save.textContent;new MutationObserver(()=>{const next=save.textContent;syncSave(next!==prior);prior=next}).observe(save,{childList:true,characterData:true,subtree:true});}
      if(complete){let prior=complete.textContent;new MutationObserver(()=>{const next=complete.textContent;syncComplete(next!==prior);prior=next}).observe(complete,{childList:true,characterData:true,subtree:true});}
    }
    for(const f of fields.filter(f=>f.tagName==="SELECT")){const change=()=>f.classList.toggle("lhl-answered",!!f.value);change();f.addEventListener("change",change)}
    const tracker=$$(".accordion").find(d=>/Track, review and celebrate/i.test($("summary",d)?.textContent||""));if(!tracker)return;
    const table=$("table",tracker);if(!table)return;const rows=$$("tbody tr",table);if(rows.length!==7)return;
    const count=document.createElement("p");count.className="lhl-answer-count";count.setAttribute("aria-live","polite");table.closest(".tablewrap")?.before(count);
    function update(){const n=rows.filter(row=>$$("[data-answer]",row).some(f=>f.value.trim())).length;count.textContent=n+" of 7 days recorded";}
    rows.forEach(row=>row.addEventListener("input",update));$("#clear-answers")?.addEventListener("click",()=>queueMicrotask(update));update();
  }
  function menu(){const d=$(".workbook-menu");if(!d)return;document.addEventListener("click",e=>{if(d.open&&!d.contains(e.target))d.open=false});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&d.open){d.open=false;$("summary",d)?.focus()}});}
  if(home)framework();
  if(page==="dashboard")dashboard();
  if(page&&page!=="login"&&page!=="dashboard")lessonFeedback();
  if(home||page!=="login"){accordions();reveal();}
  menu();
})();