import {makeStage} from './watch.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const collection=[
  {
    name:'Eden',id:'eden',text:'Rose gold & mother-of-pearl',verse:'Genesis 2:8',theme:'#efcdbe',floor:.812,
    story:'A rose-gold branch follows the curve of the dial. Above it, the cross marks twelve in the first light of the garden.',
    specs:['38 mm rose gold','Pink mother-of-pearl','Five-link rose gold','K–01 automatic'],chord:[293.66,440,554.37,659.26,880]
  },
  {
    name:'Vesper',id:'vesper',text:'Platinum & lapis lazuli',verse:'Psalm 8:3',theme:'#182652',floor:.802,
    story:'A silver moon rises over the ridges of the dial. A ring of stars surrounds the cross, a quiet reference to evening prayer.',
    specs:['40 mm platinum','Lapis lazuli','Platinum & blue ceramic','K–02 automatic'],chord:[220,329.63,392,493.88,659.26]
  },
  {
    name:'Sanctus',id:'sanctus',text:'Yellow gold & black onyx',verse:'John 8:12',theme:'#5d2409',floor:.804,
    story:'Two olive branches meet at six. Their gold leaves catch the last light against a dark onyx dial and a twelve-sided case.',
    specs:['42 mm yellow gold','Black onyx','Black ceramic & gold','K–03 automatic'],chord:[196,293.66,369.99,440,587.33]
  }
];
const parts=[
  ['Crystal','A domed sapphire crystal sits inside the polished bezel.'],
  ['Hands','Three hands share one axis above the dial.'],
  ['Dial','An applied cross marks twelve on the engraved dial.'],
  ['Calibre','The gear train carries power to the hands.'],
  ['Case','The case holds the crown, lugs and articulated bracelet.'],
  ['Caseback','An exhibition back frames the winding rotor.']
];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi)),mix=(a,b,t)=>a+(b-a)*t;
const ease=p=>p*p*(3-2*p),TAU=Math.PI*2;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const idAtHash=()=>Math.max(0,collection.findIndex(c=>c.id===location.hash.slice(1).toLowerCase()));
let index=idAtHash(),stage,view='',menu=false,busy=false,selected=-1;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing=!reduced,artTime=0,last=0,spin=null,drag=null,velocity=0;
let width,height,portrait;
let slowFrames=0,conserve=false;
let pose={yaw:-.25,pitch:.065,roll:-.1,spread:0,span:0,x:0,y:0};
let target={...pose}, manual=false, needsFrame=true,focusReturn;
let currentVideo;
const el=$('#model'),plates=$$('.plate'),shadow=$('#shadow');
function showFilm(){
  plates.forEach((plate,i)=>{
    const video=plate.querySelector('video');
    if(i===index){
      currentVideo=video;
      if(!video.getAttribute('src')){
        const name=collection[i].id;
        plate.style.backgroundImage='url(assets/'+name+'.jpg)';
        video.poster='assets/'+name+'.jpg';video.muted=true;
        video.addEventListener('playing',()=>video.classList.add('live'));
        video.addEventListener('timeupdate',()=>{
          video.classList.toggle('live',!video.duration||video.currentTime<video.duration-.47)
        });
        video.src='assets/'+name+'.mp4';
      }
      plate.classList.add('active')
    }else{
      video.pause();plate.classList.remove('active')
    }
  });
  syncPlayback()
}
function syncPlayback(){
  if(playing&&!menu&&!document.hidden)currentVideo?.play().catch(()=>{});
  else currentVideo?.pause();
  $('#motion use').setAttribute('href',playing?'#pause':'#play');
  const label=(playing?'Pause':'Play')+' scene';
  $('#motion').setAttribute('aria-label',label);
  $('#motion span + span').textContent=label;
  needsFrame=true
}
function populate(){
  const item=collection[index];
  root.dataset.scene=item.id;
  document.title='Kairos — '+item.name;
  $('meta[name=theme-color]').content=item.theme;
  $('#name').textContent=item.name;$('#verse').textContent=item.verse;
  $('#material').textContent=item.text;$('#story-title').textContent=item.name;
  $('#ref').textContent=item.verse;$('#description').textContent=item.story;
  $('#specs').replaceChildren(...item.specs.map((v,i)=>{
    const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=['Case','Dial','Bracelet','Calibre'][i];dd.textContent=v;div.append(dt,dd);return div
  }));
  $$('[data-to]').forEach(a=>{if(+a.dataset.to===index)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  el.setAttribute('aria-label',item.name+' watch. Drag to turn it or press Enter to spin.');
  showFilm()
}
function resize(){
  width=el.clientWidth;height=el.clientHeight;portrait=width<=height;
  stage?.resize();needsFrame=true;layout();
  Object.assign(pose,{x:target.x,y:target.y,span:target.span})
}
function layout(){
  const aspect=width/height;
  const floor=collection[index].floor;
  const contact=(aspect>16/9?.5+(floor-.5)*aspect*9/16:floor);
  const surface=clamp(contact,.76,.88);
  const restingSpan=portrait?Math.min(.505*height,1.14*width):Math.min(.638*height,.52*width);
  target.span=restingSpan;target.x=0;target.y=height*(.5-surface)+restingSpan*.495;
  if(portrait)target.y=Math.min(-height*.018,height*(.5-surface)+restingSpan*.509);
  if(!portrait&&aspect<1.27)target.x=width*.045;
  if(view==='zoom'){
    target.span=portrait?Math.min(width*1.52,height*1.01):height*1.29;
    target.y=0;target.x=0
  }else if(view==='story'){
    target.span=portrait?Math.min(height*.405,width*.94):height*.71;
    target.x=portrait?0:width*.17;target.y=portrait?height*.191:0
  }else if(view==='explode'){
    target.span=portrait?Math.min(height*.268,width*.62):Math.min(height*.398,width*.43);
    target.y=portrait?-height*.008:-height*.015;target.x=0
  }
  shadow.style.left=50+100*target.x/width+'%';
  shadow.style.top=100*(.5-target.y/height+restingSpan*.489/height)+'%';
  shadow.style.width=restingSpan*.58+'px';
  shadow.style.height=restingSpan*.086+'px';
  target.spread=view==='explode'?1:0;
  if(!manual){
    target.yaw=view==='explode'?(portrait?-.34:-1.005):view==='zoom'?-.085:[-.252,-.236,-.274][index];
    target.pitch=view==='explode'?(portrait?-1.045:-.158):.057;
    target.roll=view==='explode'?0:view==='zoom'?-.012:-.091
  }
  needsFrame=true
}
function part(id){
  selected=id;
  $('#part-title').textContent=id<0?'Inside '+collection[index].name:parts[id][0];
  $('#part-text').textContent=id<0?'Select a layer to see how it fits.':parts[id][1];
  $$('#parts button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
  needsFrame=true
}
parts.forEach(([title],i)=>{
  let button=document.createElement('button');button.textContent=title;
  button.onclick=()=>{part(selected===i?-1:i);chime(i%5)};$('#parts').appendChild(button)
});
function setView(next=''){
  view=next;manual=false;velocity=0;spin=null;drag=null;
  if(view)root.dataset.view=view;else delete root.dataset.view;
  $('#story').inert=view!=='story';$('#assembly').inert=view!=='explode';
  $('#unfold').setAttribute('aria-pressed',String(view==='explode'));
  $('#unfold span').textContent=view==='explode'?'Reassemble':'Exploded view';
  $('#zoom').setAttribute('aria-pressed',String(view==='zoom'));
  $('#details').setAttribute('aria-expanded',String(view==='story'));
  part(-1);layout();
  if(view){focusReturn=document.activeElement;$('#back').focus({preventScroll:true})}
  else if(focusReturn){focusReturn.focus({preventScroll:true});focusReturn=null}
}
function toggleMenu(show){
  menu=show;$('#collection').inert=!show;$('#menu').setAttribute('aria-expanded',String(show));
  $('#menu').setAttribute('aria-label',show?'Close collection':'Open collection');
  for(let n of [el,$('#unfold'),$('.tools'),$('footer')])n.inert=show;
  if(show)$('#collection [aria-current]').focus({preventScroll:true});
  else $('#menu').focus({preventScroll:true});
  syncPlayback()
}
async function route(){
  if(menu)toggleMenu(false);
  if(view)setView('');
  const next=idAtHash();if(index===next||busy)return;
  busy=true;root.classList.add('changing');await delay(reduced?0:310);
  index=idAtHash();manual=false;spin=null;velocity=0;drag=null;
  populate();layout();stage?.choose(index);chime(1);
  Object.assign(pose,target);if(!reduced){pose.yaw-=.66;pose.y-=height*.018}
  needsFrame=true;requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('changing')));
  busy=false
}
function step(n){
  if(view||menu||busy)return;
  location.hash=collection[(index+n+3)%3].id
}
function rotate(){
  if(!stage||menu||busy)return;
  if(view==='explode'){manual=false;layout();return}
  chime(3);manual=false;velocity=0;layout();
  let end=target.yaw;
  pose.yaw=((pose.yaw+Math.PI)%TAU+TAU)%TAU-Math.PI;
  while(end<pose.yaw+Math.PI)end+=TAU;
  spin={start:performance.now(),from:pose.yaw,end,duration:reduced?1100:3000};
  needsFrame=true
}
function interact(){
  el.addEventListener('webglcontextrestored',()=>location.reload());
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0||busy||menu||drag)return;
    el.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,stamp:performance.now(),yaw:pose.yaw,pitch:pose.pitch,moved:false};
    velocity=0;spin=null
  });
  el.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<6)return;
    drag.moved=true;
    if(!view&&Math.abs(dy)>Math.abs(dx)*1.25&&e.pointerType==='touch')return;
    manual=true;const rate=TAU/Math.max(320,Math.min(width*.78,height*.75));
    target.yaw=drag.yaw+dx*rate;
    target.pitch=clamp(drag.pitch+dy*.004,-1.34,1.25);
    let time=performance.now();
    velocity=clamp((e.clientX-drag.last)*rate*15/Math.max(9,time-drag.stamp),-.09,.09);
    drag.last=e.clientX;drag.stamp=time;needsFrame=true
  });
  const endDrag=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(e.type==='pointercancel')return;
    const dy=e.clientY-d.y,dx=e.clientX-d.x;
    if(!view&&Math.abs(dy)>60&&Math.abs(dy)>1.25*Math.abs(dx)&&e.pointerType==='touch'){step(dy<0?1:-1);return}
    if(!d.moved){
      if(view==='explode'){
        let ratio=portrait?(.51*height-e.clientY)/pose.span:(e.clientX-.5*width)/pose.span;
        const axis=portrait?1:-1;
        const points=[3.48,2.28,1.03,-.48,-2.14,-3.64].map(z=>axis*(z*(portrait?.83:1))*.85/3.72);
        let id=points.reduce((best,p,i)=>Math.abs(p-ratio)<Math.abs(points[best]-ratio)?i:best,0);
        part(selected===id?-1:id);
      }else if(view)setView('');
      else rotate()
    }else if(performance.now()-d.stamp>55||reduced)velocity=0;
  };
  el.addEventListener('pointerup',endDrag);el.addEventListener('pointercancel',endDrag);
  $('#turn').onclick=rotate;$('#back').onclick=()=>setView();
  $('#zoom').onclick=()=>setView('zoom');$('#details').onclick=()=>setView('story');
  $('#unfold').onclick=()=>{chime(view?1:2);setView(view?'':'explode')};
  $('#motion').onclick=()=>{playing=!playing;syncPlayback()};
  $('#menu').onclick=()=>toggleMenu(!menu);
  $('#audio').onclick=toggleAudio;
  $$('[data-to],.brand').forEach(a=>a.addEventListener('click',()=>{
    if(menu)toggleMenu(false);if(view)setView('');
    if(a.hash==='#'+collection[index].id){manual=false;velocity=0;spin=null;layout()}
  }));
  let wheel=0,gate=0;
  addEventListener('wheel',e=>{
    if(menu||view||performance.now()<gate||e.ctrlKey)return;
    wheel+=e.deltaY||e.deltaX;
    if(Math.abs(wheel)>55){step(Math.sign(wheel));wheel=0;gate=performance.now()+1120}
  },{passive:true});
  addEventListener('keydown',e=>{
    if(e.key==='Escape'){if(menu)toggleMenu(false);else setView();return}
    if(menu)return;
    if(e.key==='Enter'||e.key===' '){if(document.activeElement===el){e.preventDefault();rotate()}return}
    if(e.key==='ArrowRight'||e.key==='ArrowDown')step(1);
    if(e.key==='ArrowLeft'||e.key==='ArrowUp')step(-1)
  });
  addEventListener('hashchange',route);
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{last=performance.now();syncPlayback();if(document.hidden)ctx?.suspend();else if(sound)ctx?.resume()});
}
let ctx,sound=false,gain,bellTimer;
function chime(key){
  if(!ctx||!sound)return;
  const freq=collection[index].chord[key],time=ctx.currentTime;
  for(let overtone of [1,2.001,3.012]){
    const osc=ctx.createOscillator(),env=ctx.createGain();osc.frequency.value=freq*overtone;
    env.gain.setValueAtTime(0,time);
    env.gain.linearRampToValueAtTime(.052/(overtone*overtone),time+.08);
    env.gain.exponentialRampToValueAtTime(.00001,time+6/overtone);
    osc.connect(env).connect(gain);osc.start(time);osc.stop(time+6)
  }
}
function toggleAudio(){
  if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);
    const b=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate),d=b.getChannelData(0);
    for(let i=1;i<d.length;i++)d[i]=.988*d[i-1]+(Math.random()-.5)*.006;
    const noise=ctx.createBufferSource();noise.buffer=b;noise.loop=true;noise.connect(gain);noise.start();
  }
  sound=!sound;ctx.resume();
  gain.gain.setTargetAtTime(sound?.85:0,ctx.currentTime,.11);
  $('#audio .label').textContent=sound?'Sound on':'Sound off';
  $('#audio').setAttribute('aria-label',sound?'Mute garden sound':'Play garden sound');$('#audio').setAttribute('aria-pressed',String(sound));
  clearInterval(bellTimer);
  if(sound){chime(0);bellTimer=setInterval(()=>chime(Math.floor(Math.random()*5)),3600)}
}
function draw(time){
  requestAnimationFrame(draw);
  if(document.hidden||menu||!stage)return;
  let dt=clamp((time-last)/1000,0,.16);
  const moving=spin||drag||Math.abs(velocity)>.0005||Object.keys(pose).some(k=>Math.abs(pose[k]-target[k])>.0008);
  if(!moving&&!needsFrame&&(!playing||time-last<(conserve?950:32)))return;
  if(!conserve && !needsFrame && time-last>120 && ++slowFrames>4)conserve=true;
  last=time;needsFrame=false;
  if(playing)artTime+=conserve&&!moving?1:dt;
  if(!drag&&Math.abs(velocity)>.0005){
    target.yaw+=velocity*dt*60;velocity*=Math.exp(-dt*6.5)
  }
  for(const k in pose){
    const speed=drag?19:k==='spread'?5.4:k==='yaw'?6:6.4;
    pose[k]=mix(pose[k],target[k],reduced&&!drag?1:1-Math.exp(-dt*speed))
  }
  if(spin){
    let u=clamp((time-spin.start)/spin.duration,0,1);
    pose.yaw=mix(spin.from,spin.end,ease(u));
    if(u>=1){pose.yaw=target.yaw;spin=null}
  }
  const drift=!conserve&&!manual&&!view&&!spin&&!reduced;
  let yaw=pose.yaw+(drift?.043*Math.sin(artTime*.55):0);
  let y=pose.y+(drift?height*.0023*Math.sin(artTime*.93):0);
  stage.frame({...pose,t:artTime,yaw,y,portrait,selected});
}
async function boot(){
  populate();interact();resize();
  try{
    const initial=index;
    stage=await makeStage(el,initial);
    if(initial!==index)stage.choose(index);
  }catch(error){
    console.warn('Using the lightweight watch renderer.',error);
    const {makeLite}=await import('./lite.js');stage=makeLite(index)
  }
  resize();Object.assign(pose,target);
  if(!reduced)pose.yaw-=.18;
  if(stage.thumbnail)$$('[data-to]').forEach(a=>a.querySelector('.dial').appendChild(stage.thumbnail(+a.dataset.to)));
  draw(performance.now());root.classList.add('ready')
}
boot();
