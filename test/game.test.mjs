// D-079-v3 / F-056-v3. Simulate the pointer-only game, including checkpoint retries.
import assert from 'node:assert/strict';
import {Flight,DT,SPEED,LINE,LIMIT,CORE,loot,clamp,beamDistance,mount,motifs} from '../src/flight.mjs';

// D-079-v3. Production uses Math.random. Fix only the random draws in replays.
function seeded(seed){
    return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Choose a reachable point using only visible drops, aircraft, current projectiles and lock lines.
// No access to forthcoming formations or attacks. Directions are reconsidered every 0.2–0.4 s.
function choose(g,avoid,collect){
    const {x,y}=g;
    const drop=collect&&g.drops.find(d=>d.y<901&&d.y>330&&(
        d.k==='+'?g.hp<95:d.k==='P'?g.level<5:'HATMFX'.includes(d.k)));
    const focus=g.foes.find(e=>e.k==='Supply')||g.boss||g.foes.find(e=>e.y<y-100);
    const ax=drop?drop.x:focus?focus.x:x,ay=drop?Math.min(864,drop.y+100):750;
    if(!avoid)return [ax,ay];
    let best=-Infinity,at;
    const risk=g.danger.filter(p=>Math.abs(p.y-y)<460&&Math.abs(p.x-x)<540);
    function score(u,v){
        u=clamp(u,44,956);v=clamp(v,445,890);
        const dx=u-x,dy=v-y,dist=Math.hypot(dx,dy),span=Math.max(1,dist);
        let value=-Math.abs(u-ax)-Math.abs(v-ay)*.6-dist*.15;
        for(const b of g.beams)
            if(beamDistance(b,u,v)<b.width/2+42)value-=1800;
        for(const p of risk){
            let closest=Infinity;
            for(let i=1;i<=8;i++){
                const t=i*.075,scale=Math.min(t*SPEED/span,1);
                const rx=p.x+p.vx*t-x-scale*dx,ry=p.y+p.vy*t-y-scale*dy;
                closest=Math.min(closest,rx*rx+ry*ry);
            }
            if(closest<(p.r+28)**2)value-=p.damage===80?5000:1260;
            else if(closest<56*56)value-=68;
        }
        if(value>best){at=[u,v];best=value;}
    }
    score(ax,ay);score(x,y);
    for(let ax=-3;ax<=3;ax++)for(let ay=-2;ay<=2;ay++)score(x+ax*84,y+ay*80);
    return at;
}
function play(stride,avoid=true,collect=true,seed=1){
    const g=new Flight(seeded(seed));g.start();
    const density=Array.from({length:5},()=>({sum:0,n:0,empty:0}));
    let prev='',at=0,hits=0,drops=0,moves=0,vertical=0;
    const phases=[],weapons=new Set(),bosses=new Set(),attacks=new Set(),items=new Set(),salvos=new Set();
    let t=0;
    for(;t<120*900;t++){
        if(stride&&t%stride===0){
            const [u,v]=choose(g,avoid,collect);
            if(Math.abs(g.target-u)>20)moves++;
            if(Math.abs(g.targetY-v)>20)vertical++;
            g.aim(u,v);
        }
        const x=g.x,y=g.y,hp=g.hp,count=g.drops.length;
        g.tick();
        if(g.mode==='wave'&&t%12===0){
            const d=density[g.stage-1];
            const live=g.foes.filter(e=>e.k!=='Supply'&&e.y>0&&e.y<1000&&e.x>0&&e.x<1000).length;
            d.n++;d.sum+=live;
            if(!live)d.empty++;
        }
        assert(Math.hypot(g.x-x,g.y-y)<=DT*SPEED+.00001,'vector speed cap');
        assert(g.hp>=0&&g.hp<=100&&g.level>=1&&g.level<=5);
        assert(g.drops.length<=1&&g.missiles.length<=16);
        assert(g.missileLevel>=1&&g.missileLevel<=5);
        for(const p of g.missiles)salvos.add(p.kind);
        if(g.hp<hp)hits++;
        if(g.drops.length<count&&g.noteTime>1)drops++;
        for(const d of g.drops)items.add(d.k);
        if(g.boss){
            bosses.add(g.stage);
            if(g.boss.beat)attacks.add(g.stage*10+g.boss.phase);
        }
        weapons.add(g.gun);
        if(g.mode!==prev){
            if(prev==='wave'||prev==='boss')phases.push(prev+' '+((t-at)*DT).toFixed(1)+'s '+g.hp+'hp -'+hits);
            hits=0;prev=g.mode;at=t;
        }
        if(['won','lost'].includes(g.mode))break;
    }
    return {stride,avoid,seed,mode:g.mode,stage:g.stage,score:g.score,t:Math.round(t*DT),drops,moves,vertical,
        density:density.map(d=>({mean:+(d.sum/(d.n||1)).toFixed(2),emptySeconds:d.empty/10})),
        weapons:[...weapons],salvos:[...salvos],items:[...items],bosses:[...bosses],attacks:[...attacks],phases};
}

function units(){
    const g=new Flight(seeded(17)),advance=n=>{for(let i=0;i<n;i++)g.tick();};
    g.start();g.aim(1030);g.tick();
    assert.equal(g.x,500+DT*SPEED);
    advance(100);assert.equal(g.x,LIMIT);
    g.aim(-100,-100);advance(200);
    assert.deepEqual([g.x,g.y],[44,150]);
    g.aim(44,1300);advance(130);
    assert.deepEqual([g.x,g.y],[44,894]);
    g.aim(44,400);advance(90);
    g.resetField();
    g.fan(100,140,1,0,300);
    const aim=g.danger[0];
    assert(Math.abs(aim.vx*(400-140)-aim.vy*(44-100))<.001);
    g.hostile(44,LINE,0,0);g.hostile(44+CORE+9,400,0,0);g.tick();
    assert.equal(g.hp,100);
    g.hostile(44,400,0,0);g.hostile(44,400,0,0);g.tick();
    assert.equal(g.hp,90);
    g.collect('+');assert.equal(g.hp,100);
    g.collect('P');g.collect('L');assert.equal(g.level,2);assert.equal(g.gun,'L');
    g.collect('L');assert.equal(g.level,3);
    g.collect('T');g.collect('S');assert.equal(g.level,3);
    g.drops=[{x:44,y:LINE,k:'H',t:0},{x:44,y:399,k:'H',t:0}];
    g.tick();assert.equal(g.shield,1);assert.equal(g.drops.length,1);
    g.hurt=0;g.damage();g.damage();
    assert.equal(g.hp,100);assert.equal(g.shield,0);
    g.collect('D');g.collect('A');const score=g.score;
    g.award(30);assert.equal(g.score-score,60);
    for(const kind of 'SLTWBR'){
        g.collect(kind);g.shots=[];g.cool=0;g.shoot();
        assert(g.shots.length&&g.shots.every(p=>p.y===g.y-32&&p.kind===kind));
        const boosted=g.cool;
        g.rapid=g.cool=0;g.shoot();assert(boosted<g.cool);g.collect('A');
    }
    g.start();g.mode='alert';g.time=-20;
    g.collect('D');g.collect('A');advance(1810);
    assert.equal(g.rapid,0);assert.equal(g.double,0);
    g.stage=4;g.enterBoss();
    g.boss.phase=3;g.boss.hp=g.boss.max*.33;g.cool=10;
    advance(220);assert.equal(g.hp,100);assert.equal(g.beams.length,2);
    g.aim(300,5);advance(120);assert.equal(g.y,442);
    g.stage=5;g.begin();g.collect('H');g.enterBoss();g.hp=10;
    g.shield=0;g.hurt=0;g.damage();assert.equal(g.mode,'lost');
    g.start(true);assert.equal(g.mode,'alert');assert.equal(g.stage,5);
    assert.equal(g.level,4);assert.equal(g.hp,100);assert.equal(g.shield,1);
    advance(360);assert.equal(g.boss.k,'Boss5');
    for(const offset of [35,185,60,210,70,220]){
        g.danger=[];g.wall(g.boss,offset,104,342);
        const targets=g.danger.map(p=>p.x+(LINE-p.y)*p.vx/p.vy);
        for(let x=44;x<=956;x+=10){
            const safe=Array.from({length:92},(_,i)=>44+i*10)
                .some(u=>Math.abs(u-x)<SPEED*.25&&targets.every(v=>Math.abs(v-u)>34));
            assert(safe,'reachable opening from '+x);
        }
    }
    g.start();assert.deepEqual([g.stage,g.hp,g.gun,g.shield,g.score],[1,100,'S',0,0]);
}

// D-079-v3 / B-186. Test each visible phase, including the short damage window with rapid fire.
const advance=(g,n)=>{for(let i=0;i<n;i++)g.tick();};
function bossAt(stage,phase){
    const g=new Flight(seeded(stage*101+phase));g.stage=stage;g.begin();g.enterBoss();
    g.boss.phase=phase;g.boss.hp=g.boss.max*[0,1,.68,.34][phase];
    g.cool=30;g.x=g.target=477;g.y=g.targetY=733;
    return g;
}
function laserTests(){
    for(const [s,p,count] of [[3,2,1],[4,3,2],[5,3,3]]){
        const g=bossAt(s,p);
        advance(g,210);
        assert.equal(g.beams.length,count);
        const rays=[...g.beams];
        const check=()=>{
            for(const b of g.beams){
                const o=mount(g.boss,g.clock,b.side);
                assert(Math.hypot(b.x-o.x,b.y-o.y)<1e-6);
                const project=(d,w)=>beamDistance(b,b.x+d*b.ux+w*b.uy,b.y+d*b.uy-w*b.ux);
                assert.equal(project(-20,0),Infinity);
                assert.equal(project(b.length+1,0),Infinity);
                assert(Math.abs(project(100,b.width/2+CORE)-b.width/2-CORE)<1e-6);
                assert(b.delay>=1.2);
            }
        };
        for(let i=0;i<230&&g.beams.length;i++){
            check();
            if(g.beams[0].t<g.beams[0].delay)assert.equal(g.hp,100,'safe while charging');
            g.tick();
        }
        assert(!g.beams.length&&rays.every(b=>b.t>=b.delay+.46));
        if(s!==4)assert.equal(g.hp,76,'one hit per lock');
        const escaping=bossAt(s,p);
        advance(escaping,210);
        const safe=Array.from({length:91},(_,i)=>50+10*i)
            .find(x=>escaping.beams.every(b=>beamDistance(b,x,760)>b.width/2+CORE+20));
        assert(safe,'reachable gap');
        escaping.aim(safe,760);advance(escaping,217);
        assert.equal(escaping.hp,100);
        const transition=bossAt(s,p);
        advance(transition,210);
        transition.boss.breakAt=0;
        transition.hit(transition.boss,1e6);
        assert.equal(transition.beams.length,0);
        assert.equal(transition.danger.length,0);
    }
}
function patterns(){
    assert.equal(new Set(motifs.flat()).size,15);
    const styles=new Set();
    const signature=g=>JSON.stringify([g.beams.length,g.danger.map(p=>
        [Math.round(p.vx),Math.round(p.vy),p.damage,p.curve,p.accel,p.split])]);
    for(let s=1;s<=5;s++){
        const g=bossAt(s,1);
        g.level=5;g.gun='R';g.rapid=99;g.cool=0;
        const attacks=new Set();
        for(let i=0;i<120*65&&g.boss;i++){
            // Full firepower must still leave time to see each phase.
            if(i%30===0)g.aim(...choose(g,true,false));
            g.tick();
            if(g.boss){
                assert(g.foes.includes(g.boss)&&g.boss.hp>0,'no orphaned boss at a phase boundary');
                if(g.boss.beat)attacks.add(g.boss.phase);
            }
        }
        assert.deepEqual([...attacks],[1,2,3]);
        assert.equal(g.mode,'clear');
        for(let p=1;p<=3;p++){
            const z=bossAt(s,p);
            advance(z,209);styles.add(signature(z));
            assert(z.danger.length+z.beams.length>0);
        }
    }
    assert.equal(styles.size,15,'distinct opening volleys');
}
function waves(){
    const byClass=[new Set(),new Set(),new Set()];
    for(let stage=1;stage<=5;stage++){
        const g=new Flight(seeded(stage));g.stage=stage;g.begin();
        assert.equal(g.lane.end,58+6*stage);
        const queue=g.lane.queue.filter(e=>e.k!=='Supply');
        assert(queue.filter(e=>e.k==='Bulwark').length>=[0,9,13,19,24,28][stage]);
        assert(queue.filter(e=>e.k!=='Bulwark').length>=[0,170,185,200,220,240][stage]);
        assert(g.lane.end-queue.at(-1).t<2.5);
        assert(queue.every((e,i)=>!i||e.t-queue[i-1].t<2.5));
        assert(g.lane.queue.some(e=>e.k==='Dart'&&e.heavy));
        const damage=new Set();
        for(const [i,k] of ['Dart','Manta','Bulwark'].entries()){
            g.i=2;g.danger=[];g.spawn({k,x:296,dx:53});
            const e=g.foes.at(-1);
            for(let j=0;j<200&&!g.danger.length;j++)g.wing(e);
            assert(g.danger.length>0);
            byClass[i].add(JSON.stringify(g.danger.map(p=>[p.damage,p.curve,p.accel,p.r,p.vx,p.vy])));
            if(i<2)for(const p of g.danger)damage.add(p.damage);
        }
        assert(damage.size>=2);
        g.danger=[];g.spawn({k:'Dart',x:292,dx:45,heavy:true});
        const e=g.foes.at(-1);
        for(let j=0;j<160;j++)g.wing(e);
        assert(Number.isFinite(e.lockAngle)&&!g.danger.length);
        for(let j=0;j<90;j++)g.wing(e);
        assert.equal(g.danger[0].damage,80);
    }
    for(const variants of byClass)assert.equal(variants.size,5);
    const g=new Flight();g.start();g.hurt=0;
    const high=()=>g.hostile(g.x,g.y,0,0,15,80);
    g.hostile(g.x,g.y,0,0);high();g.tick();assert.equal(g.hp,20);
    high();g.tick();assert.equal(g.hp,20);
    g.hurt=0;g.shield=1;high();g.tick();assert.equal(g.shield,0);assert.equal(g.hp,20);
    g.hurt=0;high();g.tick();assert.equal(g.hp,0);assert.equal(g.mode,'lost');
}
// D-079-v3. Reproduce entire supply runs while varying only the flight's source of randomness.
function supplies(){
    const first=new Set(),startTimes=new Set(),locations=new Set(),cargo=new Set(),air=new Set();
    const arrivals=new Set(),intervals=new Set();
    for(let seed=1;seed<=160;seed++){
        const g=new Flight(seeded(seed*7919));g.stage=1+seed%5;g.begin();
        const flights=g.lane.queue.filter(e=>e.k==='Supply');
        assert(flights.length>=5);
        startTimes.add(flights[0].t);locations.add(flights[0].x);
        for(let i=0;i<flights.length;i++){
            const f=flights[i];
            if(i%3===2)assert.equal(new Set(flights.slice(i-2,i+1).map(e=>e.role)).size,3);
            if(i){
                const dt=f.t-flights[i-1].t;
                assert(dt>=10&&dt<=13);
            }
            assert(f.x>=145&&f.x<=855);
            g.hp=50;
            g.spawn(f);
            const e=g.foes.pop();
            const kinds={main:'SLTWBR',secondary:'MFX',support:'P+HAD'}[f.role];
            assert(kinds.includes(e.drop)&&loot[e.drop]&&e.drop!==g.lastDrop);
            if(!i)first.add(e.drop);
            cargo.add(e.drop);
            e.y=130;g.hit(e,999);
            assert.equal(g.drops[0].k,e.drop);
            g.drops.length=0;
        }
        g.enterBoss();arrivals.add(g.nextDrop);
        assert(g.nextDrop>=6&&g.nextDrop<=9);
        g.time=g.nextDrop-DT;g.airlift();assert.equal(g.drops.length,0);
        g.time=g.nextDrop;g.airlift();
        assert.equal(g.drops.length,1);air.add(g.drops[0].k);
        const interval=g.nextDrop-g.time;
        assert(interval>=10&&interval<=16);intervals.add(interval);
        assert(g.drops[0].x>=155&&g.drops[0].x<=845);
    }
    assert.deepEqual(cargo,new Set(Object.keys(loot)));
    assert.deepEqual(air,new Set(Object.keys(loot)));
    for(const values of [startTimes,locations,arrivals,intervals])assert(values.size>100);
    assert(first.size>=10);

    // A marked cargo flight always delivers, even if an escort dies on the same tick.
    let extraDrops=0;
    for(let stage=1;stage<=5;stage++){
        const g=new Flight(seeded(stage*317));g.stage=stage;g.begin();
        g.cool=g.missileCool=g.hurt=100;
        let marked=0;
        for(let n=0;n<g.lane.end*120;n++){
            g.tick();
            for(const e of g.foes)if(e.y>25){
                const before=g.drops[0];
                g.hit(e,1e4);
                if(e.drop){assert(!before);assert.equal(g.drops[0].k,e.drop);marked++;}
                else if(!before&&g.drops.length)extraDrops++;
            }
            g.foes=g.foes.filter(e=>e.hp>0);
            assert(g.drops.length+g.foes.filter(e=>e.drop).length<=1);
        }
        assert.equal(marked,g.lane.supplyTimes.length);
    }
    assert(extraDrops>0,'chance drops can occur between scheduled carriers');
    for(const [k,roll,expected] of [['Dart',.05,1],['Dart',.1,0],['Bulwark',.1,1],['Bulwark',.31,0]]){
        const g=new Flight(()=>roll);g.start();g.time=5;
        g.spawn({k,x:300,dx:0});g.foes[0].y=200;g.hit(g.foes[0],999);
        assert.equal(g.drops.length,expected);
    }
    // Real clock integration, reserved repair behind a prior drop, then retry and clear.
    const g=bossAt(3,1);
    g.hurt=g.missileCool=g.cool=100;
    advance(g,Math.ceil(g.nextDrop/DT)+1);
    assert.equal(g.drops.length,1);
    const firstDrop=g.drops[0];
    g.hp=40;g.boss.phase=2;g.changePhase(g.boss);
    assert(g.repairDue&&g.drops.length===1&&g.drops[0]===firstDrop);
    g.drops[0].y=962;advance(g,2);
    assert(!g.repairDue&&g.drops.length===1&&g.drops[0].k==='+');
    g.start(true);
    assert(g.mode==='alert'&&!g.drops.length&&!g.repairDue&&g.nextDrop===Infinity);
    advance(g,315);assert(g.mode==='boss'&&g.nextDrop>=6&&g.nextDrop<=9);
    g.time=g.nextDrop;g.airlift();
    g.boss.phase=3;g.hit(g.boss,1e6);
    assert(g.mode==='clear'&&!g.drops.length&&!g.repairDue&&g.nextDrop===Infinity);
    console.log('160 supply sequences, all 14 items, exclusive slot, boss repair, retry and clear OK');
}

function saturated(){
    // Simulate a pilot unable to destroy a single enemy.
    for(let stage=1;stage<=5;stage++){
        const g=new Flight(seeded(stage));g.stage=stage;g.begin();
        g.cool=g.missileCool=g.hurt=100;
        let peak=0;
        for(let t=0;t<120*g.lane.end;t++){
            g.tick();peak=Math.max(peak,g.foes.length);
            assert(g.foes.length<=21&&g.danger.length<90);
        }
        assert(peak>=12);
    }
}
function firepower(){
    const result={};
    for(const kind of 'SLTWBR'){
        const rates=[];
        for(let level=1;level<=5;level++){
            const g=new Flight();g.gun=kind;g.level=level;g.shoot();
            const rate=g.shots.reduce((sum,p)=>sum+p.d,0)/g.cool;
            assert(!rates.length||rate>rates.at(-1));
            rates.push(Math.round(rate));
        }
        assert(rates[4]>rates[3]*1.65);
        result[kind]=rates;
    }
    console.log('Direct damage/s if every shot lands, levels 1–5',result);
}
// D-079-v3. Check actual damage windows, not just the HUD's phase marker.
function bossHealth(){
    const original=[0,4720,6900,9360,11820,18500];
    for(let stage=1;stage<=5;stage++){
        const g=bossAt(stage,1),b=g.boss;
        assert.equal(b.max,original[stage]*11/10);
        for(const [i,ratio] of [.32,.34,.34].entries()){
            assert.equal(b.phase,i+1);
            const from=b.hp;
            g.hit(b,1e5);assert.equal(b.hp,from,'invulnerable on entry');
            g.time=b.breakAt;
            g.hit(b,1e5);
            assert(Math.abs((from-b.hp)-original[stage]*1.1*ratio)<1e-8);
        }
        assert.equal(g.mode,'clear');
        assert(g.fx.some(f=>f.event==='phase')&&g.fx.some(f=>f.event==='kill'));
    }
}
function missiles(){
    const field=()=>{
        const g=new Flight(seeded(11));g.start();g.cool=10;g.lane.queue=[];
        return g;
    };
    const add=(g,x,y)=>{
        g.spawn({k:'Bulwark',x,dx:0});
        const e=g.foes.at(-1);e.armed=false;e.y=y;e.vy=0;
        return e;
    };
    const g=field();
    advance(g,30);assert.equal(g.missiles.length,0,'no wasted salvo over empty sea');
    const near=add(g,540,450),far=add(g,710,360);
    g.tick();
    assert.equal(g.missiles.length,2);
    assert(g.missiles.every(p=>p.target===near));
    g.hit(near,999);g.collect('F');advance(g,22);
    assert(g.missiles.every(p=>p.kind==='M'&&p.target===far&&p.trail.length>1));
    advance(g,70);assert(far.hp<far.max,'retarget after another shot destroys the target');
    const config=()=>[g.gun,g.level,g.missile,g.missileLevel];
    assert.deepEqual(config(),['S',1,'F',2]);
    g.collect('L');g.collect('P');g.collect('X');
    assert.deepEqual(config(),['L',2,'X',3]);
    g.stage=2;g.begin();g.collect('M');g.start(true);
    assert.deepEqual(config(),['L',2,'X',3]);
    g.collect('F');g.collect('F');g.collect('M');
    assert.deepEqual(config(),['L',2,'M',5]);
    g.enterBoss();g.collect('X');g.start(true);
    assert.deepEqual(config(),['L',2,'M',5]);
    assert.equal(g.mode,'alert');assert.equal(g.missiles.length,0);
    g.start();assert.deepEqual(config(),['S',1,'M',1]);

    const results={};
    for(const kind of 'MFX'){
        const rates=[];
        for(let level=1;level<=5;level++){
            const f=field();f.missile=kind;f.missileLevel=level;
            const a=add(f,500,300),b=add(f,600,300),c=add(f,820,300);
            f.tick();
            const salvo=f.missiles;
            assert.equal(salvo.length,kind==='F'?[0,4,4,6,6,8][level]:2);
            assert.equal(new Set(salvo.map(p=>p.target)).size,kind==='F'?3:1);
            assert(salvo.some(p=>p.x<f.x)&&salvo.some(p=>p.x>f.x));
            const rate=salvo.reduce((sum,p)=>sum+p.d,0)/f.missileCool;
            assert(!rates.length||rate>rates.at(-1));
            rates.push(Math.round(rate));
            for(let t=0;t<140&&!f.fx.some(v=>v.impact);t++)f.tick();
            const event=f.fx.find(v=>v.impact);
            assert(event&&event.kind===kind&&Number.isFinite(event.angle)&&event.maxLife===event.life);
            if(kind==='X'){
                assert(a.hp<a.max&&b.hp<b.max&&c.hp===c.max);
                assert.equal(event.radius,103+17*level);
            }
        }
        results[kind]=rates;
    }
    console.log('Missile damage/s on one target if every shot lands, levels 1–5',results);
    const z=bossAt(1,1);
    z.boss.y=190;z.shot({kind:'S',x:500,y:200,vx:0,vy:-1080,d:10});
    assert(z.fx.some(f=>f.impact&&f.guard&&f.kind==='S'));
    assert.equal(z.boss.hp,z.boss.max);
}
units();laserTests();patterns();waves();supplies();saturated();firepower();bossHealth();missiles();
const runs=[play(0),play(42,false,true,2),play(48,true,true,3),play(36,true,true,4),play(24,true,true,5)];
for(const r of runs)console.log(JSON.stringify(r));
assert.equal(runs[0].mode,'lost');
assert.equal(runs[1].mode,'lost');
for(const r of runs.slice(2)){
    assert.equal(r.mode,'won');assert(r.vertical>0);
    assert(r.density.every(d=>d.mean>=1.75&&d.emptySeconds<17),'sustain pressure after kills');
    assert.deepEqual(r.bosses,[1,2,3,4,5]);
    assert.deepEqual(r.attacks,[11,12,13,21,22,23,31,32,33,41,42,43,51,52,53]);
}
assert.deepEqual(new Set(runs.flatMap(r=>r.salvos)),new Set('MFX'));
assert.deepEqual(new Set(runs.flatMap(r=>r.items)),new Set(Object.keys(loot)));
