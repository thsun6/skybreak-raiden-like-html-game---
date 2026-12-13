// D-079-v3 / F-056-v3 • Three.js projection, shared fleet buffers and moving cast shadows.
// Two original airframes. Draft in a 200-unit top view with the bow pointing down.
// Bake the stepped plates and their bevels into a single colored hull per aircraft.
function squadronLeaders(T){
    const {sin,cos,PI}=Math;
    const color=new T.Color();
    const graphite=0x152038,slate=0x3c516b,bright=0xe3f4ff,steel=0x90b4dd,
        blue=0x2956ac,ice=0x6dfaff,midnight=0x101125,brass=0xca7623,gold=0xffc452,
        red=0xbf2334,hot=0xff5033,sun=0xfff4a7;
    let side=1;
    const positions=[],paints=[];
    function face(a,b,c,hex,gain=1){
        // -X in model space comes back to +X on screen after the enemy's half turn.
        const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        if(Math.abs(area)<1e-6)return;
        color.setHex(hex).multiplyScalar(gain);
        for(const [x,y,z] of side*area<0?[a,b,c]:[a,c,b]){
            positions.push(-side*x/20,y/20,z/20);
            paints.push(color.r,color.g,color.b);
        }
    }
    function finish(){
        const mesh=new T.BufferGeometry();
        mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        mesh.setAttribute('color',new T.Float32BufferAttribute(paints,3));
        mesh.computeVertexNormals();
        mesh.computeBoundingSphere();
        positions.length=paints.length=0;
        return mesh;
    }
    function plate(z,hex,loop,depth=1,inset=.9){
        const n=loop.length;
        let u=0,v=0;
        for(const [x,y] of loop){u+=x;v+=y;}
        u/=n;v/=n;
        const lip=loop.map(([x,y])=>[u+(x-u)*inset,v+(y-v)*inset,z]);
        const base=loop.map(([x,y])=>[x,y,z-depth]);
        for(let i=0;i<n;i++){
            const j=(i+1)%n;
            if(depth){
                face(base[i],base[j],lip[i],hex,.62);
                face(lip[i],base[j],lip[j],hex,.62);
            }
            if(i>0&&j)face(lip[0],lip[i],lip[j],hex);
        }
    }
    function band(x,y,z,w,h,paint){
        const a=w/2,b=h/2;
        plate(z,paint,[[x-a,y-b],[x+a,y-b],[x+a,y+b],[x-a,y+b]],0,1);
    }
    function bezel(x,y,z,r,paint,n=24,depth=1){
        const loop=[];
        for(let i=0;i<n;i++){
            const a=(i+.5)*PI*2/n;
            loop.push([x+r*cos(a),y+r*sin(a)]);
        }
        plate(z,paint,loop,depth,.93);
    }
    function turbine(glacier){
        const r=glacier?10:13, n=glacier?6:11;
        for(let i=0;i<n;i++){
            const theta=i*PI*2/n;
            const ray=(d,f)=>[d*r*cos(theta+f*PI*2/n),d*r*sin(theta+f*PI*2/n)];
            plate(1,glacier?steel:red,[ray(.25,0),ray(.92,.28),ray(1,.95),ray(.25,.82)],1,.82);
            plate(1.2,glacier?ice:gold,[ray(.73,.49),ray(.9,.52),ray(.96,.82),ray(.75,.76)],0,1);
        }
        bezel(0,0,1.6,r*.53,glacier?blue:brass,12);
        bezel(0,0,2.3,r*.43,midnight,12);
        bezel(0,0,3.1,r*.34,glacier?ice:hot,6);
        bezel(0,0,3.4,r*.19,glacier?bright:sun,6,.35);
        return finish();
    }
    function thruster(x,y,z,w,glow){
        const l=x-w/2,r=x+w/2;
        plate(z,graphite,[[l,y],[r,y],[r+2,y+14],[l-2,y+14]],2);
        band(x,y+2,z+.18,w*.86,2.6,glow);
        band(x,y+2,z+.28,w*.69,.85,bright);
        for(let i=0;i<3;i++)band(x,y+5+i*2.5,z+.2,w*.74,1.2,slate);
    }
    function frost(){
        for(side of [-1,1]){
            // Overlapping feather spars. Each tip recedes along its own chord.
            plate(0,blue,[[7,-21],[84,-18],[53,16],[11,21]],4);
            for(let i=0;i<4;i++){
                const x=100-7*i,y=-46+14*i,z=1+i*.82;
                const u=28+i*3,v=-16+i*10;
                plate(z,slate,[[u,v],[x,y],[x-9,y+12],[u+5,v+10]],2);
                plate(z+.36,i%2?steel:bright,[[u,v],[x,y],[x-18,y+15],[u+6,v+8]],1,.94);
                plate(z+.6,blue,[[u+14,v-1],[x-9,y+5],[u+16,v+3]],0,1);
                plate(z+.78,ice,[[u+17,v],[x-14,y+7],[u+18,v+1.4]],0,1);
            }
            // Narrow blue nacelles end at the two lateral emitters.
            thruster(60,-29,4,10,ice);
            plate(6,graphite,[[52,-19],[68,-19],[67,13],[60,30],[53,13]],3);
            plate(7.6,bright,[[53,-18],[67,-18],[64,10],[60,23],[56,10]],2.5);
            plate(8,blue,[[56,-15],[64,-15],[60,16]],.7);
            band(60,-8,8.12,2,10,ice);
            bezel(60,22,8,4.3,blue,8);
            bezel(60,22,8.5,2.5,ice,8);
            // Tall rear fins sit behind the raised leading edge.
            plate(3,blue,[[17,-12],[36,-53],[33,-9],[19,7]],3);
            plate(4,bright,[[23,-19],[36,-53],[30,-14]],1.3);
            thruster(20,-34,5,12,ice);
            plate(5.5,steel,[[9,-21],[33,-17],[54,7],[27,24],[8,19]],3.5);
            plate(6.7,bright,[[10,-20],[28,-18],[46,1],[25,15],[9,11]],2);
            plate(7,blue,[[28,-16],[44,1],[34,7],[30,5]],1);
            for(let i=0;i<4;i++)band(22,-11+i*4,7.1,9,1.55,blue);
            plate(7.7,blue,[[8,7],[43,5],[15,25]],2);
            plate(8,ice,[[10,9],[34,8],[14,15]],1);
            plate(8.2,bright,[[13,16],[24,14],[15,19]],.4);
        }
        side=1;
        plate(9,slate,[[-10,-36],[10,-36],[18,3],[0,36],[-18,3]],5);
        plate(10,bright,[[-7,-33],[7,-33],[13,4],[0,35],[-13,4]],2);
        plate(11,blue,[[0,-30],[9,5],[0,29],[-9,5]],1);
        plate(11.4,ice,[[0,-27],[2.3,-16],[-2.3,-16]],.5);
        plate(12,ice,[[0,10],[4,13],[0,29],[-4,13]],1);
        bezel(0,-3,12.5,15,steel,12,2);
        bezel(0,-3,13,13,ice,12,.6);
        bezel(0,-3,13.4,11.7,graphite,12,.6);
        return {body:finish(),hub:turbine(true),mounts:[[0,-3,13.5]]};
    }
    function citadel(){
        for(side of [-1,1]){
            // Paired armored crescents curl forward around recessed turbines.
            plate(0,brass,[[3,-28],[65,-32],[92,-15],[71,16],[8,24]],4);
            plate(2,graphite,[[5,-28],[66,-29],[87,-15],[69,14],[12,20]],3,.96);
            thruster(57,-42,2.5,21,hot);
            plate(3,gold,[[74,10],[72,-31],[100,-6],[93,22],[72,51]],3,.94);
            plate(4.5,midnight,[[77,4],[69,-32],[97,-6],[91,20],[73,48]],3);
            plate(5,red,[[78,-18],[94,-5],[82,21]],2);
            plate(5.8,hot,[[81,-11],[90,-5],[84,9]],.7);
            plate(5.9,gold,[[74,47],[90,15],[78,29]],.9);
            plate(5,brass,[[46,-17],[69,-19],[67,20],[60,34],[50,21]],3);
            plate(6,midnight,[[48,-15],[67,-15],[65,19],[60,30],[53,19]],2);
            band(60,21,6.2,5,3,hot);
            // Cowl, retaining bolts and warning lights around the rotors.
            bezel(58,-4,7,22,midnight,12,4);
            bezel(58,-4,8.5,20,gold,12,2);
            bezel(58,-4,9,17.6,red,24,.8);
            bezel(58,-4,9.35,15.5,midnight,24,.5);
            for(let i=0;i<12;i++){
                const a=PI*i/6;
                bezel(58+18.2*cos(a),-4+18.2*sin(a),8.9,1,graphite,6,.3);
            }
            thruster(27,-39,5,14,hot);
            plate(6,red,[[13,-23],[40,-27],[35,14],[19,24]],3);
            plate(7,graphite,[[15,-20],[38,-24],[34,11],[21,19]],2);
            for(let i=0;i<6;i++){
                band(29,-15+3.8*i,7.25,8,2,i<3?brass:slate);
                band(27,-15+3.8*i,7.4,4,.8,i<3?sun:gold);
            }
            plate(8,brass,[[23,-25],[45,-49],[36,-26],[19,-12]],3);
            plate(9,red,[[23,-23],[41,-44],[33,-26]],2);
            plate(9,gold,[[11,10],[36,8],[29,21],[14,29]],3);
            plate(10,midnight,[[14,12],[34,9],[28,18],[17,23]],2);
            for(let i=0;i<3;i++){
                const x=18+3.6*i;
                plate(10.2,brass,[[x,13],[x+2,12.5],[x+1,17.8-i],[x-1,18.3-i]],0,1);
            }
        }
        side=1;
        // Fluted crown and recessed scarlet visor.
        plate(9,brass,[[-17,-30],[0,-52],[17,-30],[24,6],[12,27],[0,36],[-12,27],[-24,6]],5);
        plate(10,midnight,[[-16,-27],[0,-46],[16,-27],[22,5],[10,24],[0,34],[-10,24],[-22,5]],3);
        for(side of [-1,1]){
            plate(11.5,red,[[4,-18],[22,-45],[20,-5],[11,10],[3,8]],3);
            plate(13,gold,[[12,-23],[22,-45],[17,-11],[7,-3]],2);
            plate(13,graphite,[[0,0],[22,-9],[16,11],[6,23]],2);
            plate(13.5,hot,[[3,8],[19,-3],[14,9],[6,12]],1);
            plate(13.7,sun,[[5,9],[16,3],[9,10]],0,1);
            plate(14.5,brass,[[1,12],[16,10],[11,19],[0,32]],2);
            plate(15,red,[[2,15],[11,13],[0,31]],1);
        }
        side=1;
        plate(16,gold,[[0,-49],[10,-11],[0,13],[-10,-11]],3);
        plate(17,midnight,[[0,-35],[7,-11],[0,9],[-7,-11]],2);
        plate(18,hot,[[0,-27],[4,-11],[0,5],[-4,-11]],1.8);
        plate(18.3,sun,[[0,-19],[1.5,-10],[0,0],[-1.5,-10]],.6);
        return {body:finish(),hub:turbine(false),mounts:[[-58,-4,9.5],[58,-4,9.5]]};
    }
    return {Boss4:frost(),Boss5:citadel()};
}

// D-079-v3. One indexed hull for the close fly-by and the playable ship.
// +Y points forward. The two exhaust centers are at (+/-0.94, -4.14, 0).
function pearlGlider(T){
    const {sin,cos,PI}=Math;
    const xyz=[],rgb=[],skin=[],indices=[],color=new T.Color();
    const pearl=0xd4e1ed,alloy=0x8299ad,graphite=0x233449,steel=0x435366,
        lip=0x121d2c,voids=0x070f1c,blue=0x57defe;
    // Separate charts keep the ridges crisp while sharing normals along each curved span.
    function chart(paint,kind,m,n,sample,reverse=false){
        const first=xyz.length/3;
        color.setHex(paint);
        for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
            xyz.push(...sample(i/m,j/n,i,j));
            rgb.push(color.r,color.g,color.b);skin.push(kind);
            if(i&&j){
                const d=first+j*(m+1)+i,c=d-1,b=d-m-1,a=b-1;
                if(reverse)indices.push(a,c,b,b,c,d);
                else indices.push(a,b,c,b,d,c);
            }
        }
    }
    function shell(paint,kind,x,rows,steps=24){
        chart(paint,kind,steps,rows.length-1,(u,v,i,j)=>{
            const [y,w,z,h]=rows[j],theta=PI*(2*u-1);
            return [x+w*sin(theta),y,z+h*cos(theta)];
        });
    }
    shell(pearl,1,0,[[-4,.035,.06,.03],[-3.5,.42,.1,.24],[-2.6,.74,.11,.43],
        [-1.4,1.17,.07,.57],[0,1.47,.05,.68],[.73,1.34,.055,.69],[1.54,.91,.045,.69],
        [2.45,.65,.02,.62],[3.14,.55,.012,.47],[3.84,.46,-.015,.33],
        [4.7,.305,-.055,.22],[5.48,.145,-.115,.104],[5.94,.008,-.17,.007]],36);
    // Recessed canopy skirt, tinted glass and raised cross-frame.
    shell(graphite,7,0,[[.12,.07,.703,.05],[.65,.41,.67,.21],[1.45,.57,.59,.21],
        [2.47,.51,.53,.24],[3.13,.36,.43,.17],[3.62,.06,.36,.06]]);
    shell(0x062242,2,0,[[.32,.07,.76,.07],[.63,.29,.78,.16],[1.22,.43,.76,.42],
        [1.68,.45,.72,.57],[2.18,.433,.69,.62],[2.65,.377,.64,.54],
        [3.01,.284,.56,.37],[3.31,.17,.48,.18],[3.49,.05,.408,.06]],40);
    shell(steel,7,0,[[1.35,.45,.752,.475],[1.38,.458,.75,.496],[1.43,.457,.74,.525]]);
    for(const s of [-1,1]){
        const mirror=s<0;
        // The leading edge rolls into a shallow airfoil. A thinner tailplane continues the sweep.
        for(const tail of [false,true]){
            const width=tail?2.27:4.49;
            function foil(u,v,under=false){
                const x=(tail?1.12:.51)+width*u;
                const front=tail?-1.73-2.01*u:3.76-6.12*u+.84*u*u;
                const back=tail?-3.54-1.45*u:-2.75+1.12*u-.64*u*u;
                const thick=tail?.15-.105*u:.42-.38*u;
                const axis=tail?.025+.12*u:.035-.17*u+.235*u*u;
                const arc=Math.sqrt(Math.max(0,4*v*(1-v)));
                return [s*x,back+(front-back)*v,axis+arc*thick*(under?-.6:1)];
            }
            for(const under of [false,true])chart(under?steel:pearl,tail?6:3,tail?8:16,12,
                (u,v)=>foil(u,.5-.5*cos(PI*v),under),under!==mirror);
            function inset(paint,kind,a,b,c,d,h=.016){
                chart(paint,kind,6,4,(u,v)=>{
                    const p=foil(a+(b-a)*u,c+(d-c)*v);p[2]+=h;return p;
                },mirror);
            }
            inset(alloy,7,.2,.94,.024,.185);
            inset(graphite,7,.86,.986,.21,.93);
            inset(blue,4,.945,.97,.3,.76,.029);
            if(!tail){
                inset(steel,7,.38,.833,.7,.77);
                inset(graphite,7,.4,.82,.09,.14,.025);
                inset(blue,4,.715,.808,.103,.124,.034);
                // A matched pair of swept chevrons stamped into the clean wing panels.
                for(const row of [0,1])chart(row?steel:graphite,7,6,1,(u,v)=>{
                    const p=foil(.632+.127*u,.382+.106*row+.042*v+.121*(1-Math.abs(2*u-1)));
                    p[2]+=.02;return p;
                },mirror);
            }
        }
        const x=s*.94;
        // Air intakes and raised nacelles taper into ribbed titanium sleeves.
        shell(graphite,7,x,[[-3.64,.49,.01,.44],[-2.31,.67,.07,.54],[-.4,.81,.07,.62],
            [.92,.59,.04,.53],[1.71,.39,.02,.36],[1.98,.18,-.05,.24]]);
        shell(pearl,5,x,[[-3.4,.46,.015,.42],[-3.1,.54,.04,.51],[-2.18,.65,.095,.61],
            [-.58,.74,.14,.678],[.58,.632,.136,.65],[1.05,.58,.15,.56],[1.36,.49,.128,.44],
            [1.58,.315,.052,.31],[1.73,.19,0,.19]]);
        // Each intake has a deep, swept opening, recessed grille and a raised metallic brow.
        function intake(u,v){
            const q=2*u-1;
            return [s*(1.036+.071*v+q*(.385-.114*v)),
                1.155+.11*q+.886*v,.796-.17*q*q-.395*v];
        }
        chart(graphite,7,10,6,intake,mirror);
        chart(voids,7,10,4,(u,v)=>{
            const p=intake(.082+.84*u,.12+.674*v);p[2]+=.015;return p;
        },mirror);
        for(const row of [0,1,2])chart(steel,7,6,1,(u,v)=>{
            const p=intake(.15+.7*u,.25+.17*row+.04*v);p[2]+=.032;return p;
        },mirror);
        chart(alloy,7,10,5,(u,v)=>{
            const p=intake(u,-.424+.56*v);p[2]-=.216*(1-v);
            p[2]+=.031+.05*sin(PI*v);return p;
        },mirror);
        shell(lip,7,x,[[-4.14,.403,0,.39],[-3.68,.49,0,.463],[-3.12,.474,0,.46]]);
        shell(blue,4,x,[[-4.143,.402,0,.39],[-4.06,.43,0,.415]]);
        shell(alloy,7,x,[[-3.65,.51,0,.48],[-3.56,.516,0,.49],[-3.27,.486,0,.47]]);
        for(let i=0;i<18;i++){
            chart(i%2?steel:graphite,7,2,1,(u,v)=>{
                const a=(i+.08+.84*u)*PI/9,r=.431+.065*v;
                return [x+r*sin(a),-4.04+.39*v,r*cos(a)];
            });
        }
        // Recessed cooling vanes conform to the cylindrical upper fairing.
        function vent(paint,y,h,r){
            chart(paint,7,7,1,(u,v)=>{
                const a=(u-.5)*.78;
                return [x+.68*sin(a),y+h*v,.224+r*cos(a)+(y+h*v+2)*.065];
            });
        }
        vent(voids,-2.26,.77,.55);
        for(let i=0;i<5;i++)vent(alloy,-2.22+i*.142,.057,.563);
        // Each canted stabilizer has two faces and a rounded leading edge.
        function fin(u,v,outer){
            const rise=.29+1.48*u;
            const bend=(.13-.105*u)*Math.sqrt(Math.max(0,4*v*(1-v)));
            return [s*(1.28+.99*u+(outer?bend:-bend)),-3.28-u*1.13+v*(2.36-u*1.42),rise];
        }
        for(const outer of [false,true]){
            chart(steel,6,7,8,(u,v)=>fin(u,v,outer),outer!==mirror);
            chart(blue,4,1,5,(u,v)=>{
                const p=fin(.8+.042*u,.09+.69*v,outer);p[0]+=s*(outer?.016:-.016);return p;
            },outer!==mirror);
        }
    }
    const geometry=new T.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setAttribute('skin',new T.Float32BufferAttribute(skin,1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
}

// A view-space sky with a broad sunlit cloud bank and a cooler ocean reflection.
// The canopy and brushed panels pick up different bands as the ship rolls.
function flightCoat(T,sky){
    const paint=new T.ShaderMaterial({
        vertexColors:true,
        uniforms:{sky:{value:sky},flash:{value:new T.Color(0)},exposure:{value:1},
            signal:{value:new T.Color(0)},phase:{value:0}},
        vertexShader:`
            attribute float skin;
            varying vec3 pos,normalV,base;
            varying float layer;
            void main(){
                pos=position;
                normalV=normalMatrix*normal;
                base=color.rgb;
                layer=skin;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`
            uniform vec3 sky,flash,signal;
            uniform float exposure,phase;
            varying vec3 pos,normalV,base;
            varying float layer;
            float seam(float d,float w){
                float p=max(.003,fwidth(d));
                return (1.-smoothstep(w,w+p*.72,abs(d)))*min(1.,(2.*w)/p);
            }
            void main(){
                vec3 n=normalize(normalV);
                float x=abs(pos.x),y=pos.y;
                vec3 coat=base;
                float groove=0.,occlusion=1.;
                if(layer<.5){
                    // Soften large flat facets on the original hulls.
                    n=normalize(n+vec3(pos.x*.054,pos.y*.068,0.));
                    float lum=dot(coat,vec3(.23,.68,.09));
                    coat=mix(coat,vec3(lum),.14);
                    float offset=y+.46*x;
                    groove=seam(fract(offset*.8+.5)-.5,.009)*.5+
                        seam(fract(x*1.24+.5)-.5,.012)*.42;
                    occlusion=.74+.26*smoothstep(-.12,.42,pos.z);
                }else if(layer<1.5){
                    groove=seam(y-4.06+.29*x,.017)+seam(y-3.79+.35*x,.009)
                        +seam(y+.31+.71*x,.012)+seam(y+2.13-.68*x,.014);
                    coat*=mix(1.,.51,smoothstep(4.06,4.1,y+.29*x));
                    occlusion=.58+.42*smoothstep(.15,.73,pos.z);
                    if(y<.2)coat*=.56+.22*smoothstep(.14,.27,x);
                    float frame=length(vec2(x*1.63,(y-1.9)*.54));
                    occlusion*=.38+.62*smoothstep(.66,1.28,frame);
                }else if(layer>2.5&&layer<3.5){
                    float chord=y+1.1*x;
                    groove=seam(chord-3.65,.014)+seam(chord-3.5,.007)+
                        seam(x-3.13+.12*y,.015)+seam(y+1.16+.13*x,.015);
                    occlusion=.24+.76*smoothstep(1.27,2.38,x);
                    occlusion*=1.-.38*smoothstep(1.5,1.95,y)*(1.-smoothstep(.96,1.63,x));
                }else if(layer>4.5&&layer<5.5){
                    groove=seam(y+2.78-.34*abs(x-.94),.018)+seam(y+.6-abs(x-.94),.015);
                    occlusion=.54+.46*smoothstep(.26,.94,x);
                    occlusion*=1.-.44*smoothstep(1.34,1.68,x);
                    coat*=mix(.58,1.,smoothstep(-3.2,-.15,y));
                }
                vec3 r=reflect(vec3(0.,0.,-1.),n);
                vec3 key=normalize(vec3(-.58,.54,.78));
                float nl=max(dot(n,key),0.),nv=max(n.z,0.);
                float fresnel=pow(1.-min(1.,nv),3.);
                float sun=max(0.,dot(r,key));
                float band=r.z+.19*r.y+.085*sin(r.x*7.+r.y*3.);
                float ribbon=smoothstep(.34,.47,band)*(1.-smoothstep(.49,.72,band));
                float horizon=smoothstep(-.36,.25,band);
                vec3 env=mix(vec3(.017,.11,.16),sky*(.56-.38*r.z),horizon);
                env+=ribbon*vec3(.86,.92,1.)+pow(sun,21.)*vec3(1.,.92,.78);
                float rim=pow(max(0.,dot(r,normalize(vec3(.62,-.73,.14)))),12.);
                vec3 shine=env*(.13+.38*fresnel)+vec3(.14,.48,.76)*rim;
                vec3 light=(vec3(.118,.162,.22)+nl*vec3(.92,.88,.8))*occlusion;
                vec3 c=(coat*light+shine*(.38+.62*occlusion))*(1.-.58*min(1.,groove));
                if(layer>1.5&&layer<2.5){
                    float cabin=smoothstep(.31,1.21,pos.z);
                    c=coat*(.35+1.35*cabin)+env*vec3(.22,.55,.76)*(.28+.82*fresnel);
                    c+=pow(sun,110.)*2.5+vec3(.24,.64,.95)*rim;
                    c+=vec3(.17,.41,.71)*pow(max(0.,1.-abs(r.y+.09*sin(7.*r.x)-.62)),18.);
                    c*=.56+.44*smoothstep(.48,.96,pos.z);
                }else if(layer>3.5&&layer<4.5)c=base*1.85;
                else if(layer>7.5)c=phase+8.1>=layer?signal+.15*base:base*.045;
                c=(c+flash)*exposure;
                c=c/(1.+max(c-.74,vec3(0.)));
                gl_FragColor=vec4(c,1.);
                #include <colorspace_fragment>
            }`
    });
    paint.defaultAttributeValues.skin=[0];
    return paint;
}

export function aviation(T,scene,root){
    const {PI}=Math;
    const shapes=new Map(), pool=[],sky=new T.Color(0x94caff);
    const weather=[0,0x94caff,0xf6bea2,0x887fe8,0xa2dcef,0xcf8bcf].map(c=>new T.Color(c));
    // All projected triangles share one depth. Only the first fragment darkens
    // the water, even under layered panels, spinning hubs or crossed wings.
    const shade=new T.ShaderMaterial({
        transparent:true,depthWrite:true,depthFunc:T.LessDepth,
        vertexShader:`
            void main(){
                vec4 p=modelViewMatrix*vec4(position,1.);
                p.z=modelViewMatrix[3].z;
                gl_Position=projectionMatrix*p;
            }`,
        fragmentShader:`void main(){gl_FragColor=vec4(0.,.067,.153,.39);}`
    });
    root.traverse(o=>{
        if(o.isMesh){
            if(!o.geometry.attributes.color)throw Error('Missing paint');
            o.geometry.rotateX(Math.PI/2);
            o.geometry.computeBoundingSphere();
            shapes.set(o.name,o.geometry);
            o.material.dispose();
        }
    });
    if(shapes.size!==8)throw Error('Incomplete fleet');
    shapes.get('Hero').dispose();
    shapes.set('Hero',pearlGlider(T));
    const leaders=squadronLeaders(T);
    buildSquadrons(T,shapes,leaders);
    const commanders=Object.values(leaders);
    for(const [k,b] of Object.entries(leaders)){
        shapes.set(k,b.body);
        b.rate=[0,3.2,1.55,.89,1.35,2.17][Number(k.slice(-1))];
        b.angle=0;
        b.paint=flightCoat(T,sky);
        b.rotors=b.mounts.map(([x,y,z])=>{
            const hub=new T.Mesh(b.hub,b.paint);
            hub.position.set(-x/20,y/20,z/20);
            return hub;
        });
    }
    function drive(mesh,b,phase,t){
        const pulse=.5+.5*Math.sin(t*(1.8+phase));
        const hue=phase===3?0xff2347:phase===2?0xff9e16:0x48eaff;
        const paint=mesh.material.uniforms;
        paint.phase.value=phase;
        paint.signal.value.setHex(hue).multiplyScalar(1+.55*pulse);
        b.paint.uniforms.phase.value=phase;
        b.paint.uniforms.signal.value.copy(paint.signal.value);
        b.paint.uniforms.flash.value.setHex(hue).multiplyScalar((.03+.03*phase)*(.68+.55*pulse));
        const dt=Math.max(0,Math.min(.1,t-(b.last??t)));
        b.last=t;
        b.angle+=dt*b.rate*(.78+.24*phase);
        for(const rotor of b.rotors){
            if(rotor.parent!==mesh)mesh.add(rotor);
            rotor.visible=true;
            rotor.rotation.z=(rotor.position.x<0?-1:1)*b.angle;
        }
    }
    let index=0,last=0;
    function ship(k,x,y,w,turn,roll,pitch,hit,opacity){
        let slot=pool[index];
        const geometry=shapes.get(k);
        if(!slot){
            const mat=flightCoat(T,sky);
            const mesh=new T.Mesh(geometry,mat);
            const shadow=new T.Mesh(geometry,shade);
            mesh.frustumCulled=shadow.frustumCulled=false;
            shadow.renderOrder=-1;
            slot={mesh,shadow};pool.push(slot);scene.add(mesh,shadow);
        }
        index++;
        const {mesh,shadow}=slot;
        mesh.name=k;
        shadow.visible=mesh.visible=true;
        mesh.geometry=shadow.geometry=geometry;
        // Banked wingtips of a wide commander must stay above the shadow plane.
        mesh.position.set(x-500,500-y,k==='Hero'?(w>120?148:64):w>300?72:0);
        mesh.scale.setScalar(w/10);
        mesh.rotation.set(pitch,roll,turn,'ZYX');
        // Slots are shared by the leader, the next wave, and the player's glider.
        const paint=mesh.material.uniforms;
        paint.flash.value.setScalar((w>300?.058:.19)*hit);
        paint.exposure.value=opacity;
        paint.phase.value=0;
        paint.signal.value.setScalar(0);
        shadow.rotation.copy(mesh.rotation);
        shadow.position.set(x-500+w*.095+9,500-y-w*.12-14,-34);
        shadow.scale.setScalar(w*.093);
        return mesh;
    }
    return {
        draw(g,display,title,quiet){
            index=0;
            sky.lerp(weather[g.stage||1],1-Math.exp(-2*Math.max(0,g.clock-last)));
            last=g.clock;
            for(const b of commanders)for(const rotor of b.rotors)rotor.visible=false;
            if(!title&&g.mode!=='clear'){
                for(const e of g.foes){
                    const {pitch,roll}=enemyPose(e,g.clock);
                    const leader=leaders[e.k];
                    const k=leader||e.k==='Supply'?e.k:(e.heavy?'Striker':e.k)+(e.stage||g.stage);
                    const mesh=ship(k,e.x,e.y,e.width,e.angle+PI,roll,pitch,e.hit/.075,1);
                    if(leader)drive(mesh,leader,e.phase||1,g.clock);
                    if(e.heavy)mesh.material.uniforms.signal.value.setHex(0xff2209)
                        .multiplyScalar(e.salvos?1+.38*Math.sin(g.clock*8):.28);
                }
            }
            const {x,y,w,turn,roll,pitch}=display;
            if(title&&quiet>0){
                for(const side of [-1,1]){
                    const wing=escort(display,g.clock,side,quiet);
                    ship('Hero',wing.x,wing.y,wing.w,wing.turn,wing.roll,wing.pitch,0,.36);
                }
            }
            const paint=title?1-.22*quiet:(g.hurt>0?.85+.29*Math.sin(g.clock*36):1);
            ship('Hero',x,y,w,turn,roll,pitch,0,paint);
            for(let i=index;i<pool.length;i++)pool[i].mesh.visible=pool[i].shadow.visible=false;
        },
        dispose(){
            shade.dispose();
            for(const b of Object.values(leaders)){
                b.hub.dispose();
                b.paint.dispose();
            }
            for(const s of pool) s.mesh.material.dispose();
            for(const shape of shapes.values())shape.dispose();
            pool.length=0; shapes.clear();
        }
    };
}

export function escort(d,t,side,quiet){
    return {x:d.x+side*(185+74*(1-quiet)+8*Math.sin(t+side)),
        y:d.y+82+9*Math.cos(.92*t+side),w:73*quiet,
        turn:d.turn*.65,roll:d.roll*.8,pitch:d.pitch};
}

export function pilot(g,title,quiet){
    const t=g.clock;
    if(title)return {x:500+Math.sin(t*.69)*10,y:446+54*quiet+Math.sin(t*1.27)*4,w:338-223*quiet,
        turn:-.28+.095*Math.sin(t*.63),roll:-.39+.24*Math.sin(t*.87),pitch:.27+.07*Math.sin(t*.54)};
    return {x:g.x,y:g.y,w:86,turn:-.115*g.bank,roll:.53*g.bank,pitch:.06+.23*g.climb};
}
