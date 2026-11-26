"use strict";(()=>{var ve=class{constructor(t,a){this.container=t;let o=`flask-clip-${a}`,e=`flask-grad-${a}`;t.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${o}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${e}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${o})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${e})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=t.querySelector(".flask-wave-front"),this.waveBackPath=t.querySelector(".flask-wave-back"),this.bubbleGroup=t.querySelector(".flask-bubble-layer"),this.steamGroup=t.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(t){this.animated=t,t?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(t,a=0){if(this.state={...this.state,...t},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+a+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(t=.85){this.energy=Math.min(1.6,this.energy+t);for(let a=0;a<4;a++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let t=this.container.getBoundingClientRect();return{x:t.left+t.width*.5,y:t.top+t.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let t=performance.now(),a=o=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let e=Math.min(.05,(o-t)/1e3);t=o,this.step(e),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(a):this.rafId=null};this.rafId=requestAnimationFrame(a)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(t){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,t*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,t)),this.phase+=t*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let a=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(o=>(o.y-=o.vy*t,o.x+=Math.sin(this.phase+o.y*.15)*6*t,o.y>a+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(o=>(o.x+=o.vx*t,o.y-=o.vy*t,o.r+=7*t,o.alpha-=.48*t,o.alpha>.02&&o.y>-18)),this.drawFrame(a)}drawFrame(t){let a=t||112-this.currentLevel*64,o=1.4+this.energy*3.2+this.state.agitation*2.2,e=(n,r)=>{let g=[];for(let h=10;h<=100;h+=6){let c=a+Math.sin(h*.095+this.phase+n)*o*r+Math.cos(h*.17-this.phase*.7+n)*(o*.42*r);g.push(`${h===10?"M":"L"} ${h.toFixed(1)} ${c.toFixed(1)}`)}return g.push("L 100 116 L 10 116 Z"),g.join(" ")};this.wavePath.setAttribute("d",e(0,1)),this.waveBackPath.setAttribute("d",e(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(255,255,255,${n.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(236,242,250,${n.alpha.toFixed(2)})" />`).join("")}},ye=class{constructor(t,a){this.canvas=t;let o=t.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=a?.isDark??this.detectDark(),t.style.cursor="pointer",t.addEventListener("click",this.onClick),t.addEventListener("mouseenter",this.onEnter),t.addEventListener("mousemove",this.onMove),t.addEventListener("mouseleave",this.onLeave),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=t=>{if(!this.animated)return;let a=this.canvas.getBoundingClientRect();if(a.width<=0)return;let o=((t.clientX-a.left)/a.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,o))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let t=document.documentElement,a=t.getAttribute("data-theme");return t.classList.contains("dark")||a==="dark"||a==="obsidian"?!0:!(t.classList.contains("light")||a==="light"||a==="crystal")}setTheme(t){this.isDark=t,this.render()}setPercent(t,a){let o=Math.max(0,Math.min(100,t)),e=Math.abs(o-this.targetPct);if(this.targetPct=o,this.animated=a,this.energy=Math.min(1.3,this.energy+(e>1?.55:.22)),!a){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<4&&o>6&&this.spawnBubbles(4),this.wake()}ripple(t=.65,a=3){this.animated&&(this.energy=Math.min(1.5,this.energy+t),this.tiltVel+=(Math.random()>.5?1:-1)*t*1.4,this.currentPct>4&&this.spawnBubbles(a),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave)}spawnBubbles(t){let a=this.canvas.clientWidth||72,o=this.canvas.clientHeight||136,e=Math.max(28,a-22),n=(a-e)/2,r=o-10;for(let g=0;g<t&&!(this.bubbles.length>=18);g++)this.bubbles.push({x:n+7+Math.random()*Math.max(8,e-14),y:r-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let t=performance.now(),a=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let e=Math.min(.05,Math.max(.004,(o-t)/1e3));t=o,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*5.2);let n=this.currentPct>1?.14:.05;this.energy=Math.max(n,this.energy*Math.pow(.32,e));let r=(this.targetTilt-this.tilt)*28;this.tiltVel=(this.tiltVel+r*e)*Math.pow(.14,e),this.tilt+=this.tiltVel*e,this.phase+=e*(2.1+this.energy*3.4);let g=this.canvas.clientHeight||136,h=14,c=g-10,s=Math.max(40,c-h),f=Math.max(.03,Math.min(.95,this.currentPct/100)),S=c-s*f;this.currentPct>8&&this.bubbles.length<10&&Math.random()<e*(1.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(v=>(v.y-=(v.vy+this.energy*14)*e,v.x+=Math.sin(this.phase*1.4+v.phase)*7*e,v.y>S+3)),this.render(),this.currentPct>1||Math.abs(this.targetPct-this.currentPct)>.12||this.energy>.08?this.rafId=requestAnimationFrame(a):this.rafId=null};this.rafId=requestAnimationFrame(a)}pickPalette(t){return t>=80?{top:"#fda4af",mid:"#f43f5e",bottom:"#be123c",backWave:"rgba(251, 113, 133, 0.36)",meniscus:"rgba(255, 228, 230, 0.92)",halo:"rgba(244, 63, 94, 0.34)"}:t>=58?{top:"#fde68a",mid:"#f59e0b",bottom:"#d97706",backWave:"rgba(251, 191, 36, 0.34)",meniscus:"rgba(254, 249, 195, 0.92)",halo:"rgba(245, 158, 11, 0.30)"}:{top:"#5eead4",mid:"#14b8a6",bottom:"#0284c7",backWave:"rgba(56, 189, 248, 0.32)",meniscus:"rgba(204, 251, 241, 0.94)",halo:"rgba(20, 184, 166, 0.30)"}}traceTestTube(t,a,o,e,n){let r=e/2,g=Math.max(o+8,n-r);t.beginPath(),t.moveTo(a,o),t.lineTo(a,g),t.arc(a+r,g,r,Math.PI,0,!0),t.lineTo(a+e,o),t.closePath()}render(){let t=Math.min(2,window.devicePixelRatio||1),a=this.canvas.clientWidth||72,o=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(a*t)||this.canvas.height!==Math.round(o*t))&&(this.canvas.width=Math.round(a*t),this.canvas.height=Math.round(o*t));let e=this.ctx;e.save(),e.scale(t,t),e.clearRect(0,0,a,o);let n=Math.max(30,Math.min(a-20,48)),r=(a-n)/2,g=r+n,h=14,c=o-10,s=Math.max(40,c-h),f=a/2,S=this.pickPalette(this.currentPct),v=Math.max(.03,Math.min(.95,this.currentPct/100)),O=c-s*v,k=e.createRadialGradient(f,Math.max(O+12,c-n*.45),2,f,c-n*.3,n*.95);k.addColorStop(0,S.halo),k.addColorStop(1,"rgba(0, 0, 0, 0)"),e.save(),e.globalAlpha=this.isDark?.95:.45,e.fillStyle=k,e.fillRect(0,0,a,o),e.restore(),this.traceTestTube(e,r,h,n,c),e.save(),e.clip();let y=e.createLinearGradient(r,0,g,0);this.isDark?(y.addColorStop(0,"rgba(255, 255, 255, 0.08)"),y.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),y.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),y.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(y.addColorStop(0,"rgba(255, 255, 255, 0.92)"),y.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),y.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),y.addColorStop(1,"rgba(255, 255, 255, 0.88)")),e.fillStyle=y,e.fillRect(r-2,h-2,n+4,s+6);let T=1.5+this.energy*3.1,l=d=>(d-f)*this.tilt;e.beginPath(),e.moveTo(r-2,c+4);for(let d=r-2;d<=g+2;d+=2.5){let b=O-1.2+l(d)*-.65+Math.sin(d*.13+this.phase+1.8)*(T*.72);e.lineTo(d,b)}e.lineTo(g+2,c+4),e.closePath(),e.fillStyle=S.backWave,e.fill();let w=e.createLinearGradient(0,O-4,0,c);w.addColorStop(0,S.top),w.addColorStop(.42,S.mid),w.addColorStop(1,S.bottom);let M=[];e.beginPath(),e.moveTo(r-2,c+4);for(let d=r-2;d<=g+2;d+=2){let b=O+l(d)+Math.sin(d*.115+this.phase)*T+Math.cos(d*.21-this.phase*.72)*(T*.34);M.push({x:d,y:b}),e.lineTo(d,b)}e.lineTo(g+2,c+4),e.closePath(),e.fillStyle=w,e.fill();let z=e.createRadialGradient(f-2,c-7,1,f,c-6,n*.56);if(z.addColorStop(0,"rgba(255, 255, 255, 0.34)"),z.addColorStop(1,"rgba(255, 255, 255, 0)"),e.fillStyle=z,e.fillRect(r,c-n,n,n),M.length>2){e.beginPath(),e.moveTo(M[0].x,M[0].y+.4);for(let d=1;d<M.length;d++)e.lineTo(M[d].x,M[d].y+.4);e.strokeStyle=S.meniscus,e.lineWidth=1.65,e.stroke()}for(let d of this.bubbles)e.beginPath(),e.arc(d.x,d.y,d.r,0,Math.PI*2),e.fillStyle=`rgba(255, 255, 255, ${(d.alpha*.42).toFixed(2)})`,e.fill(),e.strokeStyle=`rgba(255, 255, 255, ${d.alpha.toFixed(2)})`,e.lineWidth=.8,e.stroke();let Q=e.createLinearGradient(r+3,0,r+13,0);Q.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),Q.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),Q.addColorStop(1,"rgba(255,255,255,0)"),e.fillStyle=Q,e.fillRect(r+3,h+4,10,s-12),e.beginPath(),e.moveTo(g-4.2,h+6),e.lineTo(g-4.2,c-n*.48),e.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",e.lineWidth=1.15,e.lineCap="round",e.stroke(),e.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",e.lineWidth=1;for(let d of[.25,.5,.75]){let b=Math.round(c-s*d)+.5,x=d===.5?9:5.5;e.beginPath(),e.moveTo(g-x-2,b),e.lineTo(g-2,b),e.stroke()}e.restore(),this.traceTestTube(e,r,h,n,c),e.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",e.lineWidth=1.45,e.stroke();let Z=n+7,re=f-Z/2;e.beginPath(),e.roundRect(re,h-4.5,Z,5.5,2.8);let G=e.createLinearGradient(re,0,re+Z,0);this.isDark?(G.addColorStop(0,"rgba(226, 232, 240, 0.32)"),G.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),G.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),G.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(G.addColorStop(0,"rgba(148, 163, 184, 0.38)"),G.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),G.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),G.addColorStop(1,"rgba(148, 163, 184, 0.42)")),e.fillStyle=G,e.fill(),e.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",e.lineWidth=1,e.stroke();let le=`${Math.round(this.currentPct)}%`;e.font='700 12px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let ue=e.measureText(le).width,oe=Math.max(34,ue+10),ne=19,he=h+s*.46-ne/2;e.beginPath(),e.roundRect(f-oe/2,he,oe,ne,9.5),e.fillStyle=this.isDark?"rgba(11, 14, 22, 0.62)":"rgba(255, 255, 255, 0.78)",e.fill(),e.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",e.lineWidth=.9,e.stroke(),e.fillStyle=this.isDark?"#f8fafc":"#0f172a",e.textAlign="center",e.textBaseline="middle",e.fillText(le,f,he+ne/2+.5),e.restore()}};var te=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Pe=[{symbol:"H",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Hydrogen \xB7 Flash Lite",matchRegex:/flash[-_\s]?lite|hydrogen/i},{symbol:"He",tone:"mint",color:"#22d3ee",accent:"#7dd3fc",displayName:"Helium \xB7 \u8F7B\u5FEB\u6A21\u578B",matchRegex:/helium|2\.5.*flash/i},{symbol:"C",tone:"violet",color:"#a46ff2",accent:"#d2b4ff",displayName:"Carbon \xB7 Claude \u7CFB\u5217",matchRegex:/claude|sonnet|opus/i},{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Neon \xB7 Gemini 4 Pro / Neon",matchRegex:/neon|gemini.*pro/i},{symbol:"Ar",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Argon \xB7 Gemini 4 Flash / Argon",matchRegex:/argon|flash/i},{symbol:"Kr",tone:"violet",color:"#a478f0",accent:"#cfb6ff",displayName:"Krypton \xB7 \u9AD8\u9636\u63A8\u7406",matchRegex:/krypton|opus|thinking/i},{symbol:"Xe",tone:"amber",color:"#f4c86a",accent:"#fae0a0",displayName:"Xenon \xB7 GPT / \u7B2C\u4E09\u65B9",matchRegex:/gpt|o3|o4|xenon/i}],ke=new Set(Pe.map(m=>m.symbol)),ae=new Map(Pe.map(m=>[m.symbol,m])),Me=new Set(["Li","Na","K","Rb","Cs","Fr"]),Se=new Set(["F","Cl","Br","I","At","Ts"]),Ie=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),He=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),Be=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Fe=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function ze(m){return He.has(m)?"radioactive":ke.has(m)?"core":Me.has(m)?"alkali":Se.has(m)?"halogen":Ie.has(m)?"noble":Be.has(m)?"metal":"other"}var be=Fe.map(([m,t,a,o,e,n,r,g,h])=>({z:m,symbol:t,zhName:a,enName:o,mass:e,row:n,col:r,family:ze(t),familyLabel:g,intro:h,radioactive:He.has(t),heavy:Be.has(t)}));var we=class{constructor(t,a){this.callbacks=a;t.innerHTML=`
      <div class="mlab-shell">
        <div class="mlab-trigger-bar">
          <div class="mlab-trigger-left">
            <span class="mlab-sparkle" aria-hidden="true">\u2726</span>
            <span class="mlab-trigger-label">Model lab \xB7 118 \u683C\u5143\u7D20\u5468\u671F\u8868\u914D\u989D\u5B9E\u9A8C\u53F0</span>
          </div>
          <div class="mlab-trigger-right">
            <span class="mlab-stability-pill is-calm">\u72B6\u6001\uFF1A\u7A33\u5B9A</span>
            <button type="button" class="mlab-active-pill" title="\u5F53\u524D\u5B9E\u9A8C\u53F0\u6FC0\u6D3B\u6A21\u578B">
              <span class="mlab-pill-sym">H</span>
              <span class="mlab-pill-name">Hydrogen</span>
              <span class="mlab-pill-caret">\u2228</span>
            </button>
          </div>
        </div>

        <div class="mlab-panel" data-heat="low" data-stability="calm">
          <div class="mlab-panel-head">
            <span class="mlab-sparkle">\u2726</span>
            <span class="mlab-head-title">Model lab</span>
            <span class="mlab-head-hint">\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1\u4E0E\u5B9E\u65F6\u989D\u5EA6 \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206\u5B9E\u9A8C\u53F0</span>
          </div>

          <div class="mlab-table-wrap">
            <div class="mlab-grid mlab-main-grid">
              <div class="mlab-recess">
                <div class="mlab-recess-brand">Gemini 4</div>
                <div class="mlab-recess-sub">\u6ED1\u52A8\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD\u4E0E\u672C\u673A\u771F\u5B9E\u4F59\u91CF</div>
                <div class="mlab-bio-card" hidden></div>
              </div>
            </div>
            <div class="mlab-grid mlab-f-grid"></div>
          </div>

          <div class="mlab-console">
            <div class="mlab-flask-slot" data-heat="low">
              <div class="mlab-burner-glow" aria-hidden="true"></div>
              <div class="mlab-flask-mount"></div>
            </div>
            <div class="mlab-controls">
              <div class="mlab-slots-row" aria-label="\u5143\u7D20\u914D\u65B9\u69FD\u4F4D"></div>
              <div class="mlab-heat-row">
                <span class="mlab-heat-label">Heat</span>
                <div class="mlab-heat-seg" role="group" aria-label="\u63A8\u7406\u529B\u5EA6">
                  ${te.map(e=>`<button type="button" class="mlab-heat-btn ${e.id==="low"?"is-active":""}" data-heat="${e.id}" title="${e.desc}">${e.label}</button>`).join("")}
                </div>
                <button type="button" class="mlab-chaos-btn" title="\u968F\u673A\u4E71\u9009 5 \u9897\u4E0D\u7A33\u5B9A\u5143\u7D20\u89E6\u53D1\u70B8\u7089">\u{1F3B2} \u4E71\u914D</button>
                <button type="button" class="mlab-clear-btn" title="\u6E05\u7A7A\u914D\u65B9\u69FD">\u6E05\u7A7A</button>
              </div>
            </div>
            <div class="mlab-action-col">
              <button type="button" class="mlab-brew-btn" data-heat="low">Brew</button>
            </div>
          </div>

          <div class="mlab-birth-toast" hidden></div>
        </div>
      </div>
    `,this.panelEl=t.querySelector(".mlab-panel"),this.badgeBtnEl=t.querySelector(".mlab-active-pill"),this.stabilityPillEl=t.querySelector(".mlab-stability-pill"),this.recessTitleEl=t.querySelector(".mlab-recess-brand"),this.recessSubEl=t.querySelector(".mlab-recess-sub"),this.bioCardEl=t.querySelector(".mlab-bio-card"),this.slotsEl=t.querySelector(".mlab-slots-row"),this.brewBtnEl=t.querySelector(".mlab-brew-btn"),this.toastEl=t.querySelector(".mlab-birth-toast"),this.flaskSlotEl=t.querySelector(".mlab-flask-slot");let o=t.querySelector(".mlab-flask-mount");this.flask=new ve(o,"mlab"),this.buildGrid(),this.renderSlots(),this.bindControls()}models=[];modelBySymbol=new Map;slots=[];heat="low";brewing=!1;activeBadgeSymbol="H";activeModelTitle="Hydrogen";flask=null;vialAnimated=!0;cellByCoord=new Map;panelEl;badgeBtnEl;recessTitleEl;recessSubEl;bioCardEl;slotsEl;brewBtnEl;toastEl;stabilityPillEl;flaskSlotEl;setAnimated(t){this.vialAnimated=t,this.flask?.setAnimated(t)}setModels(t){this.models=t,this.modelBySymbol.clear();for(let[a,o]of ae.entries()){let e=t.find(n=>o.matchRegex.test(`${n.label} ${n.modelId}`));e&&this.modelBySymbol.set(a,e)}this.refreshElementBadges()}destroy(){this.flask?.destroy()}evaluateStability(){let t=this.slots.length;if(t===0)return{unstable:!1,level:"calm",reason:"\u7A33\u5B9A"};let a=this.slots.filter(c=>c.radioactive).length,o=this.slots.filter(c=>!ke.has(c.symbol)).length,e=this.slots.some(c=>Me.has(c.symbol)),n=this.slots.some(c=>Se.has(c.symbol)||c.symbol==="H"||c.symbol==="O"),r=new Set(this.slots.map(c=>c.symbol)).size,g=new Set(this.slots.map(c=>c.family)).size,h=this.heat==="high"||this.heat==="xhigh";return a>=2||a>=1&&h&&t>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:e&&n?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u4E0E\u5364\u7D20/\u6C22\u6C27\u5267\u70C8\u653E\u70ED"}:o>=3||t>=4&&r>=3&&o>=2?{unstable:!0,level:"critical",reason:"\u6DF7\u6742\u5143\u7D20\u6676\u683C\u574D\u584C"}:t>=4&&g>=3?{unstable:!0,level:"critical",reason:"\u591A\u65CF\u5143\u7D20\u4EA4\u53C9\u5931\u7A33"}:o>=2||a===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3 \xB7 \u518D\u6DFB\u5F02\u65CF\u5143\u7D20\u5C06\u5931\u7A33"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let t=this.evaluateStability();return this.panelEl.dataset.stability=t.level,this.brewBtnEl.classList.toggle("is-danger",t.unstable),this.brewing||(this.brewBtnEl.textContent=t.unstable?"Brew \u26A1":"Brew"),this.stabilityPillEl.className=`mlab-stability-pill is-${t.level}`,this.stabilityPillEl.textContent=t.level==="critical"?`\u26A0 \u5931\u7A33\uFF1A${t.reason}`:`\u72B6\u6001\uFF1A${t.reason}`,t}buildGrid(){let t=this.panelEl.querySelector(".mlab-main-grid"),a=this.panelEl.querySelector(".mlab-f-grid");for(let o of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let e=document.createElement("div");e.className="mlab-range-marker",e.style.gridRow=String(o.row),e.style.gridColumn=String(o.col),e.textContent=o.text,t.appendChild(e)}for(let o of be){let e=document.createElement("button");e.type="button",e.className="mlab-cell",e.dataset.symbol=o.symbol,e.textContent=o.symbol;let n=ae.get(o.symbol);n&&(o.symbol==="H"||o.symbol==="C"||o.symbol==="Ar"||o.symbol==="Ne"||o.symbol==="Kr")?e.classList.add("is-featured",`tone-${n.tone}`):o.radioactive&&e.classList.add("is-radioactive"),o.row<=7?(e.style.gridRow=String(o.row),e.style.gridColumn=String(o.col),t.appendChild(e)):(e.style.gridRow=String(o.row-7),e.style.gridColumn=String(o.col),a.appendChild(e)),this.cellByCoord.set(`${o.row}:${o.col}`,e),e.addEventListener("mouseenter",()=>this.onHoverElement(o)),e.addEventListener("focus",()=>this.onHoverElement(o)),e.addEventListener("click",()=>this.onPickElement(o,e))}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1;let o=this.evaluateStability();o.level==="critical"?(this.recessTitleEl.textContent="\u26A1 \u8B66\u544A\uFF1A\u914D\u65B9\u5931\u7A33",this.recessSubEl.textContent=`${o.reason} \xB7 \u70B9\u51FB Brew \u26A1 \u5C06\u5F15\u7206\u5B9E\u9A8C\u53F0\uFF01`):(this.recessTitleEl.textContent="Gemini 4",this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206")})}refreshElementBadges(){for(let t of this.panelEl.querySelectorAll(".mlab-cell")){let a=t.dataset.symbol||"",o=this.modelBySymbol.get(a),e=be.find(n=>n.symbol===a);if(o&&e){let n=o.remainingPercent!==null?`${o.remainingPercent}%`:"\u672A\u77E5";t.title=`${e.zhName} (${a}) \u2192 ${o.label} (\u5269\u4F59 ${n})`}else e&&(t.title=`#${e.z} ${e.zhName} (${e.enName})`)}this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u70B9\u51FB\u4EFB\u610F\u5143\u7D20\u6295\u6599\u81F3\u4E0B\u65B9\u70E7\u74F6"}onHoverElement(t){let a=ae.get(t.symbol),o=this.modelBySymbol.get(t.symbol),e=t.radioactive?"tone-radio":a?`tone-${a.tone}`:"tone-neutral",n=o?`<div class="mlab-bio-quota">\u7ED1\u5B9A\u6A21\u578B\uFF1A<strong>${o.label}</strong> \xB7 \u5269\u4F59 <span class="mono">${o.remainingPercent!==null?`${o.remainingPercent}%`:"\u672A\u77E5"}</span></div>`:a?`<div class="mlab-bio-quota">\u63A8\u8350\u6838\u5FC3\u5143\u7D20\uFF1A${a.displayName}</div>`:"";this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
      <div class="mlab-bio-badge ${e}">
        <span class="mlab-bio-z">${t.z}</span>
        <span class="mlab-bio-sym">${t.symbol}</span>
      </div>
      <div class="mlab-bio-body">
        <div class="mlab-bio-head">
          <strong>${t.zhName}</strong>
          <span class="mlab-bio-en">${t.enName}</span>
          <span class="mlab-bio-tag">${t.familyLabel}</span>
          <span class="mlab-bio-mass mono">${t.mass}</span>
        </div>
        <div class="mlab-bio-intro">${t.intro}</div>
        ${n}
      </div>
    `}triggerGridRipple(t){if(this.vialAnimated)for(let a of be){if(a.symbol===t.symbol)continue;let o=Math.hypot(a.row-t.row,a.col-t.col);if(o>3.2)continue;let e=this.cellByCoord.get(`${a.row}:${a.col}`);if(!e)continue;let n=Math.round(o*40);window.setTimeout(()=>{e.classList.add("is-ripple-pulse"),window.setTimeout(()=>e.classList.remove("is-ripple-pulse"),280)},n)}}onPickElement(t,a){if(this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(t),a.classList.add("is-picked-flash"),window.setTimeout(()=>a.classList.remove("is-picked-flash"),240),this.triggerGridRipple(t);let o=ae.get(t.symbol),e=t.radioactive?"#c8c946":t.family==="alkali"?"#fb7185":t.family==="halogen"?"#38bdf8":o?.color||"#8aa4d6";this.vialAnimated?this.launchParabolaDrop(a,t.symbol,e,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.updateStabilityUi()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let t=be.filter(o=>!ke.has(o.symbol)),a=[];for(let o=0;o<5;o++)a.push(t[Math.floor(Math.random()*t.length)]);a.forEach((o,e)=>{window.setTimeout(()=>{if(this.brewing)return;let n=this.cellByCoord.get(`${o.row}:${o.col}`);n&&this.onPickElement(o,n)},e*95)})}launchParabolaDrop(t,a,o,e){if(!this.flask){e();return}let n=t.getBoundingClientRect(),r=n.left+n.width/2,g=n.top+n.height/2,h=this.flask.getMouthClientPoint(),c=h.x,s=h.y,f=document.createElement("div");f.className="mlab-fly-drop",f.textContent=a,f.style.left=`${r}px`,f.style.top=`${g}px`,f.style.setProperty("--drop-color",o),document.body.appendChild(f);let S=performance.now(),v=360,O=(r+c)*.5,k=Math.min(g,s)-48,y=T=>{let l=Math.min(1,(T-S)/v);if(l<.24){let w=l/.24;f.style.transform=`translate(-50%, -50%) scale(${1+w*.18}) rotate(${w*14}deg)`,f.style.borderRadius="6px"}else{let w=(l-.24)/.76,M=1-Math.pow(1-w,2.2),z=1-M,Q=z*z*r+2*z*M*O+M*M*c,Z=z*z*g+2*z*M*k+M*M*s;f.style.left=`${Q}px`,f.style.top=`${Z}px`,f.style.transform=`translate(-50%, -50%) scale(${1.18-M*.72})`,f.style.borderRadius=`${6+M*20}px`,M>.35&&(f.textContent="")}l<1?requestAnimationFrame(y):(f.remove(),e())};requestAnimationFrame(y)}syncFlaskFromSlots(t){let a=this.slots.length,o=this.evaluateStability(),e=a===0?.14:Math.min(.78,.16+a*.115),n="#3cc69e",r="#7be8c7";if(o.level==="critical")n="#d9c638",r="#f7fa8c";else if(o.level==="volatile")n="#f59e0b",r="#fde68a";else if(this.heat==="xhigh"&&a===0)n="#c084fc",r="#f0abfc";else if(a>0){let g=ae.get(this.slots[a-1].symbol);n=g?.color||"#6e8ec8",r=g?.accent||"#a4c2f4"}this.flask?.update({level:e,color:n,accentColor:r,agitation:o.level==="critical"?.68:this.heat==="xhigh"?.42:o.level==="volatile"?.35:.14,bubbleRate:o.level==="critical"?.88:this.heat==="xhigh"?.58:o.level==="volatile"?.45:.16,steamRate:o.level==="critical"?.75:this.heat==="xhigh"?.45:o.level==="volatile"?.25:0},t?.8:0),t&&this.flask?.splash(.85)}renderSlots(){let t=[];for(let a=0;a<5;a++){let o=this.slots[a];if(!o)t.push('<div class="mlab-slot is-empty"></div>');else{let e=ae.get(o.symbol),n=o.radioactive?"tone-radio":e?`tone-${e.tone}`:o.family==="alkali"?"tone-coral":"tone-neutral";t.push(`<button type="button" class="mlab-slot is-filled ${n}" data-slot-idx="${a}" title="\u70B9\u51FB\u79FB\u9664 ${o.zhName} (${o.symbol})">${o.symbol}</button>`)}}this.slotsEl.innerHTML=t.join("");for(let a of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))a.addEventListener("click",()=>{if(this.brewing)return;let o=Number(a.dataset.slotIdx);Number.isInteger(o)&&(this.slots.splice(o,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())})}bindControls(){let t=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let a of t)a.addEventListener("click",()=>{if(this.brewing)return;let o=a.dataset.heat||"low";this.heat=o,this.panelEl.dataset.heat=o,this.brewBtnEl.dataset.heat=o,this.flaskSlotEl.dataset.heat=o;for(let e of t)e.classList.toggle("is-active",e.dataset.heat===o);this.syncFlaskFromSlots(!1),this.updateStabilityUi()});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew()})}resolveBrewOutcome(){let t=this.evaluateStability();if(t.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u7D27\u6025\u91CD\u7F6E \xB7 Hydrogen",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:t.reason};let a=this.slots.map(n=>n.symbol),o=this.heat==="high"||this.heat==="xhigh";if(a.includes("Kr")||a.includes("Ar")&&o){let n=this.modelBySymbol.get("Kr")||this.modelBySymbol.get("C");return{symbol:"Kr",name:n?.label||"Gemini 4 Krypton",tone:"violet",color:"#a07df2",accent:"#d0bcff",matchedModel:n}}if(a.includes("C")||a.includes("Ne")){let n=this.modelBySymbol.get(a.includes("C")?"C":"Ne")||this.modelBySymbol.get("Ne");return{symbol:a.includes("C")?"C":"Ne",name:n?.label||"Gemini 4 Neon",tone:a.includes("C")?"violet":"coral",color:a.includes("C")?"#a46ff2":"#de663e",accent:a.includes("C")?"#d2b4ff":"#f7a588",matchedModel:n}}if(a.includes("Xe")){let n=this.modelBySymbol.get("Xe");return{symbol:"Xe",name:n?.label||"Xenon \xB7 3P Pool",tone:"amber",color:"#e6b85c",accent:"#fae0a0",matchedModel:n}}let e=this.modelBySymbol.get(o?"Ne":"Ar")||this.modelBySymbol.get("H");return{symbol:o?"Ne":"Ar",name:e?.label||(o?"Gemini 4 Neon":"Gemini 4 Argon"),tone:o?"coral":"mint",color:o?"#de663e":"#3cc69e",accent:o?"#f7a588":"#7be8c7",matchedModel:e}}runBrew(){this.brewing=!0;let t=this.resolveBrewOutcome(),a=this.heat==="xhigh",o=this.heat==="high"||a;this.brewBtnEl.textContent=t.explosive?"Overloading!!":"Brewing...",this.brewBtnEl.classList.add("is-brewing"),t.explosive&&this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.3+this.slots.length*.095)),color:t.explosive?"#ef4444":a?"#c084fc":o?"#88b3e8":"#e57a96",accentColor:t.explosive?"#facc15":a?"#f5d0fe":o?"#c2dcff":"#f8b4c7",agitation:t.explosive?1:a?.98:o?.9:.48,bubbleRate:t.explosive||a?1:o?.92:.62,steamRate:t.explosive?1:a?.96:o?.86:.14},1);let e=t.explosive?900:1300;window.setTimeout(()=>{if(t.explosive){this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(t.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94");return}this.brewing=!1,this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing"),this.flask?.update({color:t.color,accentColor:t.accent,agitation:.12,bubbleRate:.18,steamRate:0}),this.activeBadgeSymbol=t.symbol,this.activeModelTitle=t.name,this.updateActivePill(),this.showBirthToast(t),this.vialAnimated&&this.launchPrismSparkles(t.color,t.accent),this.callbacks?.onModelPicked?.(t.name,this.heat,t.symbol)},e)}launchPrismSparkles(t,a){let o=this.flask?.getMouthClientPoint();if(!o)return;let e=document.createElement("canvas");e.className="mlab-boom-canvas";let n=Math.min(2,window.devicePixelRatio||1);e.width=Math.round(window.innerWidth*n),e.height=Math.round(window.innerHeight*n),document.body.appendChild(e);let r=e.getContext("2d");if(!r){e.remove();return}let g=[t,a,"#ffffff","#38bdf8","#c084fc"],h=Array.from({length:34},()=>{let S=-Math.PI*.15-Math.random()*Math.PI*.7,v=120+Math.random()*260;return{x:o.x+(Math.random()-.5)*18,y:o.y,vx:Math.cos(S)*v,vy:Math.sin(S)*v-40,size:2.2+Math.random()*3.5,color:g[Math.floor(Math.random()*g.length)],life:1}}),c=performance.now(),s=c,f=S=>{let v=Math.min(.05,(S-s)/1e3);s=S,r.save(),r.scale(n,n),r.clearRect(0,0,window.innerWidth,window.innerHeight);let O=0;for(let k of h)k.vy+=420*v,k.x+=k.vx*v,k.y+=k.vy*v,k.life-=1.05*v,!(k.life<=0)&&(O++,r.globalAlpha=Math.max(0,k.life),r.fillStyle=k.color,r.beginPath(),r.arc(k.x,k.y,k.size*k.life,0,Math.PI*2),r.fill());r.restore(),O>0&&S-c<1400?requestAnimationFrame(f):e.remove()};requestAnimationFrame(f)}updateActivePill(){let t=this.badgeBtnEl.querySelector(".mlab-pill-sym"),a=this.badgeBtnEl.querySelector(".mlab-pill-name");t&&(t.textContent=this.activeBadgeSymbol),a&&(a.textContent=this.activeModelTitle)}showBirthToast(t,a){let o=te.find(r=>r.id===this.heat)?.label||this.heat,e=t.matchedModel?.remainingPercent,n=a||(e!=null?`\u672C\u673A\u5B9E\u65F6\u5269\u4F59 ${e}% \xB7 \u529B\u5EA6\uFF1A${o}`:`\u63A8\u7406\u529B\u5EA6\uFF1A${o}`);this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${t.tone}">${t.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${t.name}</div>
        <div class="mlab-toast-sub">${n}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},280)},2600)}triggerExplosiveReset(t){let a=this.panelEl.getBoundingClientRect(),o=[],e=a.left+a.width*.5,n=a.top+a.height*.58;for(let k of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let y=k.getBoundingClientRect();if(y.width===0||y.height===0)continue;let T=y.left+y.width/2-e,l=y.top+y.height/2-n,w=Math.max(18,Math.hypot(T,l)),M=380+Math.random()*620;o.push({x:y.left,y:y.top,w:y.width,h:y.height,vx:T/w*M+(Math.random()-.5)*240,vy:l/w*M-260-Math.random()*280,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(k).backgroundColor||"#22242b",text:(k.textContent||"").trim().slice(0,6)})}let r=Array.from({length:72},()=>{let k=Math.random()*Math.PI*2,y=220+Math.random()*760;return{x:e,y:n,vx:Math.cos(k)*y,vy:Math.sin(k)*y-140,life:.7+Math.random()*.7,color:Math.random()>.4?"#fde047":"#fb7185"}}),g=Array.from({length:36},()=>({x:e+(Math.random()-.5)*240,y:n+(Math.random()-.5)*110,vx:(Math.random()-.5)*56,vy:-28-Math.random()*60,r:40+Math.random()*82,alpha:.45+Math.random()*.3,warm:Math.random()>.65})),h=document.createElement("canvas");h.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);h.width=Math.round(window.innerWidth*c),h.height=Math.round(window.innerHeight*c),document.body.appendChild(h);let s=h.getContext("2d");this.panelEl.style.transition="none",this.panelEl.style.opacity="0";let f=performance.now(),S=2650,v=f,O=k=>{let y=k-f,T=Math.min(.05,(k-v)/1e3);if(v=k,s){if(s.save(),s.scale(c,c),s.clearRect(0,0,window.innerWidth,window.innerHeight),y<220){let l=1-y/220,w=s.createRadialGradient(e,n,4,e,n,240);w.addColorStop(0,`rgba(255, 250, 220, ${l*.9})`),w.addColorStop(.5,`rgba(251, 146, 60, ${l*.48})`),w.addColorStop(1,"rgba(251, 146, 60, 0)"),s.fillStyle=w,s.beginPath(),s.arc(e,n,240,0,Math.PI*2),s.fill()}if(y<560){let l=y/560;if(s.beginPath(),s.arc(e,n,24+l*430,0,Math.PI*2),s.strokeStyle=`rgba(250, 204, 21, ${(1-l)*.78})`,s.lineWidth=12*(1-l)+1,s.stroke(),y>70){let w=Math.min(1,(y-70)/490);s.beginPath(),s.arc(e,n,16+w*340,0,Math.PI*2),s.strokeStyle=`rgba(251, 113, 133, ${(1-w)*.55})`,s.lineWidth=6*(1-w)+1,s.stroke()}}for(let l of g){if(l.x+=l.vx*T,l.y+=l.vy*T,l.r+=28*T,l.alpha=Math.max(0,l.alpha-.2*T),l.alpha<=.01)continue;let w=s.createRadialGradient(l.x,l.y,4,l.x,l.y,l.r),M=l.warm&&y<900?"196, 132, 92":"126, 132, 146";w.addColorStop(0,`rgba(${M}, ${l.alpha})`),w.addColorStop(1,"rgba(20, 22, 28, 0)"),s.fillStyle=w,s.beginPath(),s.arc(l.x,l.y,l.r,0,Math.PI*2),s.fill()}for(let l of r)l.vy+=680*T,l.vx*=Math.pow(.45,T),l.x+=l.vx*T,l.y+=l.vy*T,l.life-=T,!(l.life<=0)&&(s.globalAlpha=Math.max(0,Math.min(1,l.life/.8)),s.strokeStyle=l.color,s.lineWidth=2.2,s.beginPath(),s.moveTo(l.x,l.y),s.lineTo(l.x-l.vx*.028,l.y-l.vy*.028),s.stroke());s.globalAlpha=1;for(let l of o){l.vy+=1350*T,l.vx*=Math.pow(.88,T),l.x+=l.vx*T,l.y+=l.vy*T,l.rot+=l.vrot*T,l.tilt+=l.vtilt*T;let w=Math.max(.18,Math.abs(Math.cos(l.tilt)));s.save(),s.translate(l.x+l.w/2,l.y+l.h/2),s.rotate(l.rot),s.scale(1,w),s.fillStyle=l.color,s.strokeStyle="rgba(255,255,255,0.22)",s.lineWidth=1,s.beginPath(),s.roundRect(-l.w/2,-l.h/2,l.w,l.h,6),s.fill(),s.stroke(),l.text&&(s.fillStyle="#f3f4f6",s.font="600 10px system-ui, sans-serif",s.textAlign="center",s.textBaseline="middle",s.fillText(l.text,0,0)),s.restore()}s.restore()}if(y<S)requestAnimationFrame(O);else{h.remove(),this.slots=[],this.heat="low",this.brewing=!1,this.panelEl.dataset.heat="low",this.brewBtnEl.dataset.heat="low",this.flaskSlotEl.dataset.heat="low",this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing","is-danger");for(let l of this.panelEl.querySelectorAll(".mlab-heat-btn"))l.classList.toggle("is-active",l.dataset.heat==="low");this.activeBadgeSymbol="H",this.activeModelTitle="Hydrogen",this.updateActivePill(),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi(),this.panelEl.style.transition="opacity 360ms ease",this.panelEl.style.opacity="1",this.showBirthToast({symbol:"\u{1F4A5}",name:"\u914D\u65B9\u5931\u7A33\u70B8\u7089 \xB7 \u5DF2\u7D27\u6025\u91CD\u5EFA",tone:"coral",color:"#de663e",accent:"#f7a588"},`\u8BF1\u56E0\uFF1A${t} \xB7 \u81EA\u52A8\u91CD\u7F6E\u4E3A\u5B89\u5168\u6001 Hydrogen`)}};requestAnimationFrame(O)}};var Ne="agy-prism-l2-style",V="data-agy-prism-inline-monitor",$e="data-agy-prism-lp-bound",p="agy-prism-l2-popover",i="agy-prism-l2-mlab-popup",me="agy-prism-l2-ctxmenu";function X(m){return String(m).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function E(m){return m>=1e9?`${(m/1e9).toFixed(2)}B`:m>=1e6?`${(m/1e6).toFixed(2)}M`:m>=1e3?`${(m/1e3).toFixed(1)}K`:String(Math.round(m))}function Le(m){return!Number.isFinite(m)||m<=0?"$0.00":m<.01?`$${m.toFixed(4)}`:`$${m.toFixed(2)}`}function Ee(){let m=document.documentElement;if(m.classList.contains("dark")||m.getAttribute("data-theme")==="dark")return!0;if(m.classList.contains("light")||m.getAttribute("data-theme")==="light")return!1;let a=(getComputedStyle(document.body).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return a?.299*Number(a[1])+.587*Number(a[2])+.114*Number(a[3])<135:!0}function Te(m){if(!m)return null;let t=Object.keys(m).find(s=>s.startsWith("__reactFiber$")||s.startsWith("__reactInternalInstance$"));if(!t)return null;let a=m[t],o=[],e,n,r,g,h,c=0;for(;a&&c<420;){c++;let s=a.memoizedProps??a.pendingProps,f=a.memoizedState,S=[];s&&typeof s=="object"&&(S.push(s),s.value&&typeof s.value=="object"&&S.push(s.value)),f&&typeof f=="object"&&f.memoizedState&&typeof f.memoizedState=="object"&&S.push(f.memoizedState);for(let v of S)o.length===0&&Array.isArray(v.modelOptions)&&v.modelOptions.length>0&&(o=v.modelOptions,v.selectedModel&&typeof v.selectedModel=="object"&&(e=v.selectedModel)),!n&&typeof v.conversationId=="string"&&v.conversationId.length>8&&(n=v.conversationId),!r&&typeof v.setModelConfigByLabelForConversation=="function"&&(r=v.setModelConfigByLabelForConversation?.bind(v)),!g&&typeof v.unwrappedSetSelectedModel=="function"&&(g=v.unwrappedSetSelectedModel?.bind(v)),!h&&typeof v.setCurrentModelConfigByLabel=="function"&&(h=v.setCurrentModelConfigByLabel?.bind(v));if(o.length>0&&(r||g||h))break;a=a.return??null}return o.length===0&&!r&&!g&&!h?null:{modelOptions:o,selectedModel:e,conversationId:n,setByLabel:r,setSelected:g,setCurrentByLabel:h}}function _e(m){let t=(m?.textContent||"").trim();return/extra\s*high|\bxhigh\b/i.test(t)?"xhigh":/\bhigh\b/i.test(t)?"high":/\bmedium\b|\bmed\b/i.test(t)?"medium":"low"}function Re(m,t){let a=Te(m);if(!a||a.modelOptions.length===0)return{ok:!1};let o=te.find(h=>h.id===t.targetEffort)||te[0],n=(t.targetModelHint||a.selectedModel?.label||(m?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(h=>h.length>=2),r,g=-1;for(let h of a.modelOptions){let c=String(h.label||"");if(!c)continue;let s=0,f=c.toLowerCase();for(let S of n)f.includes(S)&&(s+=10);(o.matchRegex.test(c)||t.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(c))&&(s+=25),s>g&&(g=s,r=h)}if(!r?.label)return{ok:!1};try{if(a.setByLabel)return a.setByLabel(r.label,a.conversationId,!1),{ok:!0,appliedLabel:r.label};if(a.setCurrentByLabel)return a.setCurrentByLabel(r.label),{ok:!0,appliedLabel:r.label};if(a.setSelected)return a.setSelected(r),{ok:!0,appliedLabel:r.label}}catch{return{ok:!1}}return{ok:!1}}function Oe(m,t){let a=m==="obsidian"?!0:m==="crystal"?!1:Ee(),o=t?a?`
    /* \u51C0\u5BA4\u5149\u5B66\u68F1\u955C\u89C6\u89C9\u4F53\u7CFB \xB7 Smoked Obsidian \u6DF1\u7A7A\u9ED1\u66DC\uFF08100% \u72EC\u7ACB\u7F16\u5199\uFF09 */
    :root {
      --ap-canvas: #0e0e11;
      --ap-sidebar: #09090b;
      --ap-glass: linear-gradient(180deg, rgba(24, 26, 33, 0.94) 0%, rgba(16, 17, 22, 0.96) 100%);
      --ap-rim-top: linear-gradient(90deg, transparent 8%, rgba(165, 205, 255, 0.34) 50%, transparent 92%);
      --ap-spring: cubic-bezier(0.22, 1, 0.36, 1);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(ellipse 56% 30% at 50% -4%, rgba(36, 82, 184, 0.28) 0%, rgba(18, 40, 96, 0.1) 52%, transparent 100%),
        radial-gradient(ellipse 34% 24% at 86% 10%, rgba(139, 92, 246, 0.13) 0%, transparent 72%);
    }
    /* \u5BF9\u8BDD\u6846\u5355\u5C42\u5149\u5B66\u5207\u9762\u73BB\u7483\u5BB9\u5668\uFF08\u4E25\u683C\u907F\u514D\u5185\u5916\u53CC\u91CD\u8FB9\u6846\u5957\u5A03\uFF09 */
    .surface-composer-card,
    [data-testid="agent-input-box"]:not(.surface-composer-card *) {
      position: relative;
      border-radius: 20px !important;
      background: var(--ap-glass) !important;
      backdrop-filter: blur(20px) saturate(145%) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.11),
        inset 0 -1px 0 rgba(0, 0, 0, 0.35),
        0 14px 38px -8px rgba(0, 0, 0, 0.56),
        0 2px 8px rgba(0, 0, 0, 0.3) !important;
      transition: border-color 240ms var(--ap-spring), box-shadow 260ms var(--ap-spring), transform 220ms var(--ap-spring) !important;
    }
    .surface-composer-card::before,
    [data-testid="agent-input-box"]:not(.surface-composer-card *)::before {
      content: "";
      position: absolute;
      left: 18px;
      right: 18px;
      top: 0;
      height: 1px;
      background: var(--ap-rim-top);
      pointer-events: none;
      opacity: 0.72;
    }
    .surface-composer-card:focus-within,
    [data-testid="agent-input-box"]:not(.surface-composer-card *):focus-within {
      border-color: rgba(96, 165, 250, 0.42) !important;
      box-shadow:
        inset 0 1px 0 rgba(186, 224, 255, 0.2),
        0 0 0 1px rgba(96, 165, 250, 0.2),
        0 18px 46px -8px rgba(0, 0, 0, 0.66),
        0 0 28px -4px rgba(56, 189, 248, 0.18) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    /* \u7528\u6237\u6D88\u606F\u5207\u9762\u6C14\u6CE1\u4E0E\u56DE\u590D\u4EE3\u7801\u5757 */
    [data-testid="user-message-bubble"] {
      border-radius: 16px !important;
      background: linear-gradient(180deg, rgba(30, 33, 44, 0.92), rgba(22, 24, 32, 0.94)) !important;
      border: 1px solid rgba(255, 255, 255, 0.09) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 6px 18px rgba(0, 0, 0, 0.24) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 13px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;
    }
    /* \u5BBF\u4E3B\u539F\u751F\u5F39\u51FA\u83DC\u5355\u4E0E\u5BF9\u8BDD\u6846\u7EDF\u4E00\u5149\u5B66\u73BB\u7483\u8D28\u611F */
    [data-testid="model-selector-panel"],
    [role="menu"],
    .surface-menu {
      border-radius: 16px !important;
      background: rgba(18, 20, 27, 0.93) !important;
      backdrop-filter: blur(22px) saturate(150%) !important;
      border: 1px solid rgba(255, 255, 255, 0.11) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.12),
        0 22px 54px -10px rgba(0, 0, 0, 0.72) !important;
      animation: apPrismSpringIn 230ms cubic-bezier(0.22, 1, 0.36, 1) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.22); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }
    `:`
    /* \u51C0\u5BA4\u5149\u5B66\u68F1\u955C\u89C6\u89C9\u4F53\u7CFB \xB7 Daylight Crystal \u767D\u663C\u51B7\u6676\uFF08100% \u72EC\u7ACB\u7F16\u5199\uFF09 */
    :root {
      --ap-canvas: #f4f7fb;
      --ap-sidebar: #e8eef6;
      --ap-glass: linear-gradient(180deg, rgba(255, 255, 255, 0.97) 0%, rgba(246, 249, 255, 0.93) 100%);
      --ap-rim-top: linear-gradient(90deg, transparent 8%, rgba(255, 255, 255, 0.98) 50%, transparent 92%);
      --ap-spring: cubic-bezier(0.22, 1, 0.36, 1);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(ellipse 62% 32% at 50% -4%, rgba(56, 189, 248, 0.14) 0%, rgba(99, 102, 241, 0.05) 54%, transparent 100%),
        radial-gradient(ellipse 32% 24% at 88% 8%, rgba(167, 139, 250, 0.1) 0%, transparent 72%);
    }
    /* \u5BF9\u8BDD\u6846\u5355\u5C42\u767D\u663C\u51B7\u6676\u5207\u9762\u5361\u7247\uFF08\u6E05\u9664\u91CD\u590D\u5185\u5C42\u7070\u6846\uFF09 */
    .surface-composer-card,
    [data-testid="agent-input-box"]:not(.surface-composer-card *) {
      position: relative;
      border-radius: 20px !important;
      background: var(--ap-glass) !important;
      backdrop-filter: blur(20px) saturate(160%) !important;
      border: 1px solid rgba(148, 163, 184, 0.26) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.98),
        inset 0 -1px 0 rgba(148, 163, 184, 0.12),
        0 12px 32px -8px rgba(15, 23, 42, 0.09),
        0 2px 6px rgba(15, 23, 42, 0.04) !important;
      transition: border-color 240ms var(--ap-spring), box-shadow 260ms var(--ap-spring) !important;
    }
    .surface-composer-card::before,
    [data-testid="agent-input-box"]:not(.surface-composer-card *)::before {
      content: "";
      position: absolute;
      left: 20px;
      right: 20px;
      top: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent 6%, rgba(56, 189, 248, 0.35) 50%, transparent 94%);
      pointer-events: none;
      opacity: 0.65;
    }
    .surface-composer-card:focus-within,
    [data-testid="agent-input-box"]:not(.surface-composer-card *):focus-within {
      border-color: rgba(59, 130, 246, 0.42) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 1),
        0 0 0 3px rgba(59, 130, 246, 0.09),
        0 16px 38px -8px rgba(15, 23, 42, 0.12),
        0 4px 16px -4px rgba(56, 189, 248, 0.16) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    /* \u7528\u6237\u6D88\u606F\u51B7\u6676\u5207\u9762\u6C14\u6CE1\u4E0E\u4EE3\u7801\u5757 */
    [data-testid="user-message-bubble"] {
      border-radius: 16px !important;
      background: linear-gradient(180deg, rgba(241, 246, 253, 0.95), rgba(232, 239, 249, 0.92)) !important;
      border: 1px solid rgba(148, 163, 184, 0.24) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 4px 14px -4px rgba(15, 23, 42, 0.06) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 13px !important;
      border: 1px solid rgba(148, 163, 184, 0.22) !important;
      box-shadow: 0 2px 10px -4px rgba(15, 23, 42, 0.05) !important;
    }
    /* \u5BBF\u4E3B\u539F\u751F\u5F39\u51FA\u83DC\u5355\u4E0E\u6A21\u578B\u9762\u677F\uFF1A\u767D\u663C\u51B7\u6676\u78E8\u7802\u73BB\u7483 */
    [data-testid="model-selector-panel"],
    [role="menu"],
    .surface-menu {
      border-radius: 16px !important;
      background: rgba(252, 253, 255, 0.94) !important;
      backdrop-filter: blur(24px) saturate(165%) !important;
      border: 1px solid rgba(148, 163, 184, 0.26) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.96),
        0 20px 48px -10px rgba(15, 23, 42, 0.16),
        0 4px 12px rgba(15, 23, 42, 0.05) !important;
      animation: apPrismSpringIn 230ms cubic-bezier(0.22, 1, 0.36, 1) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.24); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.45); }
    `:"",e=a?"linear-gradient(180deg, rgba(22, 24, 32, 0.95) 0%, rgba(14, 15, 21, 0.96) 100%)":"linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(244, 248, 255, 0.94) 100%)",n=a?"rgba(255, 255, 255, 0.045)":"rgba(232, 238, 246, 0.65)",r=a?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",g=a?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.44) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.48) 50%, transparent 92%)",h=a?"#eceef2":"#0f172a",c=a?"#989fae":"#64748b",s=a?"#d4d7df":"#334155",f=a?"#f1f5f9":"#0f172a",S=a?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)",v=a?"rgba(255, 255, 255, 0.12)":"rgba(15, 23, 42, 0.09)";return`${o}
  @keyframes apPrismSpringIn {
    0% { opacity: 0; transform: translateY(10px) scale(0.955); }
    72% { opacity: 1; transform: translateY(-1.5px) scale(1.006); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }

  /* \u5BF9\u8BDD\u6846\u6A21\u578B\u9009\u62E9\u6B63\u53F3\u4FA7\uFF1A\u6241\u5E73\u65E0\u6846 5 \u5355\u5143\u9065\u6D4B\u4FE1\u606F\u6761\uFF08\u4E25\u683C\u9002\u914D\u6DF1/\u6D45\u53CC\u4E3B\u9898\uFF09 */
  [${V}] {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: 8px;
    flex-shrink: 1;
    min-width: 0;
    vertical-align: middle;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    user-select: none;
  }
  .ap-unit {
    position: relative;
    isolation: isolate;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 26px;
    padding: 0 6px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: ${s};
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    transition: color 140ms ease, opacity 140ms ease;
  }
  .ap-unit > * { position: relative; z-index: 1; }
  .ap-unit::before {
    content: "";
    position: absolute;
    inset: 1px 0;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    pointer-events: none;
    z-index: 0;
    transition: background-color 140ms ease, border-color 140ms ease;
  }
  .ap-unit:hover,
  .ap-unit[aria-expanded="true"] {
    color: ${f};
  }
  .ap-unit:hover::before { background: ${S}; }
  .ap-unit[aria-expanded="true"]::before {
    background: ${v};
    border-color: ${r};
  }
  .ap-unit:active::before { background: ${v}; }

  .ap-mini-ring {
    width: 17px;
    height: 17px;
    display: block;
    flex-shrink: 0;
    overflow: visible;
  }
  .ap-mini-ring .tr {
    fill: none;
    stroke: ${a?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"};
    stroke-width: 2.1;
  }
  .ap-mini-ring .fg {
    fill: none;
    stroke-width: 2.1;
    stroke-linecap: round;
    transition: stroke-dashoffset 280ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dasharray 240ms ease, stroke 180ms ease;
  }
  .ap-val-strong {
    font-size: 12px;
    font-weight: 600;
    color: ${f};
    line-height: 1.05;
  }
  .ap-val-soft {
    font-size: 12px;
    font-weight: 500;
    color: ${s};
    line-height: 1.05;
  }
  .ap-unit-ico {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .ap-unit-ico-purple { color: ${a?"#a78bfa":"#7c3aed"}; }

  /* \u7A84\u7A97\u53E3\u6E10\u8FDB\u6298\u53E0\uFF0C\u9632\u6B62\u6324\u538B\u8F93\u5165\u6846\u53F3\u4FA7\u6309\u94AE */
  [${V}][data-density="compact"] .ap-unit { padding: 0 4.5px; gap: 4px; }
  [${V}][data-density="minimal"] .ap-unit-speed,
  [${V}][data-density="minimal"] .ap-unit-tokens { display: none; }

  /* \u957F\u6309\u84C4\u529B\u68F1\u955C\u5149\u73AF\u53CD\u9988 */
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.55), 0 0 18px rgba(56, 189, 248, 0.34) !important;
    border-radius: 10px !important;
    transition: box-shadow 160ms ease !important;
  }

  /* \u5C55\u5F00\u7684\u4E0A\u4E0B\u6587\u4E0E\u4F1A\u8BDD\u5168\u666F\u5F39\u51FA\u9762\u677F\uFF08\u878D\u5408 antigravity-context-viewer \u9A7E\u9A76\u8231\u4FE1\u606F\u7ED3\u6784 + \u5149\u5B66\u5207\u9762\u73BB\u7483\u4E0E\u52A8\u6001\u8BD5\u7BA1\uFF09 */
  #${p} {
    position: fixed;
    z-index: 10030;
    width: 472px;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 68px);
    display: flex;
    flex-direction: column;
    background: ${e};
    border: 1px solid ${r};
    border-radius: 16px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, ${a?"0.12":"0.96"}),
      0 26px 60px -12px rgba(15, 23, 42, ${a?"0.75":"0.22"}),
      0 4px 16px rgba(15, 23, 42, ${a?"0.35":"0.06"});
    backdrop-filter: blur(26px) saturate(165%);
    color: ${h};
    font: 12px/1.45 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    transform-origin: bottom left;
    animation: apPrismSpringIn 230ms cubic-bezier(0.22, 1, 0.36, 1);
    overflow: hidden;
  }
  #${p}::before {
    content: "";
    position: absolute;
    left: 24px;
    right: 24px;
    top: 0;
    height: 1px;
    background: ${g};
    pointer-events: none;
    z-index: 5;
  }
  #${p} .ap-cv-header {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 11px 14px 9px;
    border-bottom: 1px solid ${r};
    flex-shrink: 0;
  }
  #${p} .ap-cv-head-left {
    display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1;
  }
  #${p} .ap-cv-head-title {
    font-size: 13px; font-weight: 650; letter-spacing: -0.01em;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  #${p} .ap-cv-pill {
    display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
    font-size: 10px; font-weight: 600; padding: 1.5px 7px; border-radius: 999px;
    border: 1px solid ${r}; background: ${n}; color: ${c};
    font-variant-numeric: tabular-nums;
  }
  #${p} .ap-cv-pill.is-ok {
    background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.38);
    color: ${a?"#6ee7b7":"#047857"};
  }
  #${p} .ap-cv-pill.is-warn {
    background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.42);
    color: ${a?"#fcd34d":"#b45309"};
  }
  #${p} .ap-cv-pill.is-danger {
    background: rgba(244, 63, 94, 0.16); border-color: rgba(244, 63, 94, 0.44);
    color: ${a?"#fda4af":"#be123c"};
  }
  #${p} .ap-cv-head-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  #${p} .ap-cv-icon-btn {
    display: inline-grid; place-items: center; width: 24px; height: 24px;
    border-radius: 7px; border: 1px solid transparent; background: transparent;
    color: ${c}; font-size: 12px; cursor: pointer;
    transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  #${p} .ap-cv-icon-btn:hover {
    background: ${S}; color: ${f}; border-color: ${r};
  }
  #${p} .ap-cv-tabs {
    display: flex; align-items: center; gap: 4px;
    padding: 7px 14px 0;
    border-bottom: 1px solid ${r};
    flex-shrink: 0;
  }
  #${p} .ap-cv-tab {
    position: relative; border: none; background: transparent; color: ${c};
    font-size: 11.5px; font-weight: 600; padding: 5px 10px 8px; cursor: pointer;
    border-radius: 6px 6px 0 0; transition: color 140ms ease;
  }
  #${p} .ap-cv-tab:hover { color: ${f}; }
  #${p} .ap-cv-tab.is-active { color: ${f}; }
  #${p} .ap-cv-tab.is-active::after {
    content: ""; position: absolute; left: 8px; right: 8px; bottom: -1px; height: 2px;
    border-radius: 2px;
    background: linear-gradient(90deg, #14b8a6, #38bdf8);
  }
  #${p} .ap-cv-body {
    flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 12px 14px 14px;
    display: flex; flex-direction: column; gap: 10px;
  }
  #${p} .ap-cv-card {
    background: ${n};
    border: 1px solid ${r};
    border-radius: 12px;
    padding: 11px 12px;
  }
  #${p} .ap-cv-meta-row {
    display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;
  }
  #${p} .ap-cv-model-badge {
    font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 7px;
    background: ${a?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.12)"};
    border: 1px solid ${a?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.3)"};
    color: ${a?"#7dd3fc":"#0369a1"};
  }
  #${p} .ap-cv-hero-split {
    display: flex; align-items: stretch; gap: 13px;
  }
  #${p} .ap-cv-vial-box {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    flex-shrink: 0; padding: 2px 2px 0;
  }
  #${p} canvas.ap-pop-vial {
    width: 72px; height: 138px; display: block;
  }
  #${p} .ap-cv-vial-hint {
    font-size: 9.5px; color: ${c}; margin-top: 2px; letter-spacing: 0.01em;
  }
  #${p} .ap-cv-hero-right {
    flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 8px;
  }
  #${p} .ap-cv-big-nums {
    display: flex; align-items: baseline; justify-content: space-between; gap: 6px;
  }
  #${p} .ap-cv-used {
    font-size: 20px; font-weight: 700; letter-spacing: -0.025em;
    font-variant-numeric: tabular-nums; color: ${f};
  }
  #${p} .ap-cv-limit {
    font-size: 12px; font-weight: 500; color: ${c}; font-variant-numeric: tabular-nums;
  }
  #${p} .ap-cv-rem {
    font-size: 11px; font-weight: 600; color: ${a?"#5eead4":"#0f766e"};
    font-variant-numeric: tabular-nums;
  }
  /* \u53CC\u8F68\u5F69\u8272\u7EC4\u6210\u8FDB\u5EA6\u6761 */
  #${p} .ap-dual-head {
    display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 5px;
  }
  #${p} .ap-mini-seg {
    display: inline-flex; padding: 2px; border-radius: 7px; gap: 2px;
    background: ${a?"rgba(0,0,0,0.28)":"rgba(15,23,42,0.06)"};
    border: 1px solid ${r};
  }
  #${p} .ap-mini-seg button {
    border: none; background: transparent; color: ${c};
    font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 5px; cursor: pointer;
    transition: all 140ms ease;
  }
  #${p} .ap-mini-seg button.is-active {
    background: ${a?"rgba(255,255,255,0.12)":"#ffffff"};
    color: ${f};
    box-shadow: 0 1px 3px rgba(15, 23, 42, ${a?"0.35":"0.08"});
  }
  #${p} .ap-main-track {
    position: relative; height: 10px; border-radius: 999px; overflow: hidden;
    background: ${a?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"};
    display: flex;
  }
  #${p} .ap-track-zone-warn {
    position: absolute; left: 60%; right: 20%; top: 0; bottom: 0;
    background: rgba(245, 158, 11, 0.14); pointer-events: none;
  }
  #${p} .ap-track-zone-crit {
    position: absolute; left: 80%; right: 0; top: 0; bottom: 0;
    background: rgba(244, 63, 94, 0.18); pointer-events: none;
  }
  #${p} .ap-seg-bar {
    position: relative; z-index: 1; height: 100%; transition: width 280ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  #${p} .ap-sub-track {
    height: 6px; border-radius: 999px; overflow: hidden; display: flex; gap: 1.5px;
    background: ${a?"rgba(255,255,255,0.06)":"rgba(15,23,42,0.06)"};
    margin-top: 5px;
  }
  #${p} .ap-legend-row {
    display: flex; flex-wrap: wrap; gap: 6px 10px; margin-top: 6px;
  }
  #${p} .ap-legend-item {
    display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; color: ${c};
    font-variant-numeric: tabular-nums;
  }
  #${p} .ap-legend-dot {
    width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
  }
  /* 3 \u683C / 2 \u683C Bento KPI \u5361\u7247 */
  #${p} .ap-kpi-row-3 {
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;
  }
  #${p} .ap-kpi-row-2 {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
  }
  #${p} .ap-kpi-box {
    background: ${n}; border: 1px solid ${r}; border-radius: 11px;
    padding: 8px 10px; min-width: 0;
  }
  #${p} .ap-kpi-lbl { font-size: 10px; color: ${c}; white-space: nowrap; }
  #${p} .ap-kpi-val {
    font-size: 15px; font-weight: 700; color: ${f}; margin-top: 2px;
    font-variant-numeric: tabular-nums; letter-spacing: -0.02em;
  }
  #${p} .ap-kpi-val.is-speed { color: ${a?"#fbbf24":"#d97706"}; }
  #${p} .ap-kpi-sub {
    font-size: 10px; color: ${c}; margin-top: 1px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  /* Token \u751C\u751C\u5708\u4E0E\u6784\u6210\u660E\u7EC6 */
  #${p} .ap-donut-wrap {
    display: flex; align-items: center; gap: 14px;
  }
  #${p} .ap-donut-svg { width: 88px; height: 88px; flex-shrink: 0; display: block; }
  #${p} .ap-donut-list {
    flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px;
  }
  #${p} .ap-donut-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    font-size: 11px; font-variant-numeric: tabular-nums;
  }
  #${p} .ap-cat-item { margin-top: 7px; }
  #${p} .ap-cat-item:first-child { margin-top: 0; }
  #${p} .ap-cat-head {
    display: flex; align-items: center; justify-content: space-between; font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  #${p} .ap-cat-children {
    display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px;
  }
  #${p} .ap-cat-chip {
    font-size: 9.5px; padding: 1px 6px; border-radius: 5px;
    background: ${a?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.05)"};
    color: ${c};
  }
  #${p} .ap-pop-lbl { font-size: 10.5px; color: ${c}; }
  #${p} .ap-bar-track {
    height: 5px; border-radius: 99px; background: rgba(148,163,184,0.2); overflow: hidden; margin-top: 3px;
  }
  #${p} .ap-bar-fill { height: 100%; border-radius: 99px; }
  /* \u63A8\u7406\u7B49\u7EA7 4 \u6863\u5207\u5DE5\u6ED1\u8F68 */
  #${p} .ap-eff-row {
    display: flex; flex-direction: column; gap: 6px;
    padding-top: 9px; border-top: 1px solid ${r};
  }
  #${p} .ap-eff-top { display: flex; align-items: center; justify-content: space-between; }
  #${p} .ap-eff-seg {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;
    background: ${n}; padding: 3px; border-radius: 10px; border: 1px solid ${r};
  }
  #${p} .ap-eff-btn {
    border: 1px solid transparent; background: transparent; color: ${c}; font-size: 11px; font-weight: 600;
    padding: 5px 4px; border-radius: 7px; cursor: pointer; transition: all 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  #${p} .ap-eff-btn:hover { color: ${h}; background: rgba(148,163,184,0.12); }
  #${p} .ap-eff-btn.is-active[data-lv="low"] {
    background: linear-gradient(135deg, rgba(59,130,246,0.22), rgba(56,189,248,0.18));
    border-color: rgba(96,165,250,0.48); color: ${a?"#93c5fd":"#1d4ed8"};
    box-shadow: 0 2px 10px rgba(59,130,246,0.2);
  }
  #${p} .ap-eff-btn.is-active[data-lv="medium"] {
    background: linear-gradient(135deg, rgba(245,158,11,0.22), rgba(251,191,36,0.18));
    border-color: rgba(245,158,11,0.48); color: ${a?"#fcd34d":"#b45309"};
    box-shadow: 0 2px 10px rgba(245,158,11,0.2);
  }
  #${p} .ap-eff-btn.is-active[data-lv="high"] {
    background: linear-gradient(135deg, rgba(249,115,22,0.22), rgba(244,63,94,0.18));
    border-color: rgba(249,115,22,0.48); color: ${a?"#fdba74":"#c2410c"};
    box-shadow: 0 2px 10px rgba(249,115,22,0.22);
  }
  #${p} .ap-eff-btn.is-active[data-lv="xhigh"] {
    background: linear-gradient(135deg, rgba(168,85,247,0.26), rgba(236,72,153,0.2));
    border-color: rgba(192,132,252,0.58); color: ${a?"#e9d5ff":"#7e22ce"};
    box-shadow: 0 2px 12px rgba(168,85,247,0.28);
  }

  /* \u957F\u6309\u5F39\u51FA\u7684 118 \u683C Model Lab \u5149\u5B66\u9ED1\u66DC\u5B9E\u9A8C\u5BA4\u6D6E\u5C42 */
  #${i} {
    position: fixed;
    z-index: 10040;
    width: 676px;
    max-width: calc(100vw - 24px);
    --p-surface: #141519;
    --p-surface-2: #1c1e25;
    --p-surface-3: #252832;
    --p-border: rgba(255, 255, 255, 0.11);
    --p-border-strong: rgba(255, 255, 255, 0.19);
    --p-text: #eceef2;
    --p-text-muted: #989fae;
    --p-text-dim: #666c7a;
    --p-accent: #3cc69e;
    --p-shadow: 0 28px 72px -12px rgba(0, 0, 0, 0.78);
    --p-cell-bg: #1e2026;
    --p-cell-hover: #2a2d37;
    --p-cell-text: #e1e3e8;
    color: #eceef2;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    transform-origin: bottom center;
    animation: apPrismSpringIn 270ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  #${i} .mlab-panel::before {
    content: "";
    position: absolute;
    left: 28px;
    right: 28px;
    top: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent 5%, rgba(147, 197, 253, 0.45) 50%, transparent 95%);
    pointer-events: none;
  }
  #${i} .mlab-shell { position: relative; }
  #${i} .mlab-trigger-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    background: #18191f; border: 1px solid rgba(255,255,255,0.1); border-radius: 14px;
    padding: 7px 11px; margin-bottom: 7px; color: #eceef2; box-shadow: 0 10px 26px rgba(0,0,0,0.45);
  }
  #${i} .mlab-trigger-left { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #989fae; }
  #${i} .mlab-trigger-right { display: flex; align-items: center; gap: 7px; }
  #${i} .mlab-stability-pill { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.1); color: #989fae; }
  #${i} .mlab-stability-pill.is-volatile { background: rgba(244,200,106,0.15); border-color: rgba(244,200,106,0.42); color: #f4c86a; }
  #${i} .mlab-stability-pill.is-critical { background: rgba(251,113,133,0.2); border-color: rgba(251,113,133,0.55); color: #fda4af; }
  #${i} .mlab-active-pill { display: inline-flex; align-items: center; gap: 5px; background: #25272e; border: 1px solid rgba(255,255,255,0.12); color: #f3f4f6; border-radius: 9px; padding: 3px 9px; font-size: 11.5px; cursor: pointer; }
  #${i} .mlab-pill-sym { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; background: rgba(60,198,158,0.2); border: 1px solid #3cc69e; color: #7be8c7; font-size: 10px; font-weight: 700; }
  #${i} .mlab-panel { position: relative; background: #141519; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 13px 15px 15px; box-shadow: 0 26px 68px rgba(0,0,0,0.72); overflow: hidden; }
  #${i} .mlab-panel[data-stability="critical"] { border-color: rgba(251,113,133,0.5); box-shadow: 0 0 28px rgba(251,113,133,0.2), 0 26px 68px rgba(0,0,0,0.72); }
  #${i} .mlab-panel.is-overload-shake { animation: apShake 85ms linear infinite; }
  @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-3px,2px)} 50%{transform:translate(3px,-2px)} 75%{transform:translate(-2px,-1px)} 100%{transform:translate(2px,2px)} }
  #${i} .mlab-panel-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
  #${i} .mlab-head-title { font-size: 13.5px; font-weight: 600; }
  #${i} .mlab-head-hint { font-size: 10.5px; color: #666c7a; margin-left: auto; }
  #${i} .mlab-table-wrap { overflow-x: auto; }
  #${i} .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(22px, 1fr)); gap: 3px; }
  #${i} .mlab-f-grid { margin-top: 8px; }
  #${i} .mlab-recess { grid-column: 3 / 13; grid-row: 1 / 4; display: flex; flex-direction: column; justify-content: center; padding: 2px 8px 2px 10px; pointer-events: none; }
  #${i} .mlab-recess-brand { font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
  #${i} .mlab-recess-sub { font-size: 10.5px; color: #989fae; margin-top: 2px; }
  #${i} .mlab-bio-card { display: flex; align-items: center; gap: 9px; padding: 5px 9px; border-radius: 11px; background: #1c1e25; border: 1px solid rgba(255,255,255,0.16); }
  #${i} .mlab-bio-badge { width: 38px; height: 38px; border-radius: 9px; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.2); background: #252832; }
  #${i} .mlab-bio-badge.tone-mint { background: rgba(60,198,158,0.2); border-color: #3cc69e; }
  #${i} .mlab-bio-badge.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; }
  #${i} .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
  #${i} .mlab-bio-badge.tone-amber { background: rgba(244,200,106,0.2); border-color: #f4c86a; }
  #${i} .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; }
  #${i} .mlab-bio-z { font-size: 8px; opacity: 0.72; line-height: 1; }
  #${i} .mlab-bio-sym { font-size: 14px; font-weight: 700; line-height: 1.1; }
  #${i} .mlab-bio-body { min-width: 0; flex: 1; }
  #${i} .mlab-bio-head { display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; }
  #${i} .mlab-bio-en { font-size: 10px; color: #989fae; }
  #${i} .mlab-bio-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 99px; background: rgba(148,163,184,0.16); color: #cbd5e1; }
  #${i} .mlab-bio-mass { font-size: 9.5px; color: #666c7a; margin-left: auto; }
  #${i} .mlab-bio-intro { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; line-height: 1.3; }
  #${i} .mlab-bio-quota { font-size: 10px; color: #4ee2b5; margin-top: 2px; }
  #${i} .mlab-range-marker { display: grid; place-items: center; font-size: 8px; color: #5e626c; }
  #${i} .mlab-cell { appearance: none; aspect-ratio: 1; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); background: #1e2026; color: #e1e3e8; font-size: 10px; font-weight: 500; padding: 0; display: grid; place-items: center; cursor: pointer; transition: transform 130ms ease, background 130ms ease, border-color 130ms ease, box-shadow 140ms ease; }
  #${i} .mlab-cell:hover { transform: translateY(-2px) scale(1.1); background: #2a2d37; border-color: rgba(255,255,255,0.22); z-index: 2; }
  #${i} .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.92); }
  #${i} .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(125,211,252,0.58); box-shadow: 0 0 10px rgba(56,189,248,0.34); }
  #${i} .mlab-cell.is-featured.tone-mint { background: rgba(60,198,158,0.18); border-color: #3cc69e; color: #ecfff9; box-shadow: 0 0 10px rgba(60,198,158,0.24); }
  #${i} .mlab-cell.is-featured.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; color: #f7f0ff; box-shadow: 0 0 10px rgba(164,111,242,0.28); }
  #${i} .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: #fff5f0; box-shadow: 0 0 10px rgba(227,110,69,0.26); }
  #${i} .mlab-console { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
  #${i} .mlab-flask-slot { position: relative; width: 70px; height: 80px; flex-shrink: 0; }
  #${i} .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
  #${i} .flask-svg { width: 100%; height: 100%; overflow: visible; }
  #${i} .flask-outline { stroke: #7a7e87; }
  #${i} .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 14px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 220ms ease; pointer-events: none; }
  #${i} .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
  #${i} .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
  #${i} .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }
  #${i} .mlab-controls { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
  #${i} .mlab-slots-row { display: flex; gap: 6px; }
  #${i} .mlab-slot { width: 32px; height: 32px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.18); background: rgba(255,255,255,0.02); display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }
  #${i} .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
  #${i} .mlab-slot.tone-neutral { background: #262830; border-color: #4a4e5a; }
  #${i} .mlab-slot.tone-mint { background: rgba(60,198,158,0.22); border-color: #3cc69e; }
  #${i} .mlab-slot.tone-violet { background: rgba(164,111,242,0.24); border-color: #a46ff2; }
  #${i} .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
  #${i} .mlab-slot.tone-amber { background: rgba(244,200,106,0.22); border-color: #f4c86a; }
  #${i} .mlab-slot.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; color: #f6fbab; }
  #${i} .mlab-heat-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  #${i} .mlab-heat-label { font-size: 11px; color: #989fae; font-weight: 600; }
  #${i} .mlab-heat-seg { display: inline-flex; background: #1c1e25; border: 1px solid rgba(255,255,255,0.09); border-radius: 9px; padding: 2px; gap: 2px; }
  #${i} .mlab-heat-btn { border: 1px solid transparent; background: transparent; color: #989fae; border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 160ms ease; }
  #${i} .mlab-heat-btn.is-active[data-heat="low"] { background: #21324b; border-color: rgba(138,180,248,0.38); color: #94bff9; }
  #${i} .mlab-heat-btn.is-active[data-heat="medium"] { background: #3f331e; border-color: rgba(244,200,106,0.42); color: #f4c86a; }
  #${i} .mlab-heat-btn.is-active[data-heat="high"] { background: #4a291f; border-color: rgba(242,155,126,0.42); color: #f29b7e; }
  #${i} .mlab-heat-btn.is-active[data-heat="xhigh"] { background: #3b1d52; border-color: rgba(192,132,252,0.55); color: #e9d5ff; }
  #${i} .mlab-chaos-btn { border: 1px solid rgba(251,113,133,0.38); background: rgba(251,113,133,0.14); color: #fda4af; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 600; cursor: pointer; }
  #${i} .mlab-clear-btn { border: none; background: transparent; color: #666c7a; font-size: 11px; cursor: pointer; padding: 3px 5px; }
  #${i} .mlab-action-col { margin-left: auto; }
  #${i} .mlab-brew-btn { border: none; border-radius: 999px; padding: 8px 18px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 200ms ease; }
  #${i} .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #93bef6, #a4c8f9); color: #0d1829; }
  #${i} .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #ebc372, #f5d38c); color: #241a08; }
  #${i} .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #e6a896, #f0b6a5); color: #26110b; }
  #${i} .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #c084fc, #f472b6); color: #1c0826; }
  #${i} .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #fb7185, #f97316) !important; color: #fff !important; }
  #${i} .mlab-birth-toast { position: absolute; top: 10px; right: 12px; display: flex; align-items: center; gap: 10px; background: #18191e; border: 1px solid #353740; border-radius: 13px; padding: 9px 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.65); color: #f8fafc; opacity: 0; transform: translateY(-6px); transition: all 220ms ease; z-index: 20; }
  #${i} .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
  #${i} .mlab-toast-badge { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; border: 1.5px solid transparent; }
  #${i} .mlab-toast-badge.tone-coral { background: #462218; border-color: #e36e45; }
  #${i} .mlab-toast-badge.tone-violet { background: #35234e; border-color: #a478f0; }
  #${i} .mlab-toast-badge.tone-mint { background: #143831; border-color: #3cc69e; }
  #${i} .mlab-toast-badge.tone-amber { background: #3f331e; border-color: #f4c86a; }
  #${i} .mlab-toast-name { font-size: 12.5px; font-weight: 600; }
  #${i} .mlab-toast-sub { font-size: 10.5px; color: #9ca3af; }
  .mlab-fly-drop { position: fixed; width: 26px; height: 26px; border-radius: 6px; background: var(--drop-color, #3cc69e); color: #0b0d12; font-size: 10.5px; font-weight: 700; display: grid; place-items: center; box-shadow: 0 0 16px var(--drop-color, #3cc69e); pointer-events: none; z-index: 10050; }
  .mlab-boom-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 10060; }

  /* \u53F3\u952E /btw \u4E0E\u5FEB\u6377\u659C\u6760\u81EA\u9002\u5E94\u73BB\u7483\u83DC\u5355 */
  #${me} {
    position: fixed;
    z-index: 10050;
    min-width: 184px;
    padding: 5px;
    border-radius: 13px;
    background: ${e};
    border: 1px solid ${r};
    box-shadow: 0 18px 44px rgba(0, 0, 0, ${a?"0.6":"0.16"});
    backdrop-filter: blur(18px);
    color: ${h};
    font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
  }
  #${me} button {
    width: 100%; text-align: left; border: none; background: transparent; color: ${h};
    padding: 7px 10px; border-radius: 8px; cursor: pointer; display: flex; justify-content: space-between; font-size: 12px;
  }
  #${me} button:hover { background: rgba(60, 198, 158, 0.16); color: ${a?"#7be8c7":"#0f766e"}; }
  #${me} hr { border: none; border-top: 1px solid ${r}; margin: 4px 0; }
  `}function qe(){let m=window.__AGY_PRISM_L2_CONFIG__;if(!m)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}let t=[],a=(d,b,x,$)=>{d.addEventListener(b,x,$),t.push(()=>d.removeEventListener(b,x,$))},o=null,e=null,n=null,r=null,g=null,h=null,c=null,s=null,f="",S=new WeakSet,v=document.createElement("style");v.id=Ne,v.textContent=Oe(m.themeMode,m.flags.theme),document.head.appendChild(v),t.push(()=>v.remove());let O=()=>{let d=document.querySelector('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return Te(d)?.conversationId},k=(d=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let b=O();b&&(f=b),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:m.docGen,type:"pull_metrics",forceRefresh:d,conversationId:b}))}catch{}},y=()=>{g?.destroy(),g=null,r=null,n&&(n.setAttribute("aria-expanded","false"),n=null),e&&(e.remove(),e=null)},T=()=>{c?.destroy(),c=null,h&&(h.remove(),h=null)},l=()=>{s&&(s.remove(),s=null)};t.push(y,T,l);let w=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"],M="session",z="comp",Q=(d,b,x="session")=>{if(e&&n===d){y();return}if(e){n?.setAttribute("aria-expanded","false"),n=d,d.setAttribute("aria-expanded","true"),M=x,r?.();return}T(),l(),M=x;let $=document.createElement("div");$.id=p,document.body.appendChild($),e=$,n=d,d.setAttribute("aria-expanded","true");let C=()=>{let L=d.getBoundingClientRect(),u=$.getBoundingClientRect(),I=Math.max(12,Math.min(window.innerWidth-u.width-12,L.left-24)),F=Math.max(12,L.top-u.height-12);$.style.left=`${I}px`,$.style.top=`${F}px`},j=L=>`
      <div class="ap-eff-row">
        <div class="ap-eff-top">
          <span class="ap-pop-lbl">\u63A8\u7406\u7B49\u7EA7\u5207\u5DE5\u6ED1\u8F68</span>
          <span class="ap-pop-lbl">Low \xB7 Medium \xB7 High \xB7 Extra High</span>
        </div>
        <div class="ap-eff-seg">
          ${te.map(u=>`<button type="button" class="ap-eff-btn ${L===u.id?"is-active":""}" data-lv="${u.id}" title="${u.desc}">${u.label}</button>`).join("")}
        </div>
      </div>
    `,A=()=>{let L=m.themeMode==="obsidian"?!0:m.themeMode==="crystal"?!1:Ee(),u=o?.session,I=_e(b),F=u?.contextUsedTokens??0,H=u?.contextMaxTokens??0,Y=u?.contextUsagePercent??0,ge=Math.max(0,H-F),J=u?u.totalInputTokens+u.totalCacheReadTokens+u.totalOutputTokens:0,de=!u||H<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:Y>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:Y>=58?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5\u5065\u5EB7"},q=u?.categories??[],ie=q.reduce((B,R)=>B+R.tokens,0)||F||1,fe=(u?.modelName&&u.modelName!=="Unknown"?u.modelName:"")||(b?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",xe="";if(M==="session"){let B=q.length>0&&H>0?q.map((P,W)=>`<span class="ap-seg-bar" style="width:${Math.max(.6,Math.min(100,P.tokens/H*100)).toFixed(2)}%;background:${w[W%w.length]}" title="${X(P.label)}: ${E(P.tokens)} (${P.percent}%)"></span>`).join(""):`<span class="ap-seg-bar" style="width:${Math.min(100,Y).toFixed(1)}%;background:${Y>=80?"#f43f5e":Y>=58?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,R=u?.totalInputTokens??0,D=u?.totalCacheReadTokens??0,N=u?.totalOutputTokens??0,U=R+D+N||1,K=z==="comp"?q.length>0?q.map((P,W)=>`<span class="ap-seg-bar" style="width:${Math.max(1,P.tokens/ie*100).toFixed(2)}%;background:${w[W%w.length]}" title="${X(P.label)}: ${E(P.tokens)}"></span>`).join(""):'<span class="ap-seg-bar" style="width:100%;background:rgba(148,163,184,0.28)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:R,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:D,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:N,col:"#a78bfa"}].filter(P=>P.val>0).map(P=>`<span class="ap-seg-bar" style="width:${(P.val/U*100).toFixed(2)}%;background:${P.col}" title="${P.lbl}: ${E(P.val)}"></span>`).join("")||'<span class="ap-seg-bar" style="width:100%;background:rgba(148,163,184,0.28)"></span>',ee=z==="comp"?q.length>0?q.slice(0,4).map((P,W)=>`
                  <span class="ap-legend-item">
                    <span class="ap-legend-dot" style="background:${w[W%w.length]}"></span>
                    <span>${X(P.label)} ${E(P.tokens)}</span>
                  </span>`).join(""):'<span class="ap-legend-item">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u6BB5\u660E\u7EC6</span>':`
              <span class="ap-legend-item"><span class="ap-legend-dot" style="background:#38bdf8"></span>\u65B0\u589E ${E(R)}</span>
              <span class="ap-legend-item"><span class="ap-legend-dot" style="background:#10b981"></span>\u7F13\u5B58\u8BFB ${E(D)}</span>
              <span class="ap-legend-item"><span class="ap-legend-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${E(N)}</span>
            `;xe=`
          <div class="ap-cv-card">
            <div class="ap-cv-meta-row">
              <span class="ap-cv-model-badge">${X(fe)}</span>
              <span class="ap-cv-pill">${u?`${u.generationCount} \u8F6E \xB7 ${u.stepCount} \u6B65`:"\u7B49\u5F85\u6570\u636E"}</span>
              ${u&&u.compactionCount>0?`<span class="ap-cv-pill is-warn">\u538B\u7F29 ${u.compactionCount} \u6B21</span>`:""}
            </div>
            <div class="ap-cv-hero-split">
              <div class="ap-cv-vial-box">
                <canvas class="ap-pop-vial" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>
                <span class="ap-cv-vial-hint">\u4E0A\u4E0B\u6587\u6DB2\u4F4D</span>
              </div>
              <div class="ap-cv-hero-right">
                <div>
                  <div class="ap-cv-big-nums">
                    <div>
                      <span class="ap-cv-used">${H>0?E(F):"--"}</span>
                      <span class="ap-cv-limit"> / ${H>0?E(H):"--"}</span>
                    </div>
                    <span class="ap-cv-rem">${H>0?`\u4F59 ${E(ge)}`:"\u672A\u5C31\u7EEA"}</span>
                  </div>
                </div>
                <div>
                  <div class="ap-dual-head">
                    <span class="ap-pop-lbl">\u7A97\u53E3\u53CC\u8F68\u7ED3\u6784</span>
                    <div class="ap-mini-seg">
                      <button type="button" class="${z==="comp"?"is-active":""}" data-subtrack="comp">\u5DF2\u7528\u6784\u6210</button>
                      <button type="button" class="${z==="cache"?"is-active":""}" data-subtrack="cache">\u7F13\u5B58\u7ED3\u6784</button>
                    </div>
                  </div>
                  <div class="ap-main-track" title="\u4E3B\u8F68\uFF1A\u5F53\u524D\u4E0A\u4E0B\u6587\u5360\u6A21\u578B\u4E0A\u9650\u6BD4\u4F8B\uFF0860% \u504F\u9AD8 / 80% \u8B66\u6212\uFF09">
                    <div class="ap-track-zone-warn"></div>
                    <div class="ap-track-zone-crit"></div>
                    ${B}
                  </div>
                  <div class="ap-sub-track" title="\u526F\u8F68\uFF1A\u5F53\u524D\u5DF2\u7528\u6784\u6210\u653E\u5927\u81F3 100%">
                    ${K}
                  </div>
                  <div class="ap-legend-row">${ee}</div>
                </div>
              </div>
            </div>
          </div>

          <div class="ap-kpi-row-3">
            <div class="ap-kpi-box">
              <div class="ap-kpi-lbl">\u7F13\u5B58\u547D\u4E2D\u7387</div>
              <div class="ap-kpi-val">${u?`${u.cacheHitRate}%`:"--"}</div>
              <div class="ap-kpi-sub">\u547D\u4E2D ${E(D)}</div>
            </div>
            <div class="ap-kpi-box">
              <div class="ap-kpi-lbl">\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1</div>
              <div class="ap-kpi-val">${J>0?E(J):"--"}</div>
              <div class="ap-kpi-sub">\u8F93\u51FA ${E(N)}</div>
            </div>
            <div class="ap-kpi-box">
              <div class="ap-kpi-lbl">\u4F1A\u8BDD\u53C2\u8003\u4F30\u7B97</div>
              <div class="ap-kpi-val">${u?Le(u.estimatedCostUsd):"--"}</div>
              <div class="ap-kpi-sub">\u672C\u5730\u79BB\u7EBF\u6D4B\u7B97</div>
            </div>
          </div>

          ${j(I)}
        `}else if(M==="speed"){let B=u?.streamingTps??null,R=u?.peakTps??null,D=u?.avgTtftMs??null,N=u?.totalOutputTokens??0,U=u?.totalThinkingTokens??0,K=Math.max(0,N-U),ee=Math.max(1,K+U),P=Math.round(K/ee*100),W=100-P,se=B===null?{cls:"",txt:"\u5F85\u751F\u6210"}:B>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:B>=50?{cls:"is-warn",txt:"\u7A33\u5065\u8F93\u51FA"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"};xe=`
          <div class="ap-cv-card">
            <div class="ap-cv-meta-row" style="justify-content:space-between;margin-bottom:8px;">
              <span class="ap-cv-model-badge">${X(fe)}</span>
              <span class="ap-cv-pill ${se.cls}">\u26A1 ${se.txt}</span>
            </div>
            <div class="ap-kpi-row-2">
              <div class="ap-kpi-box">
                <div class="ap-kpi-lbl">\u4F1A\u8BDD\u5E73\u5747\u6D41\u5F0F\u901F\u7387</div>
                <div class="ap-kpi-val is-speed">${B!==null?`${B} tok/s`:"-- tok/s"}</div>
                <div class="ap-kpi-sub">\u7EDF\u8BA1\u81EA ${u?.generationCount??0} \u8F6E\u751F\u6210</div>
              </div>
              <div class="ap-kpi-box">
                <div class="ap-kpi-lbl">\u5CF0\u503C\u541E\u5410\u901F\u7387</div>
                <div class="ap-kpi-val">${R!==null?`${R} tok/s`:"-- tok/s"}</div>
                <div class="ap-kpi-sub">\u5355\u8F6E\u6700\u9AD8\u7EAF\u6D41\u5F0F\u901F\u7387</div>
              </div>
            </div>
          </div>

          <div class="ap-kpi-row-3">
            <div class="ap-kpi-box">
              <div class="ap-kpi-lbl">\u5E73\u5747\u9996\u5B57\u5EF6\u8FDF</div>
              <div class="ap-kpi-val">${D!==null?`${D}ms`:"--"}</div>
              <div class="ap-kpi-sub">TTFT \u54CD\u5E94\u8017\u65F6</div>
            </div>
            <div class="ap-kpi-box">
              <div class="ap-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8F93\u51FA</div>
              <div class="ap-kpi-val">${N>0?E(N):"--"}</div>
              <div class="ap-kpi-sub">\u6B63\u6587 ${E(K)}</div>
            </div>
            <div class="ap-kpi-box">
              <div class="ap-kpi-lbl">\u601D\u8003\u63A8\u7406 Token</div>
              <div class="ap-kpi-val">${U>0?E(U):"--"}</div>
              <div class="ap-kpi-sub">\u5360\u6BD4 ${N>0?`${W}%`:"--"}</div>
            </div>
          </div>

          <div class="ap-cv-card">
            <div class="ap-dual-head">
              <span class="ap-pop-lbl">\u672C\u4F1A\u8BDD\u8F93\u51FA\u6784\u6210\uFF08\u6B63\u6587 vs \u601D\u8003\uFF09</span>
              <span class="ap-pop-lbl">${N>0?`${P}% / ${W}%`:"\u6682\u65E0\u6570\u636E"}</span>
            </div>
            <div class="ap-sub-track" style="height:8px;margin-top:2px;">
              <span class="ap-seg-bar" style="width:${N>0?P:0}%;background:#38bdf8"></span>
              <span class="ap-seg-bar" style="width:${N>0?W:0}%;background:#f59e0b"></span>
            </div>
            <div class="ap-legend-row">
              <span class="ap-legend-item"><span class="ap-legend-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${E(K)}</span>
              <span class="ap-legend-item"><span class="ap-legend-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${E(U)}</span>
            </div>
          </div>

          ${j(I)}
        `}else{let B=u?.totalInputTokens??0,R=u?.totalCacheReadTokens??0,D=u?.totalOutputTokens??0,N=u?.totalThinkingTokens??0,U=[{lbl:"\u65B0\u589E\u8F93\u5165",val:B,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:R,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:D,col:"#a78bfa"}],K=Math.max(1,B+R+D),ee=34,P=2*Math.PI*ee,W=0,se=U.map(_=>{let ce=_.val/K,pe=ce*P,Ae=-W*P;return W+=ce,_.val<=0?"":`<circle cx="44" cy="44" r="${ee}" fill="none" stroke="${_.col}" stroke-width="10" stroke-dasharray="${pe.toFixed(2)} ${(P-pe).toFixed(2)}" stroke-dashoffset="${Ae.toFixed(2)}" transform="rotate(-90 44 44)" />`}).join("");xe=`
          <div class="ap-cv-card">
            <div class="ap-donut-wrap">
              <svg class="ap-donut-svg" viewBox="0 0 88 88" aria-hidden="true">
                <circle cx="44" cy="44" r="${ee}" fill="none" stroke="${L?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="10" />
                ${se}
                <text x="44" y="42" text-anchor="middle" fill="${L?"#f1f5f9":"#0f172a"}" font-size="13" font-weight="700">${J>0?E(J):"--"}</text>
                <text x="44" y="55" text-anchor="middle" fill="${L?"#989fae":"#64748b"}" font-size="8.5">\u4F1A\u8BDD\u603B\u8BA1</text>
              </svg>
              <div class="ap-donut-list">
                ${U.map(_=>`
                  <div class="ap-donut-row">
                    <span class="ap-legend-item"><span class="ap-legend-dot" style="background:${_.col}"></span>${_.lbl}</span>
                    <span><strong>${E(_.val)}</strong> <span class="ap-pop-lbl">(${J>0?Math.round(_.val/K*100):0}%)</span></span>
                  </div>`).join("")}
                <div class="ap-donut-row">
                  <span class="ap-legend-item"><span class="ap-legend-dot" style="background:#f59e0b"></span>\u542B\u6DF1\u5EA6\u601D\u8003</span>
                  <span><strong>${E(N)}</strong> <span class="ap-pop-lbl">\xB7 \u4F30 ${u?Le(u.estimatedCostUsd):"$0.00"}</span></span>
                </div>
              </div>
            </div>
          </div>

          <div class="ap-cv-card">
            <div class="ap-dual-head" style="margin-bottom:8px;">
              <span class="ap-pop-lbl" style="font-weight:600;">\u4E0A\u4E0B\u6587\u5206\u9879\u660E\u7EC6</span>
              <span class="ap-pop-lbl">${q.length>0?`\u5171 ${q.length} \u7C7B \xB7 \u5DF2\u7528 ${E(F)}`:"\u7B49\u5F85\u660E\u7EC6"}</span>
            </div>
            ${q.length>0?q.map((_,ce)=>`
                    <div class="ap-cat-item">
                      <div class="ap-cat-head">
                        <span class="ap-legend-item" style="color:${L?"#e2e8f0":"#1e293b"};">
                          <span class="ap-legend-dot" style="background:${w[ce%w.length]}"></span>
                          <span>${X(_.label)}</span>
                        </span>
                        <span><strong>${E(_.tokens)}</strong> <span class="ap-pop-lbl">(${_.percent}%)</span></span>
                      </div>
                      <div class="ap-bar-track">
                        <div class="ap-bar-fill" style="width:${Math.min(100,_.percent)}%;background:${w[ce%w.length]}"></div>
                      </div>
                      ${_.children&&_.children.length>0?`<div class="ap-cat-children">${_.children.slice(0,4).map(pe=>`<span class="ap-cat-chip">${X(pe.label)} \xB7 ${E(pe.tokens)}</span>`).join("")}</div>`:""}
                    </div>`).join(""):'<div class="ap-pop-lbl">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
          </div>
        `}$.innerHTML=`
        <div class="ap-cv-header">
          <div class="ap-cv-head-left">
            <span class="ap-cv-head-title" title="${X(u?.title||"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587")}">${X(u?.title||"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587")}</span>
            <span class="ap-cv-pill ${de.cls}">${de.txt}</span>
          </div>
          <div class="ap-cv-head-actions">
            <button type="button" class="ap-cv-icon-btn" data-act="refresh" title="\u7ACB\u5373\u5237\u65B0\u672C\u5730\u6570\u636E">\u21BB</button>
            <button type="button" class="ap-cv-icon-btn" data-act="open-lab" title="\u6253\u5F00 118 \u683C Model Lab \u5143\u7D20\u5468\u671F\u8868">\u2726</button>
            <button type="button" class="ap-cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
          </div>
        </div>
        <div class="ap-cv-tabs" role="tablist">
          <button type="button" class="ap-cv-tab ${M==="session"?"is-active":""}" data-tab="session" role="tab">\u5F53\u524D\u4F1A\u8BDD</button>
          <button type="button" class="ap-cv-tab ${M==="speed"?"is-active":""}" data-tab="speed" role="tab">\u901F\u5EA6\u4E0E\u8017\u65F6</button>
          <button type="button" class="ap-cv-tab ${M==="tokens"?"is-active":""}" data-tab="tokens" role="tab">Token \u6784\u6210</button>
        </div>
        <div class="ap-cv-body">${xe}</div>
      `,g?.destroy(),g=null;let Ce=$.querySelector("canvas.ap-pop-vial");Ce&&(g=new ye(Ce,{isDark:L}),g.setPercent(Y,m.vialAnimation)),$.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>k(!0)),$.querySelector('[data-act="close"]')?.addEventListener("click",()=>y()),$.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{y(),Z(b||d)});for(let B of $.querySelectorAll(".ap-cv-tab"))B.addEventListener("click",()=>{let R=B.dataset.tab;!R||R===M||(M=R,A(),C())});for(let B of $.querySelectorAll("[data-subtrack]"))B.addEventListener("click",()=>{let R=B.dataset.subtrack;!R||R===z||(z=R,A())});for(let B of $.querySelectorAll(".ap-eff-btn"))B.addEventListener("click",()=>{let R=B.dataset.lv||"medium",D=Re(b,{targetEffort:R});for(let N of $.querySelectorAll(".ap-eff-btn"))N.classList.toggle("is-active",N===B);D.ok||(B.title="\u672A\u5728\u5F53\u524D\u6A21\u578B\u4E0B\u627E\u5230\u8BE5\u6863\u4F4D\uFF0C\u8BF7\u70B9\u6A21\u578B\u540D\u786E\u8BA4")})};r=()=>{A(),C()},A(),C(),k(!1)},Z=d=>{if(h){T();return}y(),l();let b=document.createElement("div");b.id=i,document.body.appendChild(b),h=b,c=new we(b,{onModelPicked:(A,L)=>{Re(d,{targetModelHint:A,targetEffort:L})}}),c.setAnimated(m.vialAnimation),o?.models&&c.setModels(o.models);let x=d.getBoundingClientRect(),$=b.getBoundingClientRect(),C=Math.max(12,Math.min(window.innerWidth-$.width-12,x.left-24)),j=Math.max(12,x.top-$.height-12);b.style.left=`${C}px`,b.style.top=`${j}px`,k(!1)},re=d=>{let b=d;for(let x=0;x<5;x++){let $=b.parentElement;if(!$||$===document.body)break;let C=getComputedStyle($);if((C.display==="flex"||C.display==="inline-flex")&&C.flexDirection!=="column"&&C.flexDirection!=="column-reverse")return{container:$,anchorNode:b};b=$}return d.parentElement?{container:d.parentElement,anchorNode:d}:null},G=(d,b)=>{let x=b?.getBoundingClientRect().width||window.innerWidth;d.dataset.density=x<420?"minimal":x<520?"compact":"full"},le=d=>{let b=m.themeMode==="obsidian"?!0:m.themeMode==="crystal"?!1:Ee(),x=o?.session,$=!!(x&&x.contextMaxTokens>0),C=x?.contextUsagePercent??0,j=x?.contextUsedTokens??0,A=x?.contextMaxTokens??0,L=x?.streamingTps??null,I=2*Math.PI*6.5,F=d.querySelector(".ap-unit-ctx"),H=d.querySelector(".ap-ctx-ring-fg"),Y=d.querySelector(".ap-ctx-val");if(H)if(!$)H.style.strokeDasharray="3.4 3.41",H.style.strokeDashoffset="0",H.style.stroke=b?"#d4d4d8":"#64748b";else{let fe=Math.max(.02,Math.min(1,C/100));H.style.strokeDasharray=I.toFixed(2),H.style.strokeDashoffset=(I*(1-fe)).toFixed(2),H.style.stroke=C>=80?"#f43f5e":C>=58?"#f59e0b":b?"#22c55e":"#16a34a"}Y&&(Y.textContent=$?`${Math.round(C)}%`:"--%"),F&&(F.title=$?`\u5F53\u524D\u4E0A\u4E0B\u6587\u7A97\u53E3\uFF1A${C}%\uFF08${E(j)} / ${E(A)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${x?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u8BD5\u7BA1\u4E0E\u8BE6\u5355`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u6570\u636E\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u5C55\u5F00\u8BE6\u5355");let ge=d.querySelector(".ap-unit-speed"),J=d.querySelector(".ap-speed-val");J&&(J.textContent=L!==null?`${L} tok/s`:"-- tok/s"),ge&&(ge.title=L!==null?`\u5F53\u524D\u4F1A\u8BDD\u8F93\u51FA\u901F\u5EA6\uFF1A${L} tok/s${x?.peakTps?`\uFF08\u5CF0\u503C ${x.peakTps} tok/s\uFF09`:""}${x?.avgTtftMs?` \xB7 \u9996\u5B57\u5EF6\u8FDF ${x.avgTtftMs}ms`:""}`:"\u7B49\u5F85\u6A21\u578B\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 (tok/s)");let de=d.querySelector(".ap-unit-tokens"),q=d.querySelector(".ap-tokens-val"),ie=x?x.totalInputTokens+x.totalCacheReadTokens+x.totalOutputTokens:0;q&&(q.textContent=ie>0?E(ie):"--"),de&&(de.title=x&&ie>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${E(ie)}\uFF08\u8F93\u5165 ${E(x.totalInputTokens)} \xB7 \u7F13\u5B58\u8BFB ${E(x.totalCacheReadTokens)} \xB7 \u8F93\u51FA ${E(x.totalOutputTokens)} \xB7 \u4F30\u7B97 ${Le(x.estimatedCostUsd)}\uFF09`:"\u672C\u6B21\u4F1A\u8BDD\u7D2F\u8BA1 Token \u7528\u91CF \xB7 \u70B9\u51FB\u5C55\u5F00\u6784\u6210\u660E\u7EC6")},ue=()=>{let d=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');for(let b of d){if(b.closest('[data-testid="subagent-tab-conversation"]'))continue;let x=Te(b)?.conversationId;if(x&&f&&x!==f&&(f=x,k(!1)),m.flags.effortSlider&&!b.hasAttribute($e)){b.setAttribute($e,"1");let u=null,I=!1,F=()=>{u!==null&&(window.clearTimeout(u),u=null),b.removeAttribute("data-agy-prism-pressing")};b.addEventListener("pointerdown",H=>{H.button===0&&(I=!1,b.setAttribute("data-agy-prism-pressing","1"),u=window.setTimeout(()=>{u=null,I=!0,b.removeAttribute("data-agy-prism-pressing"),Z(b)},340))}),b.addEventListener("pointerup",F),b.addEventListener("pointerleave",F),b.addEventListener("pointercancel",F),b.addEventListener("click",H=>{I&&(I=!1,H.preventDefault(),H.stopPropagation())},!0)}if(!m.flags.vial)continue;let $=re(b);if(!$)continue;let{container:C,anchorNode:j}=$,A=b.closest('.surface-composer-card, [data-testid="agent-input-box"]'),L=C.querySelector(`:scope > [${V}]`);if(!L){A?.querySelectorAll(`[${V}]`).forEach(I=>I.remove()),L=document.createElement("span"),L.setAttribute(V,"1"),L.innerHTML=`
          <button type="button" class="ap-unit ap-unit-ctx" aria-label="\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5360\u7528" aria-expanded="false">
            <svg class="ap-mini-ring" viewBox="0 0 18 18" aria-hidden="true">
              <circle class="tr" cx="9" cy="9" r="6.5"/>
              <circle class="fg ap-ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
            </svg>
            <span class="ap-val-strong ap-ctx-val">--%</span>
          </button>
          <button type="button" class="ap-unit ap-unit-speed" aria-label="\u6A21\u578B\u8F93\u51FA\u901F\u5EA6" aria-expanded="false">
            <span class="ap-unit-ico" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
              </svg>
            </span>
            <span class="ap-val-soft ap-speed-val">-- tok/s</span>
          </button>
          <button type="button" class="ap-unit ap-unit-tokens" aria-label="\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1 Token" aria-expanded="false">
            <span class="ap-unit-ico ap-unit-ico-purple" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
              </svg>
            </span>
            <span class="ap-val-soft ap-tokens-val">--</span>
          </button>
        `,j.insertAdjacentElement("afterend",L);let u=(I,F)=>{let H=L?.querySelector(I);H?.addEventListener("click",Y=>{Y.stopPropagation(),Q(H,b,F)})};if(u(".ap-unit-ctx","session"),u(".ap-unit-speed","speed"),u(".ap-unit-tokens","tokens"),A&&typeof ResizeObserver<"u"&&!S.has(A)){S.add(A);let I=new ResizeObserver(()=>{let F=C.querySelector(`:scope > [${V}]`);F&&G(F,A)});I.observe(A),t.push(()=>I.disconnect())}}G(L,A),le(L)}};if(a(document,"mousedown",d=>{let b=d.target;e&&b&&!e.contains(b)&&!b.closest?.(`[${V}]`)&&y(),h&&b&&!h.contains(b)&&T(),s&&b&&!s.contains(b)&&l()}),a(document,"keydown",d=>{d.key==="Escape"&&(y(),T(),l())}),m.flags.contextMenuBtw){let d=b=>{let x=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(x){x.focus();try{document.execCommand("insertText",!1,`${b} `)}catch{x.textContent=`${b} `,x.dispatchEvent(new Event("input",{bubbles:!0}))}}};a(document,"contextmenu",b=>{let x=b,$=window.getSelection?String(window.getSelection()||"").trim():"";if(!$)return;x.preventDefault(),l();let C=document.createElement("div");C.id=me,C.style.left=`${Math.min(window.innerWidth-200,x.clientX)}px`,C.style.top=`${Math.min(window.innerHeight-210,x.clientY)}px`,C.innerHTML=['<button data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>','<button data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>',"<hr/>",'<button data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>','<button data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>','<button data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>','<button data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>'].join(""),document.body.appendChild(C),s=C,C.addEventListener("click",j=>{let A=j.target?.closest("button[data-act]");if(!A)return;let L=A.dataset.act||"";if(L==="copy")navigator.clipboard?.writeText($).catch(()=>{});else if(L==="btw"){let u=document.querySelector('[data-testid="selection-btw-button"]');u?u.click():d(`/btw \u5173\u4E8E\u300C${$.slice(0,120)}\u300D\uFF1A`)}else L.startsWith("/")&&d(L);l()})})}window.__agyPrismLayer2PushTelemetry=d=>{o=d;for(let b of document.querySelectorAll(`[${V}]`))le(b);e&&r&&r(),c&&d.models&&c.setModels(d.models)},t.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let oe=!1,ne=new MutationObserver(()=>{oe||(oe=!0,window.setTimeout(()=>{oe=!1,ue()},180))});ne.observe(document.body,{childList:!0,subtree:!0}),t.push(()=>ne.disconnect());let he=window.setInterval(()=>k(!1),6e4);t.push(()=>window.clearInterval(he)),ue(),window.setTimeout(()=>k(!1),500),window.__agyPrismLayer2Cleanup=()=>{for(;t.length>0;)try{t.pop()?.()}catch{}for(let d of document.querySelectorAll(`[${V}]`))d.remove();for(let d of document.querySelectorAll(`[${$e}]`))d.removeAttribute($e);delete window.__agyPrismLayer2Cleanup}}qe();})();
