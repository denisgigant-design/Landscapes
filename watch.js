import * as T from './vendor/three.module.min.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

const PI=Math.PI, TAU=2*PI, {sin,cos}=Math;
const styles=[
  {alloy:0xdf8d62, polish:0xf9ba92, shadow:0x9b4832, jewel:0x901842, ink:'#512116', light:'#fff1d2', bevels:120},
  {alloy:0xd9e4f0, polish:0xf2f6ff, shadow:0x60718e, jewel:0x092e91, ink:'#fff5da', light:'#eff6ff', bevels:0},
  {alloy:0xe9a332, polish:0xf6c161, shadow:0xa2661c, jewel:0x43110a, ink:'#ffdb93', light:'#fff4c4', bevels:0}
];

function attach(parent,obj,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);return obj;
}
function group(parent,...at){return attach(parent,new T.Group(),...at)}
function mesh(p,geo,m,...at){return attach(p,new T.Mesh(geo,m),...at)}
// An equirectangular reflection lookup uses the original garden and a pair of softboxes.
const lightYaw={value:.12},environment={value:null},sceneTint={value:new T.Color()},open={value:0};
const textureCache=new Map();
function lighting(id){
  const filename=['eden','vesper','sanctus'][id];
  if(!textureCache.has(id)){
    const map=new T.TextureLoader().load(new URL('./assets/'+filename+'.jpg',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;map.wrapS=T.MirroredRepeatWrapping;
    textureCache.set(id,map)
  }
  environment.value=textureCache.get(id);
  sceneTint.value.setHex([0xffe6d9,0xc5d5ff,0xffd098][id])
}
function metal(color,roughness=.21,metalness=1){
  return new T.ShaderMaterial({
    uniforms:{finish:{value:new T.Color(color)},gloss:{value:roughness},reflectivity:{value:metalness},lightYaw,environment,sceneTint},
    vertexShader:`
      varying vec3 normalView;
      varying vec3 eye;
      void main(){
        normalView=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec3 finish,sceneTint;
      uniform sampler2D environment;
      uniform float gloss,reflectivity,lightYaw;
      varying vec3 normalView;
      varying vec3 eye;
      float strip(float x,float w,float blur){return 1.-smoothstep(w,w+blur,abs(x));}
      void main(){
        vec3 N=normalize(normalView);
        vec3 R=reflect(normalize(vec3(eye.xy*.00089,-1.)),N);
        float a=atan(R.x,R.z)+lightYaw+.22*R.y;
        vec2 st=vec2(.5+a*.159155,.5+.48*R.y);
        vec3 garden=texture2D(environment,st,gloss*6.).rgb;
        float g=.038+gloss*.52;
        float key=strip(a+.86,.098,g)*1.32 + strip(a+.49,.014,g*.68)*2.8;
        float soft=strip(a-.45,.22,g*2.7)*.98 + strip(a-1.10,.045,g)*1.62;
        float rim=strip(a+2.42,.09,g)*2.0 + strip(a+1.44,.028,g)*.92+strip(a-2.6,.38,g)*.62;
        float sky=strip(R.y-.84,.032,g)*1.55+strip(R.y+.71,.038,g)*.85;
        float grain=fract(sin(dot(floor(eye.xy*1.35),vec2(12.9898,78.233)))*43758.5453)-.5;
        float fresnel=pow(1.-abs(N.z),4.);
        float bounce=clamp(.65+N.y*.29,.16,1.);
        float cards=(key+soft+rim+sky)*(.91+grain*gloss*.16);
        vec3 field=.052*sceneTint+(.48+N.y*.18)*garden;
        field+=vec3(.99,.97,.94)*cards*(.71+.28*R.y);
        vec3 metal=finish*field*(.54+.62*bounce);
        vec3 diffuse=finish*(.26+.54*max(dot(N,normalize(vec3(-.25,.62,.94))),0.));
        vec3 result=mix(diffuse,metal,reflectivity)+(.072+.32*fresnel)*max(0.,cards-.84);
        result+=fresnel*garden*.23;
        gl_FragColor=vec4(result,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
function ring(p,m,r,w,z,t=96){
  return mesh(p,new T.TorusGeometry(r,w,6,t),m,0,0,z)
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
  const geo=b?new RoundedBoxGeometry(w,h,d,1,b):new T.BoxGeometry(w,h,d);
  return mesh(p,geo,m,x,y,z)
}
function prism(p,m,xy,z,d,b=.006){
  let s=new T.Shape();xy.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelSegments:2,bevelSize:b,bevelThickness:b,bevelEnabled:b>0});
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
    for(const a of ['position','normal','uv']){
      const n=a==='uv'?2:3;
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
  const ctx=canvas(),s=styles[id],ink=s.ink;
  const side=atlas.naturalWidth/3;
  ctx.drawImage(atlas,side*(id+.027),side*.019,side*.946,side*.946,0,0,1024,1024);
  ctx.translate(512,512);
  // Raised chapter ring, half-minute divisions and inset shadow under the bezel.
  let edge=ctx.createRadialGradient(0,0,362,0,0,512);
  edge.addColorStop(0,'#00000000');edge.addColorStop(.72,'#19060010');edge.addColorStop(1,'#130807ae');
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
function caseStamp(id){
  const ctx=canvas(768);ctx.translate(384,384);ctx.textAlign='center';ctx.scale(-1,1);
  ctx.fillStyle=styles[id].ink;ctx.font='bold 22px Georgia';
  const phrase='K A I R O S    ✦    '+['E D E N','V E S P E R','S A N C T U S'][id]+'    ✦    A U T O M A T I C    ✦    K – 0'+(id+1)+'    ✦    ';
  for(const letter of phrase){ctx.fillText(letter,0,-328);ctx.rotate(TAU/phrase.length)}
  return texture(ctx);
}
function build(id,atlas){
  const s=styles[id],root=new T.Group();
  const alloy=metal(s.alloy,.24),high=metal(s.polish,.12),dark=metal(s.shadow,.28),steel=metal(0xd0d5da,.22),
    bright=metal(0xffcf78,.17),black=metal(0x191521,.36,.74),enamel=metal(s.jewel,.14,.53),
    ruby=metal(0xb2042b,.14,.39),mark=metal(id===0?0x702c1c:s.polish,.18,.72);
  const light=new T.MeshBasicMaterial({color:s.light});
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
  const ceramic=metal(id===1?0x263552:0x19171a,.25,.68);
  for(let k=0;k<links;k++){
    const a=from+(k+.5)*step, w=.91+.094*(.5+.5*cos(a)), length=Math.hypot(ry*cos(a),rz*sin(a))*step;
    const pivot=group(strap,0,ry*sin(a),rz*cos(a));
    pivot.rotation.x=Math.atan2(-rz*sin(a),ry*cos(a));
    const h=length-.006;
    for(let d of [-1,1]){
      box(pivot,id===2?ceramic:alloy,w*.252,h,.133,d*w*.374,0,0,.027);
      box(pivot,high,w*.055,h-.003,.148,d*w*.211,0,.012,0);
      if(!id)box(pivot,dark,w*.016,h,.143,d*w*.168,0,.007,0);
      const pin=disc(pivot,dark,.028,.012,.003,d*w*.5,0,12);pin.rotation.y=PI/2
    }
    box(pivot,id===1?ceramic:high,w*(id===0?.31:.353),h-.004,.17,0,0,.016,.032);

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
      const ridge=box(b,high,id===2?.042:.027,.074,.017,0,.953,.204,0);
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
    uniforms:{environment},
    transparent:true,depthWrite:false,
    vertexShader:'varying vec3 n; varying vec2 plane; void main(){plane=position.xz;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 n; varying vec2 plane; uniform sampler2D environment;
    void main(){vec3 normal=normalize(n);float slope=plane.x+.63*plane.y-.48*normal.x;
      float cut=smoothstep(.86,1.,abs(slope))*.16 + (1.-smoothstep(.0,.28,abs(slope+.7)))*.095;
      float fres=pow(1.-abs(normal.z),2.);
      vec3 reflection=texture2D(environment,.5+plane*.29+normal.xy*.35,2.).rgb;
      gl_FragColor=vec4(mix(vec3(.82,.89,.97),sqrt(reflection),.44),.025+.34*fres+cut*.71);
    }`
  });
  const glass=mesh(bezel,new T.SphereGeometry(.867,64,16,0,TAU,0,PI/2),lens,0,0,.23);
  glass.rotation.x=PI/2;glass.scale.y=.083;
  // Dial surface is its own detachable disc. Typography is painted at full dial resolution.
  const artwork=canvasFace(id,atlas);
  disc(face,dark,.857,.053,.092);
  const paint=new T.ShaderMaterial({
    uniforms:{dial:{value:texture(artwork)},sceneTint,open},
    vertexShader:`varying vec3 nd; varying vec2 tex;
      void main(){nd=normalMatrix*normal;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D dial; uniform vec3 sceneTint; uniform float open;
      varying vec3 nd; varying vec2 tex;
      float handShade(vec2 pt,vec2 axis,float width){
        float along=clamp(dot(pt,axis)/dot(axis,axis),0.,1.);
        return 1.-smoothstep(.0,width*(1.3-along*.57),length(pt-axis*along));
      }
      void main(){
        vec2 p=tex*2.-1.;vec3 n=normalize(nd);
        float radius=length(p);
        vec3 ink=texture2D(dial,tex).rgb;
        float sector=atan(p.y,p.x)-n.x*2.5;
        float shine=.90+.19*cos(2.*sector+.21)+.075*sin(5.*sector);
        float edge=1.-.52*smoothstep(.87,1.,radius);
        vec2 v=p-vec2(.024,-.034);
        float shadow=max(handShade(v,vec2(-.511,.351),.082),handShade(v,vec2(.695,.504),.072));
        vec3 result=ink*edge*shine*(1.-shadow*.46*(1.-open));
        result+=.04*sceneTint*pow(max(0.,cos(sector*2.)),9.)*radius;
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`
  });
  mesh(face,new T.CircleGeometry(.854,128),paint,0,0,.12);
  ring(face,high,.838,.008,.136);
  for(let j=0;j<12;j++){
    const hour=group(face);hour.rotation.z=-j*TAU/12;
    const wide=j%3===0, l=wide?.159:.117,y=.76-l/2;

    const d=wide?.034:.024;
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
  cross(id?dark:mark,.017,.131);cross(high,0,.148);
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
  second.removeFromParent();rotor.removeFromParent();
  [strap,...planes].forEach(batch);hands.add(second);back.add(rotor);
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
  renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,15000);
  camera.position.z=6000;
  let model,w=1,h=1,theme=first;
  function choose(id){
    if(model){
      scene.remove(model.root);
      const materials=new Set();
      model.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});
      for(const m of materials){m.uniforms?.dial?.value?.dispose();m.map?.dispose();m.dispose()}
    }
    theme=id;lighting(id);model=build(id,atlas);scene.add(model.root)
  }
  choose(first);
  function resize(){
    w=el.clientWidth||1;h=el.clientHeight||1;
    renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio||1,1.12),2.15,Math.sqrt(2450000/(w*h))));
    renderer.setSize(w,h,false);
    camera.top=h/2;camera.bottom=-h/2;camera.left=-w/2;camera.right=w/2;camera.updateProjectionMatrix()
  }
  resize();
  return {resize,choose,frame({t,spread,yaw,pitch,roll,span,x,y,portrait,selected}){
    const root=model.root;root.rotation.set(pitch,yaw,roll,'YXZ');
    const scale=span/3.72;
    root.scale.setScalar(scale);
    // Keep the face visually centered while the bracelet swings behind it.
    root.position.set(x-scale*.96*sin(yaw)*(1-spread),y+scale*.96*sin(pitch)*(1-spread),0);
    model.update(t,spread,portrait,selected);
    lightYaw.value=.09+.078*sin(.49*t)+theme*.012;open.value=spread;
    renderer.render(scene,camera)
  },thumbnail(id){return canvasFace(id,atlas).canvas}}
}
