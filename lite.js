// Retain the interactive assembly with CSS 3D on browsers without WebGL 2.
export function makeLite(first){
  const host=document.getElementById('fallback');
  host.replaceChildren();host.hidden=false;
  const make=(parent,style)=>{
    const part=document.createElement('div');
    part.style.cssText='position:absolute;transform-style:preserve-3d;'+style;
    parent.append(part);return part
  };
  const root=make(host,'width:0;height:0;');
  function choose(id){
    root.replaceChildren();
    const images=['0%','50%','100%'];
    const ink=['#602918','#edf2ff','#ffdb93'][id];
    const deep=['#40170d','#161824','#382109'][id];
    const finish='repeating-linear-gradient(2deg,#fff1 0 .45px,transparent .45px 1.65px),linear-gradient(111deg,'+deep+' 0%,color-mix(in srgb,var(--dial-metal) 66%,black) 16%,var(--dial-metal) 33%,color-mix(in srgb,var(--dial-metal) 69%,#eee9df) 42%,var(--dial-metal) 52%,'+deep+' 80%,var(--dial-metal) 100%)';
    const ceramic='linear-gradient(120deg,#0b0c13,#414458 40%,#10141c 57%,#222633 90%)';
    const bracelet=make(root,'');
    for(let i=0;i<34;i++){
      const a=.675+(Math.PI*2-1.35)*i/33;
      const link=make(bracelet,'width:92px;height:26px;left:-46px;top:-13px;border-radius:5px;box-shadow:inset 0 1px 2px #fff9,inset 0 -3px 4px #000b;background:'+(id===2?ceramic:finish)+';transform:translate3d(0,'+178*Math.sin(a)+'px,'+156*Math.cos(a)+'px) rotateX('+a+'rad)');
      make(link,'left:28px;width:36px;height:26px;border-radius:5px;border:1px solid #0006;box-shadow:inset 0 2px 3px #fff6,inset 0 -3px 4px #0006;transform:translateZ(4px);background:'+(id===1?'linear-gradient(122deg,#122142,#485173,#080c1a 53%,#263556)':finish));
    }
    const parts=Array.from({length:6},()=>make(root,'width:200px;height:200px;left:-100px;top:-100px;border-radius:50%'));
    const [rim,hands,dial,wheels,mid,back]=parts;
    for(let i=0;i<10;i++){
      make(mid,'inset:0;border-radius:50%;background:'+finish+';transform:translateZ('+(i*3-19)+'px)');
    }
    make(mid,'right:-15px;top:88px;height:24px;width:19px;border-radius:4px;background:'+finish);
    rim.style.cssText+=';box-shadow:inset 0 0 6px #24170d80;background:linear-gradient(143deg,#d9e8ff20, transparent 38%,transparent 75%,#ecf1ff0b)';
    const flutes=id?'':'repeating-conic-gradient(#371c0d24 0deg, #fff2 1.5deg, #9e4f2816 3deg),';
    make(rim,'inset:0;border-radius:50%;background:'+flutes+'conic-gradient(from 6deg,var(--dial-metal),color-mix(in srgb,var(--dial-metal) 63%,#eee8df) 10%,var(--dial-metal) 23%,'+deep+' 39%,var(--dial-metal) 59%,color-mix(in srgb,var(--dial-metal) 72%,#eee9e1) 72%,var(--dial-metal) 82%,'+deep+' 95%,var(--dial-metal));mask-image:radial-gradient(circle,#0000 61%,#000 62%);box-shadow:inset 0 0 0 1px #754a27,inset 0 0 0 3px #fff5');
    make(rim,'inset:10px;border:2px solid var(--dial-metal);border-radius:50%;box-shadow:inset 0 1px 8px #170f0ac0,0 0 3px #0008');
    dial.style.cssText+=';inset:auto;left:-90px;top:-90px;width:180px;height:180px;border:3px solid var(--dial-metal);color:'+ink+';text-align:center;background:url(assets/enamel.jpg) '+images[id]+' center/300% 100%';
    make(dial,'width:100%;top:16px;font:22px/1 Georgia;text-shadow:1px 1px 2px #3338;').textContent='✝';
    make(dial,'width:100%;top:47px;font:bold 10px Georgia;letter-spacing:1.6px').textContent='KAIROS';
    for(let k=1;k<12;k++)make(dial,'top:6px;left:85px;width:5px;height:15px;clip-path:polygon(0 0,100% 0,50% 100%);background:'+finish+';transform-origin:2px 81px;transform:rotate('+k*30+'deg)');
    for(let k of [-55,54,208])make(hands,'bottom:100px;left:98px;width:'+(k===208?1:4)+'px;height:'+(k===-55?55:74)+'px;transform-origin:bottom;transform:rotate('+k+'deg);background:linear-gradient(to right,'+ink+' 48%,var(--dial-metal) 49%);box-shadow:1px 2px 2px #0006');
    make(hands,'top:95px;left:95px;width:10px;height:10px;border-radius:50%;background:'+finish+';box-shadow:0 2px 3px #0008');
    back.style.background=finish;
    make(back,'inset:15px;border-radius:50%;background:repeating-conic-gradient(var(--dial-metal) 0deg,'+deep+' 4deg);transform:translateZ(-1px)');
    make(back,'inset:42px;border-radius:50%;background:'+deep+';color:var(--dial-metal);font:67px/116px Georgia;text-align:center;transform:translateZ(-3px)').textContent='✝';
    wheels.style.cssText+=';width:160px;height:160px;left:-80px;top:-80px;background:#211e20;border:4px solid var(--dial-metal)';
    for(let k=0;k<5;k++)make(wheels,'border-radius:50%;height:58px;width:58px;background:repeating-conic-gradient(#2c2321 0 9deg,#eac085 9deg 17deg);border:4px dotted #e8b872;top:'+(46+44*Math.sin(k*1.257))+'px;left:'+(46+44*Math.cos(k*1.257))+'px');
    return {parts,bracelet}
  }
  let assembly=choose(first);
  return {resize(){},choose(id){assembly=choose(id)},frame({span,x,y,roll,pitch,yaw,portrait,spread,selected}){
    let scale=span/372;
    root.style.transform='translate3d('+(x-96*scale*Math.sin(yaw)*(1-spread))+'px,'+(-y-96*scale*Math.sin(pitch)*(1-spread))+'px,0) scale3d('+[scale,scale,scale].join(',')+') rotateY('+yaw+'rad) rotateX('+(-pitch)+'rad) rotateZ('+(-roll)+'rad)';
    assembly.bracelet.style.transform='scale3d('+Array(3).fill(Math.max(.001,1-spread)).join(',')+')';
    assembly.parts.forEach((p,i)=>{
      const depth=[168,163,158,150,139,112][i]*(1-spread)+[348,228,103,-48,-214,-364][i]*spread*(portrait?.83:1);
      p.style.transform='translateZ('+depth+'px)'+(selected===i?' rotateY('+(portrait?.13:.71)+'rad) rotateX('+(portrait?-.7:-.06)+'rad) scale(1.13)':'');
    })
  }}
}
