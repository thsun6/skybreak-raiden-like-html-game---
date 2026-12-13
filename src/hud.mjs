// D-079-v3 / F-056-v3 • Flight instruments. Same logical coordinates as the aircraft camera.
const ice='#8cf3ff',cream='#f2faff',ember='#ffbc83',ink='#031523',muted='#b6d3e3';
function buttonAt(g,c){
    const mid=Math.abs(c.x-500);
    if(c.held||['idle','lost','won'].includes(g.mode)){
        if(Math.abs(c.y-750)<41&&mid<156)
            return c.held?'resume':g.mode==='lost'?'retry':'start';
        if((c.held||g.mode!=='idle')&&Math.abs(c.y-857)<32&&mid<110)return 'home';
    }else if(c.x>=914&&c.x<=985&&c.y>10&&c.y<77)return 'pause';
    return '';
}
function trace(c,path,color,width=1.7,fill=false){
    c.beginPath();c.moveTo(path[0],path[1]);
    for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);
    if(fill){c.closePath();c.fillStyle=color;c.fill();}
    else {c.strokeStyle=color;c.lineWidth=width;c.stroke();}
}
function line(c,x,y,u,v,color,width=1.6){
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function circle(c,x,y,r,color,stroke=0,from=0,to=2*PI){
    c.beginPath();c.arc(x,y,r,from,to);
    if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke();}
    else{c.fillStyle=color;c.fill();}
}
function label(c,s,x,y,size,color=cream,align='center',weight=500){
    c.textAlign=align;c.textBaseline='middle';
    c.font=weight+' '+size+'px "Bahnschrift","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    c.fillStyle=color;c.fillText(s,x,y);
}
function rect(c,x,y,w,h,r,fill,edge){
    c.beginPath();c.roundRect(x,y,w,h,r);
    c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
}
function glass(c,x,y,w,h,edge='#b2edff38',r=12){
    const grad=c.createLinearGradient(x,y,x,y+h);
    grad.addColorStop(0,'#102f47e6');grad.addColorStop(1,'#02121edb');
    rect(c,x,y,w,h,r,grad,edge);
}
function fade(c,w,y,h,top,bottom){
    const f=c.createLinearGradient(0,y,0,y+h);
    f.addColorStop(0,top);f.addColorStop(1,bottom);
    c.fillStyle=f;c.fillRect(500-w/2,y,w,h);
}
// Reuse small radial light profiles. A feathered edge is never the collision boundary.
const lamps=new Map();
function glow(c,x,y,rx,ry,col){
    let lamp=lamps.get(col);
    if(!lamp){
        lamp=document.createElement('canvas');lamp.width=lamp.height=128;
        const ctx=lamp.getContext('2d'),f=ctx.createRadialGradient(64,64,0,64,64,64);
        for(const [k,a] of [[0,'e8'],[.25,'80'],[.52,'2c'],[1,'00']])f.addColorStop(k,col+a);
        ctx.fillStyle=f;ctx.fillRect(0,0,128,128);lamps.set(col,lamp);
    }
    c.drawImage(lamp,x-rx,y-ry,2*rx,2*ry);
}
function exhaust(c,g,d,title){
    c.save();
    c.translate(d.x,d.y);c.rotate(-d.turn);c.scale(d.w/10,d.w/10);
    const drift=-sin(d.pitch)*sin(d.roll),down=cos(d.pitch);
    c.transform(1,0,drift,down,0,0);
    c.globalCompositeOperation='lighter';
    for(const side of [-1,1]){
        const x=side*.94*cos(d.roll),y=4.14;
        const len=(title?2.6:4.2+g.climb*.65)+.105*sin(g.clock*41+side);
        const f=c.createLinearGradient(x,y,x,y+len);
        f.addColorStop(0,'#d9ffff');f.addColorStop(.14,'#66dfffbb');
        f.addColorStop(.55,'#1a89ff48');f.addColorStop(1,'#0155ed00');
        glow(c,x,y+len*.34,.86,len*.82,'#0b82de');
        trace(c,[x-.34,y,x+.34,y,x+.25,y+len*.5,x,y+len,x-.25,y+len*.5],f,0,true);
        glow(c,x,y,.54,.48,'#8beaff');
        glow(c,x,y,1.36,.084,'#4eaafe');
        for(let i=1;i<4;i++)glow(c,x,y+len*i*.14,.23,.35,'#307bd8');
    }
    c.restore();
}
const points=n=>String(n).padStart(7,'0');
function launchButton(c,g,mouse){
    const idle=g.mode==='idle',lost=g.mode==='lost';
    const word=mouse.held?'悬停继续':idle?'悬停出击':lost?g.checkpoint.bossFight?'再战首领':'重试本关':'再飞一次';
    const p=mouse.key==='home'?0:mouse.progress;
    const light=c.createLinearGradient(344,710,656,790);
    light.addColorStop(0,'#c4fcff');light.addColorStop(.48,'#8cefff');light.addColorStop(1,'#60dbf0');
    glow(c,500,753,233,69,'#005477');
    rect(c,338,704,324,92,46,'#12466270','#9dedff75');
    rect(c,344,710,312,80,40,light);
    if(p){
        c.save();c.clip();c.fillStyle='#ffffff88';c.fillRect(344,710,312*p,80);c.restore();
    }
    // Navigation arrow on the hover button.
    trace(c,[393,763,407,734,421,763,407,757],ink,1,true);
    label(c,word,518,750,29,ink,'center',700);
    if(!idle){
        glass(c,390,829,220,56,'#ffffff42',28);
        label(c,'返回巡航',500,857,21,mouse.key==='home'?ice:cream);
        if(mouse.key==='home')line(c,410,883,410+180*mouse.progress,883,ice,3);
    }else{
        c.save();c.shadowColor='#00111d';c.shadowBlur=7;
        label(c,'移动鼠标飞行',342,847,20);
        label(c,'自动开火',511,847,20);
        label(c,'靠近拾取',653,847,20);
        for(const x of [437,582])circle(c,x,847,2,ice);
        c.restore();
    }
}
function logo(c,g,cursor){
    const idle=g.mode==='idle',won=g.mode==='won';
    const name=idle?'云海突围':won?'全境通航':'航线中断';
    const f=c.createLinearGradient(0,64,0,164);
    f.addColorStop(0,'#ffffff');f.addColorStop(.62,'#edfbff');f.addColorStop(1,'#afe6fc');
    c.save();
    c.shadowColor='#001324c0';c.shadowBlur=12;c.shadowOffsetY=4;
    for(let i=0;i<4;i++)label(c,name[i],500+(i-1.5)*121,115,94,f,'center',600);
    c.restore();
    const sub=idle?'S K Y B R E A K':points(g.score)+'   分';
    label(c,sub,500,200,22,ice,'center',500);
    for(const side of [-1,1]){
        line(c,500+side*117,200,500+side*206,200,'#a9eaff80',1);
        circle(c,500+side*117,200,2,ice);
    }
    if(!idle){
        glass(c,324,628,352,48);
        label(c,won?'最高分   '+points(g.best):'第 '+g.stage+' 关   /   '+(g.checkpoint.bossFight?bosses[g.stage]:names[g.stage]),500,652,23);
    }
    launchButton(c,g,cursor);
}
function compass(c,g){
    c.save();c.translate(500,446);
    for(const a of [0,PI]){
        circle(c,0,0,221,'#c0edff59',1,a-.65,a+.65);
        const bearing=a+.31*sin(.68*g.clock);
        circle(c,0,0,221,ice,2.6,bearing-.062,bearing+.062);
        for(let i=-9;i<=9;i++){
            const angle=a+i*.064,r=i%3?230:237;
            line(c,cos(angle)*226,sin(angle)*226,cos(angle)*r,sin(angle)*r,'#c7ecffc0',1.2);
        }
    }
    c.restore();
}
// The same silhouettes label carriers, pickups, the HUD and pause legend.
function symbol(c,k,x,y,r=1){
    const col=loot[k][1];
    c.save();c.translate(x,y);c.scale(r,r);
    c.lineCap='round';c.lineJoin='round';
    const path=(pts,width=3)=>trace(c,pts,col,width);
    switch(k){
        case 'S':
            for(const d of [-1,0,1])path([d*4,11,d*12,d?-8:-14],4);
            break;
        case 'L':
            path([-6,-4,0,-14,6,-4]);path([0,-12,0,14],4);
            path([-9,1,-9,11],2);path([9,1,9,11],2);break;
        case 'T':
            circle(c,0,0,10,col,2.5);circle(c,0,0,3,col);
            for(let i=0;i<4;i++){path([0,-8,0,-15],2);c.rotate(PI/2);}break;
        case 'W':
            for(const d of [-1,1])path([-13,d*6,-7,d*8,7,-d*8,13,-d*6]);break;
        case 'B':
            circle(c,0,0,6,col,3);
            for(let i=0;i<8;i++){path([0,-11,0,-15],2.5);c.rotate(PI/4);}break;
        case 'R':
            for(const h of [-7,3,13])path([-10,h,0,h-7,10,h]);break;
        case 'M':
            path([-4,7,-4,-5,0,-14,4,-5,4,7,-4,7],2.5);
            path([-4,0,-10,9,-4,7]);path([4,0,10,9,4,7]);path([0,11,0,15]);break;
        case 'F':
            for(const d of [-1,0,1]){
                const x=9*d,y=d?-4:-13;
                path([x-3,y+6,x,y,x+3,y+6],2.6);path([x,y+5,x,y+15],2.6);
            }
            break;
        case 'X':
            path([0,-13,-8,0,0,11,8,0,0,-13],2.5);
            for(const d of [-1,1])path([d*10,-10,d*15,0,d*10,10],2.2);
            circle(c,0,0,3,col);break;
        case 'H':path([0,-13,12,-8,10,4,6,10,0,14,-6,10,-10,4,-12,-8,0,-13]);break;
        case 'A':trace(c,[3,-16,-11,2,-1,2,-4,16,11,-3,2,-3],col,1,true);break;
        case 'D':label(c,'×2',0,1,23,col,'center',700);break;
        case 'P':label(c,'P',0,1,26,col,'center',700);break;
        case '+':path([-11,0,11,0],6);path([0,-11,0,11],6);break;
    }
    c.restore();
}
function pickup(c,k,x,y,t){
    const [name,col]=loot[k];
    glow(c,x,y,55,55,col);
    circle(c,x,y,24,ink);
    circle(c,x,y,23,col,2);
    for(const a of [t,-PI+t])circle(c,x,y,29,col,2,a,a+1.32);
    symbol(c,k,x,y);
    glass(c,x-31,y-60,62,25,null,8);
    label(c,name,x,y-47,16,col,'center',600);
}
function weaponPanel(c,x,slot,key,level){
    const [name,col]=loot[key];
    glass(c,x,937,193,49);
    symbol(c,key,x+24,962,.74);
    label(c,slot,x+57,962,15,muted);
    label(c,name,x+102,962,20,col,'center',600);
    label(c,level===5?'MAX':'LV.'+level,x+157,954,15,level===5?'#ffdf83':cream,'center',600);
    for(let j=0;j<5;j++)rect(c,x+134+10*j,967,7.3,5,1.4,j<level?(level===5?'#ffc95e':col):'#2a5066');
}
function battlePanel(c,g,mouse,w,h){
    const health=g.hp<=30?'#ff7254':'#75f2d2';
    fade(c,w,500-h/2,h/2-383,'#011425c9','#01142500');
    glass(c,21,17,288,54);
    trace(c,[49,54,58,33,67,54,58,50],health,1,true);
    rect(c,81,41,153,6,3,'#94c6d335');
    if(g.hp)rect(c,81,41,153*g.hp/100,6,3,health);
    label(c,String(g.hp),268,45,24,health,'center',600);
    glass(c,369,17,262,54);
    label(c,'0'+g.stage,411,45,24,ice,'center',600);
    label(c,'/ 0'+lastStage,452,46,18,muted);
    line(c,484,35,484,54,'#6897a7',1);
    label(c,names[g.stage],555,44,22);
    glass(c,691,17,208,54);
    label(c,'得分',734,44,18,muted);
    label(c,points(g.score),824,46,24);
    glass(c,919,17,58,54,mouse.key==='pause'?ice:undefined);
    for(const d of [-5,5])rect(c,945+d,34,5,20,2,cream);
    if(mouse.key==='pause')line(c,922,74,922+52*mouse.progress,74,ice,3);
    if(g.boss){
        const b=g.boss,len=288,guard=g.time<b.guard;
        glass(c,192,83,616,42,'#ffac8361');
        label(c,bosses[g.stage],260,104,19,'#ffe5d4');
        rect(c,324,100,len,8,4,'#6d3e4c');
        rect(c,324,100,len*b.hp/b.max,8,4,guard?'#b2deff':'#ff8467');
        for(const f of [.34,.68])line(c,324+len*f,98,324+len*f,110,ink,2.8);
        label(c,'0'+b.phase+'   /   '+motifs[g.stage][b.phase-1],708,105,18,ember);
    }else if(g.mode==='wave'){
        rect(c,386,78,228,3,1.5,'#011523a0');
        rect(c,386,78,228*g.time/g.lane.end,3,1.5,ice);
    }
    weaponPanel(c,21,'主炮',g.gun,g.level);
    weaponPanel(c,225,'副炮',g.missile,g.missileLevel);
    glass(c,765,937,212,49);
    label(c,g.streak?'无伤连击   × '+g.streak:'击落    '+g.count,871,962,20);
    if(g.noteTime>0){
        c.save();c.globalAlpha=Math.min(1,g.noteTime*4);
        glass(c,437,937,310,49);label(c,g.notice,592,962,20,g.tint);c.restore();
    }else if(g.shield||g.rapid||g.double){
        const buffs=[];
        if(g.shield)buffs.push(['H','× '+g.shield]);
        if(g.rapid)buffs.push(['A',Math.ceil(g.rapid)+'s']);
        if(g.double)buffs.push(['D',Math.ceil(g.double)+'s']);
        const left=592-buffs.length*50;
        glass(c,left,937,100*buffs.length,49);
        buffs.forEach(([k,v],i)=>{
            symbol(c,k,left+29+100*i,962,.8);label(c,v,left+65+100*i,963,19);
        });
    }
}
function objects(c,g){
    c.lineCap='round';
    fxBoss(c,g);
    for(const p of g.missiles)fxMissile(c,p);
    for(const p of g.shots){
        const beam=p.kind==='L',arc=p.kind==='W',heavy=p.kind==='B',rapid=p.kind==='R';
        const col=p.kind==='S'?'#75d5ff':loot[p.kind][1];
        const len=beam?76:arc?49:rapid?24:34;
        const k=len/hypot(p.vx,p.vy),x=p.x-p.vx*k,y=p.y-p.vy*k;
        const trail=c.createLinearGradient(x,y,p.x,p.y);
        trail.addColorStop(0,col+'00');trail.addColorStop(.76,col);trail.addColorStop(1,cream);
        line(c,x,y,p.x,p.y,col+'21',(beam?14:heavy?16:8)*(p.top?1.45:1));
        line(c,x,y,p.x,p.y,trail,(beam?6:heavy?9:4)*(p.top?1.33:1));
        line(c,(x+p.x)/2,(y+p.y)/2,p.x,p.y,cream,beam?2.6:1.8);
        if(arc){
            const radius=p.top?30:18;
            circle(c,p.x,p.y+5,radius,col,3,-2.72,-.42);
            circle(c,p.x,p.y+5,radius-4,cream,1.2,-2.52,-.62);
        }
        if(heavy||beam||arc)glow(c,p.x,p.y,heavy?24:12,heavy?27:15,col);
        if(heavy){
            circle(c,p.x,p.y,7,'#ffffd5');
            circle(c,p.x,p.y,11,col,1.5);
        }
    }
    for(const e of g.foes){
        if(e.armed&&e.salvos>0&&e.y<666){
            if(e.heavy&&e.lockAngle!==undefined){
                const {x,y}=mount(e,g.clock),f=clamp(1-e.fire/.9,0,1);
                const ax=x,ay=y+e.fire*e.vy;
                line(c,x,y,ax,ay,'#ff7859ac',2.3);
                circle(c,ax,ay,5,'#ffcca2',1.8);
                c.save();c.setLineDash([11,9]);
                line(c,ax,ay,ax+sin(e.lockAngle)*980,ay+cos(e.lockAngle)*980,'#ff3969bb',2.7);
                c.restore();
                glow(c,x,y,38,38,'#ff1553');
                circle(c,x,y,8+f*8,'#fff2b9',2);
                circle(c,x,y,22,'#ff3653',3,-PI/2,2*PI*f-PI/2);
                rect(c,x-46,y-66,92,24,6,'#4d0928','#ff766b');
                label(c,'重弹  −80',x,y-53,17,'#fff4bf','center',700);
            }else if(e.fire<.33){
                const k=clamp(1-e.fire/.33,0,1);
                for(const d of e.elite?[-1,1]:[0]){
                    const m=mount(e,g.clock,d);
                    glow(c,m.x,m.y,12+16*k,10+9*k,'#ff501b');
                    circle(c,m.x,m.y,2+3*k,'#fff5cf');
                }
            }
        }
        if(e.k==='Supply'){
            const color=loot[e.drop][1];
            for(const a of [-.56,PI-.56])circle(c,e.x,e.y,51,color,2,a,a+1.12);
            circle(c,e.x,e.y,16,ink);symbol(c,e.drop,e.x,e.y,.8);
        }else if(e.elite){
            line(c,e.x-29,e.y-51,e.x+29,e.y-51,'#102233',5);
            line(c,e.x-29,e.y-51,e.x-29+58*e.hp/e.max,e.y-51,ember,3);
            trace(c,[e.x-6,e.y-61,e.x,e.y-57,e.x+6,e.y-61],'#ffcd70',2.5);
        }
    }
    fxBursts(c,g);
    for(const d of g.drops)pickup(c,d.k,d.x,d.y,d.t*1.9);
    c.lineCap='butt';
}
function threat(c,g){
    for(const b of g.beams)fxLaser(c,b,g.stage);
    for(const p of g.danger)fxRound(c,g,p);
}
function loadoutGuide(c,g){
    glass(c,70,82,860,596,'#7bcbd758',24);
    label(c,'航行暂停',500,138,38);
    label(c,'移动鼠标躲避敌弹，靠近补给拾取。红色菱芯重弹扣 80 点生命。',500,188,18,'#ffccaa');
    function row(header,keys,y,current){
        label(c,header,112,y,19,ice,'left',600);
        const start=112+c.measureText(header).width+16;
        line(c,start,y,888,y,'#779fb35a',1);
        [...keys].forEach((k,i)=>{
            const [text,col,desc]=loot[k],x=105+790*(i+.5)/keys.length,cy=y+54;
            if(k===current)rect(c,x-59,cy-32,118,111,12,col+'14',col+'6a');
            circle(c,x,cy,23,ink);circle(c,x,cy,23,col,1.5);symbol(c,k,x,cy,.94);
            label(c,text,x,cy+43,20,cream);label(c,desc,x,cy+66,16,muted);
        });
    }
    row('主炮    同类升级，换装保级，五级满级','SLTWBR',222,g.gun);
    row('导弹副炮    自动发射，拾取时换装并升级，五级满级','MFX',371,g.missile);
    row('战斗补给    击落敌机有机会掉落，首领战也有随机空投','P+HAD',521);
}
function hud(c,g,cursor,display,title,w,h,quiet){
    if(title){
        exhaust(c,g,display,true);
        if(quiet>0)for(const side of [-1,1]){
            exhaust(c,g,escort(display,g.clock,side,quiet),true);
        }
        if(quiet<1){
            c.globalAlpha=1-quiet;
            fade(c,w,500-h/2,h/2-186,'#001222aa','#00122200');
            fade(c,w,695,h/2-195,'#00182900','#0014269c');
            compass(c,g);logo(c,g,cursor);
        }
        if(quiet>0){
            c.globalAlpha=quiet*.89;
            glass(c,397,725,206,50,'#99e6e57c',25);
            trace(c,[428,758,435,742,442,758,435,755],ice,1,true);
            label(c,g.mode==='lost'?'悬停重试':'悬停出击',520,750,20,ice);
        }
        c.globalAlpha=1;
        return;
    }
    for(const x of [5,995]){
        line(c,x,96,x,922,'#a4f9ff35',1);
        for(let i=0;i<21;i++){
            const y=105+i*40;
            line(c,x,y,x+(x<500?1:-1)*(i%5===0?15:7),y,'#bcecff8a',1);
        }
    }
    exhaust(c,g,display,false);
    if(g.mode!=='clear'){
        objects(c,g);threat(c,g);
        if(hypot(g.target-g.x,g.targetY-g.y)>24){
            c.setLineDash([5,11]);
            line(c,g.x,g.y,g.target,g.targetY,'#b3fdff70',1.5);c.setLineDash([]);
            circle(c,g.target,g.targetY,11,ice,1.5);
        }
        if(g.shield){
            const glass=c.createRadialGradient(g.x,g.y,23,g.x,g.y,50);
            glass.addColorStop(0,'#5cdfff00');glass.addColorStop(.86,'#5cdfff35');
            glass.addColorStop(1,'#bfffff80');circle(c,g.x,g.y,50,glass);
            for(let i=0;i<g.shield;i++)circle(c,g.x,g.y,46+5*i,loot.H[1],1.6);
            circle(c,g.x,g.y,50,'#ffffff',3.2,-2.63,-2.07);
        }
        if(g.hurt>0)circle(c,g.x,g.y,42,cream+'c0',2.3);
        circle(c,g.x,g.y,CORE+3,ink);
        circle(c,g.x,g.y,CORE,ice,2);circle(c,g.x,g.y,4,cream);
        if(g.flash>0){
            c.strokeStyle='rgba(255,89,59,'+g.flash*2+')';c.lineWidth=9;c.strokeRect(5,85,990,848);
        }
    }
    if(g.mode==='clear')fxBursts(c,g);
    battlePanel(c,g,cursor,w,h);
    const warn=g.mode==='alert',clear=g.mode==='clear';
    if(warn||(clear&&g.time>=.84)){
        glass(c,220,241,560,130,warn?'#ff946d':ice,19);
        const hint=['','引开扇射，留意双翼交剪','交叉潮后，寻找弹墙缺口','绕开光束，穿过旋转星轨',
            '冰棱会加速，分裂后留意交叉光束','避开三束激光，提防后排慢弹'];
        label(c,warn?'警报   /   '+bosses[g.stage]:'航线已突破',500,285,37,warn?ember:cream);
        label(c,warn?hint[g.stage]:g.stage===lastStage?'五关全通':'修复 25 点   /   下一站  '+names[g.stage+1],500,336,21,ice);
    }
    if(cursor.held){
        c.fillStyle='#03142abc';c.fillRect(500-w/2,500-h/2,w,h);
        loadoutGuide(c,g);
        launchButton(c,g,cursor);
    }
}
