(() => {
  "use strict";
  const map = document.querySelector(".journey-map");
  const main = document.querySelector("main.lesson");
  if (!map || !main) return;
  const stops = Array.from(main.querySelectorAll(":scope > details.accordion"));
  const links = Array.from(map.querySelectorAll(".journey-link"));
  const markers = links.map(link=>link.querySelector(".journey-marker"));
  const route = map.querySelector(".journey-route");
  const status = map.querySelector(".journey-current");
  if (!route || !status || !stops.length || stops.length !== links.length || markers.some(marker=>!marker)) return;
  let current = null;
  const scrollTo = (target, focus) => {
    if (focus) focus.focus({preventScroll:true});
    target.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  };
  const sync = (active) => {
    current = active;
    links.forEach((link,i) => {
      if (stops[i] === active) link.setAttribute("aria-current","step");
      else link.removeAttribute("aria-current");
    });
    status.textContent = active ? "Stop " + (stops.indexOf(active)+1) + " of " + stops.length : "Choose a stop";
  };
  const activate = (active) => {
    active.open = true;
    stops.forEach(stop => { if (stop !== active) stop.open = false; });
    sync(active);
  };
  const select = (stop, move) => {
    activate(stop);
    if (move) {
      const hash = "#" + stop.id;
      if (location.hash !== hash) history.pushState(null,"",hash);
      scrollTo(stop,stop.querySelector("summary"));
    }
  };
  const backToMap = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hash = "#" + map.id;
    if (location.hash !== hash) history.pushState(null,"",hash);
    scrollTo(map,current ? links[stops.indexOf(current)] : links[0]);
  };
  stops.forEach((stop,i) => {
    const nav = document.createElement("nav");
    nav.className = "journey-step-nav";
    nav.setAttribute("aria-label","Journey navigation");
    const back = document.createElement("a");
    back.href = "#"+map.id;
    back.className = "button secondary";
    back.textContent = "↑ Back to map";
    back.addEventListener("click",backToMap);
    nav.append(back);
    stop.append(nav);
    links[i].addEventListener("click",event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(stop,true);
    });
  });
  // Saved highlights still reference exactly the same lesson text and element IDs.
  // Opening a passage from My Notes selects its associated stop.
  const observer = new MutationObserver(records=>{
    const opened = records.map(record=>record.target).filter(stop=>stop.open);
    const active = opened[opened.length-1];
    if (active && active !== current) activate(active);
    else if (current && !current.open) sync(stops.find(stop=>stop.open)||null);
  });
  stops.forEach(stop=>observer.observe(stop,{attributes:true,attributeFilter:["open"]}));
  const fromHash = () => {
    const target = stops.find(stop=>"#"+stop.id===location.hash);
    if (target) {
      activate(target);
      requestAnimationFrame(()=>target.scrollIntoView({block:"start"}));
    }
  };
  window.addEventListener("hashchange",fromHash);
  window.addEventListener("popstate",fromHash);
  activate(stops.find(stop=>"#"+stop.id===location.hash)||stops[0]);
  main.classList.add("journey-enhanced");
  map.hidden = false;

  // Trace the real marker centers after the responsive grid settles.
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('focusable','false');
  const layers = ['edge','sand','dots'].map(name=>{
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('class','trail-'+name);
    svg.append(path);
    return path;
  });
  route.replaceChildren(svg);
  // Layer the landscape behind the measured trail. Keep landmarks clear of stop labels.
  const landscape=document.createElementNS(svg.namespaceURI,'svg');
  landscape.setAttribute('class','journey-landscape');
  landscape.setAttribute('aria-hidden','true');
  landscape.setAttribute('focusable','false');
  route.before(landscape);
  const palettes={
    nutrition:['#E2E9DF','#E6D6B2','#BDCFB4','#98A993','apple','cottage'],
    energy:['#FBEDD0','#E6D6B2','#E3BB75','#C9CE97','tree','mill'],
    awareness:['#F5E1DE','#D6C1C9','#B5C7BF','#8EAEA4','pine','lake'],
    choice:['#F4EDE4','#D6C4AF','#C7D0B9','#9AAE99','tree','sign'],
    rest:['#EDE4ED','#CFBFD4','#B6B7C7','#9AAEA5','pine','cottage'],
    environment:['#E0ECE4','#C5D9CD','#9FBEAB','#81A292','pine','lake'],
    activity:['#F6EEDC','#CBCBC0','#BAC8AB','#95AB88','pine','tent'],
    trust:['#F9EAD3','#DCC8B4','#B8C5BD','#94AAA5','pine','chapel'],
    relationships:['#F6E4DF','#E8C7C8','#CCD5BA','#ACBD9C','blossom','cottage'],
    outlook:['#FBE8D8','#EABCAF','#D7BD9F','#AABEB5','tree','lake'],
    rhythms:['#E2E9DF','#DCD2BB','#C3CFAB','#98A993','tree','mill']
  };
  function scenery(w,h,points,cell) {
    const theme=map.dataset.theme;
    const [sky,far,mid,near,tree,landmark]=palettes[theme]||palettes.nutrition;
    const scale=Math.min(1.15,cell/155);
    const night=theme==='rest';
    const stamp=(id,x,y,k=1)=>'<use href="#nc-'+id+'" transform="translate('+x+' '+y+') scale('+(scale*k)+')"/>';
    const sx=w*(night ? .64 : theme==='energy' ? .46 : .78);
    const icons=`<defs>
      <g id="nc-cloud" fill="#fffdf6" opacity=".85"><path d="M-40 0a12 12 0 0 1 13-13 19 19 0 0 1 36-5 14 14 0 0 1 22 7 11 11 0 0 1 12 11Z"/></g>
      <g id="nc-pine"><ellipse rx="19" ry="4" fill="#33483b25"/><path stroke="#886B4B" stroke-width="5" d="M0 0V-37"/><path fill="#547A68" d="M-20-9 0-47 20-9Z"/><path fill="#759980" d="M-16-25 0-57 16-25Z"/><path fill="#96B599" d="M-12-40 0-67 12-40Z"/></g>
      <g id="nc-tree"><ellipse rx="24" ry="5" fill="#33483b20"/><circle cy="-42" r="24" fill="#78977B"/><circle cx="-7" cy="-47" r="18" fill="#A8BE90"/><path d="M0 0V-42m0 19-12-12m12 4 10-10" fill="none" stroke="#795F48" stroke-linecap="round" stroke-width="4"/></g>
      <g id="nc-apple"><use href="#nc-tree"/><g fill="#B76E79"><circle cx="-13" cy="-44" r="5"/><circle cx="3" cy="-54" r="5"/><circle cx="13" cy="-33" r="5"/></g></g>
      <g id="nc-blossom"><use href="#nc-tree"/><g fill="#E8B4B3"><circle cx="-14" cy="-43" r="15"/><circle cy="-56" r="16"/><circle cx="14" cy="-43" r="14"/></g></g>
      <g id="nc-cottage"><path fill="#FFF5DE" d="M-27 0v-29L0-51l27 22V0Z"/><path fill="#B76E79" d="M-35-27 0-57 35-27H25L0-46-25-27Z"/><path fill="#695844" d="M-6 0v-21H6V0Z"/><path fill="#D4AC60" d="M-21-21h9v10h-9zm33 0h9v10h-9z"/></g>
      <g id="nc-chapel"><use href="#nc-cottage"/><path stroke="#766146" stroke-width="4" d="M0-53V-77m-9 10H9"/></g>
      <g id="nc-tent"><path fill="#F6D49B" d="M-40 0-9-49H16L45 0Z"/><path fill="#C79B4A" d="M-40 0-9-49 18 0Z"/><path fill="#526551" d="M-24 0-9-29 4 0Z"/></g>
      <g id="nc-mill"><path fill="#FFF8E7" d="M-19 0-10-49H10L19 0Z"/><path fill="#996B5A" d="M-16-46 0-63 16-46Z"/><path stroke="#856D51" stroke-width="6" d="M-24-70 24-22M24-70-24-22"/><circle cy="-46" r="6" fill="#C79B4A"/></g>
      <g id="nc-sign"><path stroke="#705C46" stroke-width="6" d="M0 0V-62"/><path fill="#C79B4A" d="M-19-59H21L32-51 21-43H-19Z"/><path fill="#F7E2B7" d="M19-38H-21L-32-30-21-22H19Z"/></g>
      <g id="nc-lake"><ellipse rx="64" ry="17" fill="#97C3BF" stroke="#FBF2D9" stroke-width="4"/><path stroke="#F7F4EE" stroke-width="3" stroke-linecap="round" d="M-40-4h24m5 10h18m7-8h22"/></g>
      <g id="nc-flowers"><path d="M0 0v-14M0 0l-8-6m8 6 9-7" stroke="#648463" stroke-width="3"/><circle cy="-16" r="6" fill="#FFF9EF"/><circle cy="-16" r="3" fill="#C79B4A"/></g>
    </defs>`;
    let art=icons+'<rect width="100%" height="100%" fill="'+sky+'"/>';
    const light=night?'#FFF9E0':'#E3B760';
    art+='<circle cx="'+sx+'" cy="41" r="37" opacity=".3" fill="'+light+'"/><circle cx="'+sx+'" cy="41" r="27" fill="'+light+'"/>';
    if(night)art+='<circle cx="'+(sx+11)+'" cy="32" r="23" fill="'+sky+'"/>';
    art+=stamp('cloud',w*.14,46,.86)+stamp('cloud',w*.56,61,.62)+stamp('cloud',w*.92,30,.55);
    art+='<g transform="scale('+(w/900)+' '+(h/460)+')">';
    if(['trust','awareness','activity','outlook'].includes(theme)){
      art+='<path fill="'+far+'" d="M0 171 112 78 170 121 293 35 446 173 590 70 702 150 790 101 900 161V460H0Z"/><path fill="#fffaf0" d="M235 76 293 35 342 79 300 64 280 82 274 62ZM550 99 590 70 632 100 595 91 580 98 576 88Z"/>';
    }else art+='<path fill="'+far+'" d="M0 113Q135 21 290 107T606 105T900 107V460H0Z"/>';
    art+='<path fill="'+mid+'" d="M0 173Q90 109 250 151T570 160Q734 88 900 162V460H0Z"/><path fill="'+near+'" d="M0 225Q148 165 367 249T900 201V460H0Z"/>';
    art+='<path fill="#F7F4EE" opacity=".32" d="M0 289Q200 362 463 295T900 310V460H0Z"/>';
    if(['environment','choice','relationships','outlook','awareness'].includes(theme))
      art+='<path d="M580 143C240 233 875 242 555 343Q400 395 481 460H318Q258 399 498 329C798 244 196 217 580 143" fill="#9CC7C1" stroke="#F7F4EE" stroke-width="4"/>';
    art+='<path fill="'+near+'" d="M0 396Q145 349 345 426T900 371V460H0Z"/></g>';
    art+='<path d="M'+w*.33+' 29q7-2 12 5q4-8 12-7m9 14q6-2 9 4q3-6 8-6" stroke="#596C5A" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    for(const [x,y,k] of [[.02,.49,1.2],[.065,.48,.76],[.96,.66,1],[.99,.65,.74],[.14,.99,.64],[.86,.99,.85],[.91,.98,.62]])art+=stamp(tree,w*x,h*y,k);
    art+=stamp(landmark,w*.37,h-5,.75);
    for(let n=0;n<13;n++)art+=stamp('flowers',(n+.45)*w/13,h-3-(n%3)*5,.58+(n%3)*.12);
    // Place larger accents in unoccupied squares on the wider maps.
    for(const y of new Set(points.map(p=>Math.round(p[1])))){
      for(let x=cell/2;x<w;x+=cell){
        if(points.some(([px,py])=>Math.abs(px-x)<cell*.4&&Math.abs(py-y)<55))continue;
        art+=stamp(tree,x-31,y+91,.78)+stamp(landmark,x+12,y+103,.86);
      }
    }
    landscape.setAttribute('viewBox','0 0 '+w+' '+h);
    landscape.innerHTML=art;
  }
  function draw() {
    const area = route.getBoundingClientRect();
    if (!area.width || !area.height) return;
    const points = markers.map(marker=>{
      const rect = marker.getBoundingClientRect();
      return [rect.left-area.left+rect.width/2,rect.top-area.top+rect.height/2];
    });
    const cell=links[0].parentElement.getBoundingClientRect().width;
    scenery(area.width,area.height+126,points.map(([x,y])=>[x,y+78]),cell);
    let d='M'+points[0].join(' ');
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1], [u,v]=points[i];
      const dx=u-x,dy=v-y;
      if(Math.abs(dx)<cell*.25){
        // Swing around the side of the label on vertical turns.
        const side=x<area.width/2?-1:1;
        const bend=side*Math.min(cell*.67,100);
        d+=' C '+[x+bend,y,u+bend,v,u,v].join(' ');
      }else if(Math.abs(dy)<30){
        const rise=(i%2?-1:1)*Math.min(39,Math.abs(dx)*.25);
        d+=' C '+[x+dx*.32,y+rise,u-dx*.32,v+rise,u,v].join(' ');
      }else{
        d+=' C '+[x+dx*.65,y,u-dx*.65,v,u,v].join(' ');
      }
    }
    layers.forEach(path=>path.setAttribute('d',d));
  }
  draw();
  if(typeof ResizeObserver==='function'){
    const resize=new ResizeObserver(draw);
    resize.observe(route);
    links.forEach(link=>resize.observe(link));
  }
  window.addEventListener('resize',draw);
  if(document.fonts)document.fonts.ready.then(draw);
  if(stops.some(stop=>"#"+stop.id===location.hash)) fromHash();
})();
