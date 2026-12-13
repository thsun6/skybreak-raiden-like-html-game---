// D-079-v3 / F-056-v3 • Five air groups. B-186: world projection, warning and damage share a ray.
const {sin,cos,atan2,hypot,PI}=Math;
export const motifs=[
    [],
    ['引航扇','剪刀翼','掠风连扫'],
    ['交叉潮','潮汐门','双螺旋'],
    ['日珥环','聚焦光束','偏转星轨'],
    ['冰棱阵','凌空裂变','冰晶交剪'],
    ['雷暴花冠','风眼回旋','三叉雷光']
];

export function enemyPose(e,clock){
    if(e.lockPose)return e.lockPose;
    clock=e.poseTime??clock;
    return e.phase?{pitch:.145+.092*sin(clock*1.73),roll:e.angle*2.1+.11*sin(clock*1.25)}
        :{pitch:.066,roll:e.angle*.49};
}

// Project the actual Three.js local coordinates (-x,y,z), Euler ZYX, through the orthographic camera.
export function mount(e,clock,side=0){
    const {pitch,roll}=enemyPose(e,clock);
    const x=side*(e.phase?.30:.24);
    const y=e.phase?(side?.11:.175):e.elite?.16:.21;
    const z=e.phase?(side?.065:.085):e.elite?.05:.04;
    const u=x*cos(roll)-(y*sin(pitch)+z*cos(pitch))*sin(roll),v=y*cos(pitch)-z*sin(pitch);
    return {x:e.x+e.width*(u*cos(e.angle)+v*sin(e.angle)),y:e.y+e.width*(v*cos(e.angle)-u*sin(e.angle))};
}

export function beamDistance(ray,x,y){
    const dx=x-ray.x,dy=y-ray.y,along=dx*ray.ux+dy*ray.uy;
    if(along<0||along>ray.length)return Infinity;
    return Math.abs(dx*ray.uy-dy*ray.ux);
}

function lock(g,b,side,target,width,delay){
    b.lockPose=enemyPose(b,g.clock);
    const {x,y}=mount(b,g.clock,side);
    const a=atan2(target-x,Math.max(145,g.y-y)),ux=sin(a),uy=cos(a);
    const length=Math.min((1000+width-y)/uy,ux>0?(1060-x)/ux:ux<0?-x/ux:Infinity);
    g.beams.push({x,y,ux,uy,length,width,delay,t:0,side,damage:24});
}

// Angles are measured from screen down. Curvature is a signed angular velocity in radians/s.
function spray(g,o,n,step,speed,a,damage,r=8,curve=0,accel=0){
    for(let i=0;i<n;i++){
        const angle=a+step*(i-(n-1)/2);
        g.hostile(o.x,o.y,speed*sin(angle),speed*cos(angle),r,damage,curve,accel);
    }
}
const aim=(g,o)=>atan2(g.x-o.x,g.y-o.y);

export function drift(e){
    const t=e.t,s=e.stage,side=Math.sign(e.dx),a=e.dx;
    if(e.k==='Supply')return 0;
    if(e.k==='Manta')return a*[0,1,.79+.4*cos(t*2.6),.68+.58*sin(t*3.8),1.15-.58*sin(t*2),.73+.68*cos(t*4.7)][s];
    if(e.elite)return a*[0,cos(1.3*t),sin(2*t),cos(2.2*t),cos(t*.93),1.25*sin(2.8*t)][s];
    return [0,a*cos(t*1.45),a*cos(t*2.7)+side*31,a*sin(t*3.5),a*(t<1.4?1:-.55),a*1.45*sin(t*4.4)][s];
}

export function waveFire(g,e){
    const sign=Math.sign(e.dx)||1, dart=e.k==='Dart',s=e.stage;
    const o=mount(e,g.clock);
    if(e.heavy){
        // Direction was advertised before launch. A close approach cancels the round.
        if(hypot(g.x-o.x,g.y-o.y)>228)spray(g,o,1,0,225,e.lockAngle,80,15);
        return;
    }
    if(e.elite){
        for(const d of [-1,1]){
            const m=mount(e,g.clock,d),a=aim(g,m);
            switch(s){
                case 1: spray(g,m,3,.29,229,a+d*.18,14);break;
                case 2: spray(g,m,3,.17,275,-d*.36,15,8,d*.12);break;
                case 3: spray(g,m,6,.42,207,d*.22,12,8,-d*.38);break;
                case 4: spray(g,m,4,.22,151,a+d*.27,17,9,0,121);break;
                case 5: spray(g,m,5,.25,300,d*.28,15,8,-d*.49);
                    spray(g,m,1,0,347,a,20,10);break;
            }
        }
    }else{
        const a=aim(g,o);
        switch(s){
            case 1:
                if(dart)spray(g,o,1,0,228,a,8,7);
                else spray(g,o,2,.26,216,a,12);
                break;
            case 2:
                if(dart)spray(g,o,2,.09,271,sign*.22,9,7);
                else spray(g,o,3,.31,250,a-.19*sign,14,8,sign*.19);
                break;
            case 3:
                if(dart)spray(g,o,2,.27,223,a+sign*.29,10,7,-sign*.39);
                else spray(g,o,5,.46,204,e.salvos%2?.12:-.12,13,8,sign*.32);
                break;
            case 4:
                if(dart)spray(g,o,1,0,184,a,15,9,0,151);
                else for(const d of [-1,1])spray(g,o,2,.18,170,a+d*.42,11,7,0,106);
                break;
            case 5:
                if(dart){
                    spray(g,o,1,0,335,a,13);
                    spray(g,o,1,0,214,a+.18*sign,9,7);
                }else for(const d of [-1,1])spray(g,o,2,.23,277,a+d*.35,15,8,-d*.46);
                break;
        }
    }
}

// Each score starts on its signature attack. A beat can be a short burst or a deliberate rest.
export function pattern(g,b){
    const j=b.beat++,s=g.stage,p=b.phase,d=j%2?1:-1;
    const mid=mount(b,g.clock),wing=k=>mount(b,g.clock,k);
    const pair=fn=>{for(const k of [-1,1])fn(wing(k),k);};
    const fan=(o,n,v,delta=.2,bias=0)=>spray(g,o,n,delta,v,aim(g,o)+bias,12);
    const curtain=(o,n,v,angle,spread,curve=0)=>spray(g,o,n,spread,v,angle,11,8,curve);
    const pin=(side,x,width=73,delay=1.21)=>lock(g,b,side,x,width,delay);
    const side=()=>wing(d);
    let gap;
    switch(10*s+p){
        case 11: // Bait one wing, then slip between the wide central spokes.
            if(j%3===2)curtain(mid,11,245,0,.19);
            else fan(side(),5,265,.22);
            gap=1.42;break;
        case 12:
            pair((o,k)=>curtain(o,4,282,-k*(.36+.16*d),.19));
            gap=1.12;break;
        case 13: {
            const n=j%8;
            curtain(mid,3,314,(n-3.5)*.21*(Math.floor(j/8)%2?-1:1),.32);
            if(n===7)pair(o=>fan(o,3,240,.31));
            gap=n===7?1.42:.25;break;
        }
        case 21:
            pair((o,k)=>spray(g,o,4,.18,274,-k*(.48+d*.15),12,8,k*.19));
            if(j%3===2)fan(mid,3,337);
            gap=1.12;break;
        case 22:
            g.wall(b,d>0?35:185,128,273);
            if(j%2)fan(side(),3,320,.29);
            gap=1.46;break;
        case 23:
            pair((o,k)=>curtain(o,4,267,k*sin(j*.78)*.63,.33,-k*.46));
            gap=j%5===4?1.57:.48;break;
        case 31:
            spray(g,mid,24,PI/12,246,j*.137,11,8,.16*d);
            if(j%2)fan(wing(d),5,318,.19);
            gap=1.08;break;
        case 32:
            if(!(j%3)){pin(0,g.x,88,1.29);gap=1.92;}
            else {pair((o,k)=>fan(o,3,303,.21,k*d*.2));gap=1.04;}
            break;
        case 33:
            // Successive spokes drift in opposite directions in the two halves of the orbit.
            spray(g,mid,9,2*PI/9,282,j*.19,12,8,.31*d);
            if(j%7===5)fan(mid,5,361,.25);
            gap=j%7===6?1.4:.34;break;
        case 41: {
            const n=j%4;
            pair((o,k)=>spray(g,o,4,.25,145,k*(.62-.31*n),15,9,0,155));
            gap=n===3?1.55:.65;break;
        }
        case 42:
            // Large ice seeds visibly split into paired fans once, well above the flight line.
            pair((o,k)=>{
                const a=k*(.27+.17*d);
                const seed=g.hostile(o.x,o.y,184*sin(a),184*cos(a),13,18);
                seed.split=.69;
            });
            if(j%2)g.wall(b,48+((j>>1)%2)*150,146,259);
            gap=1.51;break;
        case 43:
            if(!(j%3)){
                const dx=Math.floor(j/3)%2?117:65;
                pair((o,k)=>pin(k,g.x-k*dx,62,1.31));gap=1.98;
            }else {curtain(mid,11,323,.09*d,.18);gap=.97;}
            break;
        case 51:
            for(let i=-9;i<=9;i++){
                const a=i*.137+sin(j)*.09;
                const v=272+78*cos(6*a+j*.92);
                spray(g,mid,1,0,v,a,12,i%3?7:10);
            }
            if(j%2)fan(side(),4,392,.24);
            gap=1.08;break;
        case 52:
            if(j%6===0){g.wall(b,Math.floor(j/6)%2?210:60,131,306);gap=1.12;}
            else {
                pair((o,k)=>curtain(o,5,305,k*(.5-.17*(j%6)),.28,-k*.59));
                gap=j%6===5?1.27:.46;
            }
            break;
        case 53:
            switch(j%5){
                case 0:{
                    const x=Math.min(740,Math.max(260,g.x));
                    pin(0,g.x,78,1.28);
                    pair((o,k)=>pin(k,x+k*252,66,1.28));gap=1.97;break;
                }
                case 1: fan(mid,9,391,.16);gap=.73;break;
                case 2: pair((o,k)=>curtain(o,6,320,-k*.24,.26,k*.28));gap=.95;break;
                case 3: g.wall(b,d===1?58:208,123,333);gap=1.25;break;
                case 4: curtain(mid,13,355,.07*d,.157);curtain(mid,12,241,.07*d,.157);gap=1.92;break;
            }
            break;
    }
    b.next=g.time+gap;
}

export function advanceRound(g,p,dt){
    if(p.split>0&&(p.split-=dt)<=0){
        if(hypot(p.x-g.x,p.y-g.y)>132)spray(g,p,6,.32,310,.1*Math.sign(p.vx),12,8);
        g.burst(p.x,p.y,'#ffb47b',5,.52);
        return false;
    }
    if(p.curve||p.accel){
        const a=p.curve*dt,co=cos(a),si=sin(a);
        const boost=p.accel?1+p.accel*dt/hypot(p.vx,p.vy):1;
        const vx=(p.vx*co+p.vy*si)*boost;
        p.vy=(p.vy*co-p.vx*si)*boost;p.vx=vx;
        if(p.accel&&hypot(p.vx,p.vy)>440)p.accel=0;
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    return (p.age+=dt)<6&&p.x>-65&&p.x<1065&&p.y>-70&&p.y<980;
}
