// D-079-v3 • One animation clock. RobertDesk forwards positions only. Direct page uses pointermove.
export async function run(T,GLTFLoader,buffer,terrain){
    const world=document.querySelector('#world'),deck=document.querySelector('#deck');
    const web=window.chrome?.webview, note=document.querySelector('#note');
    const g=new Flight(),scene=new T.Scene(),camera=new T.OrthographicCamera(-500,500,500,-500,1,1300);
    camera.position.z=650;
    const ctx=deck.getContext('2d',{alpha:true});
    let sea,air,renderer,raf=0,paused=false,ready=false,fault=false,dead=false;
    let last=0,accum=0,since=0,scale=1,width=1,height=1,pulse=0,quiet=0,native4k=!web;
    const cursor={x:-1e4,y:-1e4,key:'',progress:0,held:false,locked:false};
    const listeners=new AbortController(),opt={signal:listeners.signal};
    function fail(category){
        if(dead||fault)return;
        fault=true;stop();
        note.hidden=false;note.textContent='场景已停止　·　请检查 WebGL 2 支持';
        web?.postMessage({type:'error',category});
    }
    function dispose(){
        if(dead)return;
        dead=true;stop();listeners.abort();
        web?.removeEventListener('message',message);
        sea?.dispose();air?.dispose();scene.clear();lamps.clear();renderer?.dispose();
        for(const image of Object.values(terrain))image.close();
    }
    function render(dt=0){
        if(fault||dead)return;
        const title=['idle','lost','won'].includes(g.mode);
        const focus=Math.abs(cursor.x-500)<220&&Math.abs(cursor.y-750)<135;
        if(!title)quiet=0;
        else quiet=clamp(quiet+(g.time>12&&!focus?dt*.82:-dt*4),0,1);
        const display=pilot(g,title,quiet);
        sea.update(cursor.held?0:dt,g.stage,pulse,quiet,camera.top,camera.right);
        air.draw(g,display,title,quiet);
        renderer.render(scene,camera);
        ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,deck.width,deck.height);
        const s=scale*deck.width/width;
        ctx.setTransform(s,0,0,s,(deck.width-1000*s)*.5,(deck.height-1000*s)*.5);
        hud(ctx,g,cursor,display,title,width/scale,height/scale,quiet);
    }
    function resize(){
        if(dead||fault||!air)return;
        width=Math.max(1,world.clientWidth);height=Math.max(1,world.clientHeight);
        // D-079-v3: accept 2x at 1920×1080 only when the host can validate the new buffer.
        const cap=native4k?Math.max(1.5,Math.min(2,Math.sqrt(3840*2160/(width*height)))):1.5;
        const dpr=Math.min(cap,Math.round((devicePixelRatio||1)*1e5)/1e5);
        renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
        deck.width=world.width;deck.height=world.height;
        scale=Math.min(width,height)/1000;
        camera.right=width/scale*.5;camera.left=-camera.right;
        camera.top=height/scale*.5;camera.bottom=-camera.top;
        camera.aspect=width/height;camera.updateProjectionMatrix();
        try{render()}catch(e){fail('resize');if(!web)console.error(e)}
    }
    function pointer(x,y){
        if(!Number.isFinite(x)||!Number.isFinite(y)||paused||dead||document.hidden)return;
        cursor.x=(x-.5)*width/scale+500;cursor.y=(y-.5)*height/scale+500;
        if(x>=0&&x<=1&&y>=0&&y<=1&&!cursor.held&&buttonAt(g,cursor)!=='pause'&&
            ['wave','boss','alert','clear'].includes(g.mode))g.aim(cursor.x,cursor.y);
    }
    function message({data:m}){
        if(!m||dead||fault)return;
        if(m.type==='scene-state'&&m.native4k===true&&!native4k){
            native4k=true;
            if(ready&&devicePixelRatio>1.5)resize();
        }
        if(m.type==='pointer')pointer(m.x,m.y);
        if(m.type==='opacity'&&Number.isFinite(m.value))document.body.style.opacity=clamp(m.value,0,1);
        if(m.type==='group-changed')pulse=Math.max(pulse,m.isSubgroup?.55:1);
        if(m.type==='pause')pause();
        if(m.type==='resume')resume();
    }
    function actions(dt){
        const c=cursor;
        let key=buttonAt(g,c);
        if(c.locked){if(!key)c.locked=false;key='';}
        if(c.key!==key){c.progress=0;c.key=key;}
        if(!key)return;
        c.progress+=dt/(key==='pause'?.58:.76);
        if(c.progress<1)return;
        c.progress=0;c.locked=true;c.key='';
        if(key==='pause'){c.held=true;return;}
        if(key==='home'){
            c.held=false;
            const best=g.best,clock=g.clock;
            Object.assign(g,new Flight(),{best,clock});
            return;
        }
        if(key==='resume'){c.held=false;g.aim(g.x,g.y);g.hurt=Math.max(.85,g.hurt);return;}
        g.start(key==='retry');
        g.aim(c.x,c.y);
    }
    function frame(now){
        raf=0;
        if(!ready||dead||fault||paused||document.hidden)return;
        const delta=last===null?0:Math.min(.1,(now-last)*.001);
        last=now;accum+=delta;since+=delta;
        // Allow 1 ms of display-clock jitter while retaining the time debt.
        // This avoids alternating late/early draws at a 60 Hz refresh rate.
        if(accum+.001>=1/30||delta===0){
            if(delta>0)accum-=Math.floor((accum+.001)*30)/30;
            const dt=since;since=0;
            actions(dt);
            pulse=Math.max(0,pulse-dt*1.1);
            if(!cursor.held&&cursor.key!=='pause'){
                const was=g.mode;
                remainder+=dt;
                while(remainder+1e-8>=DT){g.tick();remainder-=DT;}
                if(was!==g.mode&&['lost','won'].includes(g.mode))cursor.locked=!!buttonAt(g,cursor);
            }
            try{render(dt)}catch(e){fail('draw');if(!web)console.error(e)}
        }
        schedule();
    }
    let remainder=0;
    function schedule(){
        if(!raf&&ready&&!dead&&!fault&&!paused&&!document.hidden)raf=requestAnimationFrame(frame);
    }
    function stop(){
        if(raf)cancelAnimationFrame(raf);
        raf=0;last=null;accum=since=remainder=0;
        cursor.x=cursor.y=-1e4;cursor.progress=0;cursor.key='';
    }
    function pause(){paused=true;stop();}
    function resume(){paused=false;schedule();}
    window.robertDeskBackground={get frameId(){return raf},resize,dispose,pause,resume};
    window.addEventListener('pagehide',dispose,opt);
    window.addEventListener('resize',resize,opt);
    document.addEventListener('visibilitychange',()=>document.hidden?stop():schedule(),opt);
    if(web)web.addEventListener('message',message);
    else{
        window.addEventListener('pointermove',e=>pointer(e.clientX/width,e.clientY/height),opt);
        window.addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer(-10,-10)},opt);
        window.addEventListener('blur',pause,opt);window.addEventListener('focus',resume,opt);
    }
    world.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('webgl-context-lost')},opt);
    try{
        const context=world.getContext('webgl2',{alpha:false,antialias:true});
        if(!context){fail('webgl2-unavailable');dispose();return;}
        renderer=new T.WebGLRenderer({canvas:world,context,antialias:true,alpha:false});
        renderer.debug.onShaderError=(gl,p,v,f)=>{
            if(!web)console.error(gl.getShaderInfoLog(v),gl.getShaderInfoLog(f));
            fail('shader');
        };
        const gltf=await new GLTFLoader().parseAsync(buffer,'');
        if(dead||fault){
            gltf.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});return;
        }
        sea=createSea(T,scene,terrain);
        air=aviation(T,scene,gltf.scene);
        resize();
        if(fault||dead)return;
        last=null;ready=true;note.hidden=true;
        web?.postMessage({type:'ready'});schedule();
    }catch(error){dispose();throw error;}
}
