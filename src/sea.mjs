// D-079-v3 / F-056-v3 · 云海突围. Fixed orthographic flight above a moving ocean.
export function createSea(T,scene,images){
  const root=new T.Group();
  root.name='Archipelago';
  scene.add(root);
  const {grain,sky}=buildSurfaces(T);
  const textures=[grain,sky],materials=[];
  const u={
    field:{value:grain}, sky:{value:sky}, clock:{value:0}, advance:{value:0},
    pulse:{value:0},patrol:{value:0},night:{value:0},frost:{value:0},storm:{value:0},
    deep:{value:new T.Vector3()},shoal:{value:new T.Vector3()},
    ambient:{value:new T.Vector3()},sun:{value:new T.Vector3()}
  };
  const climates=[
    [0x042348,0x00829b,0xd7e4ea,0xfff1d9],
    [0x152348,0x626c8b,0xffaa81,0xff9954],
    [0x080f2c,0x075072,0x6775c0,0x58c5fa],
    [0x0a2843,0x468d9e,0xc9dcf2,0xc8efff],
    [0x100f2b,0x364872,0xa397db,0xeab5fa]
  ].map(row=>row.map(c=>new T.Vector3(c>>16,c>>8&255,c&255).multiplyScalar(1/255)));
  const plane=new T.PlaneGeometry(1,1);
  function surface(fragment,extra={},transparent=true){
    const m=new T.ShaderMaterial({
      uniforms:{...u,...extra},transparent,depthWrite:!transparent,
      vertexShader:aerialVertex,fragmentShader:aerialFields+fragment
    });
    materials.push(m);
    return m;
  }
  function layer(name,m,x,y,z,w,h,order){
    const mesh=new T.Mesh(plane,m);
    mesh.name=name;
    mesh.position.set(x,y,z);mesh.scale.set(w,h,1);
    mesh.renderOrder=order;
    root.add(mesh);
    return mesh;
  }
  const ocean=layer('Ocean',surface(pelagic,{},false),0,0,-156,1,1,1);
  const maps={};
  for(const [name,image] of Object.entries(images)){
    const map=new T.Texture(image);
    map.name=name;map.needsUpdate=true;
    textures.push(map);
    // D-079-v3. The bitmap is decoded with flipY. Keep all four local charts
    // in one texture, with their own open-water margins at every mip level.
    const chart=(key,x,y,scale)=>maps[key]=surface(coastShader,{
      coast:{value:map},tile:{value:new T.Vector3(x,y,scale)}
    });
    if(name==='landmarks'){
      chart('cove',0,.5,.5);chart('dock',.5,.5,.5);
      chart('glacier',0,0,.5);chart('station',.5,0,.5);
    }else chart(name,0,0,1);
  }
  const period=8192, charts=[];
  function island(name,x,y,width,angle=0,local=false){
    const coast=layer('Coast',maps[name],x,y,-140,width,width*(local?2/3:1.5),-6);
    coast.rotation.z=angle;
    charts.push({coast,y,local});
  }
  // A sector changes its scenery only outside the view. Ship lanes remain
  // clear of shoreline, including the diagonal headlands of the widest sectors.
  const routes=[
    'CA PC AP CA PC AP CA AP',
    'PA CP PS AP PC SP PA CP',
    'AS CA AP SA AC PS CA SP',
    'II SI II II II SI II II',
    'SI PS SC AS SP IS SA CS'
  ].map(row=>row.replace(/ /g,''));
  const key={C:'cape',A:'atoll',P:'port',I:'ice',S:'spire',
    V:'cove',D:'dock',G:'glacier',R:'station'};
  const landmarks=['VDVRDVDR','DRDVDGRV','VRVDRVRD','GGRGGGRG','RGDRVRDG'];
  // At 2160 px per 1000 units, a 470-wide island fits its 1024 px image.
  // Preserve the scale of the ports and villas by drawing nearby sites separately.
  const scenery=[
    [-625,15,470,-.06], [613,46,458,.12],
    [-672,-48,470,.22], [570,-36,450,-.18],
    [-586,-84,457,-.24], [684,70,465,.08],
    [-683,67,461,.09], [574,78,424,.35],
    [-576,83,469,.34], [672,-53,455,-.16],
    [-664,-37,462,-.23], [583,-68,409,.31],
    [-584,-80,461,.15], [695,66,470,-.15],
    [-655,45,457,-.24], [588,90,465,.15]
  ];
  for(let row=0;row<8;row++){
    for(let j=0;j<2;j++){
      const i=row*2+j,[x,offset,size,angle]=scenery[i];
      island(key[routes[0][i]],x,row*1024+offset,size,angle);
      const entry=charts.at(-1);
      entry.index=i;
      // The ice shelf is broken up by open leads, not a repeating pair of peaks.
      entry.iceLead=i%4===0||i%4===3;
      entry.stage=1;
    }
    const side=row%2?1:-1;
    island(key[landmarks[0][row]],side*(424+row%3*45),row*1024+480,
      346-row%3*13,side*(.07+.08*(row%3)),true);
    Object.assign(charts.at(-1),{stage:1,index:row});
  }
  // Extra outlying islets appear on ultra-wide screens only.
  for(let i=0;i<8;i++){
    island(i%2?'atoll':'cape',i%2?-1130:1120,1024*i+456,396+(i%3)*36,.09*i-.3);
    Object.assign(charts.at(-1),{stage:1,index:i%2?1:0,iceLead:i%3===0});
  }
  const ships=shipping(layer,surface);
  const ice=packIce(T,root,surface);

  const cloudShader=`
    void main(){
      float t=clock/1024.;
      vec2 p=xy/1390.;
      float twist=storm*(1.48*length(p)+.14*sin(t*314.15926536));
      float c=cos(twist),s=sin(twist);
      p=mat2(c,s,-s,c)*p;
      vec2 uv=p+vec2(6.,85.)*t+vec2(.16,.71);
      vec4 a=texture2D(sky,uv);
      vec4 wisps=texture2D(sky,p*2.84+vec2(12.,202.)*t);
      float h=a.r+.14*(wisps.r-.5)+.042*(a.a-.5)+.064*storm;
      float extent=.12+.88*outer();
      float density=smoothstep(.545,.675,h);
      float shadow=texture2D(sky,uv+vec2(-.063,.078)).r;
      float shade=.39*smoothstep(.55,.674,shadow+.06*storm)*(.44+.56*extent);
      float cover=extent*(density*.67+.13*smoothstep(.595,.7,wisps.r));
      vec3 low=vec3(.19,.31,.47)*ambient;
      float direct=a.g*.41+a.b*.31+wisps.g*.13+.22*density;
      vec3 color=mix(low,sun*.8+vec3(.07,.12,.19),clamp(direct,0.,1.));
      // In the storm only, short localized glow reflects off the cloud tops.
      float flash=pow(max(0.,sin(43.98229715*t)),28.)*pow(max(0.,sin(458.67252742*t)),8.);
      color+=vec3(.28,.31,.48)*storm*flash*smoothstep(.53,.72,wisps.r);
      vec3 rgb=expose(color)*cover;
      gl_FragColor=vec4(rgb,cover+(1.-cover)*shade);
    }`;
  const skyMat=surface(cloudShader);
  skyMat.premultipliedAlpha=true;
  const clouds=layer('Cumulus',skyMat,0,0,-60,1,1,-2);
  function update(dt,stage=1,pulse=0,patrol=0,halfHeight=500,halfWidth=960){
    u.patrol.value=patrol;u.pulse.value=pulse;
    u.advance.value=(u.advance.value+dt*78)%period;
    u.clock.value=(u.clock.value+dt)%1024;
    ocean.scale.set(halfWidth*2,halfHeight*2,1);
    clouds.scale.copy(ocean.scale);
    const blend=1-Math.exp(-dt*1.14);
    const palette=climates[stage-1];
    u.deep.value.lerp(palette[0],blend);
    u.shoal.value.lerp(palette[1],blend);
    u.ambient.value.lerp(palette[2],blend);
    u.sun.value.lerp(palette[3],blend);
    u.night.value+=((stage===3?1:0)-u.night.value)*blend;
    u.frost.value+=((stage===4?1:0)-u.frost.value)*blend;
    u.storm.value+=((stage===5?1:0)-u.storm.value)*blend;
    for(const entry of charts){
      const {coast,y,index}=entry;
      coast.position.y=(y-u.advance.value+period*1.5)%period-period*.5;
      const inView=Math.abs(coast.position.y)<=halfHeight+.91*coast.scale.x;
      if(!inView && entry.stage!==stage){
        const code=(entry.local?landmarks:routes)[stage-1][index];
        coast.material=maps[key[code]];
        entry.stage=stage;
      }
      coast.visible=inView&&Math.abs(coast.position.x)<halfWidth+.84*coast.scale.x
        &&!(entry.iceLead&&entry.stage===4);
    }
    ships(u.advance.value);
    ice.update(u.advance.value,u.frost.value);
  }
  update(0);
  u.deep.value.copy(climates[0][0]);u.shoal.value.copy(climates[0][1]);
  u.ambient.value.copy(climates[0][2]);u.sun.value.copy(climates[0][3]);
  return {update,dispose(){
    scene.remove(root);
    plane.dispose();ice.dispose();
    for(const item of [...materials,...textures])item.dispose();
  }};
}
// D-079-v3. A compact ferry seen from high above. The stern, spray sheet
// and turbulent wake share one local frame. Wave phase follows world water.
function shipping(layer,surface){
  const hull=surface(`
    float box(vec2 p, vec2 h){return 1.-smoothstep(-.36,.36,max(abs(p.x)-h.x,abs(p.y)-h.y));}
    void main(){
      vec2 q=(st-vec2(.5,.8))*vec2(116.,198.);
      vec4 w=wind(path());
      float d=clamp((-q.y-8.)/150.,0.,1.);
      float distanceToWake=abs(q.x)-(5.+d*41.);
      float curl=distanceToWake+8.*(w.g-.5)+d*8.*w.b;
      float foam=(1.-smoothstep(1.,4.+d*6.,abs(curl)))*smoothstep(.27,.67,w.a);
      float prop=(1.-smoothstep(1.,8.+d*21.,abs(q.x)))*(1.-smoothstep(0.,.85,d));
      float mist=clamp((foam+prop*.8)*smoothstep(9.,22.,-q.y)*(1.-d)*(.3+w.g),0.,1.);
      float shape=6.6-.011*pow(max(q.y-1.,0.),2.)-.0018*q.y*q.y;
      float bow=(1.-smoothstep(.15,2.25,abs(abs(q.x)-shape-1.3)))
              *smoothstep(-20.,5.,q.y)*(1.-smoothstep(18.,23.,q.y));
      float shell=min(shape-abs(q.x),q.y+18.);
      float hull=1.-smoothstep(-.45,.45,-shell);
      float shade=box(q-vec2(2.,-3.),vec2(6.,17.));
      float spray=max(mist,bow*.6);
      vec3 c=mix(vec3(.006,.036,.072),sun,spray);
      vec3 steel=mix(vec3(.65,.81,.86),vec3(.074,.18,.23),smoothstep(.35,1.6,shell));
      steel=mix(steel,vec3(.88,.42,.19),box(q+vec2(0.,11.),vec2(4.3,5.)));
      steel=mix(steel,vec3(.12,.13,.15),box(q+vec2(0.,12.),vec2(.52,5.)));
      steel=mix(steel,vec3(.21,.32,.4),box(q-vec2(1.,.5),vec2(5.,8.)));
      steel=mix(steel,vec3(.86,.91,.9),box(q-vec2(0.,3.),vec2(4.8,7.)));
      steel=mix(steel,vec3(.07,.16,.22),box(q-vec2(0.,7.),vec2(4.1,1.6)));
      steel=mix(steel,vec3(.34,.45,.52),box(q-vec2(0.,1.),vec2(2.2,2.4)));
      float alpha=max(max(hull,shade*.63),spray);
      gl_FragColor=vec4(expose(mix(c,steel*ambient,hull)*.81),alpha);
    }`);
  const paths=[
    [-273,288,.29,.77],[-204,380,.29,.56],[201,1377,-.24,.92],[144,1473,-.24,.62],
    [261,2290,.35,.69],[-152,2925,-.48,.74],[205,4390,.47,.52],
    [243,4458,.47,.65],[-169,5519,.37,.98],[-197,6442,-.58,.52],[121,7878,-.4,.74]
  ].map(([x,y,angle,k])=>{
    const mesh=layer('Ferry',hull,x,y,-113,116*k,198*k,-4);
    mesh.rotation.z=angle;
    return {mesh,x,y,s:Math.sin(angle),c:Math.cos(angle)};
  });
  return distance=>{
    for(const {mesh,x,y,s,c} of paths){
      const off=(y-distance+12288)%8192-4096;
      mesh.position.set(x+s*off*.156,off*(1-c*.156),-113);
    }
  };
}

// D-079-v3. Fractured pack ice fills the open leads between mountain ridges.
// Generate asymmetric rims and facets once, without a separate draw per ice floe.
function packIce(T,root,surface){
  let n=24656;
  const rnd=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const geo=new T.BufferGeometry(),vertices=[],shade=[];
  const tri=(a,b,c,t)=>{vertices.push(...a,...b,...c);shade.push(t,t,t);};
  for(let j=0;j<24;j++){
    const x=(j%2?-1:1)*(350+560*rnd()),y=rnd()*2048-1024;
    for(let i=0;i<27;i++){
      const radius=(i?2+9*rnd()**3:24+19*rnd());
      const cx=x+264*(rnd()-.5),cy=y+259*(rnd()-.5);
      const points=[];
      for(let k=0;k<9;k++){
        const a=(k+rnd()*.52)*2*Math.PI/9, r=radius*(.67+.38*rnd());
        points.push([cx+Math.cos(a)*r,cy+.78*Math.sin(a)*r,0]);
      }
      for(let k=0;k<9;k++){
        const a=points[k],b=points[(k+1)%9],drop=radius*.16;
        const foot=p=>[p[0]+drop*.7,p[1]-drop,-2];
        if(k>=4||k===0){
          tri(a,foot(a),b,.24);tri(b,foot(a),foot(b),.24);
        }
        tri(a,b,[cx,cy,1+drop],.6+.3*rnd());
      }
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('facet',new T.Float32BufferAttribute(shade,1));
  const m=surface(`
    varying float face;
    void main(){
      float fleck=texture2D(field,path()*8.).g;
      vec3 color=mix(vec3(.08,.35,.48),vec3(.89,.98,1.),face)*(.69+.44*fleck);
      gl_FragColor=vec4(expose(color),frost*(.48+.52*outer()));
    }`);
  m.vertexShader='attribute float facet; varying float face;\n'+
    aerialVertex.replace('xy=p.xy;', 'face=facet; xy=p.xy;');
  const pieces=[0,1,2].map(()=>{
    const mesh=new T.Mesh(geo,m);
    mesh.renderOrder=-7;root.add(mesh);
    return mesh;
  });
  return {
    update(distance,amount){
      for(let i=0;i<pieces.length;i++){
        const part=pieces[i];
        part.visible=amount>.01;
        part.position.set(0,(i-1)*2048-(distance+1024)%2048+1024,-150);
      }
    },
    dispose(){geo.dispose();}
  };
}
