// D-079-v3 / F-056-v3 • Flight effects share the simulation clock, mount coordinates and HUD cache.
// Paint small optical sprites once, then scale them in the same coordinates as the aircraft.
function fxStamp(id,paint){
    const key='fx:'+id;
    if(!lamps.has(key)){
        const sprite=document.createElement('canvas');
        sprite.width=sprite.height=192;
        const c=sprite.getContext('2d');
        c.setTransform(2,0,0,2,96,96);paint(c);
        lamps.set(key,sprite);
    }
    return lamps.get(key);
}
function fxRamp(c,x,y,u,v,colors){
    const grad=c.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
    return grad;
}
function fxShell(c,pts,col){
    trace(c,pts,col,0,true);
}
function fxMissileShape(c,k){
    const col=loot[k][1],heavy=k==='X',dart=k==='F',w=heavy?5.2:dart?2.8:3.7;
    const metal=fxRamp(c,-w,0,w,0,['#3d5b6b','#badbea','#ffffff','#86a4bc','#13273c']);
    for(const d of [-1,1]){
        c.save();c.scale(d,1);
        const span=dart?10:heavy?8.5:7.5;
        fxShell(c,[1,-5,span,6,span,10,2,8,1,13],ink);
        fxShell(c,[2,-2,span-.8,6,span-.8,8,2,5],col);
        fxShell(c,[2,6,span*.71,11,span*.71,14,2,12],metal);
        c.restore();
    }
    const point=dart?17:14;
    c.beginPath();c.moveTo(0,-point);
    c.quadraticCurveTo(w,-10,w,-5);c.lineTo(w,8);c.lineTo(w*.7,12);
    c.lineTo(-w*.7,12);c.lineTo(-w,8);c.lineTo(-w,-5);
    c.quadraticCurveTo(-w,-10,0,-point);c.closePath();
    c.lineWidth=2.1;c.strokeStyle=ink;c.stroke();c.fillStyle=metal;c.fill();
    c.save();c.clip();
    c.fillStyle=col;c.fillRect(-w,-18,2*w,11);
    c.fillStyle='#022234';c.fillRect(-w,-7,2*w,2);c.fillRect(-w,3,2*w,5);
    c.fillStyle=col;c.fillRect(-w,4,2*w,2);
    c.restore();
    line(c,-w*.37,-10,-w*.37,2,'#ffffffc9',1);
    glow(c,0,13,8,12,col);
    line(c,-w*.73,12,w*.73,12,cream,2.4);
}
function fxMissile(c,p){
    const trail=p.trail,col=loot[p.kind][1],swarm=p.kind==='F';
    c.save();c.lineCap='round';
    // Separate tapered ribbon and hot filament, both following the actual flight path.
    const n=trail.length;
    for(let i=0;i<n;i++){
        const a=trail[i],b=trail[i+1]||p,q=(i+1)/n;
        c.globalAlpha=.33*q*q;
        line(c,a.x,a.y,b.x,b.y,col,(swarm?5.5:8.5)*q);
        c.globalAlpha=.86*q*q;
        line(c,a.x,a.y,b.x,b.y,q>.74?'#e5fcff':col,2.8*q);
    }
    c.globalAlpha=1;c.translate(p.x,p.y);c.rotate(Math.atan2(p.vx,-p.vy));
    const scale=(swarm?.71:p.kind==='X'?1.08:.91)+.035*(p.level-1);
    c.scale(scale,scale);
    const len=26+3*sin(p.t*62);
    glow(c,0,18,9,21,col);
    fxShell(c,[-2,12,0,12+len,2,12],fxRamp(c,0,12,0,12+len,['#ffffff',col+'de',col+'00']));
    c.drawImage(fxStamp(p.kind,ctx=>fxMissileShape(ctx,p.kind)),-48,-48,96,96);
    c.restore();
}

// A short, asymmetric spray of incandescent chips. The angle points into the hit.
function fxSparks(c,angle,progress,span,count,col,seed,radial=false){
    const drag=1-(1-progress)**2;
    for(let i=0;i<count;i++){
        const h=.5+.5*sin(seed+i*91.7),q=.5+.5*sin(seed*3+i*13.31);
        const a=radial?seed+i*2.39996:angle+PI+(i%2?1:-1)*(.22+h*1.63);
        const length=span*(.28+.72*q),r=length*drag,w=(.55+.78*h)*(1-.52*progress);
        const dx=cos(a),dy=sin(a),x=dx*r,y=dy*r+8*progress*progress;
        const back=2+length*(1-progress)*.37;
        fxShell(c,[x+dx*w,y+dy*w,x-dy*w,y+dx*w,x-dx*back,y-dy*back,x+dy*w,y-dx*w],
            i%3?col:'#fff9db');
    }
}
function fxFront(c,p,r,col,seed){
    c.save();c.globalAlpha*=(1-p)**.6;c.rotate(seed+p*.2);
    for(let i=0;i<9;i++){
        const a=i*.69813,rad=r*(1-(i%3)*.013);
        circle(c,0,0,rad,col+'55',2+(1-p)*6,a,a+.59);
        circle(c,0,0,rad,'#fff8d6d9',.8+1.4*(1-p),a+.12,a+.48);
        if(i%2)circle(c,0,0,rad*.86,col+'bc',1.2,a-.21,a+.12);
    }
    c.restore();
}
// D-079-v3. Bake a small luminous gas volume with a broken, cooler rim.
// Rotation and staggered ignition keep the lobes from advancing in unison.
function fxPlume(c,x,y,r,angle){
    const cell=fxStamp('plume',ctx=>{
        const noise=new Float32Array(64*64);
        for(let i=0;i<noise.length;i++)noise[i]=.5+.5*sin(i*19.149+137*sin(i*17.31));
        const tex=(x,y)=>{
            const ix=Math.floor(x),iy=Math.floor(y);
            const v=(i,j)=>noise[(i&63)+64*(j&63)];
            const a=x-ix,b=y-iy;
            return ((1-a)*v(ix,iy)+a*v(ix+1,iy))*(1-b)+
                   ((1-a)*v(ix,iy+1)+a*v(ix+1,iy+1))*b;
        };
        const frame=ctx.createImageData(192,192);
        for(let j=0;j<192;j++)for(let i=0;i<192;i++){
            const u=i/96-1,v=j/96-1,d=hypot(u,v);
            const x=4*u+1.2*tex(u*6,v*6),y=4*v+tex(u*6+9,v*6);
            const density=.49*tex(x,y)+.28*tex(2*x,2*y)+.16*tex(x*5,y*5)+.07*tex(x*11,y*11);
            const heat=clamp(.75-d+density*.88,0,1),k=4*(j*192+i);
            frame.data[k]=55+440*heat;
            frame.data[k+1]=29+340*heat**2;
            frame.data[k+2]=31+197*heat**4;
            frame.data[k+3]=255*clamp(4*(heat-.27),0,1)*clamp(4*(1-d),0,1);
        }
        ctx.putImageData(frame,0,0);
    });
    c.save();c.translate(x,y);c.rotate(angle);c.drawImage(cell,-r,-r,2*r,2*r);c.restore();
}
function fxImpact(c,f){
    const p=clamp(1-f.life/f.maxLife,0,1),q=1-p,aux='MFX'.includes(f.kind);
    const lens=aux?43:f.kind==='B'?33:22,seed=.17*f.x+.31*f.y;
    const col=f.guard?'#78baff':f.tint;
    c.save();c.translate(f.x,f.y);c.rotate(f.angle);
    c.globalAlpha=q;
    if(f.guard){
        c.scale(.53,1);
        circle(c,0,0,9+p*28,'#76dbff',2.1,1.6,4.68);
        circle(c,0,0,6+p*24,'#caf5ff',1.1,1.85,4.45);
        glow(c,0,0,12,23,col);
    }else{
        const r=(.2+.85*q)*lens;
        glow(c,0,0,1.35*r,1.75*r,col);
        fxPlume(c,-2,0,lens*(aux?.87:.56)*(.5+.63*sin(p*PI)),seed+.4*p);
        glow(c,0,0,r*.4,r*.52,'#ffde97');
        fxSparks(c,0,p,lens*1.84,aux?14:8,'#ffbc62',seed);
        if(aux){
            fxFront(c,p,(f.radius||lens*1.37)*(1-q**2)+1,col,seed);
            fxSparks(c,0,p,lens*1.45,12,col,seed+1,true);
        }
    }
    if(p<.62){
        c.globalAlpha=1-p/.62;
        glow(c,0,0,3,lens*1.69,col);
        fxShell(c,[0,-lens*q,-2,-2,-lens*q*.59,0,-2,2,0,lens*q,2,2,5,0,2,-2],'#fffce8');
    }
    c.restore();
}
// The blast expands into a chain of smaller flashes, each with a separate start time.
function fxBlast(c,f,p,large){
    const r=large?168:Math.min(67,22+f.ring*12);
    c.save();c.translate(f.x,f.y);
    c.globalAlpha=(1-p)**.6;
    const seed=.33*f.x-.12*f.y;
    fxFront(c,p,1+r*1.25*(1-(1-p)**3),'#ff9d46',seed);
    for(let i=0;i<(large?12:5);i++){
        const u=(p-.036*i)/(1-.036*i);
        if(u<0)break;
        const a=seed+2.39996*i,d=r*(.16+.66*u)*(i?1:.08)*(1+.26*sin(i*52));
        const x=d*cos(a),y=d*sin(a)*.74,size=r*(.13+.47*sin(PI*u))*(i?.72:1);
        c.globalAlpha=.84*(1-u);
        glow(c,x,y,size*1.47,size*1.28,'#f85314');
        fxPlume(c,x,y,size*1.18,seed+i*2.4+u*.55);
        glow(c,x,y,size*.61,size*.49,'#fff5c7');
    }
    c.globalAlpha=1-p;
    fxSparks(c,0,p,r*1.49,large?38:12,'#ffd79a',seed,true);
    if(p<.48){
        c.globalAlpha=1-p/.48;
        glow(c,0,0,r*2,6,'#ffbe50');
        glow(c,0,0,r*.56,r*.56,'#fff4cd');
    }
    c.restore();
}
// Each stage has its own light spectrum and outline. Hostile centres stay warm and bright.
const fxPalette=[null,['#ff3b26','#ffb85a'],['#fd295f','#ff999b'],['#ff6a0d','#ffdd70'],
    ['#de287a','#ffc0e8'],['#af34fd','#ff789f']];
function fxArc(c,x,y,u,v,t,amount,color){
    const dx=u-x,dy=v-y,f=amount/Math.max(1,hypot(dx,dy));
    const seed=17.77*Math.floor(t*2.5)+.86*x+.3*y;
    c.beginPath();c.moveTo(x,y);
    for(let i=1;i<13;i++){
        const q=(i+.32*sin(i*67+seed))/13;
        const j=f*sin(PI*q)*(.63*sin(q*8+seed)+.53*sin(i*107+seed*2.7)+.33*sin(i*18.14+seed));
        const a=x+dx*q-dy*j,b=y+dy*q+dx*j;
        c.lineTo(a,b);
        if(i===4||i===9){
            const h=f*(i===4?1:-1);
            c.lineTo(a+dx*.048-dy*h*.57,b+dy*.048+dx*h*.57);
            c.lineTo(a+dx*.15-dy*h*.79,b+dy*.15+dx*h*.79);
            c.moveTo(a,b);
        }
    }
    c.lineTo(u,v);
    c.lineWidth=4;c.strokeStyle=color+'75';c.stroke();
    c.lineWidth=1.25;c.strokeStyle='#ffe5ff';c.stroke();
}
function fxCharge(c,stage,x,y,time,power,r){
    const [col,accent]=fxPalette[stage];
    c.save();c.translate(x,y);
    c.globalAlpha=Math.min(1,power*1.8);
    glow(c,0,0,r*1.66,r*1.66,col);
    glow(c,0,0,r*2.15,3,accent);
    const count=stage===4?6:stage===3?12:stage===5?5:stage===2?3:7;
    for(let i=0;i<count;i++){
        const a=i*2*PI/count+time*(stage===1?.5:1.65),q=(time*1.54+i*.31)%1;
        const outer=r*(.87+.46*(1-q)),inward=.46*r;
        c.save();c.rotate(a);
        if(stage===1){
            fxShell(c,[inward,1,outer,-4,outer*.77,0,outer*.9,4],accent+'c0');
        }else if(stage===2){
            c.beginPath();c.moveTo(inward,0);
            c.bezierCurveTo(r*.85,-r*.84,r*1.36,r*.39,0,r*1.15);
            c.strokeStyle=accent;c.lineWidth=2.1;c.stroke();
        }else if(stage===3){
            circle(c,0,0,r*.87,accent,1.7,-.22,.19);
            line(c,inward,0,outer,0,'#fff4ae',i%2?1:2.6);
        }else if(stage===4){
            fxShell(c,[inward,0,r*.92,-4,outer,0,r*.9,4],accent+'a0');
            line(c,inward,0,outer,0,cream,1.1);
        }else fxArc(c,2,0,outer,4,time*7+i,6,accent);
        c.restore();
    }
    glow(c,0,0,r*.77,r*.77,accent);
    glow(c,0,0,r*.53,r*.53,'#ffffff');
    fxShell(c,[0,-r*.52,r*.095,-r*.12,r*1.12,0,r*.095,r*.12,0,r*.52,
        -r*.095,r*.12,-r*1.12,0,-r*.095,-r*.12],'#fff9ec');
    c.restore();
}
function fxBoss(c,g){
    const b=g.boss;
    if(!b||g.beams.length||b.y<80)return;
    const charge=clamp(1-(b.next-g.time)/.44,0,1);
    if(!charge)return;
    // A central charge feeds the airframe. Volley flashes below use the exact firing ports.
    const o=mount(b,g.clock);
    fxCharge(c,g.stage,o.x,o.y,g.clock,charge,7+charge*12+b.phase*2);
}
function fxBursts(c,g){
    c.save();c.lineCap='round';
    for(const f of g.fx){
        if(f.impact){fxImpact(c,f);continue;}
        if(f.ring){
            const p=clamp(1-f.life/f.maxLife,0,1);
            if(f.event==='kill'){fxBlast(c,f,p,f.ring>4);continue;}
            if(f.event==='volley'){
                fxCharge(c,g.stage,f.x,f.y,g.clock,1-p,13+13*(1-p));continue;
            }
            const r=2+(f.event==='phase'?195:40.8*f.ring)*(1-(1-p)**2);
            c.save();c.translate(f.x,f.y);
            c.globalAlpha=1-p;
            glow(c,0,0,r*.84,r*.8,f.tint);
            glow(c,0,0,r*1.46,4,f.tint);
            fxFront(c,p,r,f.tint,f.x*.1);
            if(f.event==='phase')fxSparks(c,0,p,190,24,'#ffc262',.1*f.y,true);
            c.restore();
        }else{
            c.globalAlpha=Math.min(1,4*f.life);
            line(c,f.x,f.y,f.x+f.vx*.067,f.y+f.vy*.067,f.tint,1.6);
            glow(c,f.x,f.y,5,5,f.tint);c.globalAlpha=1;
        }
    }
    c.restore();
}
function fxRoundStamp(c,stage,strong){
    const [col,accent]=fxPalette[stage],tone=strong?'#ff2771':'#ff4717';
    const tail=fxRamp(c,0,-38,0,0,[col+'00',col+'96',accent]);
    if(stage===1){
        fxShell(c,[-8,0,-3,-18,0,-38,3,-18,8,0],tail);
        line(c,0,-3,0,-32,tail,2.5);
    }else if(stage===2){
        for(const s of [-1,1]){
            c.beginPath();c.moveTo(s*4,-2);
            c.quadraticCurveTo(s*15,-16,s*5,-34);
            c.quadraticCurveTo(s*8,-17,0,-8);
            c.fillStyle=tail;c.fill();
        }
    }else if(stage===3){
        circle(c,0,0,13,accent+'ad',1.25);
        fxShell(c,[0,-39,-5,-6,0,-14,5,-6],tail);
        line(c,-16,0,16,0,'#ffe887bb',1.3);
    }else if(stage===4){
        fxShell(c,[-9,0,-8,-13,0,-38,8,-13,9,0],tail);
        fxShell(c,[0,-33,-4,-5,5,-15],accent+'aa');
        line(c,0,-31,0,-7,cream,1.4);
    }else{
        fxArc(c,0,-6,-4,-31,3.1,6,col);
        fxShell(c,[-7,-1,5,-28,6,-3],tail);
    }
    glow(c,0,0,28,30,col);
    circle(c,0,0,11.1,'#3a0918');
    const core=c.createRadialGradient(-2,1,0,0,0,10);
    for(const [k,color] of [[0,'#ffffff'],[.31,'#fffee6'],[.56,strong?'#ffd2ec':'#ffd476'],
        [.84,tone],[1,'#ab0c21']])core.addColorStop(k,color);
    circle(c,0,0,10,core);
    circle(c,0,0,9.25,accent,1.15,.13,2.78);
}
function fxRound(c,g,p){
    const {x,y,r,vx,vy,damage,split}=p,stage=damage===80?1:g.stage;
    // Collision diameter is the coloured disc. Streaks taper behind the direction of travel.
    const sprite=fxStamp('shot'+stage+(damage>=14?'H':'N'),ctx=>fxRoundStamp(ctx,stage,damage>=14));
    c.save();c.translate(x,y);c.rotate(Math.atan2(-vx,vy));
    c.drawImage(sprite,-4.8*r,-4.8*r,9.6*r,9.6*r);
    c.restore();
    if(damage===80){
        circle(c,x,y,12,'#860522');
        fxShell(c,[x,y-11,x+8,y,x,y+11,x-8,y],'#fff7ab');
        for(let i=0;i<4;i++){
            const a=i*PI/2+g.clock*2;
            circle(c,x,y,19,'#fff0a6',2.6,a,a+1);
        }
    }else if(split){
        circle(c,x,y,17,'#ffacc8',2,-PI/2,2*PI*split/.69-PI/2);
        for(const d of [-1,1])line(c,x+d*11,y,x+d*19,y,'#fff1f9',1.7);
    }
}
// B-186. +Y follows beamDistance exactly, including both ends. Interior detail stays inside ±w.
function fxFilaments(c,stage,w,length,t,accent){
    const offset=(t*834)%117;
    if(stage===5){
        for(const d of [-1,1]){
            for(let j=0;j<length;j+=126){
                const side=h=>d*w*(.48+.21*sin(h*.058-t*26));
                const end=Math.min(length,j+126);
                fxArc(c,side(j),j,side(end),end,t*8+j+d,w*.24,accent);
            }
        }
    }else if(stage===4){
        for(let y=offset-117;y<length;y+=117){
            for(const d of [-1,1]){
                fxShell(c,[0,y,d*w*.7,y+57,0,y+117,d*w*.35,y+61],accent+'80');
                line(c,d*w*.7,y+57,0,y+93,'#fff7f9',1.4);
            }
        }
    }else{
        for(let i=0;i<5;i++){
            c.beginPath();
            for(let y=0;y<length+12;y+=11){
                const angle=y*.034-t*25+i*1.257;
                c.lineTo(w*(.5+.23*sin(y*.023+t*23))*cos(angle),y);
            }
            c.lineWidth=1.8;c.strokeStyle='#fff6adda';c.stroke();
        }
    }
    for(let i=0;i<34;i++){
        const y=(i*123.8+t*(746+i*8))%length,x=w*.86*sin(38*i);
        line(c,x,y,x,y+8+(i%6)*5,'#fff8f9af',i%2?1:2.2);
    }
}
function fxLaser(c,b,stage){
    const {x,y,ux,uy,width,length,t,delay}=b,fire=t>=delay;
    const w=width*.5,progress=Math.min(1,t/delay);
    const [tone,accent]=stage===4?['#4777ff','#92eaff']:fxPalette[stage];
    const edge=fire?'#ffedbb':'#ff8269';
    c.save();c.transform(uy,-ux,ux,uy,x,y);c.lineCap='butt';
    if(fire){
        c.fillStyle=fxRamp(c,-w*1.76,0,w*1.76,0,[tone+'00',tone+'4c',tone+'6a',tone+'4c',tone+'00']);
        c.fillRect(-w*1.76,0,w*3.52,length);
    }
    c.save();c.beginPath();c.rect(-w,0,width,length);c.clip();
    if(fire){
        c.fillStyle=fxRamp(c,-w,0,w,0,[tone+'74',tone+'ed',accent+'9d',accent,'#fffddd',accent,accent+'9d',tone+'ed',tone+'74']);
        c.fillRect(-w,0,width,length);
        for(let j=0;j<5;j++){
            const z=(t*1340+j*197)%length;
            glow(c,0,z,w*(.8+.2*sin(38*t+j)),86,accent);
        }
        fxFilaments(c,stage,w,length,t,accent);
        line(c,0,0,0,length,'#fffbf6',w*(.25+.065*sin(46*t)));
        for(const d of [-1,1])line(c,d*w*.91,0,d*w*.91,length,accent+'c0',1.5);
    }else{
        c.fillStyle=fxRamp(c,-w,0,w,0,['#ff462659','#ff352623','#ff926333','#ff352623','#ff462659']);
        c.fillRect(-w,0,width,length);
        c.globalAlpha=.25+.53*progress;
        for(let y=(t*157)%93;y<length;y+=93){
            for(const d of [-1,1]){
                fxShell(c,[d*w,y,d*w*.55,y-16,d*w*.55,y-10,d*w,y+9],'#ffd4bf');
            }
        }
        c.setLineDash([8,11]);c.lineDashOffset=-65*t;
        line(c,0,0,0,length,'#ffb475',1.7);
    }
    c.restore();
    if(!fire){c.setLineDash([13,8]);c.lineDashOffset=-83*t;}
    for(const d of [-1,1])line(c,d*w,0,d*w,length,edge,fire?2:2.6);
    c.restore();
    fxCharge(c,stage,x,y,t,.52+.48*progress,fire?38:14+progress*14);
    if(!fire){
        const at=Math.min(length*.61,264),u=x+ux*at,v=y+uy*at;
        circle(c,u,v,17,'#511726');label(c,'!',u,v,27,'#ffdc8a');
        circle(c,u,v,18,edge,2.6,-PI/2,2*PI*progress-PI/2);
    }
}

