// D-079-v3 / F-056-v3 • Cloud Run. Fixed simulation in the same square as the orthographic camera.
import {enemyPose,mount,drift,waveFire,pattern,advanceRound,motifs,beamDistance} from './tactics.mjs';
export {beamDistance,enemyPose,mount,motifs};
export const DT=1/120, SPEED=790, LINE=862, CORE=8, LIMIT=956;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
export const names=['','青岬群岛','赤霞船坞','极夜环礁','霜潮海峡','风暴之心'];
export const bosses=['','赤隼','双生鳐','日冕之眼','霜翼','天穹裁决'];
export const lastStage=names.length-1;
export const loot={
    S:['散射','#ff936c','扇形扫射'], L:['贯穿','#49dfff','穿透纵队'], T:['追踪','#cc99ff','自动转向'],
    W:['波动','#61ffda','双线交织'], B:['爆裂','#ffe071','范围伤害'], R:['连射','#93bcff','快速齐射'],
    M:['追猎','#64f7fc','单体追击'], F:['蜂群','#a6ff80','分散寻敌'], X:['震爆','#ffc563','范围爆破'],
    P:['火力','#ffbc43','提升一级'], '+':['维修','#58f19c','修复 25'], H:['护盾','#78ebff','抵挡一次'],
    A:['急速','#ffaa88','加速 10 秒'], D:['双倍','#faadff','得分 15 秒']
};
export const sizes={Hero:86,Dart:53,Manta:79,Bulwark:106,Supply:89,Boss1:315,Boss2:350,Boss3:395,Boss4:360,Boss5:410};
const {abs,sin,cos,hypot,PI}=Math;
const keep=(arr,ok)=>{let n=0;for(const v of arr) if(ok(v)) arr[n++]=v;arr.length=n;};

// D-079-v3. Keep each stage's recognizable formations, interleave their escorts,
// then send one last pair of flights before the warning. Times are simulation seconds.
function route(stage,random){
    const queue=[],end=58+6*stage;
    const course=['','VFGXZVFL','FXLZGXVZ','XLZFVGKX','GZKFLXGZV','KXGLZVFZLGX'][stage];
    const spacing=2.16-.045*stage;
    function group(k,t,dir){
        const add=(delay,type,x,dx,extra={})=>queue.push({
            t:t+delay,k:type,x:dir>0?x:1000-x,dx:dir*dx,...extra
        });
        const dart=(i,x,d=48)=>add(.17*i,'Dart',x,d);
        const wing=(i,x,d=126)=>add(.29*i,'Manta',x,d);
        const elite=(i,x,d)=>add(.31*i,'Bulwark',x,d);
        switch(k){
            case 'V':
                for(let i=-3;i<=3;i++)dart(abs(i),500+i*116,37);
                break;
            case 'F':
                for(let i=0;i<6;i++)dart(i,104+i*138,90);
                wing(3.6,872,-105);
                break;
            case 'G':
                for(let i=0;i<4;i++)wing(i,108);
                dart(3,737,-48);dart(4,865,-48);
                break;
            case 'X':
                for(let i=0;i<3;i++){wing(i,94);wing(i+.65,906,-126);}
                break;
            case 'L':
                elite(0,252,58);elite(1,748,-58);
                for(let i=0;i<4;i++)dart(i+3,368+i*88,36);
                break;
            case 'Z':
                elite(0,398,94);
                for(let i=0;i<4;i++)dart(i+1,863-i*96,-114);
                wing(3.4,108,104);
                break;
            case 'K':
                elite(0,220,62);elite(1,780,-62);
                wing(2,350,62);wing(2,650,-62);
                dart(6,123);dart(6,877,-48);
                break;
        }
    }
    for(let i=0,t=.12;t<end-4.32;i++,t+=spacing){
        const dir=(stage+i)%2?1:-1;
        group(course[i%course.length],t,dir);
        if(i%8===6||(stage>=3&&i%8===3))
            queue.push({t:t+1.27,k:'Dart',x:dir>0?206:794,dx:dir*42,heavy:true});
    }
    group('V',end-2.64,1);

    // Shuffle roles in threes. Decide the exact item when the pilot sees the
    // carrier so a recent pickup or a change in health can affect the choice.
    const roles=[],supplyTimes=[];
    for(let t=2.2+random()*1.8;t<end-7;t+=10+random()*3){
        if(!roles.length)roles.push('main','secondary','support');
        const role=roles.splice(Math.floor(random()*roles.length),1)[0];
        queue.push({t,k:'Supply',x:145+710*random(),dx:0,role});
        supplyTimes.push(t);
    }
    return {queue:queue.sort((a,b)=>a.t-b.t),end,supplyTimes};
}

const mainGuns='SLTWBR',pods='MFX';

export class Flight {
    constructor(random=Math.random){
        this.random=random;
        this.best=0;this.stage=1;this.hp=100;this.level=1;this.gun='S';
        this.missile='M';this.missileLevel=1;
        this.x=this.target=500;this.y=this.targetY=LINE;this.climb=0;this.bank=this.clock=this.time=this.score=0;
        this.mode='idle';this.resetField();
    }
    resetField(){
        this.foes=[];this.shots=[];this.danger=[];this.beams=[];this.drops=[];this.fx=[];
        this.nextDrop=Infinity;this.lastDrop='';this.repairDue=false;this.bonusAt=0;
        this.shield=0;this.rapid=0;this.double=0;this.volley=0;
        this.missiles=[];this.missileCool=0;
        this.boss=null;this.notice='';this.noteTime=0;this.flash=0;this.cool=0;this.hurt=0;
    }
    start(retry=false){
        if(!retry){
            this.stage=1;this.hp=100;this.gun='S';this.level=1;this.score=0;
            this.missile='M';this.missileLevel=1;
        }else{
            Object.assign(this,this.checkpoint);
            this.hp=100;
        }
        this.x=this.target=500;this.y=this.targetY=LINE;
        const skip=retry&&this.checkpoint.bossFight;
        this.begin(skip);
    }
    savePoint(bossFight){
        const {stage,gun,level,missile,missileLevel,score,shield}=this;
        this.checkpoint={stage,gun,level,missile,missileLevel,score,shield,bossFight};
    }
    begin(skip=false){
        this.resetField();
        if(skip)this.shield=this.checkpoint.shield;
        this.savePoint(skip);
        this.mode=skip?'alert':'wave';this.time=0;
        this.bank=this.climb=0;this.lane=route(this.stage,this.random);this.i=0;this.count=0;
        this.hurt=1;this.streak=0;
    }
    aim(x,y=this.targetY){
        this.target=clamp(x,1000-LIMIT,LIMIT);
        this.targetY=clamp(y,this.mode==='boss'||this.mode==='alert'?442:150,894);
    }
    fly(){
        const dx=this.target-this.x,dy=this.targetY-this.y;
        const span=Math.max(SPEED*DT,hypot(dx,dy)),move=SPEED*DT/span;
        this.x+=move*dx;this.y+=move*dy;
        this.bank+=(dx/span-this.bank)*.105;this.climb+=(-dy/span-this.climb)*.105;
    }
    burst(x,y,tint,n=10,r=1,event=''){
        for(let i=0;i<n;i++){
            const a=i*2.39996+this.clock, v=(40+i*83%230)*r;
            this.fx.push({x,y,vx:v*cos(a),vy:v*sin(a),life:.27+(i%5)*.061,tint});
        }
        const life=event==='phase'?.64:event==='kill'&&r>4?.92:.34;
        this.fx.push({x,y,ring:r,life,maxLife:life,tint,event});
    }
    award(n){this.score+=this.double>0?2*n:n;this.best=Math.max(this.best,this.score);}
    collect(k){
        const duplicate=k===this.gun;
        let note=loot[k][0];
        if(k==='H'){
            this.shield=Math.min(2,this.shield+1);note='护盾 × '+this.shield;
        }else if(k==='A'){this.rapid=10;note='射速提升 10 秒';}
        else if(k==='D'){this.double=15;note='双倍得分 15 秒';}
        else if(k==='+'){
            note=this.hp===100?'满血 +'+(this.double>0?1000:500):'维修 +'+Math.min(25,100-this.hp);
            if(this.hp===100) this.award(500);
            this.hp=Math.min(100,this.hp+25);
        }else if(pods.includes(k)){
            this.missile=k;
            this.missileLevel=Math.min(5,this.missileLevel+1);
            note='副炮 · '+note+'  LV.'+this.missileLevel;
        }else if(k==='P'||duplicate){
            if(this.level<5) note='火力升至 LV.'+(++this.level);
            else {this.award(800);note='满级 +'+(this.double>0?1600:800);}
        }else this.gun=k;
        this.noteTime=1.1;this.notice=note;this.tint=loot[k][1];
        this.burst(this.x,this.y,this.tint,11,.74);
    }
    damage(amount=10){
        if(this.hurt>0||this.hp<=0) return;
        this.hurt=1.26;
        if(this.shield){
            this.shield--;this.burst(this.x,this.y,loot.H[1],14);return;
        }
        this.flash=.24;this.hp=Math.max(0,this.hp-amount);this.streak=0;
        this.notice='机体受损   −'+amount;this.noteTime=.82;this.tint='#ffab83';
        this.burst(this.x,this.y,'#ff7c5b',13);
        if(!this.hp){this.mode='lost';this.time=0;this.missiles.length=0;this.best=Math.max(this.best,this.score);}
    }
    reward(role){
        // Repeated entries are weights. Favour early upgrades and damaged planes.
        const support='AD'+(this.shield<2?'HH':'')+(this.hp<=55?'++++':this.hp<100?'+':'')
            +(this.level<3?'PPPP':this.level<5?'PP':'');
        const main=mainGuns+(this.level<5?this.gun:'');
        const pool=role==='main'?main:role==='secondary'?pods:role==='support'?support:
            main+pods+pods+support;
        const choices=[...pool].filter(k=>k!==this.lastDrop);
        return choices[Math.floor(this.random()*choices.length)];
    }
    release(k,x,y){
        this.drops.push({x:clamp(x,65,935),y:Math.max(82,y),k,t:0});
        this.lastDrop=k;
        this.bonusAt=this.time+3.5;
    }
    salvage(e){
        if(this.drops.length||e.y>=907)return;
        if(e.drop){this.release(e.drop,e.x,e.y);return;}
        if(this.time<this.bonusAt||this.time>this.lane.end-3.3||e.x<0||e.x>1000)return;
        // Reserve a full descent for a marked carrier. Even a late kill of the
        // current carrier must not lose its advertised item to a random pickup.
        if(this.foes.some(f=>f.k==='Supply'&&f.hp>0)||
            this.lane.supplyTimes.some(t=>t>=this.time&&t-this.time<5.8))return;
        if(this.random()<(e.elite?.30:.055))this.release(this.reward(),e.x,e.y);
    }
    airlift(){
        if(this.drops.length)return;
        if(this.repairDue){
            this.repairDue=false;
            this.release('+',clamp(this.x,135,865),354);
        }else{
            if(this.time<this.nextDrop||this.beams.length)return;
            this.release(this.reward(),155+690*this.random(),330);
        }
        this.nextDrop=this.time+10+6*this.random();
    }
    spawn({k,x,dx,role,heavy=false}){
        const elite=k==='Bulwark',supply=k==='Supply',wing=k==='Manta',stage=this.stage;
        // Reserve space for the marked flights without letting slow clears pile up.
        if(!supply&&this.foes.length>=(elite||heavy?20:17))return;
        const drop=supply?this.reward(role):'';
        const max=(elite?112:supply?22:wing?32:heavy?38:14)*(1+(stage-1)*.32);
        this.foes.push({k,x,y:-50,dx,drop,max,hp:max,t:0,hit:0,angle:0,stage,elite,heavy,
            vy:(elite?102:supply?118:wing?148:heavy?137:192)+stage*7,
            width:sizes[k],fire:supply?Infinity:heavy?1.98:.86+(this.i%4)*.15,
            salvos:elite&&stage>=3?3:elite||wing?2:1,
            armed:!supply&&(heavy||elite||wing||stage>1||this.i%2===0)});
    }
    hostile(x,y,vx,vy,r=8,damage=10,curve=0,accel=0){
        const p={x,y,vx,vy,r,damage,curve,accel,age:0};
        this.danger.push(p);
        return p;
    }
    fan(x,y,n,delta,v,shift=0,r=8){
        const angle=Math.atan2(this.x-x,this.y-y)+shift;
        for(let i=0;i<n;i++){
            const a=angle+delta*(i-(n-1)/2);
            this.hostile(x,y,v*sin(a),v*cos(a),r);
        }
    }
    wing(e){
        e.t+=DT;e.y+=e.vy*DT;
        const vx=drift(e)*(e.heavy&&e.salvos?clamp((e.fire-.9)*3,0,1):1);
        e.x+=vx*DT;e.angle=Math.atan2(vx,e.vy)*.78;
        if(!e.armed||!e.salvos)return;
        e.fire-=DT;
        if(e.heavy&&e.fire<=.9&&e.lockAngle===undefined){
            const m=mount(e,this.clock);
            e.lockAngle=Math.atan2(this.x-m.x,Math.max(120,this.y-m.y-e.vy*e.fire));
        }
        if(e.fire>0)return;
        if(e.y>=666||e.x<12||e.x>988||hypot(e.x-this.x,e.y+16-this.y)<164){
            e.salvos=0;return;
        }
        // Suppress fresh ordinary salvos during saturated crossfire. A telegraphed
        // heavy shot still follows its warning and the existing close-range rule.
        if(e.heavy||this.danger.length<34+7*this.stage)waveFire(this,e);
        e.fire=e.elite?1.54:1.42;e.salvos--;
    }
    enterBoss(){
        this.mode='boss';this.time=0;
        const k='Boss'+this.stage, max=[0,5192,7590,10296,13002,20350][this.stage];
        this.nextDrop=6+3*this.random();this.repairDue=false;
        this.aim(this.target,this.targetY);
        this.level=Math.max(this.level,Math.min(4,this.stage));
        this.drops.length=0;
        this.savePoint(true);
        this.boss={k,width:sizes[k],max,hp:max,x:500,y:-140,angle:0,hit:0,stage:this.stage,
            next:1.7,beat:0,phase:1,motion:0,poseTime:this.clock,guard:1.25,breakAt:4.12};
        this.foes.push(this.boss);
    }
    wall(b,offset,gap,speed){
        // Each half originates on its own emitter. The openings are measured at the rear line.
        const left=mount(b,this.clock,-1),right=mount(b,this.clock,1);
        for(let i=0;i<25;i++){
            const end=20+i*40, d=abs(((end-offset+1500)%300)-150);
            if(d<gap/2)continue;
            const {x,y}=end<500?left:right;
            this.hostile(x,y,(end-x)*speed/(LINE-y),speed,9,14);
        }
    }
    command(b){
        const s=this.stage,t=this.time;
        if(this.beams.length)return;
        b.lockPose=null;
        b.poseTime+=DT;
        if(t>1.25)b.motion+=DT;
        const u=b.motion,rate=.57+s*.068;
        b.x=500+[0,229,195,164,215,186][s]*sin(u*rate);
        const cruise=[0,244,256,268,250,268][s];
        b.y=cruise-(cruise+140)*Math.max(0,1-t/1.25)**2+14*sin(2*u);
        b.angle=-.07*cos(u*rate);
        if(t>=b.next){
            const first=this.danger.length;
            pattern(this,b);
            // The volley can originate from the left, right, center, or all three emitters.
            for(const side of [-1,0,1]){
                const m=mount(b,this.clock,side);
                for(let i=first;i<this.danger.length;i++){
                    const p=this.danger[i];
                    if(p.x===m.x&&p.y===m.y){
                        this.burst(m.x,m.y,'#ff974e',3,.35,'volley');break;
                    }
                }
            }
        }
    }
    changePhase(b){
        b.phase++;b.lockPose=null;
        this.danger.length=this.beams.length=0;
        this.burst(b.x,b.y,'#ffd076',22,1.2,'phase');
        b.next=this.time+1.85;b.guard=this.time+1.5;b.breakAt=b.next+2.42;b.beat=0;
        if(b.phase===3&&this.hp<=55){
            this.repairDue=true;
            this.airlift();
        }
        this.notice='阶段 '+b.phase+'   ·   '+motifs[this.stage][b.phase-1];
        this.tint='#ffdf91';this.noteTime=1.8;
    }
    shoot(){
        const l=this.level,top=l===5,kind=this.gun;
        const gain=[0,1,1.22,1.48,1.81,3.04][l];
        const launch=(offset,a,d,v=1080)=>{
            const x=this.x+offset;
            this.shots.push({x,ox:x,y:this.y-32,t:0,vx:v*sin(a),vy:-v*cos(a),d:d*gain,kind,v,top,
                side:Math.sign(offset),seen:kind==='L'||kind==='W'?new Set():null});
        };
        const pair=(offset,a,d,v)=>{for(const dir of [-1,1])launch(dir*offset,dir*a,d,v);};
        switch(kind){
            case 'S':
                launch(0,0,5.9);pair(12,.112,3.35);
                if(l>=2)pair(18,.237,2.5);
                if(l>=4)pair(25,.376,1.9);
                if(top)pair(29,.535,1.48);
                break;
            case 'L':
                pair(8,0,9.1,1570);
                if(top)launch(0,0,2.4,1680);
                break;
            case 'T':
                pair(18,.19,5.15,905);
                if(top)launch(0,0,1.85,985);
                break;
            case 'W':pair(18,0,6.6,945);break;
            case 'B':launch(0,0,32.2,776);break;
            case 'R':pair(this.volley%2?7:17,0,3.74,1410);break;
        }
        const period={S:.142,L:.175,T:.144,W:.14,B:.31,R:.058}[kind];
        this.volley++;this.cool+=period*(1-.023*(l-1))*(this.rapid>0?.67:1);
    }
    // D-079-v3. A salvo keeps its launch type and level even after collecting another pod.
    canLock(e,y){
        return e.hp>0&&e.x>=0&&e.x<=1000&&e.y>=10&&e.y<y
            &&(e!==this.boss||this.time>=e.guard);
    }
    launchMissiles(){
        const kind=this.missile,level=this.missileLevel,swarm=kind==='F',blast=kind==='X';
        const targets=this.foes.filter(e=>this.canLock(e,this.y-55));
        if(!targets.length)return;
        const range=e=>(e.x-this.x)**2+(e.y-this.y)**2;
        targets.sort((a,b)=>range(a)-range(b));
        const pairs=swarm?2+Math.floor((level-1)/2):1;
        const d=swarm?4+level:blast?8+4*level:8+5*level;
        const speed=swarm?865:blast?680:960;
        this.missileCool=(swarm?1.52:blast?1.64:1.36)-.065*(level-1);
        // Project both wing mounts using the bank and turn of the visible player mesh.
        const turn=.115*this.bank,span=sizes.Hero*.34*cos(.53*this.bank);
        for(let i=0;i<pairs*2;i++){
            const side=i%2?1:-1;
            const x=this.x+span*side*cos(turn),y=this.y+span*side*sin(turn);
            const a=turn+side*(swarm?.28+.28*Math.floor(i/2):blast?.23:.58);
            const target=targets[swarm?i%targets.length:0];
            this.missiles.push({x,y,kind,level,target,t:0,a,d,speed,vx:290*sin(a),vy:-290*cos(a),
                radius:blast?103+17*level:0,trail:[{x,y}],step:0});
        }
    }
    steerMissile(p){
        p.t+=DT;
        if(p.t>1.8)return false;
        if(++p.step%2===0){
            const point=p.trail.length===15?p.trail.shift():{};
            point.x=p.x;point.y=p.y;p.trail.push(point);
        }
        if(p.t>.09){
            if(!p.target||!this.canLock(p.target,p.y)){
                p.target=null;
                let best=Infinity;
                for(const e of this.foes)if(this.canLock(e,p.y)){
                    const dist=(e.x-p.x)**2+(e.y-p.y)**2;
                    if(dist<best){best=dist;p.target=e;}
                }
            }
            const a=p.target?Math.atan2(p.target.x-p.x,p.y-p.target.y):0;
            const turn=(p.kind==='M'?10:p.kind==='F'?8:5.5)*DT;
            p.a+=clamp(a-p.a,-turn,turn);
        }
        const v=290+(p.speed-290)*Math.min(1,p.t/.29);
        p.vx=v*sin(p.a);p.vy=-v*cos(p.a);
        return this.shot(p);
    }
    hit(e,d){
        if(e===this.boss){
            if(this.time<e.guard)return;
            const floor=e.max*[0,.68,.34,0][e.phase];
            if(e.hp-d<=floor){
                if(this.time<e.breakAt){
                    e.hp=Math.max(1,floor);e.guard=e.breakAt;
                    return;
                }
                e.hp=floor;
                if(e.phase<3)this.changePhase(e);
                else this.kill(e);
                return;
            }
        }
        e.hp-=d;e.hit=.075;
        if(e.hp<=0)this.kill(e);
    }
    shot(p){
        if(p.kind==='W'){
            p.t+=DT;
            p.vx=(p.ox+p.side*(p.top?118:87)*sin(p.t*13)-p.x)/DT;
        }
        if(p.kind==='T'){
            let target=null, min=Infinity;
            for(const e of this.foes){
                if(e.y>=p.y||e.hp<=0||e.y<0) continue;
                const d=(e.x-p.x)**2+(e.y-p.y)**2;
                if(d<min){min=d;target=e;}
            }
            if(target){
                const a=clamp(Math.atan2(target.x-p.x,p.y-target.y),-1.22,1.22);
                p.vx+=(p.v*sin(a)-p.vx)*.16;
                p.vy+=(-p.v*cos(a)-p.vy)*.16;
            }
        }
        p.x+=p.vx*DT;p.y+=p.vy*DT;
        for(const e of this.foes){
            if(e.hp<=0||e.y<10||p.seen?.has(e)) continue;
            const w=e.width,pad=p.kind==='W'?(p.top?30:18):6;
            const dx=(p.x-e.x)/(w*.42+pad),dy=(p.y-e.y)/(w*.226+8);
            if(dx*dx+dy*dy>1) continue;
            const guard=e===this.boss&&this.time<e.guard;
            const life=p.trail ? .32 : .20;
            this.fx.push({impact:true,x:p.x,y:p.y,vx:0,vy:0,angle:Math.atan2(p.vy,p.vx),
                kind:p.kind,guard,life,maxLife:life,tint:loot[p.kind][1],radius:p.radius||0});
            this.hit(e,p.d);
            if(p.kind==='B'||p.kind==='X'){
                const radius=p.radius||(p.top?198:134);
                if(p.kind==='B')this.burst(p.x,p.y,loot.B[1],7,radius/40.8);
                for(const near of this.foes)
                    if(near!==e&&near.hp>0&&near.y>0&&hypot(p.x-near.x,p.y-near.y)<radius)
                        this.hit(near,p.d*(p.top?.91:.72));
            }
            if(!p.seen)return false;
            p.seen.add(e);
        }
        return p.y>-45&&p.x>-30&&p.x<1030;
    }
    kill(e){
        this.burst(e.x,e.y,'#ffab50',e===this.boss?54:15,e.width/70,'kill');
        if(e===this.boss){
            this.award(5000*this.stage+this.hp*20);
            this.mode='clear';this.time=0;this.boss=null;
            this.nextDrop=Infinity;this.repairDue=false;
            this.danger.length=this.beams.length=this.drops.length=0;
        }else{
            this.streak++;
            this.award((e.k==='Bulwark'?380:150)+Math.min(15,this.streak-1)*20);
            this.count++;
            this.salvage(e);
        }
    }
    tick(){
        this.clock+=DT;this.time+=DT;
        this.flash=Math.max(0,this.flash-DT);this.noteTime-=DT;
        keep(this.fx,f=>{
            f.life-=DT;
            if(!f.ring){f.x+=f.vx*DT;f.y+=f.vy*DT;f.vx*=.976;f.vy*=.976;}
            return f.life>0;
        });
        if(this.mode==='idle'||this.mode==='lost'||this.mode==='won') return;
        this.fly();
        this.rapid=Math.max(0,this.rapid-DT);this.double=Math.max(0,this.double-DT);
        this.hurt-=DT;
        if(this.mode==='clear'){
            if(this.time>=2.8){
                if(this.stage===lastStage){this.mode='won';this.time=0;}
                else {this.stage++;this.hp=Math.min(100,this.hp+25);this.begin();}
            }
            return;
        }
        if(this.mode==='wave'){
            while(this.i<this.lane.queue.length&&this.lane.queue[this.i].t<=this.time)
                this.spawn(this.lane.queue[this.i++]);
            if(this.time>=this.lane.end){
                this.mode='alert';this.time=0;
                this.foes.length=this.danger.length=this.shots.length=this.missiles.length=0;
                this.aim(this.target,this.targetY);
            }
        }else if(this.mode==='alert'&&this.time>=2.55) this.enterBoss();
        for(const e of this.foes){
            e.hit=Math.max(0,e.hit-DT);
            if(e===this.boss)this.command(e);else this.wing(e);
        }
        if(this.mode!=='alert'&&(this.cool-=DT)<=0)this.shoot();
        keep(this.shots,p=>this.shot(p));
        this.missileCool=Math.max(0,this.missileCool-DT);
        if(!this.missileCool&&this.foes.length&&this.mode!=='clear')this.launchMissiles();
        keep(this.missiles,p=>this.steerMissile(p));
        if(this.mode==='clear')this.missiles.length=0;
        keep(this.foes,e=>e.hp>0&&e.y<1060);
        let damage=0;
        keep(this.danger,p=>{
            if(!advanceRound(this,p,DT))return false;
            if((this.x-p.x)**2+(this.y-p.y)**2<(CORE+p.r)**2){
                damage=Math.max(damage,p.damage);return false;
            }
            return true;
        });
        keep(this.beams,b=>{
            b.t+=DT;
            if(b.t>=b.delay+.46)return false;
            if(b.t>=b.delay&&beamDistance(b,this.x,this.y)<b.width/2+CORE)
                damage=Math.max(damage,b.damage);
            return true;
        });
        if(damage)this.damage(damage);
        if(this.mode==='boss')this.airlift();
        keep(this.drops,p=>{
            p.t+=DT;
            p.y+=DT*(p.y>790?95:186);
            const dx=this.x-p.x,dy=this.y-p.y,dist=hypot(dx,dy);
            const magnet='PHAD+'.includes(p.k)?107:64;
            if(dist<magnet&&this.hp>0){
                p.x+=dx*.085;p.y+=dy*.085;
                if(dist<43){this.collect(p.k);return false;}
            }
            return p.y<962;
        });
    }
}
