// D-079-v3 / F-056-v3 • Periodic wave normals and cloud lighting.
export function buildSurfaces(THREE){
  const {floor} = Math;
  let seed = 225985;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const lerp = (a,b,t) => a+(b-a)*t;

  // Periodic fields are baked once. Mips keep distant glints and foam edges stable.
  function noise(cols,rows=cols) {
    const values = Float32Array.from({length: cols*rows},random);
    return (x,y) => {
      let u=x*cols, v=y*rows;
      const i=floor(u), j=floor(v), left=i%cols, right=(i+1)%cols;
      const low=(j%rows)*cols, high=((j+1)%rows)*cols;
      u-=i; v-=j;
      u*=u*(3-2*u); v*=v*(3-2*v);
      return lerp(lerp(values[low+left],values[low+right],u),
        lerp(values[high+left],values[high+right],u),v);
    };
  }
  function tile(tex,n){
    const out=new THREE.DataTexture(tex,n,n);
    out.wrapS=out.wrapT=THREE.RepeatWrapping;
    out.generateMipmaps=true; out.needsUpdate=true;
    out.minFilter=THREE.LinearMipmapLinearFilter; out.magFilter=THREE.LinearFilter;
    return out;
  }
  function seaNoise() {
    const n = 1024, tex = new Uint8ClampedArray(n*n*4);
    const swell=noise(8,8), peaks=noise(17,21), wave=noise(36,84);
    const cap=noise(57,197), warp=noise(11,27), grain=noise(132,132);
    const ripples=noise(96,347),fringe=noise(284,309);
    for(let j=0, p=0; j<n; j++) for(let i=0;i<n;i++){
      const x=i/n, y=j/n, h=peaks(x,y), f=warp(x,y), m=grain(x,y);
      const grit=fringe(x,y), yy=y+.021*f+.026*h+.007*m;
      tex[p++]=255*(.61*swell(x,y)+.27*h+.085*m+.035*grit);
      tex[p++]=255*(.46*wave(x,yy)+.34*cap(x,yy)+.14*ripples(x,yy+.0014*grit)+.06*m);
      tex[p++]=255*(.5*f+.28*m+.17*grit+.05*random()); p++;
    }
    // Project the periodic wave normal onto the upper-left half-vector.
    // Wind and capillary waves can then share the same filtered specular term.
    for(let j=0;j<n;j++){
      const row=4*j*n+1, up=4*((j+1)%n)*n+1, down=4*((j+n-1)%n)*n+1;
      for(let i=0;i<n;i++){
        const nx=tex[row+4*((i+1)%n)]-tex[row+4*((i+n-1)%n)];
        const ny=tex[up+i*4]-tex[down+i*4];
        tex[row+4*i+2]=128+(nx*.68-ny)*1.99;
      }
    }
    return tile(new Uint8Array(tex.buffer),n);
  }
  // D-079-v3. Bake height, exposed face, overhang shade and fine vapor into
  // one periodic field. Use the same ridges for silver linings and cast shadows.
  function atmosphere(){
    const n=1280, data=new Uint8ClampedArray(n*n*4), heights=new Float32Array(n*n);
    const wind=noise(4,5), bank=noise(9), curl=noise(17), edge=noise(29,36),
          tuft=noise(74), grain=noise(147), haze=noise(306), spray=noise(632);
    const ridge=x=>1-Math.abs(2*x-1);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=i/n, y=j/n, a=grain(x,y), b=haze(x,y), f=spray(x,y);
      const u=x+.067*curl(x,y)+.018*tuft(x,y)+.007*a+.002*b;
      const v=y+.049*bank(x,y)+.02*edge(x,y)+.005*b+.001*f;
      const lobe=ridge(tuft(u,v)), detail=.45*a+.3*b+.25*f;
      const z=.39*wind(u,v)+.26*bank(u,v)+.15*curl(u,v)+.09*edge(u,v)+
              .055*lobe+.036*ridge(a)+.019*detail;
      heights[j*n+i]=z;
      data[(j*n+i)*4+3]=(detail*.55+lobe*.45)*255;
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i, h=heights[k];
      let light=0,occlusion=0;
      for(let d=2;d<=64;d*=2){
        const rise=heights[(j+d)%n*n+(i+n-d)%n]-h;
        light-=rise/(d+5);
        occlusion=Math.max(occlusion,rise-.0014*d);
      }
      data[4*k]=255*h;
      data[4*k+1]=139+light*5300;
      data[4*k+2]=255-occlusion*1800;
    }
    return tile(new Uint8Array(data.buffer),n);
  }
  const grain=seaNoise();
  seed=484692142;
  return {grain,sky:atmosphere()};
}

// D-079-v3. All shaders use the same world coordinates, colors and time base.
// Work in display space, as for the unlit instrument sprites.
const aerialVertex=`
  varying vec2 xy,st;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    xy=p.xy;st=uv;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const aerialFields=`
  varying vec2 xy,st;
  uniform sampler2D field,sky;
  uniform vec3 deep,shoal,sun,ambient;
  uniform float clock,advance,pulse,patrol,night,frost,storm;
  float outer(){return smoothstep(140.,635.,abs(xy.x));}
  // Compress only the brightest foam, ice and glints. Keep the dark slope unaltered.
  vec3 expose(vec3 color){
    float y=sqrt(dot(color*color,vec3(.213,.715,.072)));
    float limit=mix(.48+.27*outer(),.414,patrol);
    float shoulder=.71*limit, x=max(0.,y-shoulder);
    return color*(1.-x*x/(max(.01,y)*(limit-shoulder+x)));
  }
  vec2 path(){return (xy+vec2(0.,advance))/1024.;}
  vec4 wind(vec2 p){
    float t=clock/1024.;
    vec4 a=texture2D(field,p+vec2(13.,6.)*t);
    vec4 b=texture2D(field,mat2(2.,1.,-1.,2.)*p+vec2(-12.,17.)*t);
    return vec4(a.r, .64*a.g+.36*b.g, a.a+.55*b.a-.775, b.b);
  }`;
const pelagic=`
  void main(){
    vec2 p=path();
    float t=clock/1024.;
    vec4 sea=wind(p);
    vec4 flow=texture2D(field,p*.5+vec2(5.,3.)*t);
    vec4 riffle=texture2D(field,p*5.+vec2(13.,-31.)*t);
    float ridge=sea.z+.22*(riffle.a-.5);
    float depth=smoothstep(.23,.8,flow.r+.32*(sea.r-.5));
    float ledge=outer()*smoothstep(.34,.65,flow.b*.59+depth*.5);
    vec3 color=mix(deep,shoal,.17*depth+.53*ledge+.23*sea.r);
    float skyward=smoothstep(.35,.95,sea.y+.21*ridge);
    color+=vec3(.09,.13,.14)*(ridge*.52+.32*(sea.w-.5)+.18*skyward);
    vec2 toSun=(xy-vec2(-430.,432.))*vec2(.0021,.0015);
    toSun.x+=toSun.y*.37;
    float band=1./(1.+dot(toSun,toSun)*2.8);
    float sparkle=smoothstep(.16,.48,ridge+sea.y*.23-.13);
    float glint=sparkle*sparkle*(.14+1.3*band)+.077*skyward+band*.063;
    float cap=smoothstep(.66,.82,sea.y+.16*(riffle.b-.5));
    color+=sun*(glint+.19*cap);
    color+=shoal*.26*pulse*smoothstep(.42,.7,sea.r);
    color+=night*vec3(.02,.49,.56)*smoothstep(.5,.9,flow.b)*cap;
    gl_FragColor=vec4(expose(color),1.);
  }`;
const coastShader=`
  uniform sampler2D coast;
  uniform vec3 tile;
  void main(){
    vec3 land=texture2D(coast,tile.xy+st*tile.z,-.32).rgb;
    // The source's empty ocean is navy. Key only water connected to this
    // palette, retaining neutral shadows, bright foam and teal-bottomed coves.
    float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    float ocean=smoothstep(.035,.105,land.b-land.g)*(1.-smoothstep(.115,.25,land.g))
                  *(1.-smoothstep(.025,.13,land.r));
    if(tile.z<1.)ocean=1.-smoothstep(.018,.126,length(land-vec3(.004,.094,.182)));
    float a=(1.-ocean)*smoothstep(.002,.018,edge);
    if(a<.004)discard;
    float lagoon=smoothstep(.062,.23,land.g-land.r)*smoothstep(-.12,.04,land.b-land.r);
    vec4 waves=wind(path());
    float caustic=smoothstep(.46,.8,waves.y+waves.z*.32);
    float breaker=smoothstep(.54,.73,waves.y+.2*(waves.w-.5));
    vec3 c=land*ambient;
    c+=lagoon*(sun*(.19*breaker+.055*caustic)+shoal*.21*waves.z);
    c+=night*lagoon*vec3(.01,.25,.27)*(.5+caustic);
    float lamps=smoothstep(.19,.42,land.r-land.b)*smoothstep(.43,.72,land.r);
    c+=(night+storm)*lamps*vec3(.68,.42,.11);
    c+=vec3(.006,.021,.037)+.043*shoal*pulse;
    c=mix(c*vec3(.49,.59,.72),c,.24+.76*outer());
    gl_FragColor=vec4(expose(c),a);
  }`;
