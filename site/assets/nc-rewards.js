(()=>{
'use strict';
// Each boundary is the final answer number of the corresponding workbook section.
const units=[{"s":"unit-01-nutrition","name":"Nutrition","ends":[0,0,0,0,4,15,19,23,32,50]},
{"s":"unit-02-energy","name":"Energy","ends":[0,0,0,0,4,15,19,23,33,51]},
{"s":"unit-03-whole-person-awareness","name":"Whole-Person Awareness","ends":[0,0,0,0,0,11,15,19,29,47]},
{"s":"unit-04-choice","name":"Choice","ends":[0,0,0,0,0,11,15,21,31,49]},
{"s":"unit-05-rest","name":"Rest","ends":[0,0,0,0,4,15,19,23,33,51]},
{"s":"unit-06-environment","name":"Environment","ends":[0,0,0,0,0,11,15,19,29,47]},
{"s":"unit-07-activity","name":"Activity","ends":[0,0,0,0,0,11,15,19,29,47]},
{"s":"unit-08-trust-in-god","name":"Trust in God","ends":[0,0,0,0,0,11,15,19,29,47]},
{"s":"unit-09-interpersonal-relationships","name":"Interpersonal Relationships","ends":[0,0,0,0,0,11,15,23,33,51]},
{"s":"unit-10-outlook","name":"Outlook","ends":[0,0,0,0,0,11,15,19,29,47]},
{"s":"unit-11-new-rhythms","name":"New Rhythms","ends":[0,0,0,0,0,11,15,23,33,51]}];
const habits=[
 ['Color on My Plate','Add a fruit or vegetable you enjoy to a meal.'],
 ['Energy Check','Pause and notice when you feel most alert today.'],
 ['Listening Within','Notice one physical cue and write down what you need.'],
 ['A Fresh Choice','Try a new response to one familiar habit trigger.'],
 ['Room for Rest','Set aside a quiet moment to unwind before bed.'],
 ['A Welcoming Space','Arrange one small space to support a healthy habit.'],
 ['Joyful Movement','Make time for a movement you enjoy that suits your abilities.'],
 ['A Moment of Trust','Bring a concern to God in prayer.'],
 ['Reaching Out','Encourage someone with a call or a personal note.'],
 ['A Kinder Voice','Replace one harsh thought with a truthful, kind one.'],
 ['A Rhythm to Keep','Repeat a small habit from your plan on three different days.']
];
const colors=['#B76E79','#C79B4A','#537D70','#586A98','#986D91','#719459','#B76540','#416889','#9D526E','#AA853F','#356358'];
const color=(i,light)=>'hsl('+((i*137+12)%360)+' 39% '+light+'%)';
const LESSON=units.map(({s,name},i)=>({id:'u'+i,s,name,desc:'Complete the '+name+' unit',xp:100,icon:'◆',color:colors[i]}));
const RULES=units.map(({s,name,ends},i)=>({id:'r'+i,s,name:name+' Reflection',desc:'Save your first response in section 6, “Check in with yourself”',ids:[s+':answer-'+(ends[4]+1)],xp:50,icon:'✦',color:color(i,49)}));
const REAL=habits.map(([name,desc],i)=>({id:'h'+i,name,desc,requires:'r'+i,xp:50,icon:'✓',color:color(i,37)}));
const MILESTONES = [
 [5,'First Spark','#C79B4A'],[50,'Fresh Shoots','#98A993'],[100,'Steady Steps','#B76E79'],
 [250,'Deep Roots','#5B795E'],[500,'Morning Light','#D68F45'],[750,'Strong Branches','#397E7A'],
 [1000,'Garden Keeper','#89659D'],[1500,'Full Bloom','#BB5975'],[2000,'Olive Grove','#768345'],
 [2500,'Fruitful Living','#A97734'],[3000,'Evergreen','#245646'],[3500,'Flourishing','#996096']
].map(([threshold,name,color])=>({threshold,name,color,id:'xp'+threshold,icon:'★',xp:0,desc:'Reach '+threshold.toLocaleString()+' XP'}));
const ALL=[...MILESTONES,...LESSON,...RULES,...REAL];
const checkpointValue=worksheet=>worksheet?25:5;
// The answer boundaries advance only on worksheet checkpoints.
const totalXP=units.reduce((sum,{ends})=>sum+ends.reduce((n,end,i)=>
 n+checkpointValue(end>(ends[i-1]||0)),0),0)+ALL.reduce((sum,b)=>sum+b.xp,0);
function renderOverallXP(earned){
 const meter=document.getElementById('well-meter');
 if(!meter)return;
 const percent=Number((earned*100/totalXP).toFixed(1));
 const label=earned.toLocaleString('en-US')+' of '+totalXP.toLocaleString('en-US')+' XP · '+percent+'%';
 meter.max=totalXP;
 meter.value=earned;
 meter.setAttribute('aria-valuetext',label);
 meter.hidden=false;
 document.getElementById('well-status').textContent=label+
   (user?' · '+rows.size+' saved responses':' · On this device');
}
const guestAwards='lhl-guest-awards-v1';
function guestState(){try{return JSON.parse(localStorage.getItem(guestAwards))}catch{return null}}
const META='lhl_journey_v1',levels=[[0,'New Beginnings'],[250,'Taking Root'],[750,'Growing Strong'],[1500,'In Bloom'],[2500,'Bearing Fruit']];
let flush,ready=false;
const empty=()=>({topics:{},badges:[],skin:'default'});
const clean=m=>{const v=m&&typeof m==='object'?m:{},topics=Object.fromEntries(Object.entries(v.topics||{}).filter(([k,n])=>/^unit-\d{2}-[a-z-]+:topic-\d+$/.test(k)&&(n===-1||n===5||n===25)));for(const l of LESSON){const str=v.checkpoints?.[l.s];if(typeof str==='string')Array.from(str.slice(0,200)).forEach((n,i)=>{if(n==='3')topics[l.s+':topic-'+(i+1)]=-1;else if(n==='1'||n==='2')topics[l.s+':topic-'+(i+1)]=n==='1'?5:25})}return {topics,badges:[...new Set((Array.isArray(v.badges)?v.badges:[]).filter(id=>ALL.some(b=>b.id===id)))],skin:typeof v.skin==='string'?v.skin:'default'}};
const pack=v=>{const checkpoints={};for(const l of LESSON){const a=[];for(const [k,n] of Object.entries(v.topics)){if(!k.startsWith(l.s+':topic-'))continue;const i=Number(k.split('topic-')[1])-1;if(i>=0&&i<200)a[i]=n===-1?'3':n===25?'2':'1'}if(a.length)checkpoints[l.s]=Array.from(a,n=>n||'0').join('')}return {checkpoints,badges:v.badges,skin:v.skin}};
// Apply local changes only, preserving unrelated work from other devices.
let baseline=empty();
function patch(remote,base,local){
 const result=clean(remote);
 for(const [key,value] of Object.entries(local.topics)){
   if(base.topics[key]!==value)result.topics[key]=value;
 }
 result.badges=ALL.map(b=>b.id).filter(id=>
   (base.badges.includes(id)===local.badges.includes(id)?remote:local).badges.includes(id));
 if(local.skin!==base.skin)result.skin=local.skin;
 milestones(result);
 return result;
}
const filled=v=>v===true||(typeof v==='string'&&v.trim()!=='')||(typeof v==='number'&&Number.isFinite(v));
let client,user,state=empty(),done=new Set(),rows=new Map(),queue=Promise.resolve(),generation=0,initialized=false,root=null,notificationTimer,dirty=false,lastNotice='';
const points=(v=state)=>Object.values(v.topics).reduce((a,b)=>a+Math.max(0,b),0)+ALL.filter(b=>v.badges.includes(b.id)).reduce((a,b)=>a+b.xp,0);
const topicKey=(section,id)=>section+':'+id.replace('section-','topic-');
function notice(message){lastNotice=message;let box=document.querySelector('.nc-reward-toast');if(!box){box=document.createElement('div');box.className='nc-reward-toast';box.setAttribute('role','status');document.body.append(box)}box.textContent=message;box.hidden=false;box.classList.remove('reward-celebrate');void box.offsetWidth;box.classList.add('reward-celebrate');clearTimeout(notificationTimer);notificationTimer=setTimeout(()=>{box.hidden=true},4600);}
function milestones(v) {
 const total=points(v);
 const earned=MILESTONES.filter(b=>total>=b.threshold);
 const gained=earned.filter(b=>!v.badges.includes(b.id));
 v.badges=[...v.badges.filter(id=>!id.startsWith('xp')),...earned.map(b=>b.id)];
 if(!v.badges.includes(v.skin))v.skin='default';
 return gained;
}
function getUnlocked(){return ALL.filter(b=>state.badges.includes(b.id))}
function derive(section){
 const before=state.badges;
 const earned=b=>!section||b.s===section||(section==='dashboard'&&LESSON.includes(b));
 const badges=[...LESSON.filter(b=>earned(b)?done.has(b.s):before.includes(b.id)),
   ...RULES.filter(b=>earned(b)?b.ids.every(id=>filled(rows.get(id))):before.includes(b.id))];
 badges.push(...REAL.filter(r=>before.includes(r.id)&&badges.some(b=>b.id===r.requires)));
 state.badges=badges.map(b=>b.id);
 state.badges.push(...before.filter(id=>id.startsWith('xp')));
 const newAwards=milestones(state);
 return [...badges.filter(b=>!before.includes(b.id)),...newAwards];
}
function save(delta,skin){const id=user?.id,token=generation;if(!id){
   try{localStorage.setItem(guestAwards,JSON.stringify(pack(delta)));dirty=false;render();return Promise.resolve(true)}
   catch{dirty=true;render();notice('Allow browser storage to save your XP.');return Promise.resolve(false)}
 }dirty=true;const job=queue.catch(()=>{}).then(async()=>{if(token!==generation||user?.id!==id)return false;try{const {data,error}=await client.auth.getUser();if(error||data.user?.id!==id)throw Error('Account changed');const remote=clean(data.user.user_metadata?.[META]);const next=patch(remote,baseline,delta);if(skin!==undefined)next.skin=skin;if(next.skin!=='default'&&!next.badges.includes(next.skin))next.skin='default';const {error:writeError}=await client.auth.updateUser({data:{[META]:pack(next)}});if(writeError)throw writeError;if(token!==generation)return false;baseline=next;if(queue===job){state=clean(next);dirty=false;}render();return true;}catch(e){if(token===generation){dirty=true;notice('Reward not saved yet. Retry from your achievements.');render()}return false}});queue=job;return job}
function rewardText(awards) {
 return awards.length ? ' · Unlocked '+awards.map(a=>a.name).join(' & ')+(awards.length===1?' and a new tree color!':' and new tree colors!') : '';
}
function recompute(celebrate=false,checkpointXP=0,section) {
 const before=state.badges;
 const oldTotal=points()-checkpointXP;
 const gained=derive(section);
 if(before.length!==state.badges.length||gained.length||checkpointXP){
   const diff=points()-oldTotal;
   void save(clean(state));
   if(celebrate) notice((diff<0?'−':'+')+Math.abs(diff)+' XP'+rewardText(gained));
 }
 render();
}
function session(c,u){if(user?.id===u?.id&&initialized){if(u&&document.getElementById('nc-rewards')&&!dirty){state=clean(u.user_metadata?.[META]);baseline=clean(state);render()}return}generation++;client=c;user=u;ready=false;state=clean(u?u.user_metadata?.[META]:guestState());baseline=clean(state);done=new Set();rows=new Map();initialized=true;dirty=false;lastNotice='';document.querySelector('.nc-reward-toast')?.remove();render()}

function snapshot(completed,answers,section,celebrate=false){
 done=new Set(Array.from(completed).filter(s=>units.some(u=>u.s===s)));
 rows=answers;
 let bonus=0;
 for(const u of units){
   if(section&&section!==u.s)continue;
   u.ends.forEach((end,i)=>{
     const key=u.s+':topic-'+(i+1);
     if(!end||state.topics[key])return;
     for(let n=(u.ends[i-1]||0)+1;n<=end;n++)if(!filled(rows.get(u.s+':answer-'+n)))return;
     state.topics[key]=checkpointValue(true);bonus+=state.topics[key];
   });
 }
 ready=true;
 recompute(celebrate,bonus,section);
 return queue;
}
function marker(section,p){
 const link=document.querySelector('.journey-link[href="#'+p.id+'"]');
 if(!link)return;
 const checked=state.topics[topicKey(section,p.id)]>0;
 link.classList.toggle('reward-done',checked);
 link.dataset.originalLabel ||= link.getAttribute('aria-label')||link.textContent;
 link.setAttribute('aria-label',link.dataset.originalLabel+(checked?', checkpoint completed':''));
}
function renderLesson(){const section=document.body.dataset.page;if(!units.some(u=>u.s===section)||!ready)return;const panels=[...document.querySelectorAll('main.lesson details.accordion')];for(const p of panels){marker(section,p);let b=p.querySelector('.nc-topic-reward');if(!b){b=document.createElement('button');b.type='button';b.className='nc-topic-reward';const content=p.querySelector('.content');if(!content)continue;const end=content.querySelector('.complete');if(end)content.insertBefore(b,end);else content.append(b);b.addEventListener('click',async()=>{if(b.disabled)return;const key=topicKey(section,p.id);const token=generation,undo=state.topics[key]>0;
 b.dataset.busy='1';b.disabled=true;
 try{
   if(!await flush()||token!==generation)return;
   const xp=undo?state.topics[key]:checkpointValue(p.querySelector('[data-answer]'));
   // Explicit opt-out prevents saved worksheet answers from rechecking on reload.
   if(!undo&&state.topics[key]>0)return;
   state.topics[key]=undo?-1:xp;
   const unlocked=milestones(state);
   render();
   if(await save(clean(state)))notice(undo?'Step unchecked · −'+xp+' XP':'Step complete · +'+xp+' XP'+rewardText(unlocked));
 }finally{delete b.dataset.busy;render()}
 })}const checked=state.topics[topicKey(section,p.id)]>0;b.textContent=checked?'✓ Step complete · Undo −'+state.topics[topicKey(section,p.id)]+' XP':p.querySelector('[data-answer]')?'Mark worksheet reviewed · +25 XP':'Mark checkpoint complete · +5 XP';b.setAttribute('aria-pressed',String(checked));b.disabled=!ready||!!b.dataset.busy;b.hidden=false;}let retry=document.querySelector('#nc-reward-retry');if(!retry){retry=elem('button','nc-reward-action','Retry saving rewards');retry.id='nc-reward-retry';retry.onclick=()=>void save(clean(state),state.skin);document.querySelector('main.lesson')?.prepend(retry)}retry.hidden=!dirty;}
function elem(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function tree(stage,skin){const scene=elem('div','nc-tree-scene stage-'+stage);scene.setAttribute('role','img');scene.setAttribute('aria-label',['Seed','Sprout','Young tree','Flourishing tree','Fruit-bearing tree'][stage]);scene.style.setProperty('--leaf',skin?.color||'#537D49');scene.append(elem('div','nc-tree-island'),elem('div','nc-tree-trunk'));for(let i=0;i<7;i++)scene.append(elem('div','nc-tree-leaf leaf-'+i));for(let i=0;i<5;i++)scene.append(elem('i','nc-tree-fruit fruit-'+i));scene.append(elem('div','nc-tree-seed'));return scene}
function countLabel(n,word){return n+' '+word+(n===1?'':'s')}
function renderDashboard(){root=document.getElementById('nc-rewards');if(!root)return;const collectionOpen=root.querySelector('#nc-badge-collection')?.open||false,challengeOpen=root.querySelector('#nc-real-challenges')?.open||false;root.replaceChildren();const title=elem(document.getElementById('journey-title')?'h2':'h1','',document.getElementById('journey-title')?'Achievements & Rewards':'My Wellness Journey');root.append(title);if(!initialized||!ready){root.append(elem('p','muted','Loading your journey…'));return}if(!user){root.append(elem('p','muted','Your XP is saved on this device. Sign in to track account progress across devices.'));const link=elem('a','nc-reward-action','Sign in');link.href='/welcome/login';root.append(link);}
const xp=points(),level=levels.reduce((i,l,j)=>xp>=l[0]?j:i,0),next=levels[level+1],unlocked=getUnlocked(),skin=unlocked.find(b=>b.id===state.skin),stage=done.size===11?4:done.size>=7?3:done.size>=2?2:xp>0?1:0;
renderOverallXP(xp);
const overview=elem('div','nc-rewards-overview'),garden=elem('div','nc-tree-garden'),stats=elem('div','nc-rewards-stats');garden.append(tree(stage,skin),elem('strong','',['Seed','Sprout','Young tree','Flourishing tree','Fruit-bearing tree'][stage]),elem('small','',skin?skin.name+' tree':'Original green tree'));
stats.append(elem('span','nc-reward-level','Level '+(level+1)),elem('h3','',levels[level][1]),elem('p','nc-xp',xp.toLocaleString()+' XP'));const track=elem('div','nc-reward-track');track.setAttribute('role','progressbar');track.setAttribute('aria-label','Experience toward next level');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');const percent=next?Math.min(100,Math.round((xp-levels[level][0])/(next[0]-levels[level][0])*100)):100;track.setAttribute('aria-valuenow',percent);const fill=elem('div');fill.style.width=percent+'%';track.append(fill);stats.append(track,elem('p','muted',next?(next[0]-xp)+' XP to '+next[1]:'Highest wellness level reached'),elem('p','nc-reward-count',countLabel(Object.values(state.topics).filter(n=>n>0).length,'checkpoint')+' · '+countLabel(unlocked.length,'achievement')+' · '+done.size+'/11 units'));const target=MILESTONES.find(m=>m.threshold>xp);
stats.append(elem('p','nc-prize',target?'Next tree color: '+target.name+' · '+(target.threshold-xp).toLocaleString()+' XP to go':'All XP colors unlocked!'));
overview.append(garden,stats);root.append(overview);
if(dirty){const retry=elem('button','nc-reward-action','Retry saving rewards');retry.onclick=()=>void save(clean(state),state.skin);root.append(retry)}
const collection=elem('details','nc-achievement-collection');collection.id='nc-badge-collection';collection.open=collectionOpen;collection.append(elem('summary','','Achievements & tree colors ('+unlocked.length+'/'+ALL.length+')'));collection.append(elem('p','muted','Collect a badge to unlock its tree color. Choose any unlocked color.'));const defaultBtn=elem('button','nc-skin-option','Original green');defaultBtn.style.setProperty('--swatch','#537D49');defaultBtn.setAttribute('aria-pressed',String(state.skin==='default'));defaultBtn.onclick=()=>{state.skin='default';void save(clean(state),'default');render()};collection.append(defaultBtn);const grid=elem('div','nc-achievement-grid');for(const b of ALL){const earned=state.badges.includes(b.id),card=elem('div','nc-achievement'+(earned?' earned':''));card.style.setProperty('--swatch',b.color);const badge=elem('div','nc-achievement-emblem',b.icon);badge.setAttribute('aria-hidden','true');card.append(badge,elem('strong','',b.name),elem('small','',b.desc),elem('small','nc-badge-status',earned?'✓ Unlocked':b.threshold?'Locked · '+Math.max(0,b.threshold-xp)+' XP to go':'Locked · +'+b.xp+' XP'));if(earned){const select=elem('button','nc-skin-option',state.skin===b.id?'Selected':'Use tree color');select.setAttribute('aria-pressed',String(state.skin===b.id));select.onclick=()=>{state.skin=b.id;void save(clean(state),b.id);render()};card.append(select)}grid.append(card)}collection.append(grid);root.append(collection);
const challenges=elem('details','nc-achievement-collection');challenges.id='nc-real-challenges';challenges.open=challengeOpen;challenges.append(elem('summary','','Real-life challenges'));for(const r of REAL){const line=elem('div','nc-challenge-line');const text=elem('div');text.append(elem('strong','',r.name),elem('p','muted',r.desc));const b=elem('button','nc-reward-action',state.badges.includes(r.id)?'✓ Completed · Undo':'Mark done · +50 XP');b.setAttribute('aria-pressed',String(state.badges.includes(r.id)));b.disabled=!state.badges.includes(r.requires);if(!state.badges.includes(r.requires))text.append(elem('small','','Unlock '+RULES.find(x=>x.id===r.requires).name+' first.'));b.onclick=async()=>{if(state.badges.includes(r.id)){
 state.badges=state.badges.filter(id=>id!==r.id);milestones(state);
 if(state.skin===r.id)state.skin='default';
 render();if(await save(clean(state)))notice('Challenge unchecked. −50 XP');
 }else{state.badges.push(r.id);const prizes=milestones(state);render();const ok=await save(clean(state));if(ok)notice('Achievement unlocked: '+r.name+' · +50 XP'+rewardText(prizes));render()}};line.append(text,b);challenges.append(line)}root.append(challenges);
const cert=elem('div','nc-certificate');cert.append(elem('h3','','Certificate of Completion'));if(done.size===11){const input=elem('input');input.placeholder='Name on certificate';input.setAttribute('aria-label','Name on certificate');input.maxLength=100;input.value=user?.user_metadata?.full_name||user?.user_metadata?.name||'';const button=elem('button','nc-reward-action','Download certificate (PDF)');button.onclick=()=>{if(!input.value.trim()){input.focus();return}downloadCertificate(input.value.trim()).catch(()=>notice('Unable to create the certificate. Try again.'))};cert.append(input,button)}else cert.append(elem('p','muted','Complete all eleven units to unlock your printable certificate.'));root.append(cert)}
function renderSummary(){
 if(!ready || document.body.dataset.page!=='dashboard')return;
 const anchor=document.querySelector('#guided-experience .grid');
 if(!anchor)return;
 let bar=document.getElementById('nc-xp-summary');
 if(!bar){
   bar=elem('div','nc-xp-summary');
   bar.id='nc-xp-summary';
   const link=elem('a','','My Wellness Journey →');
   link.href='/journey';
   bar.append(elem('strong'),elem('span'),link);
   anchor.before(bar);
 }
 const xp=points(), next=MILESTONES.find(m=>m.threshold>xp);
 bar.firstChild.textContent=xp.toLocaleString()+' XP';
 bar.children[1].textContent=(next?(next.threshold-xp).toLocaleString()+' XP to '+next.name:'All XP milestones unlocked')+(user?'':' · On this device');
 let retry=bar.querySelector('button');
 if(!retry){retry=elem('button','nc-reward-action','Retry saving XP');retry.onclick=()=>void save(clean(state),state.skin);bar.append(retry)}
 retry.hidden=!dirty;
}
function renderUnitProgress(){
 const map=document.querySelector('.journey-map');
 if(!map||!ready)return;
 const slug=document.body.dataset.page;
 const answered=new Set();
 for(const [key,value] of rows)if(filled(value))answered.add(key);
 const result=unitProgress(slug,answered,done.has(slug));
 if(!result)return;
 const meter=map.querySelector('.journey-unit-progress');
 if(!meter)return;
 const {count,total,percent}=result;
 meter.querySelector('span').textContent=count+' of '+total+' completed';
 meter.querySelector('strong').textContent=percent+'%';
 const bar=meter.querySelector('progress');
 bar.max=total;
 bar.value=count;
 bar.setAttribute('aria-valuetext',percent+'% · '+count+' of '+total+' completed');
}
function render(){renderLesson();renderUnitProgress();renderDashboard();renderSummary()}
async function downloadCertificate(name){const canvas=document.createElement('canvas');canvas.width=1584;canvas.height=1224;const g=canvas.getContext('2d');g.fillStyle='#fffdf7';g.fillRect(0,0,1584,1224);g.strokeStyle='#33483b';g.lineWidth=14;g.strokeRect(42,42,1500,1140);g.strokeStyle='#c79b4a';g.lineWidth=3;g.strokeRect(65,65,1454,1094);g.textAlign='center';const line=(t,y,size,color,font='Georgia')=>{g.fillStyle=color;g.font='bold '+size+'px '+font;g.fillText(t,792,y,1400)};line('LONG HOLISTIC LIFE',205,37,'#33483b','Arial');line('Certificate of Completion',365,74,'#33483b');line('Presented to',505,35,'#5b6970');line(name,660,84,'#33483b');line('For completing all eleven NEW CREATION units',790,39,'#33483b');line('NEW CREATION  •  Whole-person wellness rooted in faith',865,30,'#5b6970');line(new Date().toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'}),1000,30,'#33483b','Arial');const jpeg=new Uint8Array(await (await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94))).arrayBuffer());const enc=new TextEncoder(),parts=[],offsets=[0];let length=0;const add=s=>{let a=typeof s==='string'?enc.encode(s):s;parts.push(a);length+=a.length};const obj=(i,s)=>{offsets[i]=length;add(i+' 0 obj\n'+s+'\nendobj\n')};add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');offsets[4]=length;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1584 /Height 1224 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');add(jpeg);add('\nendstream\nendobj\n');const cmd='q 792 0 0 612 0 0 cm /Im0 Do Q\n';obj(5,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'endstream');const start=length;add('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');const url=URL.createObjectURL(new Blob(parts,{type:'application/pdf'}));const a=elem('a');a.href=url;a.download='NEW_CREATION_Certificate.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}

function overview(completed,answers,lastSlug){
 const last=units.find(u=>u.s===lastSlug&&!completed.includes(u.s));
 const next=last||units.find(u=>!completed.includes(u.s));
 const link=document.getElementById('well-next');
 link.hidden=false;
 if(next){link.href='/welcome/workbook/'+next.s;link.textContent=(last?'Continue ':'Open ')+next.name}
 else {link.href='/welcome/workbook/your-30-90-day-continuation-plan';link.textContent='Review continuation plan'}
 snapshot(completed,answers);
}
// Restore current totals when navigating back to an older dashboard or journey.
if (['journey','dashboard'].includes(document.body.dataset.page)) {
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
}
// One point per current answer field, checkpoint and final unit toggle.
function unitProgress(slug,answers,finished) {
 const unit=units.find(u=>u.s===slug);
 if(!unit)return null;
 const fields=unit.ends[unit.ends.length-1];
 let count=finished?1:0;
 for(let i=1;i<=fields;i++)if(answers.has(slug+':answer-'+i))count++;
 for(let i=1;i<=unit.ends.length;i++)if(state.topics[slug+':topic-'+i]>0)count++;
 const total=fields+unit.ends.length+1;
 return {count,total,percent:Math.round(100*count/total)};
}
window.WellnessJourney={unitProgress,overview,start(c,u,f){flush=f;session(c,u)},snapshot};
})();