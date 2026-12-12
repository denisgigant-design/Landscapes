import * as T from './vendor/three.module.min.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

const PI=Math.PI, TAU=2*PI, {sin,cos}=Math;
const styles=[
  {alloy:0xd9a38e, polish:0xe9bda9, shadow:0x9e7767, jewel:0x901842, ink:'#512116', light:'#fff1d2', bevels:120},
  {alloy:0xd6d5d3, polish:0xe7e6e3, shadow:0x92969a, jewel:0x092e91, ink:'#fff5da', light:'#eff6ff', bevels:0},
  {alloy:0xd8b36a, polish:0xe8c78a, shadow:0xa38a54, jewel:0x43110a, ink:'#ffdb93', light:'#fff4c4', bevels:0}
];

function attach(parent,obj,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);return obj;
}
function group(parent,...at){return attach(parent,new T.Group(),...at)}
function mesh(p,geo,m,...at){return attach(p,new T.Mesh(geo,m),...at)}
// Neutral studio bounce over a muted garden reflection. Everything here is linear light.
const finishLightingGLSL=`
  const float INV_PI=.318309886;
  vec3 gardenLight(sampler2D env,vec3 r,float heading,float blur){
    float angle=atan(r.x,r.z)+heading;
    float latitude=asin(clamp(r.y,-1.,1.));
    return texture2D(env,vec2(fract(.5+angle*.15915494),clamp(.5+latitude*INV_PI,.02,.98)),blur).rgb;
  }
  float panel(vec3 r,vec3 forward,vec3 across,vec2 extent,float blur){
    vec3 up=cross(forward,across);
    float front=dot(r,forward);
    if(front<=0.) return 0.;
    vec2 uv=vec2(dot(r,across),dot(r,up))/front;
    vec2 outside=abs(uv)-extent;
    return exp(-dot(max(outside,0.),max(outside,0.))/max(.0003,blur*blur));
  }
  vec3 softboxes(vec3 r,float blur){
    float key=panel(r,vec3(-.669,.380,.639),vec3(.690,0.,.724),vec2(.17,.48),blur);
    float fill=panel(r,vec3(.678,.269,.684),vec3(.710,0.,-.704),vec2(.24,.23),blur*1.35);
    float edge=panel(r,vec3(-.736,.285,-.615),vec3(-.641,0.,.767),vec2(.112,.55),blur*.79);
    return key*vec3(2.30,2.14,1.98)+fill*vec3(.67,.77,.96)+edge*vec3(1.34,1.32,1.28);
  }
  vec3 fresnelSchlick(vec3 f0,float facing){
    return f0+(1.-f0)*pow(1.-clamp(facing,0.,1.),5.);
  }
`;
const lightYaw={value:.12},environment={value:null},sceneTint={value:new T.Color()},open={value:0};
const textureCache=new Map();
function lighting(id){
  const filename=['eden','vesper','sanctus'][id];
  if(!textureCache.has(id)){
    const map=new T.TextureLoader().load(new URL('./assets/'+filename+'.jpg',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
    textureCache.set(id,map)
  }
  environment.value=textureCache.get(id);
  sceneTint.value.setHex([0xffe6d9,0xc5d5ff,0xffd098][id])
}
// Prefiltered HDR studio: bright reflection cards, soft overhead light and dark negative fill.
function studioEnvironment(renderer){
  const room=new T.Scene();room.background=new T.Color().setRGB(.075,.078,.084);
  // A soft diffusion fabric mask removes the hard rectangular edges of the reflection cards.
  const diffuser=canvas(256),pixels=diffuser.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const u=Math.abs((x+.5)/128-1),v=Math.abs((y+.5)/128-1);
    const edge=Math.max(0,Math.min(1,(1-Math.max(u,v))/.30));
    const a=edge*edge*(3-2*edge);
    const i=4*(y*256+x);pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255;pixels.data[i+3]=Math.round(255*a);
  }
  diffuser.putImageData(pixels,0,0);
  const diffusion=new T.CanvasTexture(diffuser.canvas);diffusion.colorSpace=T.SRGBColorSpace;
  const card=(x,y,z,w,h,power,tint)=>{
    const m=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power),map:diffusion,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
    const p=new T.Mesh(new T.PlaneGeometry(w,h),m);
    p.position.set(x,y,z);p.lookAt(0,0,0);room.add(p);
  };
  card(-4,3,5,3.8,7.8,2.35,0xfff5e9);
  card(4,1.8,3.8,2.5,6.4,1.45,0xf2f6ff);
  card(-3,.5,-5,1.7,6.8,1.8,0xfff5e7);
  card(1,5,0,6.5,4.2,1.35,0xffffff);
  card(0,-5,1,7,5,.26,0xc0c7d0);
  card(2,-.4,-5,3.4,4.5,.75,0xe3e9ef);
  const generator=new T.PMREMGenerator(renderer);
  const target=generator.fromScene(room,.09,.1,30);
  room.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
  generator.dispose();diffusion.dispose();return target;
}
let brushedMap,polishMap;
const microMaps=new Map();
function grainTexture(){
  if(brushedMap)return brushedMap;
  const w=256,h=256,data=new Uint8Array(w*h*4);
  let seed=2179;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(let y=0;y<h;y++){
    const line=.78+random()*.22;
    for(let x=0;x<w;x++){
      const n=Math.round(255*Math.min(1,line+random()*.08)),i=(y*w+x)*4;
      data[i]=data[i+1]=data[i+2]=n;data[i+3]=255;
    }
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,3);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
  map.anisotropy=4;map.needsUpdate=true;brushedMap=map;return map;
}
// A separate roughness texture for polished metal: minute variation without dirt or fake scratches.
function polishTexture(){
  if(polishMap)return polishMap;
  const ctx=canvas(256),im=ctx.createImageData(256,256);
  let seed=91083;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const v=Math.round(235+12*Math.sin(x*.063+y*.041)+7*(seed/4294967296-.5));
    const i=4*(y*256+x);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);
  polishMap=new T.CanvasTexture(ctx.canvas);polishMap.wrapS=polishMap.wrapT=T.RepeatWrapping;
  polishMap.repeat.set(2,2);polishMap.anisotropy=4;return polishMap;
}
function metal(color,roughness=.21,metalness=1,brushed=false){
  const conductor=metalness>=.7;
  const mat=new T.MeshPhysicalMaterial({
    color,metalness:conductor?Math.max(.91,metalness):metalness*.3,
    roughness:brushed?Math.max(.38,roughness+.035):Math.max(.24,roughness+.055),
    envMapIntensity:conductor?.93:.76,
    clearcoat:conductor?0:.23,clearcoatRoughness:.34,
    roughnessMap:brushed?grainTexture():polishTexture(),
    ...(brushed?{bumpMap:grainTexture(),bumpScale:.00125}:{}),
  });
  if(brushed&&'anisotropy' in mat){mat.anisotropy=.39;mat.anisotropyRotation=PI/2;}
  return mat;
}
function ring(p,m,r,w,z,t=96){
  return mesh(p,new T.TorusGeometry(r,w,12,t),m,0,0,z)
}
function disc(p,m,r,d,z,x=0,y=0,n=96){
  let g=new T.CylinderGeometry(r,r,d,n).rotateX(PI/2);return mesh(p,g,m,x,y,z)
}
function lathe(p,m,points,n=128){
  const geom=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),n);
  geom.rotateX(PI/2);
  return mesh(p,geom,m);
}
function box(p,m,w,h,d,x,y,z,b=.012){
  const geo=b?new RoundedBoxGeometry(w,h,d,b>=.015?2:1,Math.min(b*1.12,w*.48,h*.48,d*.48)):new T.BoxGeometry(w,h,d);
  return mesh(p,geo,m,x,y,z)
}
function prism(p,m,xy,z,d,b=.006){
  let s=new T.Shape();xy.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelSegments:3,bevelSize:b,bevelThickness:b,bevelEnabled:b>0});
  return mesh(p,g,m,0,0,z)
}
// Bake repeated mechanical details once. One draw call per finish in each moving assembly.
function batch(p){
  const batches=new Map();p.updateWorldMatrix(true,true);
  const inverse=p.matrixWorld.clone().invert();
  p.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
    const mx=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
    g.applyMatrix4(mx);
    if(mx.determinant()<0){
      for(const attr of Object.values(g.attributes)){
        const arr=attr.array,n=attr.itemSize;
        for(let i=0;i<arr.length;i+=3*n)for(let k=0;k<n;k++){
          let value=arr[i+k];arr[i+k]=arr[i+n+k];arr[i+n+k]=value
        }
      }
    }
    if(!batches.has(o.material))batches.set(o.material,[]);
    batches.get(o.material).push(g);
  });
  p.clear();
  for(const [m,gs] of batches){
    const g=new T.BufferGeometry();
    for(const a of ['position','normal','uv',...(gs.every(g=>g.attributes.uv1)?['uv1','uv2']:[])]){
      const n=a.startsWith('uv')?2:3;
      const data=new Float32Array(gs.reduce((size,geo)=>size+geo.attributes[a].array.length,0));
      let offset=0;
      for(const geo of gs){const arr=geo.attributes[a].array;data.set(arr,offset);offset+=arr.length}
      g.setAttribute(a,new T.BufferAttribute(data,n));
    }
    mesh(p,g,m);gs.forEach(old=>old.dispose());
  }
}
function canvas(size=1024){
  const c=document.createElement('canvas');c.width=c.height=size;return c.getContext('2d')
}
function texture(ctx){
  let tex=new T.CanvasTexture(ctx.canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
function canvasFace(id,atlas){
  const ctx=canvas(2048),s=styles[id],ink=s.ink;
  ctx.scale(2,2);
  const side=atlas.naturalWidth/3;
  ctx.drawImage(atlas,side*(id+.027),side*.019,side*.946,side*.946,0,0,1024,1024);
  ctx.translate(512,512);
  // Raised chapter ring, half-minute divisions and inset shadow under the bezel.
  let edge=ctx.createRadialGradient(0,0,362,0,0,512);
  edge.addColorStop(0,'#00000000');edge.addColorStop(.72,'#19060010');edge.addColorStop(1,'#13080768');
  ctx.fillStyle=edge;ctx.fillRect(-512,-512,1024,1024);
  ctx.strokeStyle=ink;ctx.fillStyle=ink;
  function line(r,w){ctx.lineWidth=w;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke()}
  line(499,3);line(465,1.7);
  for(let i=0;i<120;i++){
    const major=i%10===0, h=major?25:i%2?7:15;
    ctx.fillRect(major?-3:-1.45,-493,major?6:2.9,h);
    ctx.rotate(TAU/120)
  }
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowOffsetY=1.5;ctx.shadowColor=id?'#000':'#ffe6d4';ctx.shadowBlur=3;
  function print(text,font,y,spacing){
    ctx.font=font;ctx.letterSpacing=spacing+'px';ctx.fillText(text,spacing*.5,y);ctx.letterSpacing='0px'
  }
  print('KAIROS','bold 57px Georgia, serif',-179,9);

  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  return ctx;
}
// Independent dial relief: artwork and printed typography must not become embossed height data.
function dialMicro(id){
  if(microMaps.has(id))return microMaps.get(id);
  const size=512,ctx=canvas(size),im=ctx.createImageData(size,size);
  let seed=477+id;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const u=x/size,v=y/size,n=seed/4294967296-.5;
    const wave=Math.sin(u*29+v*21+Math.sin(v*15)*2);
    const vein=Math.sin(u*17-v*34+Math.sin(u*12)*2);
    const height=id===0? .49+.035*wave+.022*n : id===1? .49+.035*vein+.055*n : .50+.012*wave+.014*n;
    const rough=id===0? .86+.10*wave : id===1? .88+.075*vein+.05*n : .94+.035*wave;
    const i=4*(y*size+x);
    im.data[i]=Math.round(height*255);im.data[i+1]=Math.round(rough*255);im.data[i+2]=im.data[i];im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);
  // Three.js roughness reads green; bump reads red.
  const tex=new T.CanvasTexture(ctx.canvas);tex.anisotropy=4;
  microMaps.set(id,tex);return tex;
}
function dialOcclusion(id){
  const c=canvas(512);c.fillStyle='#fff';c.fillRect(0,0,512,512);
  c.translate(256,256);const scale=256/.854;c.scale(scale,-scale);
  const edge=c.createRadialGradient(0,0,.68,0,0,.855);
  edge.addColorStop(0,'#fff');edge.addColorStop(.64,'#f8f8f8');edge.addColorStop(1,'#a5a5a5');
  c.fillStyle=edge;c.fillRect(-.86,-.86,1.72,1.72);
  for(let j=0;j<12;j++){
    c.save();c.rotate(-j*TAU/12);
    const wide=j%3===0,l=wide?.159:.117,y=.76-l/2,d=wide?.028:.019,foot=j===0?.68:y-l*.52;
    c.filter='blur(3px)';c.fillStyle='rgba(0,0,0,.28)';
    c.beginPath();c.moveTo(-d-.012,.79);c.lineTo(d+.012,.79);c.lineTo(0,foot-.018);c.closePath();c.fill();
    c.restore();
  }
  c.save();c.filter='blur(3px)';c.fillStyle='rgba(0,0,0,.18)';
  c.fillRect(-.025,.414,.05,.22);c.fillRect(-.074,.527,.148,.037);c.restore();
  const hub=c.createRadialGradient(0,0,.025,0,0,.105);hub.addColorStop(0,'rgba(0,0,0,.37)');hub.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=hub;c.fillRect(-.11,-.11,.22,.22);
  return new T.CanvasTexture(c.canvas);
}
function caseStamp(id){
  const ctx=canvas(768);ctx.translate(384,384);ctx.textAlign='center';ctx.scale(-1,1);
  ctx.fillStyle=styles[id].ink;ctx.font='bold 22px Georgia';
  const phrase='K A I R O S    ✦    '+['E D E N','V E S P E R','S A N C T U S'][id]+'    ✦    A U T O M A T I C    ✦    K – 0'+(id+1)+'    ✦    ';
  for(const letter of phrase){ctx.fillText(letter,0,-328);ctx.rotate(TAU/phrase.length)}
  return texture(ctx);
}
function build(id,atlas){
  const s=styles[id],root=new T.Group();
  const alloy=metal(s.alloy,.36,1,true),high=metal(s.polish,.145,1),dark=metal(s.shadow,.42,1,true),steel=metal(0xc8cdd0,.32,1,true),
    bright=metal(0xe4b877,.22,.96),black=metal(0x191821,.43,.33),enamel=metal(s.jewel,.18,.12),
    ruby=metal(0x9d183b,.16,.12),mark=metal(id===0?0x702c1c:s.polish,.18,.72);
  const light=new T.MeshStandardMaterial({color:s.light,roughness:.48,metalness:.08});
  const body=group(root),strap=group(root),bezel=group(root),face=group(root),hands=group(root),gearbox=group(root),back=group(root);
  const planes=[back,body,gearbox,face,hands,bezel];
  const base=1.39;for(const p of planes)p.position.z=base;
  const n=id===2?12:144;
  // Machined midcase, undercut lip and four curved lugs.
  lathe(body,alloy,[[.821,-.194],[.927,-.194],[.988,-.152],[1.003,-.115],[1.008,.065],[.985,.121],[.925,.147],[.82,.147],[.821,-.194]],n);
  ring(body,high,.987,.015,.086);ring(body,dark,.986,.012,-.122);
  lathe(body,high,[[.83,-.17],[.956,-.17],[.974,-.164],[.974,-.151],[.83,-.151],[.83,-.17]]);
  for(let sign of [1,-1])for(let lr of [1,-1]){
    let lug=group(body);lug.scale.set(lr,sign,1);
    let g=prism(lug,alloy,[[.43,.78],[.66,.68],[.608,.87],[.556,1.145],[.454,1.145]],-.16,.216,.026);
    g.rotation.x=-.19;g.position.z+=.128;
    const top=prism(lug,high,[[.468,.87],[.635,.753],[.533,1.14],[.468,1.14]],.182,.016,.009);
    top.rotation.x=-.19;
    const pin=disc(lug,high,.046,.054,-.112,.562,1.055,24);pin.rotation.y=PI/2;
  }
  // Fluted winding crown with a polished cabochon.
  let crown=group(body,1.002,0,0);crown.rotation.y=PI/2;
  disc(crown,dark,.13,.065,.01);disc(crown,alloy,.141,.15,.111);
  for(let k=0;k<32;k++){
    let a=k*TAU/32;box(crown,high,.012,.019,.13,.144*sin(a),.144*cos(a),.114,0).rotation.z=-a;
  }
  ring(crown,high,.114,.021,.185,40);
  mesh(crown,new T.SphereGeometry(.095,24,12),enamel,0,0,.172).scale.z=.45;
  // Articulated elliptical bracelet. Segments meet at the pins, including across the clasp.
  let ry=1.78,rz=1.56,from=.645,links=id===1?32:36,step=(TAU-2*from)/links;
  const ceramic=metal(id===1?0x263552:0x19171a,.22,.10);
  for(let k=0;k<links;k++){
    const a=from+(k+.5)*step, w=.91+.094*(.5+.5*cos(a)), length=Math.hypot(ry*cos(a),rz*sin(a))*step;
    const pivot=group(strap,0,ry*sin(a),rz*cos(a));
    pivot.rotation.x=Math.atan2(-rz*sin(a),ry*cos(a));
    const h=length-.017;
    for(let d of [-1,1]){
      box(pivot,id===2?ceramic:alloy,w*.262,h,.116,d*w*.365,0,0,.022);
      box(pivot,high,w*.062,h-.003,.125,d*w*.200,0,.008,.009);
      if(!id)box(pivot,dark,w*.016,h,.143,d*w*.168,0,.007,0);
      const pin=disc(pivot,dark,.028,.012,.003,d*w*.5,0,12);pin.rotation.y=PI/2
    }
    box(pivot,id===1?ceramic:high,w*(id===0?.31:.323),h-.005,.139,0,0,.009,.023);

  }
  // End links bridge the lugs to the articulated bracelet.
  for(const sign of [-1,1]){
    const end=group(strap,0,sign*1.065,1.295);end.rotation.x=-sign*.46;
    box(end,alloy,.89,.19,.132,0,0,0,.021);
    box(end,id===1?ceramic:high,.31,.183,.142,0,0,.006,.016);
    for(const d of [-1,1])box(end,high,.05,.18,.14,d*.198,0,.006,.008);
  }
  box(strap,alloy,.78,.8,.108,0,0,-1.62,.043);
  box(strap,high,.46,.58,.024,0,0,-1.68,.012);
  box(strap,dark,.26,.048,.01,0,.07,-1.7,.002);
  box(strap,dark,.048,.37,.01,0,0,-1.7,.002);
  // Glass, stepped bezel and polished coin edging.
  lathe(bezel,alloy,[[.859,.123],[.958,.123],[.984,.151],[.976,.18],[.935,.226],[.912,.24],[.881,.242],[.852,.214],[.852,.164],[.859,.123]],n);
  ring(bezel,high,.873,.014,.225);ring(bezel,dark,.854,.01,.198);
  if(s.bevels){
    for(let i=0;i<s.bevels;i++){
      const a=i*TAU/s.bevels,b=group(bezel);b.rotation.z=a;
      const ridge=box(b,high,.017,.065,.012,0,.953,.204,.004);
      ridge.rotation.x=-.79;
    }
  }else if(id===1){
    ring(bezel,high,.953,.022,.209);ring(bezel,dark,.938,.008,.221);
    for(let j=0;j<12;j++){
      let a=j*TAU/12;
      mesh(bezel,new T.OctahedronGeometry(.025),steel,.913*sin(a),.913*cos(a),.246)
    }
  }
  const lens=new T.ShaderMaterial({
    uniforms:{environment,lightYaw},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 n; varying vec2 plane;
      void main(){
        plane=position.xz/.867;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 n; varying vec2 plane;
      uniform sampler2D environment; uniform float lightYaw;
      ${finishLightingGLSL}
      void main(){
        vec3 normal=normalize(n), v=vec3(0.,0.,1.);
        vec3 r=reflect(-v,normal);
        float facing=clamp(dot(normal,v),0.,1.);
        // Low head-on reflection, stronger edge reflection, with a subtle sapphire coating.
        float fresnel=.012+.48*pow(1.-facing,5.);
        float lip=smoothstep(.91,1.,length(plane));
        vec3 card=softboxes(r,.19)*.62;
        vec3 reflected=card+vec3(.08,.095,.12);
        reflected*=mix(vec3(.91,.97,1.07),vec3(1.),facing);
        float alpha=clamp(fresnel*(.32+.52*min(1.4,dot(reflected,vec3(.2126,.7152,.0722))))+.026*lip,0.,.43);
        gl_FragColor=vec4(reflected,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const glass=mesh(bezel,new T.SphereGeometry(.867,96,24,0,TAU,0,PI/2),lens,0,0,.23);
  glass.rotation.x=PI/2;glass.scale.y=.089;glass.renderOrder=10;
  ring(bezel,dark,.862,.006,.221,144);
  // Dial surface is its own detachable disc. Typography is painted at full dial resolution.
  const artwork=canvasFace(id,atlas);
  disc(face,dark,.857,.053,.092);
  // Three distinct stone finishes retain the original artwork and typography.
  const dialMap=texture(artwork);dialMap.anisotropy=8;
  const micro=dialMicro(id),ao=dialOcclusion(id);
  const paint=new T.MeshPhysicalMaterial({
    map:dialMap,color:0xffffff,
    metalness:[.08,.015,.025][id],roughness:[.40,.46,.34][id],
    clearcoat:[.22,.19,.38][id],clearcoatRoughness:[.41,.42,.35][id],
    envMapIntensity:[.65,.53,.62][id],roughnessMap:micro,bumpMap:micro,bumpScale:[.008,.005,.003][id],aoMap:ao,aoMapIntensity:.85,
  });
  if(id===0&&'iridescence' in paint){paint.iridescence=.23;paint.iridescenceIOR=1.45;paint.iridescenceThicknessRange=[180,350];}
  const dialGeo=new T.CircleGeometry(.854,160);
  dialGeo.setAttribute('uv1',dialGeo.attributes.uv.clone());dialGeo.setAttribute('uv2',dialGeo.attributes.uv.clone());
  mesh(face,dialGeo,paint,0,0,.12);
  ring(face,dark,.846,.012,.123);
  ring(face,high,.838,.006,.136);
  for(let j=0;j<12;j++){
    const hour=group(face);hour.rotation.z=-j*TAU/12;
    const wide=j%3===0, l=wide?.159:.117,y=.76-l/2;

    const d=wide?.028:.019;
    const foot=j===0?.68:y-l*.52;
    prism(hour,dark,[[-d,.78],[d,.78],[0,foot]],.13,.008,.003);
    prism(hour,high,[[-d,.78],[.002,.78],[0,foot]],.143,.012,.002);
    prism(hour,alloy,[[.002,.78],[d,.78],[0,foot]],.143,.008,.002);
  }
  function cross(m,w,z){
    const a=group(face,0,.518,z);a.scale.setScalar(.78);
    box(a,m,.039+w,.255+w,.013,0,0,0,.003);
    box(a,m,.168+w,.038+w,.014,0,.043,0,.003);
    for(let [x,y,t] of [[0,.136,0],[0,-.134,0],[.09,.043,1],[-.09,.043,1]]){
      box(a,m,.066+w,.02+w,.013,x,y,0,.003).rotation.z=t*PI/2
    }
  }
  cross(id?dark:mark,.011,.131);cross(high,0,.145);
  mesh(face,new T.OctahedronGeometry(.03),enamel,0,.552,.163);
  // Dauphine hands, split along a raised ridge, each with a different polished facet.
  function hand(angle,length,width,z){
    let h=group(hands,0,0,z);h.rotation.z=-angle;
    prism(h,mark,[[0,-.108],[width,.135],[0,length],[-width,.135]],0,.008,.003);
    prism(h,high,[[0,-.108],[width,.135],[0,length]],.011,.003,0);
    prism(h,id?light:dark,[[0,.128],[width*.26,.158],[0,length*.86],[-width*.26,.158]],.017,.002,0);
  }
  hand(TAU*10.15/12,.529,.053,.18);hand(TAU*9/60,.736,.038,.203);
  const second=group(hands,0,0,.237);
  box(second,id===0?dark:high,.012,.955,.008,0,.289,0,0);
  ring(second,high,.048,.008,.003,24).position.y=-.187;
  disc(hands,high,.074,.056,.234,0,0,48);disc(hands,enamel,.041,.018,.267,0,0,40);
  // Sandwich calibre, anchored wheels, bridges, blued screws and rubies.
  disc(gearbox,black,.795,.057,-.098);
  disc(gearbox,steel,.764,.022,-.067);ring(gearbox,bright,.776,.017,-.053);
  const wheels=group(gearbox);
  function wheel(x,y,r,z,count,mat){
    const hub=group(wheels,x,y,z);
    ring(hub,mat,r*.88,.023,0,48);ring(hub,mat,r*.72,.011,0,40);
    disc(hub,dark,r*.31,.037,0,0,0,32);disc(hub,mat,r*.22,.043,.005,0,0,24);
    disc(hub,ruby,.023,.02,.028,0,0,16);
    for(let k=0;k<6;k++){
      let axle=group(hub);axle.rotation.z=k*TAU/6;
      box(axle,mat,.028,r*.79,.024,0,r*.42,0,.003)
    }
    for(let i=0;i<count;i++){
      let a=TAU*i/count;
      box(hub,mat,r*PI/count,.054,.032,r*.967*sin(a),r*.967*cos(a),0,0).rotation.z=-a
    }
  }
  for(const [x,y,r,d,c,m] of [[-.29,.25,.32,38,38,bright],[.276,.316,.23,5,30,alloy],[.36,-.205,.287,9,38,bright],[-.132,-.326,.238,22,32,high],[-.516,-.195,.154,17,28,bright],[0,0,.18,60,28,steel]]){
    wheel(x,y,r,(d-28)*.001,c,m)
  }
  const bridge=prism(gearbox,steel,[[-.64,.399],[-.312,.147],[.33,.225],[.628,.409],[.524,.506],[.25,.36],[-.32,.293],[-.523,.503]],.049,.021,.009);
  for(let k=0;k<8;k++){
    const a=k*TAU/8+PI/8;
    let x=.698*sin(a),y=.698*cos(a);
    disc(gearbox,black,.048,.02,.058,x,y,24);disc(gearbox,high,.038,.012,.07,x,y,24);
    box(gearbox,black,.06,.009,.006,x,y,.078,0).rotation.z=a
  }
  // Exhibition caseback with crescent winding mass and visible gear train.
  lathe(back,alloy,[[.68,-.145],[.686,-.24],[.715,-.259],[.886,-.259],[.942,-.219],[.942,-.17],[.68,-.145]]);
  const stamp=new T.MeshBasicMaterial({map:caseStamp(id),transparent:true,depthWrite:false,side:T.DoubleSide});
  mesh(back,new T.PlaneGeometry(1.82,1.82),stamp,0,0,-.262);
  ring(back,high,.691,.017,-.243);ring(back,dark,.887,.011,-.251);
  disc(back,black,.681,.026,-.175);disc(back,alloy,.641,.013,-.193);
  const rotor=group(back,0,0,-.216);
  for(let k=0;k<44;k++){
    let a=TAU*k/44;box(rotor,high,.021,.195,.015,.51*sin(a),.51*cos(a),0,0).rotation.z=-a
  }
  const arc=new T.RingGeometry(.344,.635,72,1,PI,PI);
  mesh(rotor,arc,dark,0,0,-.022).rotation.y=PI;
  ring(rotor,high,.33,.015,-.021);disc(rotor,black,.311,.014,-.029);
  box(rotor,high,.35,.052,.025,0,.07,-.04,.008);box(rotor,high,.052,.45,.025,0,0,-.04,.008);
  // Keep the moving hands and oscillating mass independent from the fixed groups.
  second.removeFromParent();rotor.removeFromParent();glass.removeFromParent();
  [strap,...planes].forEach(batch);hands.add(second);back.add(rotor);bezel.add(glass);
  const travel=[-3.64,-2.14,-.48,1.03,2.28,3.48];
  const lift=planes.map(()=>0);
  return {root,artwork,update(t,spread,portrait,selected=-1){
    const axis=portrait?.83:1;
    planes.forEach((p,i)=>{
      lift[i]+=(Number(selected===5-i)-lift[i])*.21;
      const focus=lift[i]*spread;
      p.position.z=base+(travel[i]*axis-base)*spread;
      p.position.y=(portrait?0:.22)*focus;
      p.rotation.y=(portrait?.13:.71)*focus;
      p.rotation.x=(portrait?.7:.06)*focus;
      p.scale.setScalar(1+focus*.13)
    });
    strap.position.z=-2.72*spread;
    strap.scale.setScalar(Math.max(.001,1-spread*1.35));
    strap.visible=spread<.739;
    second.rotation.z=-TAU*((36+t)%60)/60;
    rotor.rotation.z=sin(t*.72)*.32;
  }}
}

export async function makeStage(el,first,context){
  const atlas=new Image();atlas.src=new URL('./assets/enamel.jpg',import.meta.url);await atlas.decode();
  const renderer=new T.WebGLRenderer({canvas:el,context,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,15000);
  camera.position.z=6000;
  const studio=studioEnvironment(renderer);scene.environment=studio.texture;
  const fill=new T.HemisphereLight(0xfffaf2,0x414754,.38);scene.add(fill);
  const key=new T.DirectionalLight(0xfff3e7,1.18);key.castShadow=true;
  const shadowSize=matchMedia('(pointer:coarse)').matches?1024:2048;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  key.shadow.bias=-.00008;key.shadow.radius=4.0;
  scene.add(key,key.target);
  const bounce=new T.DirectionalLight(0xe5edff,.26);bounce.position.set(4,1,3);scene.add(bounce);
  // Invisible receiver: the actual bracelet/case silhouette casts onto the video set.
  // Slightly inclined to match the photographed tabletop and the orthographic camera.
  const floor=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({color:0x17151b,opacity:.43,depthWrite:false}));
  floor.rotation.x=-PI/2+.31;floor.receiveShadow=true;floor.renderOrder=-2;scene.add(floor);
  renderer.debug.checkShaderErrors=true;
  let model,w=1,h=1,theme=first;
  function choose(id){
    if(model){
      scene.remove(model.root);
      const materials=new Set();
      model.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});
      for(const m of materials){m.uniforms?.dial?.value?.dispose();m.map?.dispose();m.aoMap?.dispose();m.dispose()}
    }
    theme=id;lighting(id);model=build(id,atlas);
    model.root.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true;}});
    scene.add(model.root)
  }
  choose(first);
  function resize(){
    w=el.clientWidth||1;h=el.clientHeight||1;
    renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio||1,1.12),2.15,Math.sqrt(2450000/(w*h))));
    renderer.setSize(w,h,false);
    camera.top=h/2;camera.bottom=-h/2;camera.left=-w/2;camera.right=w/2;camera.updateProjectionMatrix()
  }
  resize();
  return {resize,choose,realShadows:true,frame({t,spread,yaw,pitch,roll,span,x,y,portrait,selected,groundY,shadowStrength=1}){
    const root=model.root;root.rotation.set(pitch,yaw,roll,'YXZ');
    const scale=span/3.72;
    root.scale.setScalar(scale);
    // Keep the face visually centered while the bracelet swings behind it.
    root.position.set(x-scale*.96*sin(yaw)*(1-spread),y+scale*.96*sin(pitch)*(1-spread),0);
    model.update(t,spread,portrait,selected);
    // Keep shadow frustum tight to the model for fine hand/marker and link self-shadowing.
    const extent=scale*(spread>.05?4.7:2.8);
    key.position.set(root.position.x-3.5*scale,root.position.y+5*scale,5.5*scale);
    key.target.position.copy(root.position);
    const sc=key.shadow.camera;sc.left=sc.bottom=-extent;sc.right=sc.top=extent;
    sc.near=Math.max(.1,scale*.25);sc.far=scale*17;sc.updateProjectionMatrix();
    key.shadow.normalBias=scale*.0018;
    floor.visible=spread<.28&&Number.isFinite(groundY);
    floor.position.set(x,groundY-.025*scale,-.25*scale);
    floor.scale.set(10*scale,10*scale,1);
    floor.material.opacity=.37*shadowStrength*Math.max(0,1-spread/.28);
    lightYaw.value=.14+theme*.035;open.value=spread;
    renderer.render(scene,camera)
  },thumbnail(id){return canvasFace(id,atlas).canvas}}
}
