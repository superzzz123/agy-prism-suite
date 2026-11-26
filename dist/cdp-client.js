"use strict";(()=>{var Ht=class{constructor(t,s){this.container=t;let a=`flask-clip-${s}`,e=`flask-grad-${s}`;t.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${a}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${e}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${a})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${e})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=t.querySelector(".flask-wave-front"),this.waveBackPath=t.querySelector(".flask-wave-back"),this.bubbleGroup=t.querySelector(".flask-bubble-layer"),this.steamGroup=t.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(t){this.animated=t,t?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(t,s=0){if(this.state={...this.state,...t},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+s+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(t=.85){this.energy=Math.min(1.6,this.energy+t);for(let s=0;s<4;s++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let t=this.container.getBoundingClientRect();return{x:t.left+t.width*.5,y:t.top+t.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let t=performance.now(),s=a=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let e=Math.min(.05,(a-t)/1e3);t=a,this.step(e),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(s):this.rafId=null};this.rafId=requestAnimationFrame(s)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(t){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,t*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,t)),this.phase+=t*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let s=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(a=>(a.y-=a.vy*t,a.x+=Math.sin(this.phase+a.y*.15)*6*t,a.y>s+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(a=>(a.x+=a.vx*t,a.y-=a.vy*t,a.r+=7*t,a.alpha-=.48*t,a.alpha>.02&&a.y>-18)),this.drawFrame(s)}drawFrame(t){let s=t||112-this.currentLevel*64,a=1.4+this.energy*3.2+this.state.agitation*2.2,e=(n,l)=>{let d=[];for(let b=10;b<=100;b+=6){let p=s+Math.sin(b*.095+this.phase+n)*a*l+Math.cos(b*.17-this.phase*.7+n)*(a*.42*l);d.push(`${b===10?"M":"L"} ${b.toFixed(1)} ${p.toFixed(1)}`)}return d.push("L 100 116 L 10 116 Z"),d.join(" ")};this.wavePath.setAttribute("d",e(0,1)),this.waveBackPath.setAttribute("d",e(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(255,255,255,${n.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(236,242,250,${n.alpha.toFixed(2)})" />`).join("")}},Bt=class{constructor(t,s){this.canvas=t;let a=t.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s?.isDark??this.detectDark(),t.style.cursor="pointer",t.addEventListener("click",this.onClick),t.addEventListener("mouseenter",this.onEnter),t.addEventListener("mousemove",this.onMove),t.addEventListener("mouseleave",this.onLeave),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=t=>{if(!this.animated)return;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let a=((t.clientX-s.left)/s.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,a))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let t=document.documentElement,s=t.getAttribute("data-theme");return t.classList.contains("dark")||s==="dark"||s==="obsidian"?!0:!(t.classList.contains("light")||s==="light"||s==="crystal")}setTheme(t){this.isDark=t,this.render()}setPercent(t,s){let a=Math.max(0,Math.min(100,t)),e=Math.abs(a-this.targetPct);if(this.targetPct=a,this.animated=s,this.initialized?this.energy=Math.min(1.3,this.energy+(e>1?.55:.22)):(this.initialized=!0,this.currentPct=s&&a>12?Math.max(0,a-10):a,this.energy=s?.65:0),!s){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&a>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(t=.65,s=3){this.animated&&(this.energy=Math.min(1.5,this.energy+t),this.tiltVel+=(Math.random()>.5?1:-1)*t*1.4,this.currentPct>4&&this.spawnBubbles(s),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave)}spawnBubbles(t){let s=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136,e=Math.max(28,s-22),n=(s-e)/2,l=a-10;for(let d=0;d<t&&!(this.bubbles.length>=18);d++)this.bubbles.push({x:n+7+Math.random()*Math.max(8,e-14),y:l-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let t=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let e=Math.min(.05,Math.max(.004,(a-t)/1e3));t=a,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*5.2);let n=this.currentPct>1?.14:.05;this.energy=Math.max(n,this.energy*Math.pow(.32,e));let l=(this.targetTilt-this.tilt)*28;this.tiltVel=(this.tiltVel+l*e)*Math.pow(.14,e),this.tilt+=this.tiltVel*e,this.phase+=e*(2.1+this.energy*3.4);let d=this.canvas.clientHeight||136,b=14,p=d-10,i=Math.max(40,p-b),u=Math.max(.03,Math.min(.95,this.currentPct/100)),E=p-i*u;this.currentPct>8&&this.bubbles.length<10&&Math.random()<e*(1.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(h=>(h.y-=(h.vy+this.energy*14)*e,h.x+=Math.sin(this.phase*1.4+h.phase)*7*e,h.y>E+3)),this.render(),this.currentPct>1||Math.abs(this.targetPct-this.currentPct)>.12||this.energy>.08?this.rafId=requestAnimationFrame(s):this.rafId=null};this.rafId=requestAnimationFrame(s)}pickPalette(t){return t>=80?{top:"#fda4af",mid:"#f43f5e",bottom:"#be123c",backWave:"rgba(251, 113, 133, 0.36)",meniscus:"rgba(255, 228, 230, 0.92)",halo:"rgba(244, 63, 94, 0.34)"}:t>=58?{top:"#fde68a",mid:"#f59e0b",bottom:"#d97706",backWave:"rgba(251, 191, 36, 0.34)",meniscus:"rgba(254, 249, 195, 0.92)",halo:"rgba(245, 158, 11, 0.30)"}:{top:"#5eead4",mid:"#14b8a6",bottom:"#0284c7",backWave:"rgba(56, 189, 248, 0.32)",meniscus:"rgba(204, 251, 241, 0.94)",halo:"rgba(20, 184, 166, 0.30)"}}traceTestTube(t,s,a,e,n){let l=e/2,d=Math.max(a+8,n-l);t.beginPath(),t.moveTo(s,a),t.lineTo(s,d),t.arc(s+l,d,l,Math.PI,0,!0),t.lineTo(s+e,a),t.closePath()}render(){let t=Math.min(2,window.devicePixelRatio||1),s=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(s*t)||this.canvas.height!==Math.round(a*t))&&(this.canvas.width=Math.round(s*t),this.canvas.height=Math.round(a*t));let e=this.ctx;e.save(),e.scale(t,t),e.clearRect(0,0,s,a);let n=Math.max(30,Math.min(s-20,48)),l=(s-n)/2,d=l+n,b=14,p=a-10,i=Math.max(40,p-b),u=s/2,E=this.pickPalette(this.currentPct),h=Math.max(.03,Math.min(.95,this.currentPct/100)),O=p-i*h,w=e.createRadialGradient(u,Math.max(O+12,p-n*.45),2,u,p-n*.3,n*.95);w.addColorStop(0,E.halo),w.addColorStop(1,"rgba(0, 0, 0, 0)"),e.save(),e.globalAlpha=this.isDark?.95:.45,e.fillStyle=w,e.fillRect(0,0,s,a),e.restore(),this.traceTestTube(e,l,b,n,p),e.save(),e.clip();let k=e.createLinearGradient(l,0,d,0);this.isDark?(k.addColorStop(0,"rgba(255, 255, 255, 0.08)"),k.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),k.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),k.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(k.addColorStop(0,"rgba(255, 255, 255, 0.92)"),k.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),k.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),k.addColorStop(1,"rgba(255, 255, 255, 0.88)")),e.fillStyle=k,e.fillRect(l-2,b-2,n+4,i+6);let P=1.5+this.energy*3.1,r=C=>(C-u)*this.tilt;e.beginPath(),e.moveTo(l-2,p+4);for(let C=l-2;C<=d+2;C+=2.5){let m=O-1.2+r(C)*-.65+Math.sin(C*.13+this.phase+1.8)*(P*.72);e.lineTo(C,m)}e.lineTo(d+2,p+4),e.closePath(),e.fillStyle=E.backWave,e.fill();let S=e.createLinearGradient(0,O-4,0,p);S.addColorStop(0,E.top),S.addColorStop(.42,E.mid),S.addColorStop(1,E.bottom);let L=[];e.beginPath(),e.moveTo(l-2,p+4);for(let C=l-2;C<=d+2;C+=2){let m=O+r(C)+Math.sin(C*.115+this.phase)*P+Math.cos(C*.21-this.phase*.72)*(P*.34);L.push({x:C,y:m}),e.lineTo(C,m)}e.lineTo(d+2,p+4),e.closePath(),e.fillStyle=S,e.fill();let V=e.createRadialGradient(u-2,p-7,1,u,p-6,n*.56);if(V.addColorStop(0,"rgba(255, 255, 255, 0.34)"),V.addColorStop(1,"rgba(255, 255, 255, 0)"),e.fillStyle=V,e.fillRect(l,p-n,n,n),L.length>2){e.beginPath(),e.moveTo(L[0].x,L[0].y+.4);for(let C=1;C<L.length;C++)e.lineTo(L[C].x,L[C].y+.4);e.strokeStyle=E.meniscus,e.lineWidth=1.65,e.stroke()}for(let C of this.bubbles)e.beginPath(),e.arc(C.x,C.y,C.r,0,Math.PI*2),e.fillStyle=`rgba(255, 255, 255, ${(C.alpha*.42).toFixed(2)})`,e.fill(),e.strokeStyle=`rgba(255, 255, 255, ${C.alpha.toFixed(2)})`,e.lineWidth=.8,e.stroke();let X=e.createLinearGradient(l+3,0,l+13,0);X.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),X.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),X.addColorStop(1,"rgba(255,255,255,0)"),e.fillStyle=X,e.fillRect(l+3,b+4,10,i-12),e.beginPath(),e.moveTo(d-4.2,b+6),e.lineTo(d-4.2,p-n*.48),e.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",e.lineWidth=1.15,e.lineCap="round",e.stroke(),e.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",e.lineWidth=1;for(let C of[.25,.5,.75]){let m=Math.round(p-i*C)+.5,g=C===.5?9:5.5;e.beginPath(),e.moveTo(d-g-2,m),e.lineTo(d-2,m),e.stroke()}e.restore(),this.traceTestTube(e,l,b,n,p),e.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",e.lineWidth=1.45,e.stroke();let pt=n+7,ut=u-pt/2;e.beginPath(),e.roundRect(ut,b-4.5,pt,5.5,2.8);let tt=e.createLinearGradient(ut,0,ut+pt,0);this.isDark?(tt.addColorStop(0,"rgba(226, 232, 240, 0.32)"),tt.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),tt.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),tt.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(tt.addColorStop(0,"rgba(148, 163, 184, 0.38)"),tt.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),tt.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),tt.addColorStop(1,"rgba(148, 163, 184, 0.42)")),e.fillStyle=tt,e.fill(),e.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",e.lineWidth=1,e.stroke();let yt=`${Math.round(this.currentPct)}%`;e.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let Lt=e.measureText(yt).width,wt=Math.max(30,Lt+9),bt=17,kt=b+i*.46-bt/2;e.beginPath(),e.roundRect(u-wt/2,kt,wt,bt,8.5),e.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",e.fill(),e.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",e.lineWidth=.85,e.stroke(),e.fillStyle=this.isDark?"#f8fafc":"#0f172a",e.textAlign="center",e.textBaseline="middle",e.fillText(yt,u,kt+bt/2+.5),e.restore()}};var vt=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],jt=[{symbol:"H",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Hydrogen \xB7 Flash Lite",matchRegex:/flash[-_\s]?lite|hydrogen/i},{symbol:"He",tone:"mint",color:"#22d3ee",accent:"#7dd3fc",displayName:"Helium \xB7 \u8F7B\u5FEB\u6A21\u578B",matchRegex:/helium|2\.5.*flash/i},{symbol:"C",tone:"violet",color:"#a46ff2",accent:"#d2b4ff",displayName:"Carbon \xB7 Claude \u7CFB\u5217",matchRegex:/claude|sonnet|opus/i},{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Neon \xB7 Gemini 4 Pro / Neon",matchRegex:/neon|gemini.*pro/i},{symbol:"Ar",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Argon \xB7 Gemini 4 Flash / Argon",matchRegex:/argon|flash/i},{symbol:"Kr",tone:"violet",color:"#a478f0",accent:"#cfb6ff",displayName:"Krypton \xB7 \u9AD8\u9636\u63A8\u7406",matchRegex:/krypton|opus|thinking/i},{symbol:"Xe",tone:"amber",color:"#f4c86a",accent:"#fae0a0",displayName:"Xenon \xB7 GPT / \u7B2C\u4E09\u65B9",matchRegex:/gpt|o3|o4|xenon/i}],Rt=new Set(jt.map(o=>o.symbol)),mt=new Map(jt.map(o=>[o.symbol,o])),zt=new Set(["Li","Na","K","Rb","Cs","Fr"]),Nt=new Set(["F","Cl","Br","I","At","Ts"]),oe=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),Yt=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),Vt=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),ie=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function le(o){return Yt.has(o)?"radioactive":Rt.has(o)?"core":zt.has(o)?"alkali":Nt.has(o)?"halogen":oe.has(o)?"noble":Vt.has(o)?"metal":"other"}var Tt=ie.map(([o,t,s,a,e,n,l,d,b])=>({z:o,symbol:t,zhName:s,enName:a,mass:e,row:n,col:l,family:le(t),familyLabel:d,intro:b,radioactive:Yt.has(t),heavy:Vt.has(t)}));var At=class{constructor(t,s){this.callbacks=s;t.innerHTML=`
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
                  ${vt.map(e=>`<button type="button" class="mlab-heat-btn ${e.id==="low"?"is-active":""}" data-heat="${e.id}" title="${e.desc}">${e.label}</button>`).join("")}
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
    `,this.panelEl=t.querySelector(".mlab-panel"),this.badgeBtnEl=t.querySelector(".mlab-active-pill"),this.stabilityPillEl=t.querySelector(".mlab-stability-pill"),this.recessTitleEl=t.querySelector(".mlab-recess-brand"),this.recessSubEl=t.querySelector(".mlab-recess-sub"),this.bioCardEl=t.querySelector(".mlab-bio-card"),this.slotsEl=t.querySelector(".mlab-slots-row"),this.brewBtnEl=t.querySelector(".mlab-brew-btn"),this.toastEl=t.querySelector(".mlab-birth-toast"),this.flaskSlotEl=t.querySelector(".mlab-flask-slot");let a=t.querySelector(".mlab-flask-mount");this.flask=new Ht(a,"mlab"),this.buildGrid(),this.renderSlots(),this.bindControls()}models=[];modelBySymbol=new Map;slots=[];heat="low";brewing=!1;activeBadgeSymbol="H";activeModelTitle="Hydrogen";flask=null;vialAnimated=!0;cellByCoord=new Map;panelEl;badgeBtnEl;recessTitleEl;recessSubEl;bioCardEl;slotsEl;brewBtnEl;toastEl;stabilityPillEl;flaskSlotEl;setAnimated(t){this.vialAnimated=t,this.flask?.setAnimated(t)}setModels(t){this.models=t,this.modelBySymbol.clear();for(let[s,a]of mt.entries()){let e=t.find(n=>a.matchRegex.test(`${n.label} ${n.modelId}`));e&&this.modelBySymbol.set(s,e)}this.refreshElementBadges()}destroy(){this.flask?.destroy()}evaluateStability(){let t=this.slots.length;if(t===0)return{unstable:!1,level:"calm",reason:"\u7A33\u5B9A"};let s=this.slots.filter(p=>p.radioactive).length,a=this.slots.filter(p=>!Rt.has(p.symbol)).length,e=this.slots.some(p=>zt.has(p.symbol)),n=this.slots.some(p=>Nt.has(p.symbol)||p.symbol==="H"||p.symbol==="O"),l=new Set(this.slots.map(p=>p.symbol)).size,d=new Set(this.slots.map(p=>p.family)).size,b=this.heat==="high"||this.heat==="xhigh";return s>=2||s>=1&&b&&t>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:e&&n?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u4E0E\u5364\u7D20/\u6C22\u6C27\u5267\u70C8\u653E\u70ED"}:a>=3||t>=4&&l>=3&&a>=2?{unstable:!0,level:"critical",reason:"\u6DF7\u6742\u5143\u7D20\u6676\u683C\u574D\u584C"}:t>=4&&d>=3?{unstable:!0,level:"critical",reason:"\u591A\u65CF\u5143\u7D20\u4EA4\u53C9\u5931\u7A33"}:a>=2||s===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3 \xB7 \u518D\u6DFB\u5F02\u65CF\u5143\u7D20\u5C06\u5931\u7A33"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let t=this.evaluateStability();return this.panelEl.dataset.stability=t.level,this.brewBtnEl.classList.toggle("is-danger",t.unstable),this.brewing||(this.brewBtnEl.textContent=t.unstable?"Brew \u26A1":"Brew"),this.stabilityPillEl.className=`mlab-stability-pill is-${t.level}`,this.stabilityPillEl.textContent=t.level==="critical"?`\u26A0 \u5931\u7A33\uFF1A${t.reason}`:`\u72B6\u6001\uFF1A${t.reason}`,t}buildGrid(){let t=this.panelEl.querySelector(".mlab-main-grid"),s=this.panelEl.querySelector(".mlab-f-grid");for(let a of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let e=document.createElement("div");e.className="mlab-range-marker",e.style.gridRow=String(a.row),e.style.gridColumn=String(a.col),e.textContent=a.text,t.appendChild(e)}for(let a of Tt){let e=document.createElement("button");e.type="button",e.className="mlab-cell",e.dataset.symbol=a.symbol,e.textContent=a.symbol;let n=mt.get(a.symbol);n&&(a.symbol==="H"||a.symbol==="C"||a.symbol==="Ar"||a.symbol==="Ne"||a.symbol==="Kr")?e.classList.add("is-featured",`tone-${n.tone}`):a.radioactive&&e.classList.add("is-radioactive"),a.row<=7?(e.style.gridRow=String(a.row),e.style.gridColumn=String(a.col),t.appendChild(e)):(e.style.gridRow=String(a.row-7),e.style.gridColumn=String(a.col),s.appendChild(e)),this.cellByCoord.set(`${a.row}:${a.col}`,e),e.addEventListener("mouseenter",()=>this.onHoverElement(a)),e.addEventListener("focus",()=>this.onHoverElement(a)),e.addEventListener("click",()=>this.onPickElement(a,e))}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1;let a=this.evaluateStability();a.level==="critical"?(this.recessTitleEl.textContent="\u26A1 \u8B66\u544A\uFF1A\u914D\u65B9\u5931\u7A33",this.recessSubEl.textContent=`${a.reason} \xB7 \u70B9\u51FB Brew \u26A1 \u5C06\u5F15\u7206\u5B9E\u9A8C\u53F0\uFF01`):(this.recessTitleEl.textContent="Gemini 4",this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206")})}refreshElementBadges(){for(let t of this.panelEl.querySelectorAll(".mlab-cell")){let s=t.dataset.symbol||"",a=this.modelBySymbol.get(s),e=Tt.find(n=>n.symbol===s);if(a&&e){let n=a.remainingPercent!==null?`${a.remainingPercent}%`:"\u672A\u77E5";t.title=`${e.zhName} (${s}) \u2192 ${a.label} (\u5269\u4F59 ${n})`}else e&&(t.title=`#${e.z} ${e.zhName} (${e.enName})`)}this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u70B9\u51FB\u4EFB\u610F\u5143\u7D20\u6295\u6599\u81F3\u4E0B\u65B9\u70E7\u74F6"}onHoverElement(t){let s=mt.get(t.symbol),a=this.modelBySymbol.get(t.symbol),e=t.radioactive?"tone-radio":s?`tone-${s.tone}`:"tone-neutral",n=a?`<div class="mlab-bio-quota">\u7ED1\u5B9A\u6A21\u578B\uFF1A<strong>${a.label}</strong> \xB7 \u5269\u4F59 <span class="mono">${a.remainingPercent!==null?`${a.remainingPercent}%`:"\u672A\u77E5"}</span></div>`:s?`<div class="mlab-bio-quota">\u63A8\u8350\u6838\u5FC3\u5143\u7D20\uFF1A${s.displayName}</div>`:"";this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
    `}triggerGridRipple(t){if(this.vialAnimated)for(let s of Tt){if(s.symbol===t.symbol)continue;let a=Math.hypot(s.row-t.row,s.col-t.col);if(a>3.2)continue;let e=this.cellByCoord.get(`${s.row}:${s.col}`);if(!e)continue;let n=Math.round(a*40);window.setTimeout(()=>{e.classList.add("is-ripple-pulse"),window.setTimeout(()=>e.classList.remove("is-ripple-pulse"),280)},n)}}onPickElement(t,s){if(this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(t),s.classList.add("is-picked-flash"),window.setTimeout(()=>s.classList.remove("is-picked-flash"),240),this.triggerGridRipple(t);let a=mt.get(t.symbol),e=t.radioactive?"#c8c946":t.family==="alkali"?"#fb7185":t.family==="halogen"?"#38bdf8":a?.color||"#8aa4d6";this.vialAnimated?this.launchParabolaDrop(s,t.symbol,e,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.updateStabilityUi()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let t=Tt.filter(a=>!Rt.has(a.symbol)),s=[];for(let a=0;a<5;a++)s.push(t[Math.floor(Math.random()*t.length)]);s.forEach((a,e)=>{window.setTimeout(()=>{if(this.brewing)return;let n=this.cellByCoord.get(`${a.row}:${a.col}`);n&&this.onPickElement(a,n)},e*95)})}launchParabolaDrop(t,s,a,e){if(!this.flask){e();return}let n=t.getBoundingClientRect(),l=n.left+n.width/2,d=n.top+n.height/2,b=this.flask.getMouthClientPoint(),p=b.x,i=b.y,u=document.createElement("div");u.className="mlab-fly-drop",u.textContent=s,u.style.left=`${l}px`,u.style.top=`${d}px`,u.style.setProperty("--drop-color",a),document.body.appendChild(u);let E=performance.now(),h=360,O=(l+p)*.5,w=Math.min(d,i)-48,k=P=>{let r=Math.min(1,(P-E)/h);if(r<.24){let S=r/.24;u.style.transform=`translate(-50%, -50%) scale(${1+S*.18}) rotate(${S*14}deg)`,u.style.borderRadius="6px"}else{let S=(r-.24)/.76,L=1-Math.pow(1-S,2.2),V=1-L,X=V*V*l+2*V*L*O+L*L*p,pt=V*V*d+2*V*L*w+L*L*i;u.style.left=`${X}px`,u.style.top=`${pt}px`,u.style.transform=`translate(-50%, -50%) scale(${1.18-L*.72})`,u.style.borderRadius=`${6+L*20}px`,L>.35&&(u.textContent="")}r<1?requestAnimationFrame(k):(u.remove(),e())};requestAnimationFrame(k)}syncFlaskFromSlots(t){let s=this.slots.length,a=this.evaluateStability(),e=s===0?.14:Math.min(.78,.16+s*.115),n="#3cc69e",l="#7be8c7";if(a.level==="critical")n="#d9c638",l="#f7fa8c";else if(a.level==="volatile")n="#f59e0b",l="#fde68a";else if(this.heat==="xhigh"&&s===0)n="#c084fc",l="#f0abfc";else if(s>0){let d=mt.get(this.slots[s-1].symbol);n=d?.color||"#6e8ec8",l=d?.accent||"#a4c2f4"}this.flask?.update({level:e,color:n,accentColor:l,agitation:a.level==="critical"?.68:this.heat==="xhigh"?.42:a.level==="volatile"?.35:.14,bubbleRate:a.level==="critical"?.88:this.heat==="xhigh"?.58:a.level==="volatile"?.45:.16,steamRate:a.level==="critical"?.75:this.heat==="xhigh"?.45:a.level==="volatile"?.25:0},t?.8:0),t&&this.flask?.splash(.85)}renderSlots(){let t=[];for(let s=0;s<5;s++){let a=this.slots[s];if(!a)t.push('<div class="mlab-slot is-empty"></div>');else{let e=mt.get(a.symbol),n=a.radioactive?"tone-radio":e?`tone-${e.tone}`:a.family==="alkali"?"tone-coral":"tone-neutral";t.push(`<button type="button" class="mlab-slot is-filled ${n}" data-slot-idx="${s}" title="\u70B9\u51FB\u79FB\u9664 ${a.zhName} (${a.symbol})">${a.symbol}</button>`)}}this.slotsEl.innerHTML=t.join("");for(let s of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))s.addEventListener("click",()=>{if(this.brewing)return;let a=Number(s.dataset.slotIdx);Number.isInteger(a)&&(this.slots.splice(a,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())})}bindControls(){let t=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let s of t)s.addEventListener("click",()=>{if(this.brewing)return;let a=s.dataset.heat||"low";this.heat=a,this.panelEl.dataset.heat=a,this.brewBtnEl.dataset.heat=a,this.flaskSlotEl.dataset.heat=a;for(let e of t)e.classList.toggle("is-active",e.dataset.heat===a);this.syncFlaskFromSlots(!1),this.updateStabilityUi()});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew()})}resolveBrewOutcome(){let t=this.evaluateStability();if(t.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u7D27\u6025\u91CD\u7F6E \xB7 Hydrogen",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:t.reason};let s=this.slots.map(n=>n.symbol),a=this.heat==="high"||this.heat==="xhigh";if(s.includes("Kr")||s.includes("Ar")&&a){let n=this.modelBySymbol.get("Kr")||this.modelBySymbol.get("C");return{symbol:"Kr",name:n?.label||"Gemini 4 Krypton",tone:"violet",color:"#a07df2",accent:"#d0bcff",matchedModel:n}}if(s.includes("C")||s.includes("Ne")){let n=this.modelBySymbol.get(s.includes("C")?"C":"Ne")||this.modelBySymbol.get("Ne");return{symbol:s.includes("C")?"C":"Ne",name:n?.label||"Gemini 4 Neon",tone:s.includes("C")?"violet":"coral",color:s.includes("C")?"#a46ff2":"#de663e",accent:s.includes("C")?"#d2b4ff":"#f7a588",matchedModel:n}}if(s.includes("Xe")){let n=this.modelBySymbol.get("Xe");return{symbol:"Xe",name:n?.label||"Xenon \xB7 3P Pool",tone:"amber",color:"#e6b85c",accent:"#fae0a0",matchedModel:n}}let e=this.modelBySymbol.get(a?"Ne":"Ar")||this.modelBySymbol.get("H");return{symbol:a?"Ne":"Ar",name:e?.label||(a?"Gemini 4 Neon":"Gemini 4 Argon"),tone:a?"coral":"mint",color:a?"#de663e":"#3cc69e",accent:a?"#f7a588":"#7be8c7",matchedModel:e}}runBrew(){this.brewing=!0;let t=this.resolveBrewOutcome(),s=this.heat==="xhigh",a=this.heat==="high"||s;this.brewBtnEl.textContent=t.explosive?"Overloading!!":"Brewing...",this.brewBtnEl.classList.add("is-brewing"),t.explosive&&this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.3+this.slots.length*.095)),color:t.explosive?"#ef4444":s?"#c084fc":a?"#88b3e8":"#e57a96",accentColor:t.explosive?"#facc15":s?"#f5d0fe":a?"#c2dcff":"#f8b4c7",agitation:t.explosive?1:s?.98:a?.9:.48,bubbleRate:t.explosive||s?1:a?.92:.62,steamRate:t.explosive?1:s?.96:a?.86:.14},1);let e=t.explosive?900:1300;window.setTimeout(()=>{if(t.explosive){this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(t.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94");return}this.brewing=!1,this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing"),this.flask?.update({color:t.color,accentColor:t.accent,agitation:.12,bubbleRate:.18,steamRate:0}),this.activeBadgeSymbol=t.symbol,this.activeModelTitle=t.name,this.updateActivePill(),this.showBirthToast(t),this.vialAnimated&&this.launchPrismSparkles(t.color,t.accent),this.callbacks?.onModelPicked?.(t.name,this.heat,t.symbol)},e)}launchPrismSparkles(t,s){let a=this.flask?.getMouthClientPoint();if(!a)return;let e=document.createElement("canvas");e.className="mlab-boom-canvas";let n=Math.min(2,window.devicePixelRatio||1);e.width=Math.round(window.innerWidth*n),e.height=Math.round(window.innerHeight*n),document.body.appendChild(e);let l=e.getContext("2d");if(!l){e.remove();return}let d=[t,s,"#ffffff","#38bdf8","#c084fc"],b=Array.from({length:34},()=>{let E=-Math.PI*.15-Math.random()*Math.PI*.7,h=120+Math.random()*260;return{x:a.x+(Math.random()-.5)*18,y:a.y,vx:Math.cos(E)*h,vy:Math.sin(E)*h-40,size:2.2+Math.random()*3.5,color:d[Math.floor(Math.random()*d.length)],life:1}}),p=performance.now(),i=p,u=E=>{let h=Math.min(.05,(E-i)/1e3);i=E,l.save(),l.scale(n,n),l.clearRect(0,0,window.innerWidth,window.innerHeight);let O=0;for(let w of b)w.vy+=420*h,w.x+=w.vx*h,w.y+=w.vy*h,w.life-=1.05*h,!(w.life<=0)&&(O++,l.globalAlpha=Math.max(0,w.life),l.fillStyle=w.color,l.beginPath(),l.arc(w.x,w.y,w.size*w.life,0,Math.PI*2),l.fill());l.restore(),O>0&&E-p<1400?requestAnimationFrame(u):e.remove()};requestAnimationFrame(u)}updateActivePill(){let t=this.badgeBtnEl.querySelector(".mlab-pill-sym"),s=this.badgeBtnEl.querySelector(".mlab-pill-name");t&&(t.textContent=this.activeBadgeSymbol),s&&(s.textContent=this.activeModelTitle)}showBirthToast(t,s){let a=vt.find(l=>l.id===this.heat)?.label||this.heat,e=t.matchedModel?.remainingPercent,n=s||(e!=null?`\u672C\u673A\u5B9E\u65F6\u5269\u4F59 ${e}% \xB7 \u529B\u5EA6\uFF1A${a}`:`\u63A8\u7406\u529B\u5EA6\uFF1A${a}`);this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${t.tone}">${t.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${t.name}</div>
        <div class="mlab-toast-sub">${n}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},280)},2600)}triggerExplosiveReset(t){let s=this.panelEl.getBoundingClientRect(),a=[],e=s.left+s.width*.5,n=s.top+s.height*.58;for(let w of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let k=w.getBoundingClientRect();if(k.width===0||k.height===0)continue;let P=k.left+k.width/2-e,r=k.top+k.height/2-n,S=Math.max(18,Math.hypot(P,r)),L=380+Math.random()*620;a.push({x:k.left,y:k.top,w:k.width,h:k.height,vx:P/S*L+(Math.random()-.5)*240,vy:r/S*L-260-Math.random()*280,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(w).backgroundColor||"#22242b",text:(w.textContent||"").trim().slice(0,6)})}let l=Array.from({length:72},()=>{let w=Math.random()*Math.PI*2,k=220+Math.random()*760;return{x:e,y:n,vx:Math.cos(w)*k,vy:Math.sin(w)*k-140,life:.7+Math.random()*.7,color:Math.random()>.4?"#fde047":"#fb7185"}}),d=Array.from({length:36},()=>({x:e+(Math.random()-.5)*240,y:n+(Math.random()-.5)*110,vx:(Math.random()-.5)*56,vy:-28-Math.random()*60,r:40+Math.random()*82,alpha:.45+Math.random()*.3,warm:Math.random()>.65})),b=document.createElement("canvas");b.className="mlab-boom-canvas";let p=Math.min(2,window.devicePixelRatio||1);b.width=Math.round(window.innerWidth*p),b.height=Math.round(window.innerHeight*p),document.body.appendChild(b);let i=b.getContext("2d");this.panelEl.style.transition="none",this.panelEl.style.opacity="0";let u=performance.now(),E=2650,h=u,O=w=>{let k=w-u,P=Math.min(.05,(w-h)/1e3);if(h=w,i){if(i.save(),i.scale(p,p),i.clearRect(0,0,window.innerWidth,window.innerHeight),k<220){let r=1-k/220,S=i.createRadialGradient(e,n,4,e,n,240);S.addColorStop(0,`rgba(255, 250, 220, ${r*.9})`),S.addColorStop(.5,`rgba(251, 146, 60, ${r*.48})`),S.addColorStop(1,"rgba(251, 146, 60, 0)"),i.fillStyle=S,i.beginPath(),i.arc(e,n,240,0,Math.PI*2),i.fill()}if(k<560){let r=k/560;if(i.beginPath(),i.arc(e,n,24+r*430,0,Math.PI*2),i.strokeStyle=`rgba(250, 204, 21, ${(1-r)*.78})`,i.lineWidth=12*(1-r)+1,i.stroke(),k>70){let S=Math.min(1,(k-70)/490);i.beginPath(),i.arc(e,n,16+S*340,0,Math.PI*2),i.strokeStyle=`rgba(251, 113, 133, ${(1-S)*.55})`,i.lineWidth=6*(1-S)+1,i.stroke()}}for(let r of d){if(r.x+=r.vx*P,r.y+=r.vy*P,r.r+=28*P,r.alpha=Math.max(0,r.alpha-.2*P),r.alpha<=.01)continue;let S=i.createRadialGradient(r.x,r.y,4,r.x,r.y,r.r),L=r.warm&&k<900?"196, 132, 92":"126, 132, 146";S.addColorStop(0,`rgba(${L}, ${r.alpha})`),S.addColorStop(1,"rgba(20, 22, 28, 0)"),i.fillStyle=S,i.beginPath(),i.arc(r.x,r.y,r.r,0,Math.PI*2),i.fill()}for(let r of l)r.vy+=680*P,r.vx*=Math.pow(.45,P),r.x+=r.vx*P,r.y+=r.vy*P,r.life-=P,!(r.life<=0)&&(i.globalAlpha=Math.max(0,Math.min(1,r.life/.8)),i.strokeStyle=r.color,i.lineWidth=2.2,i.beginPath(),i.moveTo(r.x,r.y),i.lineTo(r.x-r.vx*.028,r.y-r.vy*.028),i.stroke());i.globalAlpha=1;for(let r of a){r.vy+=1350*P,r.vx*=Math.pow(.88,P),r.x+=r.vx*P,r.y+=r.vy*P,r.rot+=r.vrot*P,r.tilt+=r.vtilt*P;let S=Math.max(.18,Math.abs(Math.cos(r.tilt)));i.save(),i.translate(r.x+r.w/2,r.y+r.h/2),i.rotate(r.rot),i.scale(1,S),i.fillStyle=r.color,i.strokeStyle="rgba(255,255,255,0.22)",i.lineWidth=1,i.beginPath(),i.roundRect(-r.w/2,-r.h/2,r.w,r.h,6),i.fill(),i.stroke(),r.text&&(i.fillStyle="#f3f4f6",i.font="600 10px system-ui, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText(r.text,0,0)),i.restore()}i.restore()}if(k<E)requestAnimationFrame(O);else{b.remove(),this.slots=[],this.heat="low",this.brewing=!1,this.panelEl.dataset.heat="low",this.brewBtnEl.dataset.heat="low",this.flaskSlotEl.dataset.heat="low",this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing","is-danger");for(let r of this.panelEl.querySelectorAll(".mlab-heat-btn"))r.classList.toggle("is-active",r.dataset.heat==="low");this.activeBadgeSymbol="H",this.activeModelTitle="Hydrogen",this.updateActivePill(),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi(),this.panelEl.style.transition="opacity 360ms ease",this.panelEl.style.opacity="1",this.showBirthToast({symbol:"\u{1F4A5}",name:"\u914D\u65B9\u5931\u7A33\u70B8\u7089 \xB7 \u5DF2\u7D27\u6025\u91CD\u5EFA",tone:"coral",color:"#de663e",accent:"#f7a588"},`\u8BF1\u56E0\uFF1A${t} \xB7 \u81EA\u52A8\u91CD\u7F6E\u4E3A\u5B89\u5168\u6001 Hydrogen`)}};requestAnimationFrame(O)}};var Xt="agy-prism-l2-style",ht="data-agy-prism-inline-monitor",Ft="data-agy-prism-lp-bound",Dt="agy-prism-l2-popover-host",Qt="agy-prism-l2-mlab-host",Zt="agy-prism-l2-ctxmenu-host",re=[Xt,Dt,Qt,Zt,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"],nt=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function J(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function x(o){let t=Math.abs(o),s=o<0?"-":"";return t>=1e9?`${s}${(t/1e9).toFixed(2)}B`:t>=1e6?`${s}${(t/1e6).toFixed(2)}M`:t>=1e3?`${s}${(t/1e3).toFixed(1)}K`:`${s}${Math.round(t)}`}function xt(o){return!Number.isFinite(o)||o<=0?"$0.00":o<.01?`$${o.toFixed(4)}`:`$${o.toFixed(2)}`}function Ut(o){return!o||o<=0?"--":o<1e3?`${Math.round(o)}ms`:`${(o/1e3).toFixed(1)}s`}function ce(o){if(!o)return"";let t=Math.max(0,Date.now()-o);return t<15e3?"\u521A\u521A":t<6e4?`${Math.floor(t/1e3)}\u79D2\u524D`:t<36e5?`${Math.floor(t/6e4)}\u5206\u524D`:`${Math.floor(t/36e5)}\u65F6\u524D`}function de(){let o=document.documentElement;if(o.classList.contains("dark")||o.getAttribute("data-theme")==="dark")return!0;if(o.classList.contains("light")||o.getAttribute("data-theme")==="light")return!1;let s=(getComputedStyle(document.body).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return s?.299*Number(s[1])+.587*Number(s[2])+.114*Number(s[3])<135:!0}function Et(o){return o==="obsidian"?!0:o==="crystal"?!1:de()}function _t(o){if(!o)return null;let t=Object.keys(o).find(i=>i.startsWith("__reactFiber$")||i.startsWith("__reactInternalInstance$"));if(!t)return null;let s=o[t],a=[],e,n,l,d,b,p=0;for(;s&&p<420;){p++;let i=s.memoizedProps??s.pendingProps,u=s.memoizedState,E=[];i&&typeof i=="object"&&(E.push(i),i.value&&typeof i.value=="object"&&E.push(i.value)),u&&typeof u=="object"&&u.memoizedState&&typeof u.memoizedState=="object"&&E.push(u.memoizedState);for(let h of E)a.length===0&&Array.isArray(h.modelOptions)&&h.modelOptions.length>0&&(a=h.modelOptions,h.selectedModel&&typeof h.selectedModel=="object"&&(e=h.selectedModel)),!n&&typeof h.conversationId=="string"&&h.conversationId.length>8&&(n=h.conversationId),!l&&typeof h.setModelConfigByLabelForConversation=="function"&&(l=h.setModelConfigByLabelForConversation?.bind(h)),!d&&typeof h.unwrappedSetSelectedModel=="function"&&(d=h.unwrappedSetSelectedModel?.bind(h)),!b&&typeof h.setCurrentModelConfigByLabel=="function"&&(b=h.setCurrentModelConfigByLabel?.bind(h));if(a.length>0&&(l||d||b))break;s=s.return??null}return a.length===0&&!l&&!d&&!b?null:{modelOptions:a,selectedModel:e,conversationId:n,setByLabel:l,setSelected:d,setCurrentByLabel:b}}function pe(o,t){let s=_t(o);if(!s||s.modelOptions.length===0)return{ok:!1};let a=vt.find(b=>b.id===t.targetEffort)||vt[0],n=(t.targetModelHint||s.selectedModel?.label||(o?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(b=>b.length>=2),l,d=-1;for(let b of s.modelOptions){let p=String(b.label||"");if(!p)continue;let i=0,u=p.toLowerCase();for(let E of n)u.includes(E)&&(i+=10);(a.matchRegex.test(p)||t.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(p))&&(i+=25),i>d&&(d=i,l=b)}if(!l?.label)return{ok:!1};try{if(s.setByLabel)return s.setByLabel(l.label,s.conversationId,!1),{ok:!0,appliedLabel:l.label};if(s.setCurrentByLabel)return s.setCurrentByLabel(l.label),{ok:!0,appliedLabel:l.label};if(s.setSelected)return s.setSelected(l),{ok:!0,appliedLabel:l.label}}catch{return{ok:!1}}return{ok:!1}}function be(o,t){let s=`
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.55), 0 0 14px rgba(56, 189, 248, 0.30) !important;
    border-radius: 10px !important;
  }
  .mlab-fly-drop {
    position: fixed; width: 26px; height: 26px; border-radius: 6px;
    background: var(--drop-color, #3cc69e); color: #0b0d12;
    font: 700 10.5px/1 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
    display: grid; place-items: center;
    box-shadow: 0 0 16px var(--drop-color, #3cc69e);
    pointer-events: none; z-index: 2147483600;
  }
  .mlab-boom-canvas {
    position: fixed; inset: 0; width: 100vw; height: 100vh;
    pointer-events: none; z-index: 2147483610;
  }`;return t?o?`${s}
    /* \u5149\u5B66\u5207\u9762\u5BF9\u8BDD\u6846\u4E0E\u6D88\u606F\u6C14\u6CE1\uFF08\u96F6\u5E03\u5C40\u5C5E\u6027\u5E72\u9884\uFF0C\u7EDD\u4E0D\u7834\u574F\u539F\u751F\u83DC\u5355\u5B9A\u4F4D\uFF09 */
    .surface-composer-card {
      border-radius: 18px !important;
      background: linear-gradient(180deg, rgba(24, 26, 33, 0.96) 0%, rgba(16, 17, 22, 0.98) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.11) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 12px 32px -8px rgba(0, 0, 0, 0.52) !important;
    }
    .surface-composer-card:focus-within {
      border-color: rgba(96, 165, 250, 0.44) !important;
      box-shadow: inset 0 1px 0 rgba(186, 224, 255, 0.18), 0 0 0 2px rgba(96, 165, 250, 0.14), 0 14px 36px -8px rgba(0, 0, 0, 0.62) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    [data-testid="user-message-bubble"] {
      border-radius: 14px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 12px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.24); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }`:`${s}
  /* \u767D\u663C\u51B7\u6676\u5BF9\u8BDD\u6846\u4E0E\u6D88\u606F\u6C14\u6CE1\uFF08\u96F6\u5E03\u5C40\u5C5E\u6027\u5E72\u9884\uFF0C\u7EDD\u4E0D\u7834\u574F\u539F\u751F\u83DC\u5355\u5B9A\u4F4D\uFF09 */
  .surface-composer-card {
    border-radius: 18px !important;
    background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%) !important;
    border: 1px solid rgba(148, 163, 184, 0.28) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 10px 28px -8px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.03) !important;
  }
  .surface-composer-card:focus-within {
    border-color: rgba(59, 130, 246, 0.44) !important;
    box-shadow: inset 0 1px 0 #ffffff, 0 0 0 3px rgba(59, 130, 246, 0.09), 0 12px 32px -8px rgba(15, 23, 42, 0.11) !important;
  }
  .surface-composer-card [data-testid="agent-input-box"] {
    border-color: transparent !important;
    box-shadow: none !important;
    background: transparent !important;
  }
  [data-testid="user-message-bubble"] {
    border-radius: 14px !important;
    border: 1px solid rgba(148, 163, 184, 0.22) !important;
  }
  [data-testid="agent-response"] pre {
    border-radius: 12px !important;
    border: 1px solid rgba(148, 163, 184, 0.20) !important;
  }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.24); border-radius: 999px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`:s}function me(o){let t=o?"#d4d7df":"#334155",s=o?"#f1f5f9":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      flex-shrink: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      user-select: none;
    }
    .bar {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      line-height: 1;
    }
    .unit {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 23px;
      padding: 0 5px;
      margin: 0;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: ${t};
      font: 500 11px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .unit:hover {
      background: ${o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"};
      color: ${s};
    }
    .unit[aria-expanded="true"] {
      background: ${o?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${o?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${s};
    }
    .ring-svg {
      width: 15px;
      height: 15px;
      display: block;
      flex-shrink: 0;
      overflow: visible;
    }
    .ring-svg .tr { fill: none; stroke: ${o?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
      transition: stroke-dashoffset 240ms ease, stroke 160ms ease;
    }
    .val-strong { font-weight: 600; color: ${s}; }
    .val-soft { font-weight: 500; color: ${t}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${o?"#a78bfa":"#7c3aed"}; }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `}function he(o){let t=o?"rgba(18, 20, 27, 0.98)":"rgba(255, 255, 255, 0.98)",s=o?"rgba(255, 255, 255, 0.036)":"#f8fafc",a=o?"rgba(255, 255, 255, 0.032)":"#ffffff",e=o?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.26)",n=o?"rgba(255, 255, 255, 0.075)":"rgba(148, 163, 184, 0.17)",l=o?"#eceef2":"#0f172a",d=o?"#989fae":"#64748b",b=o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)",p=o?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: 456px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${t};
      border: 1px solid ${e};
      border-radius: 13px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${o?"0.10":"0.96"}),
        0 20px 50px -10px rgba(15, 23, 42, ${o?"0.72":"0.19"}),
        0 3px 12px rgba(15, 23, 42, ${o?"0.32":"0.05"});
      color: ${l};
      font: 11px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 22px;
      right: 22px;
      top: 0;
      height: 1px;
      background: ${o?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.48) 50%, transparent 92%)"};
      pointer-events: none;
      z-index: 3;
    }

    /* \u56FA\u5B9A\u9876\u680F */
    .cv-header {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 12px 7px;
      border-bottom: 1px solid ${n};
    }
    .cv-head-left {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }
    .cv-head-title {
      font-size: 12px;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: ${l};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cv-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.2;
      padding: 1.5px 6px;
      border-radius: 999px;
      border: 1px solid ${n};
      background: ${s};
      color: ${d};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cv-pill.is-ok {
      background: rgba(16, 185, 129, 0.14);
      border-color: rgba(16, 185, 129, 0.34);
      color: ${o?"#6ee7b7":"#047857"};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.14);
      border-color: rgba(245, 158, 11, 0.38);
      color: ${o?"#fcd34d":"#b45309"};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${o?"#fda4af":"#be123c"};
    }
    .cv-head-actions {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }
    .cv-icon-btn {
      display: inline-grid;
      place-items: center;
      width: 22px;
      height: 22px;
      padding: 0;
      margin: 0;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: ${d};
      font-size: 12px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-icon-btn:hover {
      background: ${b};
      color: ${l};
      border-color: ${n};
    }

    /* 3 \u5206\u9875\u6807\u7B7E\u6761 */
    .cv-tabs {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 4px 12px 0;
      border-bottom: 1px solid ${n};
    }
    .cv-tab {
      position: relative;
      border: none;
      margin: 0;
      background: transparent;
      color: ${d};
      font: 600 10.5px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 5px 9px 7px;
      cursor: pointer;
      transition: color 140ms ease;
    }
    .cv-tab:hover { color: ${l}; }
    .cv-tab.is-active { color: ${l}; }
    .cv-tab.is-active::after {
      content: "";
      position: absolute;
      left: 7px;
      right: 7px;
      bottom: -1px;
      height: 2px;
      border-radius: 2px;
      background: linear-gradient(90deg, #14b8a6, #38bdf8);
    }
    .cv-tabs-meta {
      margin-left: auto;
      font-size: 9.5px;
      color: ${d};
      padding-bottom: 5px;
      font-variant-numeric: tabular-nums;
    }

    /* \u4E3B\u4F53\u533A\u6B63\u5E38\u5757\u7EA7\u6D41\uFF0C\u7EDD\u5BF9\u96F6\u91CD\u53E0 */
    .cv-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      display: block;
      padding: 10px 12px 11px;
    }
    .cv-body::-webkit-scrollbar { width: 4px; }
    .cv-body::-webkit-scrollbar-thumb { background: ${e}; border-radius: 99px; }

    .cv-card {
      display: block;
      background: ${s};
      border: 1px solid ${n};
      border-radius: 10px;
      padding: 9px 11px;
      margin-bottom: 8px;
    }
    .cv-card:last-child { margin-bottom: 0; }

    .cv-sec-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 6px;
      font-size: 10px;
      font-weight: 600;
      color: ${d};
    }
    .cv-meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 8px;
    }
    .cv-model-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 7px;
      border-radius: 5px;
      background: ${o?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.11)"};
      border: 1px solid ${o?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${o?"#7dd3fc":"#0369a1"};
    }

    /* \u5DE6\u4FA7\u5149\u5B66\u73BB\u7483\u8BD5\u7BA1 + \u53F3\u4FA7\u6838\u5FC3\u6307\u6807\u53CC\u5217 Grid */
    .cv-hero-grid {
      display: grid;
      grid-template-columns: 66px minmax(0, 1fr);
      gap: 11px;
      align-items: center;
    }
    .cv-vial-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    canvas.cv-vial-canvas {
      width: 64px;
      height: 122px;
      display: block;
    }
    .cv-vial-caption {
      font-size: 9px;
      color: ${d};
      margin-top: 2px;
      line-height: 1.2;
      white-space: nowrap;
    }
    .cv-hero-right { min-width: 0; display: block; }
    .cv-nums-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .cv-used-big {
      font-size: 17.5px;
      font-weight: 700;
      line-height: 1.15;
      letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
      color: ${l};
    }
    .cv-limit-sub {
      font-size: 10.5px;
      font-weight: 500;
      color: ${d};
      font-variant-numeric: tabular-nums;
    }
    .cv-rem-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10px;
      font-weight: 600;
      color: ${o?"#5eead4":"#0f766e"};
      font-variant-numeric: tabular-nums;
      margin-bottom: 8px;
    }
    .cv-eta-hint {
      font-size: 9.5px;
      font-weight: 500;
      color: ${d};
    }

    /* \u53CC\u8F68\u8FDB\u5EA6\u6761\u4E0E\u5C0F\u5206\u6BB5\u5207\u6362 */
    .cv-track-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .cv-lbl { font-size: 9.5px; color: ${d}; }
    .cv-seg {
      display: inline-flex;
      align-items: center;
      padding: 1.5px;
      border-radius: 5px;
      gap: 1.5px;
      background: ${o?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.06)"};
      border: 1px solid ${n};
      flex-shrink: 0;
    }
    .cv-seg button {
      border: none;
      margin: 0;
      background: transparent;
      color: ${d};
      font: 600 9.5px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 1.5px 5.5px;
      border-radius: 3.5px;
      cursor: pointer;
      white-space: nowrap;
    }
    .cv-seg button.is-active {
      background: ${o?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${l};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${o?"0.35":"0.08"});
    }
    .cv-main-track {
      position: relative;
      height: 8px;
      border-radius: 999px;
      overflow: hidden;
      background: ${p};
      display: flex;
      width: 100%;
    }
    .cv-zone-warn {
      position: absolute; left: 60%; width: 20%; top: 0; bottom: 0;
      background: rgba(245, 158, 11, 0.16); pointer-events: none;
    }
    .cv-zone-crit {
      position: absolute; left: 80%; width: 20%; top: 0; bottom: 0;
      background: rgba(244, 63, 94, 0.20); pointer-events: none;
    }
    .cv-seg-bar { position: relative; z-index: 1; display: block; height: 100%; flex-shrink: 0; }
    .cv-sub-track {
      height: 5px;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      gap: 1.5px;
      background: ${p};
      margin-top: 4px;
      width: 100%;
    }
    .cv-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      margin-top: 6px;
    }
    .cv-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      font-size: 9.5px;
      color: ${d};
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .cv-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; display: inline-block; }

    /* Bento KPI \u7F51\u683C\uFF084 \u683C / 3 \u683C / 2 \u683C\uFF09 */
    .cv-kpi-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
      margin-bottom: 8px;
    }
    .cv-kpi-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .cv-kpi {
      background: ${a};
      border: 1px solid ${n};
      border-radius: 9px;
      padding: 6.5px 8px;
      min-width: 0;
    }
    .cv-kpi-lbl { font-size: 9.5px; color: ${d}; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cv-kpi-val {
      font-size: 13px;
      font-weight: 700;
      color: ${l};
      line-height: 1.25;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-kpi-val.is-speed { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${o?"#34d399":"#059669"}; }
    .cv-kpi-sub {
      font-size: 9px;
      color: ${d};
      line-height: 1.25;
      margin-top: 1.5px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* \u5168\u666F\u8109\u51B2\u8D8B\u52BF\u56FE */
    .cv-trend-svg { width: 100%; height: 52px; display: block; }
    .cv-trend-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 4px;
      font-size: 9.5px;
      color: ${d};
      font-variant-numeric: tabular-nums;
    }

    /* \u6700\u65B0\u4E00\u8F6E\u8C03\u7528\u660E\u7EC6\u6761\uFF08\u53C2\u8003 antigravity-context-viewer #latest-call-card\uFF09 */
    .cv-latest-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
      margin-top: 5px;
    }
    .cv-latest-cell {
      background: ${a};
      border: 1px solid ${n};
      border-radius: 7px;
      padding: 5px 7px;
      min-width: 0;
    }
    .cv-latest-k { font-size: 9px; color: ${d}; line-height: 1.2; }
    .cv-latest-v {
      font-size: 11px;
      font-weight: 650;
      color: ${l};
      margin-top: 1.5px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-latest-v.is-up { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${o?"#34d399":"#059669"}; }

    /* \u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u5FAE\u8868 */
    .cv-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
      font-variant-numeric: tabular-nums;
    }
    .cv-tbl th {
      text-align: left;
      font-size: 9px;
      font-weight: 600;
      color: ${d};
      padding: 0 4px 5px;
      border-bottom: 1px solid ${n};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4.5px 4px;
      border-bottom: 1px solid ${o?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.05)"};
      color: ${l};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .fast { color: ${o?"#4ade80":"#16a34a"}; font-weight: 600; }
    .cv-tbl .mid { color: ${o?"#fbbf24":"#d97706"}; font-weight: 600; }
    .cv-tbl .slow { color: ${o?"#fb7185":"#e11d48"}; font-weight: 600; }

    /* Token \u751C\u751C\u5708\u4E0E\u5206\u7C7B\u89E3\u5256\u53F0 */
    .cv-donut-grid {
      display: grid;
      grid-template-columns: 82px minmax(0, 1fr);
      gap: 12px;
      align-items: center;
    }
    .cv-donut-svg { width: 80px; height: 80px; display: block; }
    .cv-donut-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      line-height: 1.35;
      margin-bottom: 4px;
      font-variant-numeric: tabular-nums;
    }
    .cv-donut-row:last-child { margin-bottom: 0; }
    .cv-save-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 8px;
      padding: 5.5px 8px;
      border-radius: 7px;
      background: rgba(16, 185, 129, 0.10);
      border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9.5px;
      color: ${o?"#6ee7b7":"#047857"};
      font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 7.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10px;
      font-variant-numeric: tabular-nums;
    }
    .cv-bar-track {
      height: 4.5px;
      border-radius: 99px;
      background: ${p};
      overflow: hidden;
      margin-top: 3px;
    }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 3.5px;
      margin-top: 4px;
    }
    .cv-chip {
      font-size: 9px;
      line-height: 1.25;
      padding: 1px 5.5px;
      border-radius: 4px;
      background: ${o?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"};
      color: ${d};
    }
    .cv-foot-note {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 2px 2px 0;
      font-size: 9.5px;
      color: ${d};
      font-variant-numeric: tabular-nums;
    }
  `}function ue(){return`
    *, *::before, *::after { box-sizing: border-box; }
    .mlab-popup {
      position: fixed;
      pointer-events: auto;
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
      color: #eceef2;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .mlab-shell { position: relative; }
    .mlab-trigger-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: #18191f; border: 1px solid rgba(255,255,255,0.1); border-radius: 13px;
      padding: 7px 11px; margin-bottom: 7px; color: #eceef2; box-shadow: 0 10px 26px rgba(0,0,0,0.45);
    }
    .mlab-trigger-left { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #989fae; }
    .mlab-trigger-right { display: flex; align-items: center; gap: 7px; }
    .mlab-stability-pill { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.1); color: #989fae; }
    .mlab-stability-pill.is-volatile { background: rgba(244,200,106,0.15); border-color: rgba(244,200,106,0.42); color: #f4c86a; }
    .mlab-stability-pill.is-critical { background: rgba(251,113,133,0.2); border-color: rgba(251,113,133,0.55); color: #fda4af; }
    .mlab-active-pill { display: inline-flex; align-items: center; gap: 5px; background: #25272e; border: 1px solid rgba(255,255,255,0.12); color: #f3f4f6; border-radius: 9px; padding: 3px 9px; font-size: 11.5px; cursor: pointer; }
    .mlab-pill-sym { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; background: rgba(60,198,158,0.2); border: 1px solid #3cc69e; color: #7be8c7; font-size: 10px; font-weight: 700; }
    .mlab-panel { position: relative; background: #141519; border: 1px solid rgba(255,255,255,0.11); border-radius: 18px; padding: 13px 15px 15px; box-shadow: 0 26px 68px rgba(0,0,0,0.72); overflow: hidden; }
    .mlab-panel[data-stability="critical"] { border-color: rgba(251,113,133,0.5); box-shadow: 0 0 28px rgba(251,113,133,0.2), 0 26px 68px rgba(0,0,0,0.72); }
    .mlab-panel.is-overload-shake { animation: apShake 85ms linear infinite; }
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-3px,2px)} 50%{transform:translate(3px,-2px)} 75%{transform:translate(-2px,-1px)} 100%{transform:translate(2px,2px)} }
    .mlab-panel-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
    .mlab-head-title { font-size: 13.5px; font-weight: 600; }
    .mlab-head-hint { font-size: 10.5px; color: #666c7a; margin-left: auto; }
    .mlab-table-wrap { overflow-x: auto; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(22px, 1fr)); gap: 3px; }
    .mlab-f-grid { margin-top: 8px; }
    .mlab-recess { grid-column: 3 / 13; grid-row: 1 / 4; display: flex; flex-direction: column; justify-content: center; padding: 2px 8px 2px 10px; pointer-events: none; }
    .mlab-recess-brand { font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
    .mlab-recess-sub { font-size: 10.5px; color: #989fae; margin-top: 2px; }
    .mlab-bio-card { display: flex; align-items: center; gap: 9px; padding: 5px 9px; border-radius: 11px; background: #1c1e25; border: 1px solid rgba(255,255,255,0.16); }
    .mlab-bio-badge { width: 38px; height: 38px; border-radius: 9px; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.2); background: #252832; }
    .mlab-bio-badge.tone-mint { background: rgba(60,198,158,0.2); border-color: #3cc69e; }
    .mlab-bio-badge.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; }
    .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
    .mlab-bio-badge.tone-amber { background: rgba(244,200,106,0.2); border-color: #f4c86a; }
    .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; }
    .mlab-bio-z { font-size: 8px; opacity: 0.72; line-height: 1; }
    .mlab-bio-sym { font-size: 14px; font-weight: 700; line-height: 1.1; }
    .mlab-bio-body { min-width: 0; flex: 1; }
    .mlab-bio-head { display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; }
    .mlab-bio-en { font-size: 10px; color: #989fae; }
    .mlab-bio-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 99px; background: rgba(148,163,184,0.16); color: #cbd5e1; }
    .mlab-bio-mass { font-size: 9.5px; color: #666c7a; margin-left: auto; }
    .mlab-bio-intro { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; line-height: 1.3; }
    .mlab-bio-quota { font-size: 10px; color: #4ee2b5; margin-top: 2px; }
    .mlab-range-marker { display: grid; place-items: center; font-size: 8px; color: #5e626c; }
    .mlab-cell { appearance: none; aspect-ratio: 1; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); background: #1e2026; color: #e1e3e8; font-size: 10px; font-weight: 500; padding: 0; display: grid; place-items: center; cursor: pointer; transition: transform 130ms ease, background 130ms ease, border-color 130ms ease, box-shadow 140ms ease; }
    .mlab-cell:hover { transform: translateY(-2px) scale(1.1); background: #2a2d37; border-color: rgba(255,255,255,0.22); z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.92); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(125,211,252,0.58); box-shadow: 0 0 10px rgba(56,189,248,0.34); }
    .mlab-cell.is-featured.tone-mint { background: rgba(60,198,158,0.18); border-color: #3cc69e; color: #ecfff9; box-shadow: 0 0 10px rgba(60,198,158,0.24); }
    .mlab-cell.is-featured.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; color: #f7f0ff; box-shadow: 0 0 10px rgba(164,111,242,0.28); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: #fff5f0; box-shadow: 0 0 10px rgba(227,110,69,0.26); }
    .mlab-console { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
    .mlab-flask-slot { position: relative; width: 70px; height: 80px; flex-shrink: 0; }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: #7a7e87; }
    .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 14px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 220ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }
    .mlab-controls { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
    .mlab-slots-row { display: flex; gap: 6px; }
    .mlab-slot { width: 32px; height: 32px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.18); background: rgba(255,255,255,0.02); display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
    .mlab-slot.tone-neutral { background: #262830; border-color: #4a4e5a; }
    .mlab-slot.tone-mint { background: rgba(60,198,158,0.22); border-color: #3cc69e; }
    .mlab-slot.tone-violet { background: rgba(164,111,242,0.24); border-color: #a46ff2; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(244,200,106,0.22); border-color: #f4c86a; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; color: #f6fbab; }
    .mlab-heat-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .mlab-heat-label { font-size: 11px; color: #989fae; font-weight: 600; }
    .mlab-heat-seg { display: inline-flex; background: #1c1e25; border: 1px solid rgba(255,255,255,0.09); border-radius: 9px; padding: 2px; gap: 2px; }
    .mlab-heat-btn { border: 1px solid transparent; background: transparent; color: #989fae; border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 160ms ease; }
    .mlab-heat-btn.is-active[data-heat="low"] { background: #21324b; border-color: rgba(138,180,248,0.38); color: #94bff9; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: #3f331e; border-color: rgba(244,200,106,0.42); color: #f4c86a; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: #4a291f; border-color: rgba(242,155,126,0.42); color: #f29b7e; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: #3b1d52; border-color: rgba(192,132,252,0.55); color: #e9d5ff; }
    .mlab-chaos-btn { border: 1px solid rgba(251,113,133,0.38); background: rgba(251,113,133,0.14); color: #fda4af; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 600; cursor: pointer; }
    .mlab-clear-btn { border: none; background: transparent; color: #666c7a; font-size: 11px; cursor: pointer; padding: 3px 5px; }
    .mlab-action-col { margin-left: auto; }
    .mlab-brew-btn { border: none; border-radius: 999px; padding: 8px 18px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 200ms ease; }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #93bef6, #a4c8f9); color: #0d1829; }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #ebc372, #f5d38c); color: #241a08; }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #e6a896, #f0b6a5); color: #26110b; }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #c084fc, #f472b6); color: #1c0826; }
    .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #fb7185, #f97316) !important; color: #fff !important; }
    .mlab-birth-toast { position: absolute; top: 10px; right: 12px; display: flex; align-items: center; gap: 10px; background: #18191e; border: 1px solid #353740; border-radius: 13px; padding: 9px 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.65); color: #f8fafc; opacity: 0; transform: translateY(-6px); transition: all 220ms ease; z-index: 20; }
    .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
    .mlab-toast-badge { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; border: 1.5px solid transparent; }
    .mlab-toast-badge.tone-coral { background: #462218; border-color: #e36e45; }
    .mlab-toast-badge.tone-violet { background: #35234e; border-color: #a478f0; }
    .mlab-toast-badge.tone-mint { background: #143831; border-color: #3cc69e; }
    .mlab-toast-badge.tone-amber { background: #3f331e; border-color: #f4c86a; }
    .mlab-toast-name { font-size: 12.5px; font-weight: 600; }
    .mlab-toast-sub { font-size: 10.5px; color: #9ca3af; }
  `}function ge(o){let t=o?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",s=o?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",a=o?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed;
      pointer-events: auto;
      min-width: 184px;
      padding: 5px;
      border-radius: 12px;
      background: ${t};
      border: 1px solid ${s};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${o?"0.58":"0.16"});
      color: ${a};
      font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${a};
      padding: 7px 10px; border-radius: 8px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${o?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${s}; margin: 4px 0; }
  `}function Kt(){for(let o of re)for(let t of document.querySelectorAll(`#${o}`))t.remove();for(let o of document.querySelectorAll(`[${ht}]`))o.remove()}function fe(){let o=window.__AGY_PRISM_L2_CONFIG__;if(!o)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}Kt();let t=[],s=(m,g,v,f)=>{m.addEventListener(g,v,f),t.push(()=>m.removeEventListener(g,v,f))},a=null,e=null,n=null,l=null,d=null,b=null,p=null,i=null,u=null,E="",h="session",O="comp",w="total",k=new WeakSet,P=document.createElement("style");P.id=Xt,P.textContent=be(Et(o.themeMode),o.flags.theme),document.head.appendChild(P),t.push(()=>P.remove());let r=()=>{let m=document.querySelector('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return _t(m)?.conversationId},S=(m=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let g=r();g&&(E=g),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:o.docGen,type:"pull_metrics",forceRefresh:m,conversationId:g}))}catch{}},L=()=>{b?.destroy(),b=null,d=null,n&&(n.setAttribute("aria-expanded","false"),n=null),l=null,e&&(e.remove(),e=null)},V=()=>{i?.destroy(),i=null,p&&(p.remove(),p=null)},X=()=>{u&&(u.remove(),u=null)};t.push(L,V,X);let pt=(m,g,v,f="session")=>{if(e&&n===m){L();return}if(e){n?.setAttribute("aria-expanded","false"),n=m,l=v,m.setAttribute("aria-expanded","true"),h=f,d?.();return}V(),X(),h=f;let T=document.createElement("div");T.id=Dt,T.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let R=T.attachShadow({mode:"open"});document.body.appendChild(T),e=T,n=m,l=v,m.setAttribute("aria-expanded","true");let D=(B,c)=>{let y=B?.recentTurns??[];if(y.length===0)return'<div class="cv-lbl" style="padding:8px 0;text-align:center;">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let $=408,M=52,I=4,K=4,q=Math.max(7,Math.min(18,Math.floor(($-I*2-K*(y.length-1))/y.length))),j=y.length*q+(y.length-1)*K,F=Math.max(I,$-I-j),Z=y.map(Y=>w==="total"?Y.usedTokens:Math.abs(Y.deltaTokens)),W=Math.max(1,...Z),et=y.map((Y,lt)=>{let Mt=w==="total"?Y.usedTokens:Math.abs(Y.deltaTokens),$t=Math.max(4,Math.round(Mt/W*(M-12))),gt=F+lt*(q+K),ft=M-4-$t,Ct=w==="delta"&&Y.deltaTokens<0,Q=lt===y.length-1,It=Ct?"#10b981":Q?"#38bdf8":c?"rgba(56, 189, 248, 0.48)":"rgba(14, 165, 233, 0.45)",St=`\u7B2C ${Y.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${x(Y.usedTokens)} \xB7 \u53D8\u5316 ${Y.deltaTokens>=0?"+":""}${x(Y.deltaTokens)}${Y.tps?` \xB7 ${Y.tps} tok/s`:""}`;return`<rect x="${gt}" y="${ft}" width="${q}" height="${$t}" rx="2.5" fill="${It}"><title>${J(St)}</title></rect>`}).join(""),A=y[y.length-1],it=`${A.deltaTokens>=0?"+":""}${x(A.deltaTokens)}`;return`
        <svg class="cv-trend-svg" viewBox="0 0 ${$} ${M}" preserveAspectRatio="none">
          <line x1="0" y1="${M-4}" x2="${$}" y2="${M-4}" stroke="${c?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
          ${et}
        </svg>
        <div class="cv-trend-foot">
          <span>\u8FD1 ${y.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
          <span>\u6700\u65B0\u7B2C ${A.idx} \u8F6E\uFF1A${x(A.usedTokens)}\uFF08\u0394 ${it}\uFF09</span>
        </div>
      `},ot=(B,c)=>{let y=(B?.recentTurns??[]).filter(W=>W.tps!==null&&W.tps>0);if(y.length===0)return'<div class="cv-lbl" style="padding:8px 0;text-align:center;">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u901F\u7387\u5BF9\u6BD4</div>';let $=408,M=50,I=4,K=Math.max(7,Math.min(20,Math.floor(($-8-I*(y.length-1))/y.length))),q=y.length*K+(y.length-1)*I,j=Math.max(4,$-4-q),F=Math.max(10,...y.map(W=>W.tps||0)),Z=y.map((W,et)=>{let A=W.tps||0,it=Math.max(4,Math.round(A/F*(M-10))),Y=j+et*(K+I),lt=M-4-it,Mt=A>=95?"#22c55e":A>=50?"#f59e0b":"#f97316";return`<rect x="${Y}" y="${lt}" width="${K}" height="${it}" rx="2.5" fill="${Mt}" opacity="${et===y.length-1?"1":"0.68"}"><title>\u7B2C ${W.idx} \u8F6E \xB7 ${A} tok/s \xB7 \u8F93\u51FA ${x(W.outputTokens)}</title></rect>`}).join("");return`
        <svg class="cv-trend-svg" viewBox="0 0 ${$} ${M}" preserveAspectRatio="none">
          <line x1="0" y1="${M-4}" x2="${$}" y2="${M-4}" stroke="${c?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
          ${Z}
        </svg>
        <div class="cv-trend-foot">
          <span>\u8FD1 ${y.length} \u6B21\u6709\u6548\u6D41\u5F0F\u751F\u6210</span>
          <span>\u5CF0\u503C ${F} tok/s</span>
        </div>
      `},_=()=>{let B=Et(o.themeMode),c=a?.session??null,y=a?.totals,$=c?.contextUsedTokens??0,M=c?.contextMaxTokens??0,I=c?.contextUsagePercent??0,K=Math.max(0,M-$),q=c?.totalInputTokens??0,j=c?.totalCacheReadTokens??0,F=c?.totalOutputTokens??0,Z=c?.totalThinkingTokens??0,W=q+j+F,et=c?.recentTurns??[],A=et.length>0?et[et.length-1]:null,it=et.filter(H=>H.deltaTokens>0).map(H=>H.deltaTokens),Y=it.length>0?it.reduce((H,z)=>H+z,0)/it.length:0,lt=M*.8,Mt=M<=0?"":$>=lt?"\u5EFA\u8BAE /compact \u538B\u7F29":Y>500?`\u8DDD 80% \u7EA6\u5269 ~${Math.max(1,Math.floor((lt-$)/Y))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${x(lt-$)}`,$t=q+j,gt=$t>0?Math.round(j*.9/$t*100):0,ft=c&&c.estimatedCostUsd>0&&gt>0?c.estimatedCostUsd*(gt/Math.max(12,100-gt)):0,Ct=!c||M<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:I>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:I>=58?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5065\u5EB7\u5145\u88D5"},Q=c?.categories??[],It=Q.reduce((H,z)=>H+z.tokens,0)||$||1,St=(c?.modelName&&c.modelName!=="Unknown"?c.modelName:"")||(l?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",Jt=!!(c?.plannerModelName&&c?.executionModelName&&c.plannerModelName!==c.executionModelName),Pt="";if(h==="session"){let H=Q.length>0&&M>0?Q.map((N,at)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,N.tokens/M*100)).toFixed(2)}%;background:${nt[at%nt.length]}" title="${J(N.label)}: ${x(N.tokens)} (${N.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,I).toFixed(1)}%;background:${I>=80?"#f43f5e":I>=58?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,z=Math.max(1,q+j+F),rt=O==="comp"?Q.length>0?Q.map((N,at)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,N.tokens/It*100).toFixed(2)}%;background:${nt[at%nt.length]}" title="${J(N.label)}: ${x(N.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.28)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:q,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:j,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:F,col:"#a78bfa"}].filter(N=>N.val>0).map(N=>`<span class="cv-seg-bar" style="width:${(N.val/z*100).toFixed(2)}%;background:${N.col}" title="${N.lbl}: ${x(N.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.28)"></span>',st=O==="comp"?Q.length>0?Q.slice(0,4).map((N,at)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${nt[at%nt.length]}"></span>${J(N.label)} ${x(N.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
              <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${x(q)}</span>
              <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u5B58\u8BFB ${x(j)}</span>
              <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${x(F)}</span>
            `;Pt=`
          <div class="cv-card">
            <div class="cv-meta-row">
              <span class="cv-model-badge">${J(St)}</span>
              <span class="cv-pill">${c?`${c.generationCount} \u8F6E \xB7 ${c.stepCount} \u6B65`:"\u7B49\u5F85\u8BFB\u53D6"}</span>
              ${c&&c.compactionCount>0?`<span class="cv-pill is-warn">\u538B\u7F29 ${c.compactionCount} \u6B21</span>`:""}
              ${c&&c.subagentCount>0?`<span class="cv-pill">\u5B50\u4EE3\u7406 ${c.subagentCount}</span>`:""}
              ${Jt?'<span class="cv-pill">\u53CC\u6A21\u578B\u534F\u540C</span>':""}
            </div>
            <div class="cv-hero-grid">
              <div class="cv-vial-col">
                <canvas class="cv-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>
                <div class="cv-vial-caption">\u4E0A\u4E0B\u6587\u8BD5\u7BA1</div>
              </div>
              <div class="cv-hero-right">
                <div class="cv-nums-row">
                  <div>
                    <span class="cv-used-big">${M>0?x($):"--"}</span>
                    <span class="cv-limit-sub"> / ${M>0?x(M):"--"}</span>
                  </div>
                  <span class="cv-eta-hint">${J(Mt)}</span>
                </div>
                <div class="cv-rem-line">
                  <span>${M>0?`\u5DF2\u5360 ${I}% \xB7 \u5269\u4F59 ${x(K)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
                </div>

                <div class="cv-track-head">
                  <span class="cv-lbl">\u4E0A\u4E0B\u6587\u53CC\u8F68\u7ED3\u6784</span>
                  <div class="cv-seg">
                    <button type="button" class="${O==="comp"?"is-active":""}" data-subtrack="comp">\u5DF2\u7528\u6784\u6210</button>
                    <button type="button" class="${O==="cache"?"is-active":""}" data-subtrack="cache">\u7F13\u5B58\u7ED3\u6784</button>
                  </div>
                </div>
                <div class="cv-main-track" title="\u4E3B\u8F68\uFF1A\u5F53\u524D\u5360\u7528\u5360\u6A21\u578B\u7A97\u53E3\u4E0A\u9650\u6BD4\u4F8B\uFF0860% \u504F\u9AD8 / 80% \u8B66\u6212\uFF09">
                  <div class="cv-zone-warn"></div>
                  <div class="cv-zone-crit"></div>
                  ${H}
                </div>
                <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5DF2\u7528\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
                  ${rt}
                </div>
                <div class="cv-legend">${st}</div>
              </div>
            </div>
          </div>

          <div class="cv-kpi-4">
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
              <div class="cv-kpi-val is-save">${c?`${c.cacheHitRate}%`:"--"}</div>
              <div class="cv-kpi-sub">\u8BFB ${x(j)}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1</div>
              <div class="cv-kpi-val">${W>0?x(W):"--"}</div>
              <div class="cv-kpi-sub">\u51FA ${x(F)}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
              <div class="cv-kpi-val is-speed">${c?.streamingTps?`${c.streamingTps}`:"--"}</div>
              <div class="cv-kpi-sub">${c?.avgTtftMs?`TTFT ${c.avgTtftMs}ms`:"tok/s"}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
              <div class="cv-kpi-val">${c?xt(c.estimatedCostUsd):"--"}</div>
              <div class="cv-kpi-sub">${ft>.005?`\u7701\u7EA6 ${xt(ft)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
            </div>
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>\u5168\u666F\u8109\u51B2\u8D8B\u52BF</span>
              <div class="cv-seg">
                <button type="button" class="${w==="total"?"is-active":""}" data-trend="total">\u603B\u91CF</button>
                <button type="button" class="${w==="delta"?"is-active":""}" data-trend="delta">\u589E\u91CF \u0394</button>
              </div>
            </div>
            ${D(c,B)}
          </div>

          ${A?`
          <div class="cv-card">
            <div class="cv-sec-title" style="margin-bottom:4px;">
              <span>\u6700\u65B0\u7B2C ${A.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
              <span>${J(A.modelName!=="Unknown"?A.modelName:St)}</span>
            </div>
            <div class="cv-latest-grid">
              <div class="cv-latest-cell">
                <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
                <div class="cv-latest-v ${A.deltaTokens<0?"is-down":"is-up"}">${A.deltaTokens>=0?"+":""}${x(A.deltaTokens)}</div>
              </div>
              <div class="cv-latest-cell">
                <div class="cv-latest-k">\u672C\u8F6E\u8F93\u5165/\u7F13\u8BFB</div>
                <div class="cv-latest-v">${x(A.inputTokens)} / ${x(A.cacheReadTokens)}</div>
              </div>
              <div class="cv-latest-cell">
                <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
                <div class="cv-latest-v">${x(A.outputTokens)}${A.thinkingTokens>0?` (\u601D${x(A.thinkingTokens)})`:""}</div>
              </div>
              <div class="cv-latest-cell">
                <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
                <div class="cv-latest-v">${A.tps?`${A.tps} t/s`:"--"} \xB7 ${Ut(A.streamingMs)}</div>
              </div>
            </div>
          </div>`:""}
        `}else if(h==="speed"){let H=c?.streamingTps??null,z=c?.peakTps??null,rt=c?.avgTtftMs??null,st=Math.max(0,F-Z),N=Math.max(1,st+Z),at=Math.round(st/N*100),G=100-at,ct=H===null?{cls:"",txt:"\u5F85\u751F\u6210"}:H>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:H>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},dt=[...et].reverse().slice(0,6);Pt=`
          <div class="cv-card">
            <div class="cv-meta-row" style="justify-content:space-between;">
              <span class="cv-model-badge">${J(St)}</span>
              <span class="cv-pill ${ct.cls}">\u26A1 ${ct.txt}</span>
            </div>
            <div class="cv-kpi-2">
              <div class="cv-kpi">
                <div class="cv-kpi-lbl">\u4F1A\u8BDD\u5E73\u5747\u6D41\u5F0F\u901F\u7387</div>
                <div class="cv-kpi-val is-speed">${H!==null?`${H} tok/s`:"-- tok/s"}</div>
                <div class="cv-kpi-sub">\u57FA\u4E8E ${c?.generationCount??0} \u8F6E\u8F93\u51FA\u7EDF\u8BA1</div>
              </div>
              <div class="cv-kpi">
                <div class="cv-kpi-lbl">\u5CF0\u503C\u6D41\u5F0F\u901F\u7387</div>
                <div class="cv-kpi-val">${z!==null?`${z} tok/s`:"-- tok/s"}</div>
                <div class="cv-kpi-sub">\u5355\u8F6E\u6700\u9AD8\u7EAF\u6D41\u5F0F\u541E\u5410</div>
              </div>
            </div>
          </div>

          <div class="cv-kpi-4">
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u5E73\u5747\u9996\u5B57</div>
              <div class="cv-kpi-val">${rt!==null?`${rt}ms`:"--"}</div>
              <div class="cv-kpi-sub">TTFT \u8017\u65F6</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u603B\u8F93\u51FA</div>
              <div class="cv-kpi-val">${F>0?x(F):"--"}</div>
              <div class="cv-kpi-sub">\u6B63\u6587 ${x(st)}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-kpi-val">${Z>0?x(Z):"--"}</div>
              <div class="cv-kpi-sub">\u5360 ${F>0?`${G}%`:"--"}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
              <div class="cv-kpi-val">${et.filter(U=>U.tps).length} / ${c?.generationCount??0}</div>
              <div class="cv-kpi-sub">\u6B65\u6570 ${c?.stepCount??0}</div>
            </div>
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>\u5404\u8F6E\u541E\u5410\u901F\u7387\u8D70\u52BF</span>
              <span>${F>0?`\u6B63\u6587 ${at}% / \u601D\u8003 ${G}%`:""}</span>
            </div>
            ${ot(c,B)}
            <div class="cv-sub-track" style="height:6px;margin-top:6px;">
              <span class="cv-seg-bar" style="width:${F>0?at:0}%;background:#38bdf8"></span>
              <span class="cv-seg-bar" style="width:${F>0?G:0}%;background:#f59e0b"></span>
            </div>
            <div class="cv-legend">
              <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${x(st)}</span>
              <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${x(Z)}</span>
            </div>
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>\u8FD1\u671F\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
              <span>\u6700\u65B0 6 \u8F6E</span>
            </div>
            ${dt.length>0?`<table class="cv-tbl">
                    <thead>
                      <tr>
                        <th>\u8F6E\u6B21</th>
                        <th class="r">\u9996\u5B57 TTFT</th>
                        <th class="r">\u901F\u7387</th>
                        <th class="r">\u6D41\u5F0F\u8017\u65F6</th>
                        <th class="r">\u4EA7\u51FA / \u4E0A\u4E0B\u6587 \u0394</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${dt.map(U=>{let ne=U.tps?U.tps>=95?"fast":U.tps>=50?"mid":"slow":"";return`<tr>
                            <td>#${U.idx}</td>
                            <td class="r">${U.ttftMs?`${U.ttftMs}ms`:"--"}</td>
                            <td class="r ${ne}">${U.tps?`${U.tps} t/s`:"--"}</td>
                            <td class="r">${Ut(U.streamingMs)}</td>
                            <td class="r">${x(U.outputTokens)} / ${U.deltaTokens>=0?"+":""}${x(U.deltaTokens)}</td>
                          </tr>`}).join("")}
                    </tbody>
                  </table>`:'<div class="cv-lbl">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
          </div>
        `}else{let H=[{lbl:"\u65B0\u589E\u8F93\u5165",val:q,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:j,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:F,col:"#a78bfa"}],z=Math.max(1,q+j+F),rt=31,st=2*Math.PI*rt,N=0,at=H.map(G=>{if(G.val<=0)return"";let ct=G.val/z,dt=ct*st,U=-N*st;return N+=ct,`<circle cx="40" cy="40" r="${rt}" fill="none" stroke="${G.col}" stroke-width="9" stroke-dasharray="${dt.toFixed(2)} ${(st-dt).toFixed(2)}" stroke-dashoffset="${U.toFixed(2)}" transform="rotate(-90 40 40)" />`}).join("");Pt=`
          <div class="cv-card">
            <div class="cv-sec-title">
              <span>Token \u6784\u6210\u4E0E\u8D39\u7528</span>
              <span>\u4F1A\u8BDD\u53C2\u8003\u4F30\u7B97 ${c?xt(c.estimatedCostUsd):"$0.00"}</span>
            </div>
            <div class="cv-donut-grid">
              <svg class="cv-donut-svg" viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r="${rt}" fill="none" stroke="${B?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="9" />
                ${at}
                <text x="40" y="38" text-anchor="middle" fill="${B?"#f1f5f9":"#0f172a"}" font-size="11.5" font-weight="700">${W>0?x(W):"--"}</text>
                <text x="40" y="50" text-anchor="middle" fill="${B?"#989fae":"#64748b"}" font-size="8">\u4F1A\u8BDD\u603B\u8BA1</text>
              </svg>
              <div>
                ${H.map(G=>`
                  <div class="cv-donut-row">
                    <span class="cv-legend-item"><span class="cv-dot" style="background:${G.col}"></span>${G.lbl}</span>
                    <span><strong>${x(G.val)}</strong> <span class="cv-lbl">(${W>0?Math.round(G.val/z*100):0}%)</span></span>
                  </div>`).join("")}
                <div class="cv-donut-row">
                  <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u542B\u6DF1\u5EA6\u601D\u8003</span>
                  <span><strong>${x(Z)}</strong></span>
                </div>
              </div>
            </div>
            ${j>0?`<div class="cv-save-strip">
                    <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${c?.cacheHitRate??0}%</span>
                    <span>\u7B49\u6548\u8282\u7701\u7EA6 ${gt}% \u8F93\u5165\u6210\u672C${ft>.005?`\uFF08\u2248 ${xt(ft)}\uFF09`:""}</span>
                  </div>`:""}
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
              <span>${Q.length>0?`\u5171 ${Q.length} \u7C7B \xB7 \u5DF2\u7528 ${x($)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
            </div>
            ${Q.length>0?Q.map((G,ct)=>`
                    <div class="cv-cat-item">
                      <div class="cv-cat-head">
                        <span class="cv-legend-item" style="color:${B?"#e2e8f0":"#1e293b"};">
                          <span class="cv-dot" style="background:${nt[ct%nt.length]}"></span>
                          <span>${J(G.label)}</span>
                        </span>
                        <span><strong>${x(G.tokens)}</strong> <span class="cv-lbl">(${G.percent}%)</span></span>
                      </div>
                      <div class="cv-bar-track">
                        <div class="cv-bar-fill" style="width:${Math.min(100,G.percent)}%;background:${nt[ct%nt.length]}"></div>
                      </div>
                      ${G.children&&G.children.length>0?`<div class="cv-chips">${G.children.slice(0,6).map(dt=>`<span class="cv-chip">${J(dt.label)} \xB7 ${x(dt.tokens)}</span>`).join("")}</div>`:""}
                    </div>`).join(""):'<div class="cv-lbl">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
          </div>

          ${y&&y.totalTokens>0?`<div class="cv-foot-note">
                  <span>\u672C\u673A\u5386\u53F2\u7D2F\u8BA1\uFF08${y.scannedSessions} \u4E2A\u4F1A\u8BDD\uFF09</span>
                  <span>${x(y.totalTokens)} Tokens \xB7 \u4F30 ${xt(y.estimatedTotalCostUsd)}</span>
                </div>`:""}
        `}let Gt=g.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),Ot=g.getBoundingClientRect(),qt=Gt?Gt.getBoundingClientRect():Ot,te=Math.min(456,window.innerWidth-24),ee=Math.max(12,Math.min(window.innerWidth-te-12,Ot.left-8)),ae=Math.max(12,window.innerHeight-qt.top+10),se=Math.max(260,Math.min(window.innerHeight-36,qt.top-20));R.innerHTML=`
        <style>${he(B)}</style>
        <section class="cv-panel" style="left:${ee}px;bottom:${ae}px;max-height:${se}px;" role="dialog" aria-label="\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u8BE6\u60C5">
          <div class="cv-header">
            <div class="cv-head-left">
              <span class="cv-head-title" title="${J(c?.title||"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587")}">${J(c?.title||"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587")}</span>
              <span class="cv-pill ${Ct.cls}">${Ct.txt}</span>
            </div>
            <div class="cv-head-actions">
              <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u672C\u5730\u4F1A\u8BDD\u6570\u636E">\u21BB</button>
              <button type="button" class="cv-icon-btn" data-act="open-lab" title="\u6253\u5F00 118 \u683C Model Lab \u5143\u7D20\u5468\u671F\u8868">\u2726</button>
              <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
            </div>
          </div>
          <div class="cv-tabs" role="tablist">
            <button type="button" class="cv-tab ${h==="session"?"is-active":""}" data-tab="session" role="tab">\u5F53\u524D\u4F1A\u8BDD</button>
            <button type="button" class="cv-tab ${h==="speed"?"is-active":""}" data-tab="speed" role="tab">\u901F\u5EA6\u4E0E\u8017\u65F6</button>
            <button type="button" class="cv-tab ${h==="tokens"?"is-active":""}" data-tab="tokens" role="tab">Token \u6784\u6210</button>
            <span class="cv-tabs-meta">${c?.lastModifiedMs?`\u66F4\u65B0\u4E8E ${ce(c.lastModifiedMs)}`:""}</span>
          </div>
          <div class="cv-body">${Pt}</div>
        </section>
      `,b?.destroy(),b=null;let Wt=R.querySelector("canvas.cv-vial-canvas");Wt&&(b=new Bt(Wt,{isDark:B}),b.setPercent(I,!0)),R.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>S(!0)),R.querySelector('[data-act="close"]')?.addEventListener("click",()=>L()),R.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let H=l||g;L(),ut(H)});for(let H of R.querySelectorAll(".cv-tab"))H.addEventListener("click",()=>{let z=H.dataset.tab;!z||z===h||(h=z,_())});for(let H of R.querySelectorAll("[data-subtrack]"))H.addEventListener("click",()=>{let z=H.dataset.subtrack;!z||z===O||(O=z,_())});for(let H of R.querySelectorAll("[data-trend]"))H.addEventListener("click",()=>{let z=H.dataset.trend;!z||z===w||(w=z,_())})};d=_,_(),S(!1)},ut=m=>{if(p){V();return}L(),X();let g=document.createElement("div");g.id=Qt,g.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let v=g.attachShadow({mode:"open"}),f=document.createElement("style");f.textContent=ue();let T=document.createElement("div");T.className="mlab-popup";let R=m.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),D=m.getBoundingClientRect(),ot=R?R.getBoundingClientRect():D,_=Math.min(676,window.innerWidth-24),B=Math.max(12,Math.min(window.innerWidth-_-12,D.left-16)),c=Math.max(12,window.innerHeight-ot.top+10);T.style.left=`${B}px`,T.style.bottom=`${c}px`,v.appendChild(f),v.appendChild(T),document.body.appendChild(g),p=g,i=new At(T,{onModelPicked:(y,$)=>{pe(m,{targetModelHint:y,targetEffort:$})}}),i.setAnimated(!0),a?.models&&i.setModels(a.models),S(!1)},tt=m=>{let g=m;for(let v=0;v<5;v++){let f=g.parentElement;if(!f||f===document.body)break;let T=getComputedStyle(f);if((T.display==="flex"||T.display==="inline-flex")&&T.flexDirection!=="column"&&T.flexDirection!=="column-reverse")return{container:f,anchorNode:g};g=f}return m.parentElement?{container:m.parentElement,anchorNode:m}:null},yt=(m,g)=>{let v=m.shadowRoot?.querySelector(".bar");if(!v)return;let f=g?.getBoundingClientRect().width||window.innerWidth;v.dataset.density=f<420?"minimal":f<520?"compact":"full"},Lt=m=>{let g=m.shadowRoot;if(!g)return;let v=Et(o.themeMode),f=a?.session,T=!!(f&&f.contextMaxTokens>0),R=f?.contextUsagePercent??0,D=f?.contextUsedTokens??0,ot=f?.contextMaxTokens??0,_=f?.streamingTps??null,c=2*Math.PI*6.5,y=g.querySelector(".unit-ctx"),$=g.querySelector(".ctx-ring-fg"),M=g.querySelector(".ctx-val");if($)if(!T)$.setAttribute("stroke-dasharray","3.4 3.41"),$.setAttribute("stroke-dashoffset","0"),$.setAttribute("stroke",v?"#d4d4d8":"#64748b");else{let Z=Math.max(.02,Math.min(1,R/100)),W=R>=80?"#f43f5e":R>=58?"#f59e0b":v?"#22c55e":"#16a34a";$.setAttribute("stroke-dasharray",c.toFixed(2)),$.setAttribute("stroke-dashoffset",(c*(1-Z)).toFixed(2)),$.setAttribute("stroke",W)}M&&(M.textContent=T?`${Math.round(R)}%`:"--%"),y&&(y.title=T?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${R}%\uFF08${x(D)} / ${x(ot)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${f?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u8BD5\u7BA1\u4E0E\u8BE6\u5355`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u5C55\u5F00\u8BE6\u5355");let I=g.querySelector(".unit-speed"),K=g.querySelector(".speed-val");K&&(K.textContent=_!==null?`${_} tok/s`:"-- tok/s"),I&&(I.title=_!==null?`\u5F53\u524D\u4F1A\u8BDD\u8F93\u51FA\u901F\u5EA6\uFF1A${_} tok/s${f?.peakTps?`\uFF08\u5CF0\u503C ${f.peakTps} tok/s\uFF09`:""}${f?.avgTtftMs?` \xB7 \u9996\u5B57\u5EF6\u8FDF ${f.avgTtftMs}ms`:""}`:"\u7B49\u5F85\u6A21\u578B\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 (tok/s)");let q=g.querySelector(".unit-tokens"),j=g.querySelector(".tokens-val"),F=f?f.totalInputTokens+f.totalCacheReadTokens+f.totalOutputTokens:0;j&&(j.textContent=F>0?x(F):"--"),q&&(q.title=f&&F>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${x(F)}\uFF08\u8F93\u5165 ${x(f.totalInputTokens)} \xB7 \u7F13\u5B58\u8BFB ${x(f.totalCacheReadTokens)} \xB7 \u8F93\u51FA ${x(f.totalOutputTokens)} \xB7 \u4F30 ${xt(f.estimatedCostUsd)}\uFF09`:"\u672C\u6B21\u4F1A\u8BDD\u7D2F\u8BA1 Token \u603B\u8BA1 \xB7 \u70B9\u51FB\u67E5\u770B\u6784\u6210\u660E\u7EC6")},wt=()=>{let m=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'),g=Et(o.themeMode);for(let v of m){if(v.closest('[data-testid="subagent-tab-conversation"]'))continue;let f=v.getBoundingClientRect();if(f.width===0&&f.height===0)continue;let T=_t(v)?.conversationId;if(T&&E&&T!==E&&(E=T,S(!1)),o.flags.effortSlider&&!v.hasAttribute(Ft)){v.setAttribute(Ft,"1");let c=null,y=!1,$=()=>{c!==null&&(window.clearTimeout(c),c=null),v.removeAttribute("data-agy-prism-pressing")};v.addEventListener("pointerdown",M=>{M.button===0&&(y=!1,v.setAttribute("data-agy-prism-pressing","1"),c=window.setTimeout(()=>{c=null,y=!0,v.removeAttribute("data-agy-prism-pressing"),ut(v)},340))}),v.addEventListener("pointerup",$),v.addEventListener("pointerleave",$),v.addEventListener("pointercancel",$),v.addEventListener("click",M=>{y&&(y=!1,M.preventDefault(),M.stopPropagation())},!0)}if(!o.flags.vial)continue;let R=tt(v);if(!R)continue;let{container:D,anchorNode:ot}=R,_=v.closest('.surface-composer-card, [data-testid="agent-input-box"]'),B=D.querySelector(`:scope > [${ht}]`);if(!B){_?.querySelectorAll(`[${ht}]`).forEach(M=>M.remove()),B=document.createElement("span"),B.setAttribute(ht,"1"),B.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let c=B.attachShadow({mode:"open"});c.innerHTML=`
          <style>${me(g)}</style>
          <span class="bar" data-density="full">
            <button type="button" class="unit unit-ctx" aria-label="\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5360\u7528" aria-expanded="false">
              <svg class="ring-svg" viewBox="0 0 18 18" aria-hidden="true">
                <circle class="tr" cx="9" cy="9" r="6.5"/>
                <circle class="fg ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
              </svg>
              <span class="val-strong ctx-val">--%</span>
            </button>
            <button type="button" class="unit unit-speed" aria-label="\u6A21\u578B\u8F93\u51FA\u901F\u5EA6" aria-expanded="false">
              <span class="ico" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                  <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                  <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
                </svg>
              </span>
              <span class="val-soft speed-val">-- tok/s</span>
            </button>
            <button type="button" class="unit unit-tokens" aria-label="\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1 Token" aria-expanded="false">
              <span class="ico ico-purple" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
                </svg>
              </span>
              <span class="val-soft tokens-val">--</span>
            </button>
          </span>
        `,ot.insertAdjacentElement("afterend",B);let y=B,$=(M,I)=>{let K=c.querySelector(M);K?.addEventListener("click",q=>{q.stopPropagation(),pt(K,y,v,I)})};if($(".unit-ctx","session"),$(".unit-speed","speed"),$(".unit-tokens","tokens"),_&&typeof ResizeObserver<"u"&&!k.has(_)){k.add(_);let M=new ResizeObserver(()=>{let I=D.querySelector(`:scope > [${ht}]`);I&&yt(I,_)});M.observe(_),t.push(()=>M.disconnect())}}yt(B,_),Lt(B)}};if(s(document,"mousedown",m=>{let g=typeof m.composedPath=="function"?m.composedPath():[m.target],v=e?g.includes(e):!1,f=g.some(D=>D instanceof HTMLElement&&D.hasAttribute(ht)),T=p?g.includes(p):!1,R=u?g.includes(u):!1;e&&!v&&!f&&L(),p&&!T&&V(),u&&!R&&X()}),s(document,"keydown",m=>{m.key==="Escape"&&(L(),V(),X())}),o.flags.contextMenuBtw){let m=g=>{let v=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(v){v.focus();try{document.execCommand("insertText",!1,`${g} `)}catch{v.textContent=`${g} `,v.dispatchEvent(new Event("input",{bubbles:!0}))}}};s(document,"contextmenu",g=>{let v=g,f=window.getSelection?String(window.getSelection()||"").trim():"";if(!f)return;v.preventDefault(),X();let T=document.createElement("div");T.id=Zt,T.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let R=T.attachShadow({mode:"open"}),D=Math.min(window.innerWidth-200,v.clientX),ot=Math.min(window.innerHeight-210,v.clientY);R.innerHTML=`
        <style>${ge(Et(o.themeMode))}</style>
        <div class="menu" style="left:${D}px;top:${ot}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(T),u=T,R.querySelector(".menu")?.addEventListener("click",_=>{let B=_.target?.closest("button[data-act]");if(!B)return;let c=B.dataset.act||"";if(c==="copy")navigator.clipboard?.writeText(f).catch(()=>{});else if(c==="btw"){let y=document.querySelector('[data-testid="selection-btw-button"]');y?y.click():m(`/btw \u5173\u4E8E\u300C${f.slice(0,120)}\u300D\uFF1A`)}else c.startsWith("/")&&m(c);X()})})}window.__agyPrismLayer2PushTelemetry=m=>{a=m;for(let g of document.querySelectorAll(`[${ht}]`))Lt(g);e&&d&&d(),i&&m.models&&i.setModels(m.models)},t.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let bt=!1,kt=new MutationObserver(()=>{bt||(bt=!0,window.setTimeout(()=>{bt=!1,wt()},180))});kt.observe(document.body,{childList:!0,subtree:!0}),t.push(()=>kt.disconnect());let C=window.setInterval(()=>S(!1),6e4);t.push(()=>window.clearInterval(C)),wt(),window.setTimeout(()=>S(!1),100),window.__agyPrismLayer2Cleanup=()=>{for(;t.length>0;)try{t.pop()?.()}catch{}Kt();for(let m of document.querySelectorAll(`[${Ft}]`))m.removeAttribute(Ft);delete window.__agyPrismLayer2Cleanup}}fe();})();
