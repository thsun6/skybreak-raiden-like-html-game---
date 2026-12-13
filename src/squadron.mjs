// D-079-v3 / F-056-v3. Stage airframes. A 200-unit span is ten units in the GLB.
// Draft in screen axes (+Y forward), mirror in X, then bake one mesh for each variant.
function buildSquadrons(T,shapes,leaders){
    const {PI,sin,cos}=Math;
    const midnight=0x0b1022, iron=0x293853, steel=0x71849e, ivory=0xf6efe3;
    const gold=0xffb133, orange=0xf45116, hot=0xff3231, white=0xffedd0;
    const colors=[null,
        [0xdb3426,0x76182b,ivory,0xff5c24],
        [0xce3779,0x47197f,0xff9ecf,0x26f1eb],
        [0xe99e3c,0x36314e,ivory,0xff5821],
        [0xc3eaff,0x2353b2,0x77b6ff,0x55e6ff],
        [0xa81733,0x251935,0xffbd49,0xff2e23]
    ];
    let side=1,main,dark,trim,lamp;
    const color=new T.Color(), xyz=[], rgb=[], skin=[], triangles=[];
    function vertex(x,y,z,paint,layer,light=1){
        color.setHex(paint);
        xyz.push(-side*x/20,y/20,z/20);
        rgb.push(color.r*light,color.g*light,color.b*light);
        skin.push(layer);
        return skin.length-1;
    }
    function triangle(a,b,c){
        if(side<0)triangles.push(a,b,c);
        else triangles.push(c,b,a);
    }
    function both(f){
        for(side of [-1,1])f();
        side=1;
    }
    function hull(){
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geometry.setAttribute('skin',new T.Float32BufferAttribute(skin,1));
        geometry.setIndex(triangles.slice());
        geometry.computeVertexNormals();geometry.computeBoundingSphere();
        xyz.length=rgb.length=skin.length=triangles.length=0;
        return geometry;
    }
    // A hard edge at the painted lip, with the actual section underneath kept for banking.
    function panel(paint,z,points,h=3,layer=7,inset=.91){
        const n=points.length;
        let area=0,cx=0,cy=0;
        for(let i=0;i<n;i++){
            const [x,y]=points[i],[u,v]=points[(i+1)%n];
            cx+=x/n;cy+=y/n;area+=x*v-y*u;
        }
        const loop=area<0?points.slice().reverse():points;
        const rim=loop.map(([x,y])=>[cx+(x-cx)*(h?inset:1),cy+(y-cy)*(h?inset:1)]);
        const top=rim.map(([x,y])=>vertex(x,y,z,paint,layer));
        for(let i=1;i<n-1;i++)triangle(top[0],top[i],top[i+1]);
        if(!h)return;
        for(let i=0;i<n;i++){
            const j=(i+1)%n, a=vertex(...loop[i],z-h,paint,7,.22);
            vertex(...loop[j],z-h,paint,7,.22);
            vertex(...rim[j],z,paint,7,.81);
            vertex(...rim[i],z,paint,7,.81);
            triangle(a,a+1,a+2);triangle(a+2,a+3,a);
        }
    }
    function disc(x,y,z,r,paint,h=2,n=12,layer=7){
        const loop=[];
        for(let i=0;i<n;i++){
            const a=(i+.5)*PI*2/n;
            loop.push([x+r*cos(a),y+r*sin(a)]);
        }
        panel(paint,z,loop,h,layer);
    }
    // Elliptical sections: [longitudinal station, half-beam, rise, center height].
    function pod(x,paint,rows,layer=7,n=12){
        for(let j=0;j<rows.length;j++){
            const [y,w,h,z]=rows[j];
            for(let i=0;i<n;i++){
                const theta=2*PI*i/n;
                const a=vertex(x+w*sin(theta),y,z+h*cos(theta),paint,layer);
                if(!j)continue;
                const b=i?a-1:a+n-1;
                triangle(b-n,a-n,a);triangle(a,b,b-n);
            }
        }
    }
    function exhaust(x,y,w){
        pod(x,iron,[[y,w*.72,5,1],[y+8,w*.97,7,1],[y+25,w,8,1]]);
        panel(steel,8,[[x-w,y+6],[x+w,y+6],[x+w,y+12],[x-w,y+12]],3);
        panel(lamp,6.5,[[x-.7*w,y],[x+.7*w,y],[x+.58*w,y+5],[x-.58*w,y+5]],0,4);
    }
    function jet(length,w){
        exhaust(0,-length,w*.8);
        pod(0,main,[[-length+10,w*.63,6,2],[-length+23,w*.88,10,2],
            [-9,w,13,2],[18,w*.87,10,2],[35,10,6,1],[49,2,1,0]]);
        pod(0,iron,[[-20,4,2,14],[-6,w*.72,5,14],[10,w*.69,4,13],[29,5,2,9]]);
        pod(0,0x104260,[[-16,3,2,16],[-5,w*.55,9,16],[9,w*.52,7,15],[25,4,1,11]],2);
    }
    function nacelle(x,back,width,front,paint){
        exhaust(x,back,width*.87);
        pod(x,paint,[[back+9,width*.6,4,2],[back+25,width,9,2],
            [front-23,width,9,1],[front-10,width*.76,7,1],[front,2,2,1]]);
        for(let i=0;i<3;i++){
            const y=back+21+i*6,w=width*.65;
            panel(midnight,11.4,[[x-w,y],[x+w,y],[x+w-2,y+3.6],[x-w+2,y+3.6]],1);
        }
    }
    function fan(x,y,z,r,paint){
        disc(x,y,z,r,paint,6,16);
        disc(x,y,z+1,r*.81,midnight,1,16);
        for(let i=0;i<8;i++){
            const pos=(d,a)=>[x+r*d*cos(i*PI/4+a),y+r*d*sin(i*PI/4+a)];
            panel(steel,z+1.3,[pos(.18,0),pos(.73,.16),pos(.7,.59),pos(.2,.72)],0);
        }
        disc(x,y,z+2,r*.33,dark,1.5,8);
        disc(x,y,z+2.2,r*.19,lamp,0,8,4);
    }
    // Two radiators, an amber V and twin lenses separate the command craft from scouts.
    function armor(end=53,back=-54,nose=orange){
        pod(0,dark,[[back,10,6,3],[-36,25,12,3],[-2,29,15,3],[30,24,11,3],[end,6,4,3]]);
        both(()=>{
            nacelle(48,-50,14,40,main);
            panel(iron,9,[[36,17],[60,17],[58,38],[48,45],[38,38]],6);
            disc(48,32,9.6,9,gold,3);
            disc(48,32,9.9,6,midnight,0);
            disc(48,32,10,4,lamp,0,10,4);
            panel(gold,19,[[0,7],[32,-13],[28,4],[0,21]],4);
            panel(gold,19.2,[[0,-10],[26,-27],[27,-18],[0,-1]],3);
            panel(nose,16,[[0,21],[29,3],[15,36],[0,end-6]],4);
            panel(trim,16.3,[[8,21],[22,12],[10,32]],.5);
        });
        pod(0,midnight,[[-39,6,3,16],[-26,12,7,16],[-9,5,3,18]]);
        pod(0,0x194975,[[-37,4,3,17],[-25,10,8,18],[-11,3,4,18]],2);
    }
    // Headland flight: swept racing wing, gull wing and an armoured twin-fan ferry.
    function headland(role){
        both(()=>{
            if(role===0){
                panel(dark,2,[[6,33],[100,-44],[89,-57],[5,-30]],9);
                panel(main,5,[[6,31],[99,-44],[80,-42],[11,-19]],5);
                panel(trim,5.5,[[64,-16],[76,-26],[60,-38],[48,-35]],1);
                panel(main,5,[[7,-31],[43,-63],[44,-78],[8,-68]],7);
            }else if(role===1){
                panel(dark,2,[[10,15],[50,34],[100,10],[78,-22],[15,-36]],9);
                panel(trim,4,[[35,26],[88,11],[70,-15],[32,-21]],4);
                panel(main,6,[[57,28],[100,11],[78,-24],[62,-20]],5);
                panel(trim,6,[[6,-24],[44,-43],[41,-64],[10,-53]],6);
                nacelle(32,-62,11,45,main);
            }else{
                panel(dark,1,[[10,-40],[85,-40],[100,-6],[89,23],[10,27]],9);
                panel(main,4,[[14,-24],[95,-13],[91,16],[17,26]],5);
                panel(trim,6,[[65,-32],[82,-33],[91,15],[76,20]],4);
                panel(main,6,[[9,-39],[32,-74],[40,-71],[30,-10]],6);
                fan(74,-3,8,21,dark);
            }
        });
        if(role===2)armor();else jet(role===0?74:49,role===0?19:21);
    }
    // Dockyard aircraft have forward hooks. The outriders are twin-hulled like their leader.
    function harbor(role){
        both(()=>{
            if(role===0){
                panel(dark,2,[[0,-24],[47,-47],[100,-8],[24,26]],8);
                panel(main,5,[[10,-15],[44,-44],[95,-8],[32,9]],5);
                panel(trim,6,[[37,-29],[16,-24],[45,-41],[83,-17]],2);
                panel(dark,4,[[50,4],[99,-9],[86,55]],5);
                panel(main,7,[[58,2],[98,-7],[86,44]],4);
                panel(lamp,7.2,[[75,5],[88,1],[85,29]],0,4);
            }else if(role===1){
                panel(dark,1,[[48,-22],[98,-54],[64,17],[0,21],[0,-21]],9);
                panel(main,3,[[48,-28],[100,-56],[83,-18],[56,15]],4);
                panel(trim,4,[[49,-25],[94,-46],[77,-22],[45,-10]],2);
                panel(iron,4,[[2,-8],[46,-18],[56,14],[8,29]],5);
                panel(lamp,5,[[3,-5],[43,-12],[43,-5],[7,1]],0,4);
                nacelle(44,-64,19,66,main);
                panel(trim,9,[[58,-14],[65,-13],[59,48],[54,23]],4);
                pod(44,0x154076,[[-14,4,1,11],[6,10,7,11],[37,6,5,9],[51,3,1,6]],2);
            }else{
                panel(dark,3,[[6,-43],[72,-31],[98,8],[96,38],[14,17]],9);
                panel(main,5,[[65,-31],[100,5],[91,76],[66,49]],6);
                panel(trim,7,[[84,35],[74,-7],[97,7],[91,69]],3);
                panel(dark,9,[[67,3],[86,21],[87,53],[67,30]],4);
                panel(lamp,9.2,[[74,18],[82,24],[84,38]],0,4);
                panel(trim,6,[[5,-17],[26,-81],[46,-30],[24,21]],5);
                panel(dark,8,[[12,-23],[26,-76],[37,-23],[23,-8]],4);
                panel(lamp,8.2,[[22,-24],[26,-65],[30,-25]],0,4);
            }
        });
        if(role===0)jet(56,24);
        if(role===1){
            pod(0,dark,[[-20,10,7,4],[1,21,9,4],[27,14,6,3],[47,4,2,2]]);
            fan(0,2,16,17,trim);
        }
        if(role===2)armor(48,-47,main);
    }
    // Corona patrol: short articulated feathers, an open crescent, or a full sunburst.
    function orbit(role){
        const ring=role===1;
        both(()=>{
            if(ring){
                panel(dark,1,[[0,-17],[77,-14],[80,8],[6,16]],8);
                panel(trim,4,[[14,-9],[79,-7],[72,4],[20,6]],3);
                const pt=(t,r)=>[r*cos(t),.8*r*sin(t)];
                for(let i=-3;i<=2;i++){
                    const t=i*.41;
                    panel(dark,6,[pt(t,63),pt(t,100),pt(t+.43,100),pt(t+.43,63)],9);
                    panel(i%2?trim:main,8,[pt(t,70),pt(t+.08,100),pt(t+.44,99),pt(t+.39,72)],4);
                    panel(lamp,8.3,[pt(t,74),pt(t+.36,77),pt(t+.33,83)],0,4);
                }
                exhaust(18,-51,10);
            }else{
                const elite=role===2, count=elite?7:3;
                const arch=elite?1.29:.88;
                for(let i=0;i<count;i++){
                    const t=arch*(2*i/(count-1)-1),h=elite?.31:.55;
                    const pt=(r,a)=>[r*cos(t+a),r*.86*sin(t+a)-4];
                    const z=1+i*.68;
                    panel(dark,z,[pt(6,-h),pt(57,-h),pt(100,0),pt(61,h),pt(9,h)],7);
                    panel(trim,z+2,[pt(16,-h),pt(58,-h*.86),pt(99,0),pt(56,h*.52)],2);
                    panel(main,z+2.2,[pt(29,-h*.73),pt(72,-h*.32),pt(98,0),pt(59,.02)],1);
                }
            }
        });
        if(role===2){
            armor(60,-71,ivory);
            fan(0,-24,25,22,main);
        }else{
            jet(ring?62:49,25);
            fan(0,-5,27,ring?32:26,main);
            disc(0,-5,29.6,ring?13:10,orange,2);
            disc(0,-5,30,ring?8:6,white,0,12,4);
        }
    }
    // Ice patrol uses narrow, overlapping spars and cyan inlays in recessed blue grooves.
    function glacier(role){
        both(()=>{
            if(role===0){
                panel(dark,1,[[6,34],[100,-67],[65,-62],[6,-13]],8);
                panel(main,5,[[11,24],[99,-65],[55,-42],[11,-18]],5);
                panel(trim,6,[[14,-16],[77,-54],[16,-37]],2);
                panel(lamp,6.5,[[27,-22],[72,-53],[39,-27]],0,4);
                nacelle(25,-60,8,27,dark);
            }else if(role===1){
                panel(dark,1,[[13,-24],[75,-56],[62,21],[12,25]],8);
                for(let i=0;i<3;i++){
                    const x=100-11*i,y=-71+46*i;
                    const v=-39+i*21,z=4+i;
                    panel(main,z,[[13,v],[x,y],[x-18,y+23],[13,v+23]],6);
                    panel(dark,z+.2,[[21,v+7],[x-11,y+7],[x-25,y+16],[24,v+17]],0);
                    panel(lamp,z+.35,[[27,v+10],[x-25,y+13],[24,v+14]],0,4);
                }
                nacelle(28,-57,10,55,trim);
            }else{
                panel(dark,2,[[0,-43],[92,-72],[100,-11],[21,30]],10);
                panel(main,4,[[16,-37],[95,-86],[79,-16],[21,29]],6);
                panel(trim,6,[[48,-29],[89,-76],[70,-16],[43,0]],4);
                panel(main,8,[[64,-3],[100,-59],[87,16],[65,45]],5);
                panel(dark,9,[[67,5],[95,-45],[81,11],[67,27]],3);
                panel(lamp,9.2,[[69,10],[88,-26],[72,16]],0,4);
                panel(trim,10,[[16,-22],[37,-82],[33,-9]],6);
            }
        });
        if(role===2)armor(72,-56,0x356fd9);else jet(role===0?91:58,role===0?14:20);
    }
    // Storm squadrons have exposed red impellers and brass scythes on dark enamel.
    function tempest(role){
        both(()=>{
            if(role===0){
                panel(dark,1,[[3,-21],[60,-38],[89,3],[9,31]],10);
                panel(main,4,[[9,-3],[55,-27],[82,9],[12,31]],5);
                panel(trim,4,[[66,-16],[100,-67],[96,12],[75,39]],5);
                panel(main,6,[[72,-15],[96,-57],[92,11],[75,28]],4);
                fan(54,-5,8,31,trim);
            }else if(role===1){
                panel(dark,3,[[3,-47],[74,-34],[100,4],[75,46],[7,9]],9);
                panel(trim,5,[[6,-29],[81,-22],[100,9],[80,32],[6,4]],5);
                panel(main,8,[[16,-40],[69,-24],[97,6],[76,10],[14,-5]],4);
                panel(dark,9,[[45,-8],[89,4],[66,68],[53,33]],5);
                panel(main,11,[[63,18],[57,3],[85,7],[69,52]],4);
                panel(lamp,11.5,[[66,7],[79,10],[69,33]],0,4);
                nacelle(29,-72,14,28,main);
            }else{
                panel(dark,2,[[8,-26],[44,-57],[97,-30],[98,16],[5,18]],9);
                panel(trim,5,[[64,14],[51,-41],[99,-19],[98,15],[75,62]],8);
                panel(main,7,[[60,-24],[93,-19],[90,13],[75,51]],6);
                panel(trim,9,[[11,8],[20,-58],[54,-71],[28,-13]],6);
                panel(main,11,[[17,-9],[24,-56],[49,-65]],5);
                fan(70,-13,13,30,trim);
            }
        });
        if(role===2)armor(56,-73,main);else jet(role===0?63:72,role===0?19:23);
    }
    function striker(){
        both(()=>{
            // Hold the hazard stripe clear of the forward glass and the Corona turbine.
            panel(iron,12,[[8,-22],[43,-31],[47,18],[10,11]],12);
            pod(40,midnight,[[-43,9,4,9],[-27,18,12,9],[25,17,11,9],[48,7,5,8]]);
            panel(0xff8009,22,[[23,-33],[57,-26],[55,29],[40,41],[25,29]],8);
            for(const y of [-17,3]){
                panel(midnight,22.2,[[24,y-13],[56,y-1],[56,y+8],[24,y-4]],0);
            }
            disc(40,25,22.5,13,midnight,2,8);
            disc(40,25,23,10,hot,1,8,8);
            disc(40,25,23.5,5,white,0,8,4);
        });
    }
    for(const [i,draw] of [headland,harbor,orbit,glacier,tempest].entries()){
        [main,dark,trim,lamp]=colors[i+1];
        for(const [role,k] of ['Dart','Manta','Bulwark','Striker'].entries()){
            draw(role===3?0:role);
            if(role===3)striker();
            if(role!==2){
                disc(0,42,7.7,7,midnight,3,8);
                disc(0,42,8,4,lamp,0,8,4);
            }
            shapes.set(k+(i+1),hull());
        }
    }
    // The three lenses share the simulation's exact points (0,35,17) and (±60,22,13).
    // The second commander's center lens extends from the central bridge between its hulls.
    function port(x,y,z,stage){
        const accent=stage===4?steel:stage===2?0xb295db:gold;
        const back=x?y-(stage===1?9:16):stage===2?8:22;
        const w=x?8:9;
        panel(iron,z-4,[[x-w,back],[x+w,back],[x+w,y+2],
            [x+w*.5,y+7],[x-w*.5,y+7],[x-w,y+2]],z-4);
        panel(accent,z-3.5,[[x-w*.92,back],[x-w*.48,back+2],
            [x-w*.48,y],[x-w*.92,y+2]],1.2);
        panel(accent,z-3.5,[[x+w*.92,back],[x+w*.48,back+2],
            [x+w*.48,y],[x+w*.92,y+2]],1.2);
        disc(x,y,z-2.5,7.7,midnight,4);
        disc(x,y,z-1.2,6.6,accent,1.6);
        disc(x,y,z-.5,5.6,iron,1);
        disc(x,y,z-.2,4.3,lamp,.65,12,8);
        disc(x,y,z,2.35,white,0,12,4);
        if(x)for(let i=0;i<3;i++){
            const u=x+5+i*3.6,v=y-8-i*1.7;
            panel(midnight,z-2,[[u-2,v],[u+1,v-2],[u+4,v+9],[u+1,v+11]],z-2);
            panel(lamp,z-1.8,[[u-.8,v+.5],[u+1,v],[u+3,v+8],[u+1.5,v+9]],0,9+i);
        }
    }
    // Reuse the authored shell and normals, adding the emitter assemblies to its
    // vertex buffer once. This keeps hardware and its cast shadow on the same frame.
    function attach(body){
        const sockets=hull(),joined=new T.BufferGeometry();
        const offset=body.attributes.position.count;
        for(const name of ['position','normal','color','skin']){
            const src=body.attributes[name],addition=sockets.attributes[name],size=addition.itemSize;
            const array=new Float32Array((offset+addition.count)*size);
            if(src)for(let j=0;j<offset;j++){
                array[j*size]=src.getX(j);
                if(size===3){
                    array[j*size+1]=src.getY(j);array[j*size+2]=src.getZ(j);
                }
            }
            array.set(addition.array,offset*size);
            joined.setAttribute(name,new T.BufferAttribute(array,size));
        }
        const indices=body.index?Array.from(body.index.array):Array.from({length:offset},(_,i)=>i);
        for(const i of sockets.index.array)indices.push(i+offset);
        joined.setIndex(indices);joined.computeBoundingSphere();
        body.dispose();sockets.dispose();
        return joined;
    }
    function rotor(stage){
        const r=[0,11,10,25][stage],inner=stage===1?.29:stage===2?.67:.79;
        const n=stage===1?10:stage===2?6:12;
        for(let i=0;i<n;i++){
            const at=(u,d)=>[d*r*cos((i+u)*2*PI/n),d*r*sin((i+u)*2*PI/n)];
            const sw=stage===1?.5:.19;
            panel(stage===1?steel:stage===2?lamp:gold,.5,
                [at(0,inner),at(sw,1),at(sw+.62,.97),at(.69,inner)],.45);
            panel(lamp,.58,[at(sw,.93),at(sw,.98),at(sw+.39,.95),at(sw+.48,.84)],0,8);
        }
        if(stage===1){
            disc(0,0,1,4,dark,1);disc(0,0,1.5,2.4,white,.5);
        }
        return hull();
    }
    for(let stage=1;stage<=5;stage++){
        const k='Boss'+stage;
        [main,dark,trim,lamp]=colors[stage];
        both(()=>port(60,22,13,stage));
        port(0,35,17,stage);
        if(stage<4){
            const body=attach(shapes.get(k));
            const mounts=[null,[[-60,1.6,9.5],[60,1.6,9.5]],[[0,0,11.6]],[[0,0,18.5]]][stage];
            leaders[k]={body,mounts,hub:rotor(stage)};
        }else leaders[k].body=attach(leaders[k].body);
    }
}
