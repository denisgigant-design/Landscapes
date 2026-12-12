import {collection,parts,euro} from './products.js';
const $=(s,parent=document)=>parent.querySelector(s), $$=(s,parent=document)=>[...parent.querySelectorAll(s)];
const root=document.documentElement;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t;
const ease=p=>p*p*(3-2*p), tween=(p,a,b)=>ease(clamp((p-a)/(b-a)));
const go=top=>window.scrollTo({top,behavior:reduce?'instant':'smooth'});
const menu=$('#menu'),basket=$('#basket'),viewer=$('#viewer'),topbar=$('#top');
const chapters=$$('.chapter'),bench=$('#workbench'),canvas=$('#model');
const sections=chapters.map(el=>({
  el,pin:$('.pinned',el),mount:$('.mount',el),shadow:$('.contact',el),video:$('video',el),
  text:$('.present',el),parts:$('.inside',el),motion:$('.motion',el),
  paused:reduce,selected:-1,progress:0
}));
let index=0, sound=false, ctx, gain, bellTimer;
function chime(key){
  if(!sound||!ctx)return;
  const tone=collection[index].chord[key],time=ctx.currentTime;
  for(let n of [1,2.001,3.012]){
    const osc=ctx.createOscillator(),env=ctx.createGain();osc.frequency.value=tone*n;env.gain.setValueAtTime(0,time);
    env.gain.linearRampToValueAtTime(.052/(n*n),time+.08);env.gain.exponentialRampToValueAtTime(.00001,time+6/n);
    osc.connect(env).connect(gain);osc.start(time);osc.stop(time+6)
  }
}
$('#audio').onclick=()=>{
  if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination)}
  sound=!sound;ctx.resume();gain.gain.setTargetAtTime(sound?.8:0,ctx.currentTime,.11);
  $('#audio').setAttribute('aria-pressed',String(sound));$('#audio').setAttribute('aria-label',sound?'Mute sound':'Play sound');
  clearInterval(bellTimer);if(sound){chime(0);bellTimer=setInterval(()=>chime(Math.floor(Math.random()*5)),3200)}
};
function showDialog(d){
  if(!d.open)d.showModal();
  d.scrollTop=0;syncMedia()
}
$$('dialog').forEach(d=>{
  $('[data-close]',d).onclick=()=>d.close();
  d.addEventListener('close',()=>{$('#toggle').setAttribute('aria-expanded','false');syncMedia()});
  d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()})
});
$('#toggle').onclick=()=>{showDialog(menu);$('#toggle').setAttribute('aria-expanded','true')};
function navigate(hash){
  const to=document.getElementById(hash.slice(1));if(!to)return;
  if(menu.open)menu.close();if(basket.open)basket.close();
  if(location.hash!==hash)history.pushState(null,'',hash);
  go(to.getBoundingClientRect().top+scrollY)
}
$$('a[href^="#"]').forEach(a=>a.onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey)return;
  e.preventDefault();navigate(a.hash)
});

// Photo pairs can be compared inline, swiped or opened full-screen.
let opened;
$$('.editorial').forEach(section=>{
  const figure=$('figure',section),buttons=$$('[data-photo]',section),selectors=$$('[data-pick]',section);
  let frame=0,from,swiped=0;
  function select(n){
    frame=n;
    buttons.forEach((b,k)=>{b.inert=k!==n;selectors[k].setAttribute('aria-pressed',String(k===n))});
    const img=$('img',buttons[n]);viewer.querySelector('img').src=img.src;viewer.querySelector('img').alt=img.alt
  }
  function enlarge(){
    if(performance.now()-swiped<320)return;
    opened=()=>select(1-frame);select(frame);showDialog(viewer)
  }
  selectors.forEach((b,k)=>b.onclick=()=>select(k));buttons.forEach(b=>b.onclick=enlarge);
  $('.expand',section).onclick=enlarge;
  figure.addEventListener('pointerdown',e=>{from=[e.clientX,e.clientY]});
  figure.addEventListener('pointerup',e=>{
    if(!from)return;
    if(Math.abs(e.clientX-from[0])>45&&Math.abs(e.clientY-from[1])<42){swiped=performance.now();select(1-frame)}
    from=null
  })
});
$('#swap').onclick=()=>opened?.();
viewer.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))opened?.()});

// Shopping is local to this browser. No payment or personal data is collected.
const key='kairos-basket-1';
let cart=[0,0,0],review=false;
try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(saved))cart=collection.map((_,i)=>Number.isSafeInteger(saved[i])?clamp(saved[i],0,99):0)
}catch{}
const count=()=>cart.reduce((a,b)=>a+b,0);
function refresh(){
  $('#bagBtn b').textContent=count();
  $('#bagBtn').setAttribute('aria-label','Open basket, '+count()+' items');
  try{localStorage.setItem(key,JSON.stringify(cart))}catch{}
}
function basketUI(){
  refresh();
  $('#basket-title').textContent=review?'Review selection':'Your basket';
  const content=$('#contents');
  if(!count()){
    content.innerHTML='<div class="empty"><svg class="icon"><use href="#bag"/></svg><h3>Your basket is empty</h3><p>Explore Eden, Vesper and Sanctus.</p><button class="checkout" data-shop>Browse the collection</button></div>';
    return
  }
  const lines=collection.map((w,i)=>{
    const q=cart[i];if(!q)return '';
    const controls=review?'<p>Quantity '+q+'</p>':'<div class="qty"><button data-less="'+i+'" aria-label="Decrease '+w.name+' quantity">−</button><span>'+q+'</span><button data-more="'+i+'" aria-label="Increase '+w.name+' quantity" '+(q===99?'disabled':'')+'>+</button></div>';
    return '<div class="row"><img alt="" src="assets/story'+i+'.webp"><div><h3>'+w.name+'</h3><p>'+w.specs[0]+'</p>'+controls+'</div><aside>'+euro(w.price*q)+(review?'':'<button data-remove="'+i+'">Remove</button>')+'</aside></div>'
  }).join('');
  const total=cart.reduce((sum,n,i)=>sum+n*collection[i].price,0);
  content.innerHTML=(review?'<div class="review"><h3>Your selection</h3><p>This is a concept collection. You can save the selection on this device. Orders and payments are unavailable.</p></div>':'')+lines+
    '<div class="total"><span>Subtotal</span><strong>'+euro(total)+'</strong></div>'+
    (review?'<button data-save class="checkout">Download selection</button><button class="under" data-edit>Edit basket</button>':'<p class="note">Concept store · Illustrative prices in EUR</p><button class="checkout" data-review>Review selection</button><button class="under" data-continue>Continue exploring</button>');
}
refresh();
$('#bagBtn').onclick=()=>{review=false;basketUI();showDialog(basket)};
$$('[data-add]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.add;cart[i]=Math.min(99,cart[i]+1);chime(3);review=false;basketUI();showDialog(basket)
});
$('#contents').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const a=b.dataset;
  if('continue' in a){basket.close();return}
  if('shop' in a){navigate('#compare');return}
  if('save' in a){
    const rows=collection.map((w,i)=>cart[i]?cart[i]+' × '+w.name+' · '+w.specs.join(' · ')+' · '+euro(w.price*cart[i]):'').filter(Boolean);
    const msg=['KAIROS   /   THE SACRED HOURS','',...rows,'','Subtotal   '+$('.total strong').textContent,'','Concept selection only. No order has been placed.'].join('\n');
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([msg],{type:'text/plain;charset=utf-8'}));link.download='Kairos-selection.txt';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),4000);return
  }
  if('more' in a)cart[a.more]=Math.min(99,cart[a.more]+1);
  if('less' in a)cart[a.less]=Math.max(0,cart[a.less]-1);
  if('remove' in a)cart[a.remove]=0;
  review='review' in a;
  basketUI();
  const prop=Object.keys(a)[0];
  ($('#contents [data-'+prop+'="'+a[prop]+'"]')||$('#contents .checkout'))?.focus({preventScroll:true})
};

// One WebGL context follows the visible chapter. Page scrolling always remains native.
let stage,loading,active=-1,rendered=-1,dirty=true,resize=true,still=false;
let last=0,artTime=0,drag,spin,momentum=0,turn=0,tilt=0,zoom=false,loupe=0;
let width,height,portrait,mediaTimer,needsPaint=true;
const intro=$('.intro'),poster=$('.poster'),headline=$('.headline'),progress=$('.progress');
const parallax=$$('.editorial figure,.craft');
let live=0;
async function prepare(){
  if(loading||stage)return;
  loading=true;
  const first=index;
  try{
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
    const info=gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
    if(!gl){
      const {makeLite}=await import('./lite.js?v=studio-light-1');
      stage=makeLite(first);still=true
    }else{
      const {makeStage}=await import('./watch.js?v=optical-shading-4');
      stage=await makeStage(canvas,first,gl);
      if(/SwiftShader|llvmpipe|Software Rasterizer|Softpipe/i.test(renderer))still=true
    }
  }catch(err){
    console.warn('Using CSS watch layers',err);
    const {makeLite}=await import('./lite.js?v=studio-light-1');
    stage=makeLite(first)
  }
  rendered=first;resize=dirty=needsPaint=true
}
function syncMedia(){
  const blocked=document.hidden||!!$('dialog[open]');
  sections.forEach((s,i)=>{
    const v=s.video;
    if(i===active&&!blocked&&!s.paused){
      if(v.paused)v.play().catch(()=>{});
    }else if(!v.paused)v.pause();
    s.motion.setAttribute('aria-label',s.paused?'Play film':'Pause film');
    $('use',s.motion).setAttribute('href',s.paused?'#play':'#pause')
  })
}
function clearMotion(){
  momentum=turn=tilt=0;drag=spin=null;zoom=false;
  $$('[data-zoom]').forEach(b=>{b.setAttribute('aria-pressed','false');$('span:last-child',b).textContent='Zoom'})
}
function setActive(i){
  if(i===active)return;
  active=i;clearMotion();loupe=0;needsPaint=true;
  if(i!==-1){
    const s=sections[i];index=i;
    if(!s.video.getAttribute('src'))s.video.src=s.video.dataset.src;
    s.mount.append(bench);bench.hidden=false;
    canvas.setAttribute('aria-label',collection[i].name+'. Drag horizontally or press Enter to spin.');
    resize=true;prepare()
  }else bench.hidden=true;
  syncMedia()
}
function rotate(){
  if(active<0||sections[index].progress>.5)return;
  momentum=0;spin={from:turn,time:performance.now()};chime(3);needsPaint=true
}
function part(s,n){
  s.selected=n;s.highlightUntil=performance.now()+400;
  $('h3',s.parts).textContent=n<0?'Inside '+collection[index].name:parts[n][0];
  $('.explain',s.parts).textContent=n<0?'Select a component to explore the movement.':parts[n][1];
  $$('[data-part]',s.parts).forEach((b,k)=>b.setAttribute('aria-pressed',String(n===k)));
  needsPaint=true
}
function seekSection(i,p){
  clearMotion();
  const s=sections[i];
  go(s.el.getBoundingClientRect().top+scrollY+p*(s.el.offsetHeight-s.pin.offsetHeight))
}
sections.forEach((s,i)=>{
  $('[data-spin]',s.el).onclick=rotate;
  $('[data-open]',s.el).onclick=()=>{chime(2);seekSection(i,.87)};
  $('[data-reset]',s.el).onclick=()=>{chime(1);seekSection(i,0)};
  const zoomer=$('[data-zoom]',s.el);
  zoomer.onclick=()=>{
    zoom=!zoom;zoomer.setAttribute('aria-pressed',String(zoom));
    $('span:last-child',zoomer).textContent=zoom?'Reset':'Zoom';needsPaint=true
  };
  s.motion.onclick=()=>{s.paused=!s.paused;syncMedia();needsPaint=true};
  $$('[data-part]',s.el).forEach((button,k)=>button.onclick=()=>{part(s,s.selected===k?-1:k);chime(k%5)});
  s.video.addEventListener('loadedmetadata',()=>{s.video.playbackRate=.85});
  s.video.addEventListener('timeupdate',()=>{if(!s.video.paused)s.video.style.opacity=s.video.currentTime>s.video.duration-.48?'0':'1'});
  s.video.addEventListener('seeking',()=>{s.video.style.opacity='1'});
});
$('[data-mechanism]').onclick=()=>seekSection(1,.87);
canvas.addEventListener('pointerdown',e=>{
  if(active<0||e.button!==0||drag)return;
  canvas.setPointerCapture(e.pointerId);
  spin=null;momentum=0;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,yaw:turn,pitch:tilt,stamp:performance.now(),moved:false}
});
canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<6)return;
  drag.moved=true;
  const rate=6.28/Math.max(335,Math.min(width*.78,height*.75));
  turn=drag.yaw+dx*rate;
  if(e.pointerType!=='touch')tilt=clamp(drag.pitch+dy*.004,-.83,.88);
  const t=performance.now();momentum=clamp((e.clientX-drag.last)*rate*16/Math.max(12,t-drag.stamp),-.1,.1);
  drag.last=e.clientX;drag.stamp=t;needsPaint=true
});
canvas.addEventListener('pointercancel',()=>{drag=null;momentum=0});
canvas.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;
  if(performance.now()-d.stamp>65||reduce)momentum=0;
  if(d.moved)return;
  const s=sections[index];
  if(s.progress>.56){
    const rect=canvas.getBoundingClientRect(),at=portrait?(.51*height-e.clientY+rect.top)/(.27*height):(e.clientX-width*.5)/(.415*height);
    const centers=[3.48,2.28,1.03,-.48,-2.14,-3.64].map(z=>z*(portrait?.83:-1)*.86/3.72);
    const n=centers.reduce((best,p,k)=>Math.abs(p-at)<Math.abs(centers[best]-at)?k:best,0);
    part(s,s.selected===n?-1:n)
  }else rotate()
});
canvas.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();rotate()}};
canvas.addEventListener('webglcontextrestored',()=>location.reload());
const revealObserver=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('in');revealObserver.unobserve(entry.target)}
},{threshold:.1});
$$('.reveal').forEach(el=>revealObserver.observe(el));root.classList.add('enhanced');

function measure(){
  dirty=false;
  const y=scrollY,H=window.innerHeight;
  topbar.classList.toggle('past',y>H*.33);
  progress.style.transform='scaleX('+clamp(y/Math.max(1,root.scrollHeight-H))+')';
  if(y<intro.offsetHeight+90){
    const f=clamp(y/H);
    poster.style.setProperty('--zoom',reduce?1:1+f*.23);
    headline.style.opacity=reduce?1:1-tween(f,.015,.39);
    if(!reduce)headline.style.transform='translateY('+(-f*H*.26)+'px)'
  }
  if(!reduce)for(const panel of parallax){
    const b=panel.getBoundingClientRect();
    if(b.top<H&&b.bottom>0){
      const offset=clamp((H-b.top)/(H+b.height))-.5;
      panel.style.setProperty('--pan',offset*b.height*.12+'px')
    }
  }
  let candidate=-1,best=0;
  sections.forEach((s,i)=>{
    const r=s.el.getBoundingClientRect(),h=s.pin.offsetHeight;
    const visible=Math.min(H,r.bottom)-Math.max(0,r.top);
    if(visible>best){candidate=i;best=visible}
    if(r.top<1.6*H&&r.bottom>0&&!s.video.getAttribute('src')){
      s.video.preload='metadata';s.video.src=s.video.dataset.src
    }
    if(visible<0)return;
    let p=clamp(-r.top/(r.height-h));
    if(Math.abs(s.progress-p)>.002&&i===active&&!drag&&(zoom||spin||turn||tilt))clearMotion();
    s.progress=p;s.entry=clamp(1-r.top/h);s.exit=clamp(1-r.bottom/h);
    const f=reduce?Number(p>.54):tween(p,.38,.76);
    const fade=tween(f,.04,.48),expose=tween(f,.48,.96);
    const push=reduce?1:1+(1-s.entry)*.23+.23*tween(p,.04,.61)+.14*s.exit;
    s.pin.style.setProperty('--at',p);s.pin.style.setProperty('--push',push);
    s.pin.style.setProperty('--explode',f);s.pin.style.setProperty('--appear',1-fade);
    s.pin.style.setProperty('--shift',fade*48+'px');s.pin.style.setProperty('--expose',expose);
    s.text.inert=fade>.97;s.parts.inert=expose<.03;
    if(s.selected>=0&&p<.48)part(s,-1);
    s.spread=f;
    if(s.video.readyState>=2&&!s.paused&&!reduce&&p>.005&&p<.99){
      const time=p*(s.video.duration-.05);
      if(Number.isFinite(time)&&!s.video.seeking&&Math.abs(s.video.currentTime-time)>.09){
        s.video.pause();s.video.currentTime=time;
        clearTimeout(mediaTimer);mediaTimer=setTimeout(syncMedia,220)
      }
    }
  });
  setActive(candidate);needsPaint=true;
  if(resize&&active>=0){
    width=canvas.clientWidth;height=canvas.clientHeight;portrait=width<=height;
    if(stage)stage.resize();resize=false
  }
}
function draw(time){
  requestAnimationFrame(draw);
  if(document.hidden)return;
  if(dirty||resize&&active>=0)measure();
  if(active<0||!stage||$('dialog[open]'))return;
  const s=sections[index],p=s.progress,f=s.spread;
  const dt=clamp((time-last)/1000,.001,.12);
  const motion=drag||spin||time<(s.highlightUntil||0)||Math.abs(momentum)>.0005||Math.abs(loupe-Number(zoom))>.003;
  if(!motion&&!needsPaint&&(reduce||s.paused||still||time-last<33))return;
  if(still&&time-last<33)return;
  if(last&&!motion&&!needsPaint&&!s.paused&&time-last>150&&++live>4)still=true;
  last=time;needsPaint=false;
  if(rendered!==index){stage.choose(index);rendered=index}
  if(!s.paused)artTime+=dt;
  if(!drag&&Math.abs(momentum)>.0005){
    turn+=momentum*dt*60;momentum*=Math.exp(-dt*6.5)
  }
  if(spin){
    const t=clamp((time-spin.time)/(reduce?1200:2750));
    turn=spin.from+Math.PI*2*ease(t);
    if(t===1){turn=spin.from;spin=null}
  }
  loupe=mix(loupe,Number(zoom),reduce?1:1-Math.exp(-dt*8));
  const restingSpan=portrait?Math.min(height*.464,width*1.09):Math.min(height*.626,width*.49);
  const ground=clamp(.5+(collection[index].floor-.5)*Math.max(1,width/height*9/16),.77,.868);
  const baseY=height*(.5-ground)+restingSpan*.497;
  const expanded=portrait?Math.min(height*.269,width*.62):Math.min(height*.414,width*.48);
  const sweep=reduce?0:tween(p,.01,.39);
  const rise=reduce?0:Math.sin(Math.PI*sweep);
  const entrance=reduce?0:1-tween(s.entry,.05,.99);
  const span=mix(restingSpan*(1+.12*rise+.29*loupe-.13*entrance),expanded,f);
  const drift=reduce||s.paused||still?0:.033*Math.sin(artTime*.6);
  const yaw=mix(-.196+drift+entrance*.85,portrait?-.32:-1.04,f)+Math.PI*2*sweep+turn;
  const pitch=mix(.05,portrait?-1.064:-.115,f)+tilt;
  const roll=mix(-.074+entrance*.14,0,f);
  const y=mix(baseY+height*(.061*rise+.026*loupe-entrance*.055),-height*.006,f);
  const x=portrait?0:width*.022*(1-f);
  const shadow=s.shadow;
  const shadowStrength=(1-f)*(1-.68*rise)*(1-.25*loupe)*(1-.35*entrance);
  shadow.style.cssText='width:'+restingSpan*(.63+.18*rise)+'px;height:'+restingSpan*(.085+.035*rise)+'px;left:'+(width/2+x)+'px;top:'+(ground*height)+'px;opacity:'+(shadowStrength*(stage.realShadows?.28:.9))+';';
  stage.frame({t:artTime,spread:f,yaw,pitch,roll,span,x,y,portrait,selected:s.selected,groundY:height*(.5-ground),shadowStrength})
}
addEventListener('scroll',()=>{dirty=true},{passive:true});
addEventListener('resize',()=>{dirty=resize=true});
document.addEventListener('visibilitychange',()=>{dirty=true;syncMedia();if(document.hidden)ctx?.suspend();else if(sound)ctx?.resume()});
requestAnimationFrame(draw);
if('requestIdleCallback' in window)requestIdleCallback(prepare,{timeout:1600});else setTimeout(prepare,500);

// Petals cross the camera in a different plane from the original motion plates.
if(!reduce){
  const windObserver=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('hold',!entry.isIntersecting)
  });
  [$('.scenery'),...sections.map(s=>s.pin)].forEach((host,scene)=>{
    const plane=document.createElement('div');plane.className='drift';plane.setAttribute('aria-hidden','true');
    const tints=['#f5c1bf','#f2a5ae','#a296ec','#da4925'];
    for(let i=0;i<13;i++){
      const leaf=document.createElement('i'),right=(i%2===0);
      leaf.style.cssText='left:'+((i*37+19)%100)+'%;--size:'+(5+(i*19%14))+'px;--dx:'+(right?1:-1)*(8+i*1.45)+'vw;--time:'+(9+i%6*1.41)+'s;--offset:-'+(i*4.137%12)+'s;--petal:'+(scene===0&&right?tints[3]:tints[scene]);
      plane.append(leaf)
    }
    host.insertBefore(plane,scene?$('.present',host):$('.headline',host));
    if(scene)sections[scene-1].motion.addEventListener('click',()=>plane.hidden=sections[scene-1].paused);
    windObserver.observe(plane)
  })
}
