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
  function draw() {
    const area = route.getBoundingClientRect();
    if (!area.width || !area.height) return;
    const points = markers.map(marker=>{
      const rect = marker.getBoundingClientRect();
      return [rect.left-area.left+rect.width/2,rect.top-area.top+rect.height/2];
    });
    const cell=links[0].parentElement.getBoundingClientRect().width;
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
