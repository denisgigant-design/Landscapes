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
    const finish='linear-gradient(112deg,#583425,var(--dial-metal) 17%,#fff5dc 32%,var(--dial-metal) 42%,#533b34 70%,var(--dial-metal) 92%,white)';
    const bracelet=make(root,'');
    for(let i=0;i<34;i++){
      const a=.675+(Math.PI*2-1.35)*i/33;
      const link=make(bracelet,'width:92px;height:26px;left:-46px;top:-13px;border-radius:4px;box-shadow:inset 0 0 0 1px #402314bb;background:'+finish+';transform:translate3d(0,'+178*Math.sin(a)+'px,'+156*Math.cos(a)+'px) rotateX('+a+'rad)');
      make(link,'left:28px;width:36px;height:26px;border-radius:5px;border:1px solid #0006;transform:translateZ(4px);background:'+(id===1?'#18243f':finish));
    }
    const parts=Array.from({length:6},()=>make(root,'width:200px;height:200px;left:-100px;top:-100px;border-radius:50%'));
    const [rim,hands,dial,wheels,mid,back]=parts;
    for(let i=0;i<10;i++){
      make(mid,'inset:0;border-radius:50%;background:'+finish+';transform:translateZ('+(i*3-19)+'px)');
    }
    make(mid,'right:-15px;top:88px;height:24px;width:19px;border-radius:4px;background:'+finish);
    rim.style.cssText+=';border:9px ridge var(--dial-metal);box-shadow:inset 0 0 9px #24170da0;background:linear-gradient(143deg,#fff7, transparent 40%)';
    dial.style.cssText+=';inset:auto;left:-90px;top:-90px;width:180px;height:180px;border:3px solid var(--dial-metal);color:'+ink+';text-align:center;background:url(assets/enamel.jpg) '+images[id]+' center/300% 100%';
    make(dial,'width:100%;top:16px;font:26px/1 Georgia;').textContent='✝';
    make(dial,'width:100%;top:47px;font:bold 10px Georgia;letter-spacing:1.6px').textContent='KAIROS';
    for(let k=1;k<12;k++)make(dial,'top:6px;left:85px;width:4px;height:12px;background:'+ink+';transform-origin:2px 81px;transform:rotate('+k*30+'deg)');
    for(let k of [-55,54,208])make(hands,'bottom:100px;left:98px;width:'+(k===208?1:4)+'px;height:'+(k===-55?55:74)+'px;transform-origin:bottom;transform:rotate('+k+'deg);background:'+ink+';box-shadow:1px 1px 0 var(--dial-metal)');
    back.style.background=finish;
    wheels.style.cssText+=';width:160px;height:160px;left:-80px;top:-80px;background:#211e20;border:4px solid var(--dial-metal)';
    for(let k=0;k<5;k++)make(wheels,'border-radius:50%;height:58px;width:58px;background:repeating-conic-gradient(#2c2321 0 9deg,#eac085 9deg 17deg);border:4px dotted #e8b872;top:'+(46+44*Math.sin(k*1.257))+'px;left:'+(46+44*Math.cos(k*1.257))+'px');
    return {parts,bracelet}
  }
  let assembly=choose(first);
  return {resize(){},choose(id){assembly=choose(id)},frame({span,x,y,roll,pitch,yaw,portrait,spread,selected}){
    let scale=span/372;
    root.style.transform='translate3d('+(x-96*scale*Math.sin(yaw)*(1-spread))+'px,'+(-y)+'px,0) scale3d('+[scale,scale,scale].join(',')+') rotateY('+yaw+'rad) rotateX('+pitch+'rad) rotateZ('+(-roll)+'rad)';
    assembly.bracelet.style.transform='scale3d('+Array(3).fill(Math.max(.001,1-spread)).join(',')+')';
    assembly.parts.forEach((p,i)=>{
      const depth=[168,163,158,150,139,112][i]*(1-spread)+[348,228,103,-48,-214,-364][i]*spread*(portrait?.83:1);
      p.style.transform='translateZ('+depth+'px)'+(selected===i?' scale(1.13)':'');
    })
  }}
}
