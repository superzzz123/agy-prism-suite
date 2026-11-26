"use strict";(()=>{var K=class{constructor(e,o){this.container=e;let t=`flask-clip-${o}`,a=`flask-grad-${o}`;e.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${t}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${t})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${a})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,o=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+o+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let o=0;o<4;o++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=t=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let a=Math.min(.05,(t-e)/1e3);e=t,this.step(a),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(o):this.rafId=null};this.rafId=requestAnimationFrame(o)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let o=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(t=>(t.y-=t.vy*e,t.x+=Math.sin(this.phase+t.y*.15)*6*e,t.y>o+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(t=>(t.x+=t.vx*e,t.y-=t.vy*e,t.r+=7*e,t.alpha-=.48*e,t.alpha>.02&&t.y>-18)),this.drawFrame(o)}drawFrame(e){let o=e||112-this.currentLevel*64,t=1.4+this.energy*3.2+this.state.agitation*2.2,a=(r,l)=>{let b=[];for(let p=10;p<=100;p+=6){let m=o+Math.sin(p*.095+this.phase+r)*t*l+Math.cos(p*.17-this.phase*.7+r)*(t*.42*l);b.push(`${p===10?"M":"L"} ${p.toFixed(1)} ${m.toFixed(1)}`)}return b.push("L 100 116 L 10 116 Z"),b.join(" ")};this.wavePath.setAttribute("d",a(0,1)),this.waveBackPath.setAttribute("d",a(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(r=>`<circle cx="${r.x.toFixed(1)}" cy="${r.y.toFixed(1)}" r="${r.r.toFixed(1)}" fill="rgba(255,255,255,${r.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(r=>`<circle cx="${r.x.toFixed(1)}" cy="${r.y.toFixed(1)}" r="${r.r.toFixed(1)}" fill="rgba(236,242,250,${r.alpha.toFixed(2)})" />`).join("")}},V=class{constructor(e){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,e.addEventListener("click",()=>this.ripple(.9)),e.addEventListener("mouseenter",()=>this.ripple(.35)),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;phase=0;energy=.25;animated=!0;destroyed=!1;setPercent(e,o){if(this.targetPct=Math.max(0,Math.min(100,e)),this.animated=o,this.energy=Math.min(1.2,this.energy+.45),!o){this.currentPct=this.targetPct,this.stop(),this.render();return}this.wake()}ripple(e=.6){this.animated&&(this.energy=Math.min(1.4,this.energy+e),this.wake())}destroy(){this.destroyed=!0,this.stop()}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=t=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let a=Math.min(.05,(t-e)/1e3);e=t,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,a*6),this.energy=Math.max(.05,this.energy*Math.pow(.32,a)),this.phase+=a*(2.2+this.energy*3.5),this.render(),Math.abs(this.targetPct-this.currentPct)>.15||this.energy>.08?this.rafId=requestAnimationFrame(o):this.rafId=null};this.rafId=requestAnimationFrame(o)}pickPalette(e){return e>=80?{top:"#fb7185",bottom:"#e11d48",glow:"rgba(251, 113, 133, 0.35)"}:e>=58?{top:"#fbbf24",bottom:"#d97706",glow:"rgba(251, 191, 36, 0.32)"}:{top:"#3cc69e",bottom:"#0ea5e9",glow:"rgba(60, 198, 158, 0.32)"}}render(){let e=Math.min(2,window.devicePixelRatio||1),o=this.canvas.clientWidth||72,t=this.canvas.clientHeight||112;(this.canvas.width!==Math.round(o*e)||this.canvas.height!==Math.round(t*e))&&(this.canvas.width=Math.round(o*e),this.canvas.height=Math.round(t*e));let a=this.ctx;a.save(),a.scale(e,e),a.clearRect(0,0,o,t);let r=4,l=o-r*2,b=t-r*2,p=16;a.beginPath(),a.roundRect(r,r,l,b,p),a.save(),a.clip(),a.fillStyle="rgba(15, 18, 26, 0.55)",a.fillRect(r,r,l,b);let m=Math.max(.05,Math.min(.97,this.currentPct/100)),i=r+b*(1-m),f=1.6+this.energy*3.4,v=this.pickPalette(this.currentPct);a.beginPath(),a.moveTo(r,t);for(let u=r;u<=r+l;u+=4){let y=i+Math.sin(u*.09+this.phase+1.5)*(f*.75);a.lineTo(u,y)}a.lineTo(r+l,t),a.closePath(),a.fillStyle=v.glow,a.fill();let h=a.createLinearGradient(0,i,0,r+b);h.addColorStop(0,v.top),h.addColorStop(1,v.bottom),a.beginPath(),a.moveTo(r,t);for(let u=r;u<=r+l;u+=3){let y=i+Math.sin(u*.085+this.phase)*f+Math.cos(u*.16-this.phase*.65)*(f*.38);a.lineTo(u,y)}a.lineTo(r+l,t),a.closePath(),a.fillStyle=h,a.fill();let A=a.createLinearGradient(r,0,r+14,0);A.addColorStop(0,"rgba(255,255,255,0.22)"),A.addColorStop(1,"rgba(255,255,255,0)"),a.fillStyle=A,a.fillRect(r+3,r+6,10,b-12),a.strokeStyle="rgba(255,255,255,0.24)",a.lineWidth=1;for(let u of[.25,.5,.75]){let y=r+b*u;a.beginPath(),a.moveTo(r+l-9,y),a.lineTo(r+l-3,y),a.stroke()}a.restore(),a.beginPath(),a.roundRect(r,r,l,b,p),a.strokeStyle="rgba(255, 255, 255, 0.20)",a.lineWidth=1.4,a.stroke(),a.fillStyle="#f8fafc",a.font="600 13px ui-monospace, SFMono-Regular, Menlo, monospace",a.textAlign="center",a.textBaseline="middle",a.shadowColor="rgba(0,0,0,0.65)",a.shadowBlur=6,a.fillText(`${Math.round(this.currentPct)}%`,o/2,t/2),a.restore()}};var _=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],oe=[{symbol:"H",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Hydrogen \xB7 Flash Lite",matchRegex:/flash[-_\s]?lite|hydrogen/i},{symbol:"He",tone:"mint",color:"#22d3ee",accent:"#7dd3fc",displayName:"Helium \xB7 \u8F7B\u5FEB\u6A21\u578B",matchRegex:/helium|2\.5.*flash/i},{symbol:"C",tone:"violet",color:"#a46ff2",accent:"#d2b4ff",displayName:"Carbon \xB7 Claude \u7CFB\u5217",matchRegex:/claude|sonnet|opus/i},{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Neon \xB7 Gemini 4 Pro / Neon",matchRegex:/neon|gemini.*pro/i},{symbol:"Ar",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Argon \xB7 Gemini 4 Flash / Argon",matchRegex:/argon|flash/i},{symbol:"Kr",tone:"violet",color:"#a478f0",accent:"#cfb6ff",displayName:"Krypton \xB7 \u9AD8\u9636\u63A8\u7406",matchRegex:/krypton|opus|thinking/i},{symbol:"Xe",tone:"amber",color:"#f4c86a",accent:"#fae0a0",displayName:"Xenon \xB7 GPT / \u7B2C\u4E09\u65B9",matchRegex:/gpt|o3|o4|xenon/i}],X=new Set(oe.map(d=>d.symbol)),z=new Map(oe.map(d=>[d.symbol,d])),J=new Set(["Li","Na","K","Rb","Cs","Fr"]),ee=new Set(["F","Cl","Br","I","At","Ts"]),ce=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),re=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),ne=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),de=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function pe(d){return re.has(d)?"radioactive":X.has(d)?"core":J.has(d)?"alkali":ee.has(d)?"halogen":ce.has(d)?"noble":ne.has(d)?"metal":"other"}var D=de.map(([d,e,o,t,a,r,l,b,p])=>({z:d,symbol:e,zhName:o,enName:t,mass:a,row:r,col:l,family:pe(e),familyLabel:b,intro:p,radioactive:re.has(e),heavy:ne.has(e)}));var Q=class{constructor(e,o){this.callbacks=o;e.innerHTML=`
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
                  ${_.map(a=>`<button type="button" class="mlab-heat-btn ${a.id==="low"?"is-active":""}" data-heat="${a.id}" title="${a.desc}">${a.label}</button>`).join("")}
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
    `,this.panelEl=e.querySelector(".mlab-panel"),this.badgeBtnEl=e.querySelector(".mlab-active-pill"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let t=e.querySelector(".mlab-flask-mount");this.flask=new K(t,"mlab"),this.buildGrid(),this.renderSlots(),this.bindControls()}models=[];modelBySymbol=new Map;slots=[];heat="low";brewing=!1;activeBadgeSymbol="H";activeModelTitle="Hydrogen";flask=null;vialAnimated=!0;cellByCoord=new Map;panelEl;badgeBtnEl;recessTitleEl;recessSubEl;bioCardEl;slotsEl;brewBtnEl;toastEl;stabilityPillEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.models=e,this.modelBySymbol.clear();for(let[o,t]of z.entries()){let a=e.find(r=>t.matchRegex.test(`${r.label} ${r.modelId}`));a&&this.modelBySymbol.set(o,a)}this.refreshElementBadges()}destroy(){this.flask?.destroy()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u7A33\u5B9A"};let o=this.slots.filter(m=>m.radioactive).length,t=this.slots.filter(m=>!X.has(m.symbol)).length,a=this.slots.some(m=>J.has(m.symbol)),r=this.slots.some(m=>ee.has(m.symbol)||m.symbol==="H"||m.symbol==="O"),l=new Set(this.slots.map(m=>m.symbol)).size,b=new Set(this.slots.map(m=>m.family)).size,p=this.heat==="high"||this.heat==="xhigh";return o>=2||o>=1&&p&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:a&&r?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u4E0E\u5364\u7D20/\u6C22\u6C27\u5267\u70C8\u653E\u70ED"}:t>=3||e>=4&&l>=3&&t>=2?{unstable:!0,level:"critical",reason:"\u6DF7\u6742\u5143\u7D20\u6676\u683C\u574D\u584C"}:e>=4&&b>=3?{unstable:!0,level:"critical",reason:"\u591A\u65CF\u5143\u7D20\u4EA4\u53C9\u5931\u7A33"}:t>=2||o===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3 \xB7 \u518D\u6DFB\u5F02\u65CF\u5143\u7D20\u5C06\u5931\u7A33"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"Brew \u26A1":"Brew"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 \u5931\u7A33\uFF1A${e.reason}`:`\u72B6\u6001\uFF1A${e.reason}`,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),o=this.panelEl.querySelector(".mlab-f-grid");for(let t of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let a=document.createElement("div");a.className="mlab-range-marker",a.style.gridRow=String(t.row),a.style.gridColumn=String(t.col),a.textContent=t.text,e.appendChild(a)}for(let t of D){let a=document.createElement("button");a.type="button",a.className="mlab-cell",a.dataset.symbol=t.symbol,a.textContent=t.symbol;let r=z.get(t.symbol);r&&(t.symbol==="H"||t.symbol==="C"||t.symbol==="Ar"||t.symbol==="Ne"||t.symbol==="Kr")?a.classList.add("is-featured",`tone-${r.tone}`):t.radioactive&&a.classList.add("is-radioactive"),t.row<=7?(a.style.gridRow=String(t.row),a.style.gridColumn=String(t.col),e.appendChild(a)):(a.style.gridRow=String(t.row-7),a.style.gridColumn=String(t.col),o.appendChild(a)),this.cellByCoord.set(`${t.row}:${t.col}`,a),a.addEventListener("mouseenter",()=>this.onHoverElement(t)),a.addEventListener("focus",()=>this.onHoverElement(t)),a.addEventListener("click",()=>this.onPickElement(t,a))}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1;let t=this.evaluateStability();t.level==="critical"?(this.recessTitleEl.textContent="\u26A1 \u8B66\u544A\uFF1A\u914D\u65B9\u5931\u7A33",this.recessSubEl.textContent=`${t.reason} \xB7 \u70B9\u51FB Brew \u26A1 \u5C06\u5F15\u7206\u5B9E\u9A8C\u53F0\uFF01`):(this.recessTitleEl.textContent="Gemini 4",this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206")})}refreshElementBadges(){for(let e of this.panelEl.querySelectorAll(".mlab-cell")){let o=e.dataset.symbol||"",t=this.modelBySymbol.get(o),a=D.find(r=>r.symbol===o);if(t&&a){let r=t.remainingPercent!==null?`${t.remainingPercent}%`:"\u672A\u77E5";e.title=`${a.zhName} (${o}) \u2192 ${t.label} (\u5269\u4F59 ${r})`}else a&&(e.title=`#${a.z} ${a.zhName} (${a.enName})`)}this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u70B9\u51FB\u4EFB\u610F\u5143\u7D20\u6295\u6599\u81F3\u4E0B\u65B9\u70E7\u74F6"}onHoverElement(e){let o=z.get(e.symbol),t=this.modelBySymbol.get(e.symbol),a=e.radioactive?"tone-radio":o?`tone-${o.tone}`:"tone-neutral",r=t?`<div class="mlab-bio-quota">\u7ED1\u5B9A\u6A21\u578B\uFF1A<strong>${t.label}</strong> \xB7 \u5269\u4F59 <span class="mono">${t.remainingPercent!==null?`${t.remainingPercent}%`:"\u672A\u77E5"}</span></div>`:o?`<div class="mlab-bio-quota">\u63A8\u8350\u6838\u5FC3\u5143\u7D20\uFF1A${o.displayName}</div>`:"";this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
      <div class="mlab-bio-badge ${a}">
        <span class="mlab-bio-z">${e.z}</span>
        <span class="mlab-bio-sym">${e.symbol}</span>
      </div>
      <div class="mlab-bio-body">
        <div class="mlab-bio-head">
          <strong>${e.zhName}</strong>
          <span class="mlab-bio-en">${e.enName}</span>
          <span class="mlab-bio-tag">${e.familyLabel}</span>
          <span class="mlab-bio-mass mono">${e.mass}</span>
        </div>
        <div class="mlab-bio-intro">${e.intro}</div>
        ${r}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let o of D){if(o.symbol===e.symbol)continue;let t=Math.hypot(o.row-e.row,o.col-e.col);if(t>3.2)continue;let a=this.cellByCoord.get(`${o.row}:${o.col}`);if(!a)continue;let r=Math.round(t*40);window.setTimeout(()=>{a.classList.add("is-ripple-pulse"),window.setTimeout(()=>a.classList.remove("is-ripple-pulse"),280)},r)}}onPickElement(e,o){if(this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),o.classList.add("is-picked-flash"),window.setTimeout(()=>o.classList.remove("is-picked-flash"),240),this.triggerGridRipple(e);let t=z.get(e.symbol),a=e.radioactive?"#c8c946":e.family==="alkali"?"#fb7185":e.family==="halogen"?"#38bdf8":t?.color||"#8aa4d6";this.vialAnimated?this.launchParabolaDrop(o,e.symbol,a,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.updateStabilityUi()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=D.filter(t=>!X.has(t.symbol)),o=[];for(let t=0;t<5;t++)o.push(e[Math.floor(Math.random()*e.length)]);o.forEach((t,a)=>{window.setTimeout(()=>{if(this.brewing)return;let r=this.cellByCoord.get(`${t.row}:${t.col}`);r&&this.onPickElement(t,r)},a*95)})}launchParabolaDrop(e,o,t,a){if(!this.flask){a();return}let r=e.getBoundingClientRect(),l=r.left+r.width/2,b=r.top+r.height/2,p=this.flask.getMouthClientPoint(),m=p.x,i=p.y,f=document.createElement("div");f.className="mlab-fly-drop",f.textContent=o,f.style.left=`${l}px`,f.style.top=`${b}px`,f.style.setProperty("--drop-color",t),document.body.appendChild(f);let v=performance.now(),h=360,A=(l+m)*.5,u=Math.min(b,i)-48,y=$=>{let s=Math.min(1,($-v)/h);if(s<.24){let w=s/.24;f.style.transform=`translate(-50%, -50%) scale(${1+w*.18}) rotate(${w*14}deg)`,f.style.borderRadius="6px"}else{let w=(s-.24)/.76,H=1-Math.pow(1-w,2.2),I=1-H,g=I*I*l+2*I*H*A+H*H*m,c=I*I*b+2*I*H*u+H*H*i;f.style.left=`${g}px`,f.style.top=`${c}px`,f.style.transform=`translate(-50%, -50%) scale(${1.18-H*.72})`,f.style.borderRadius=`${6+H*20}px`,H>.35&&(f.textContent="")}s<1?requestAnimationFrame(y):(f.remove(),a())};requestAnimationFrame(y)}syncFlaskFromSlots(e){let o=this.slots.length,t=this.evaluateStability(),a=o===0?.14:Math.min(.78,.16+o*.115),r="#3cc69e",l="#7be8c7";if(t.level==="critical")r="#d9c638",l="#f7fa8c";else if(t.level==="volatile")r="#f59e0b",l="#fde68a";else if(this.heat==="xhigh"&&o===0)r="#c084fc",l="#f0abfc";else if(o>0){let b=z.get(this.slots[o-1].symbol);r=b?.color||"#6e8ec8",l=b?.accent||"#a4c2f4"}this.flask?.update({level:a,color:r,accentColor:l,agitation:t.level==="critical"?.68:this.heat==="xhigh"?.42:t.level==="volatile"?.35:.14,bubbleRate:t.level==="critical"?.88:this.heat==="xhigh"?.58:t.level==="volatile"?.45:.16,steamRate:t.level==="critical"?.75:this.heat==="xhigh"?.45:t.level==="volatile"?.25:0},e?.8:0),e&&this.flask?.splash(.85)}renderSlots(){let e=[];for(let o=0;o<5;o++){let t=this.slots[o];if(!t)e.push('<div class="mlab-slot is-empty"></div>');else{let a=z.get(t.symbol),r=t.radioactive?"tone-radio":a?`tone-${a.tone}`:t.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${r}" data-slot-idx="${o}" title="\u70B9\u51FB\u79FB\u9664 ${t.zhName} (${t.symbol})">${t.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let o of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))o.addEventListener("click",()=>{if(this.brewing)return;let t=Number(o.dataset.slotIdx);Number.isInteger(t)&&(this.slots.splice(t,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let o of e)o.addEventListener("click",()=>{if(this.brewing)return;let t=o.dataset.heat||"low";this.heat=t,this.panelEl.dataset.heat=t,this.brewBtnEl.dataset.heat=t,this.flaskSlotEl.dataset.heat=t;for(let a of e)a.classList.toggle("is-active",a.dataset.heat===t);this.syncFlaskFromSlots(!1),this.updateStabilityUi()});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew()})}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u7D27\u6025\u91CD\u7F6E \xB7 Hydrogen",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let o=this.slots.map(r=>r.symbol),t=this.heat==="high"||this.heat==="xhigh";if(o.includes("Kr")||o.includes("Ar")&&t){let r=this.modelBySymbol.get("Kr")||this.modelBySymbol.get("C");return{symbol:"Kr",name:r?.label||"Gemini 4 Krypton",tone:"violet",color:"#a07df2",accent:"#d0bcff",matchedModel:r}}if(o.includes("C")||o.includes("Ne")){let r=this.modelBySymbol.get(o.includes("C")?"C":"Ne")||this.modelBySymbol.get("Ne");return{symbol:o.includes("C")?"C":"Ne",name:r?.label||"Gemini 4 Neon",tone:o.includes("C")?"violet":"coral",color:o.includes("C")?"#a46ff2":"#de663e",accent:o.includes("C")?"#d2b4ff":"#f7a588",matchedModel:r}}if(o.includes("Xe")){let r=this.modelBySymbol.get("Xe");return{symbol:"Xe",name:r?.label||"Xenon \xB7 3P Pool",tone:"amber",color:"#e6b85c",accent:"#fae0a0",matchedModel:r}}let a=this.modelBySymbol.get(t?"Ne":"Ar")||this.modelBySymbol.get("H");return{symbol:t?"Ne":"Ar",name:a?.label||(t?"Gemini 4 Neon":"Gemini 4 Argon"),tone:t?"coral":"mint",color:t?"#de663e":"#3cc69e",accent:t?"#f7a588":"#7be8c7",matchedModel:a}}runBrew(){this.brewing=!0;let e=this.resolveBrewOutcome(),o=this.heat==="xhigh",t=this.heat==="high"||o;this.brewBtnEl.textContent=e.explosive?"Overloading!!":"Brewing...",this.brewBtnEl.classList.add("is-brewing"),e.explosive&&this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.3+this.slots.length*.095)),color:e.explosive?"#ef4444":o?"#c084fc":t?"#88b3e8":"#e57a96",accentColor:e.explosive?"#facc15":o?"#f5d0fe":t?"#c2dcff":"#f8b4c7",agitation:e.explosive?1:o?.98:t?.9:.48,bubbleRate:e.explosive||o?1:t?.92:.62,steamRate:e.explosive?1:o?.96:t?.86:.14},1);let a=e.explosive?900:1300;window.setTimeout(()=>{if(e.explosive){this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(e.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94");return}this.brewing=!1,this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing"),this.flask?.update({color:e.color,accentColor:e.accent,agitation:.12,bubbleRate:.18,steamRate:0}),this.activeBadgeSymbol=e.symbol,this.activeModelTitle=e.name,this.updateActivePill(),this.showBirthToast(e),this.vialAnimated&&this.launchPrismSparkles(e.color,e.accent),this.callbacks?.onModelPicked?.(e.name,this.heat,e.symbol)},a)}launchPrismSparkles(e,o){let t=this.flask?.getMouthClientPoint();if(!t)return;let a=document.createElement("canvas");a.className="mlab-boom-canvas";let r=Math.min(2,window.devicePixelRatio||1);a.width=Math.round(window.innerWidth*r),a.height=Math.round(window.innerHeight*r),document.body.appendChild(a);let l=a.getContext("2d");if(!l){a.remove();return}let b=[e,o,"#ffffff","#38bdf8","#c084fc"],p=Array.from({length:34},()=>{let v=-Math.PI*.15-Math.random()*Math.PI*.7,h=120+Math.random()*260;return{x:t.x+(Math.random()-.5)*18,y:t.y,vx:Math.cos(v)*h,vy:Math.sin(v)*h-40,size:2.2+Math.random()*3.5,color:b[Math.floor(Math.random()*b.length)],life:1}}),m=performance.now(),i=m,f=v=>{let h=Math.min(.05,(v-i)/1e3);i=v,l.save(),l.scale(r,r),l.clearRect(0,0,window.innerWidth,window.innerHeight);let A=0;for(let u of p)u.vy+=420*h,u.x+=u.vx*h,u.y+=u.vy*h,u.life-=1.05*h,!(u.life<=0)&&(A++,l.globalAlpha=Math.max(0,u.life),l.fillStyle=u.color,l.beginPath(),l.arc(u.x,u.y,u.size*u.life,0,Math.PI*2),l.fill());l.restore(),A>0&&v-m<1400?requestAnimationFrame(f):a.remove()};requestAnimationFrame(f)}updateActivePill(){let e=this.badgeBtnEl.querySelector(".mlab-pill-sym"),o=this.badgeBtnEl.querySelector(".mlab-pill-name");e&&(e.textContent=this.activeBadgeSymbol),o&&(o.textContent=this.activeModelTitle)}showBirthToast(e,o){let t=_.find(l=>l.id===this.heat)?.label||this.heat,a=e.matchedModel?.remainingPercent,r=o||(a!=null?`\u672C\u673A\u5B9E\u65F6\u5269\u4F59 ${a}% \xB7 \u529B\u5EA6\uFF1A${t}`:`\u63A8\u7406\u529B\u5EA6\uFF1A${t}`);this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${e.name}</div>
        <div class="mlab-toast-sub">${r}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},280)},2600)}triggerExplosiveReset(e){let o=this.panelEl.getBoundingClientRect(),t=[],a=o.left+o.width*.5,r=o.top+o.height*.58;for(let u of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let y=u.getBoundingClientRect();if(y.width===0||y.height===0)continue;let $=y.left+y.width/2-a,s=y.top+y.height/2-r,w=Math.max(18,Math.hypot($,s)),H=380+Math.random()*620;t.push({x:y.left,y:y.top,w:y.width,h:y.height,vx:$/w*H+(Math.random()-.5)*240,vy:s/w*H-260-Math.random()*280,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(u).backgroundColor||"#22242b",text:(u.textContent||"").trim().slice(0,6)})}let l=Array.from({length:72},()=>{let u=Math.random()*Math.PI*2,y=220+Math.random()*760;return{x:a,y:r,vx:Math.cos(u)*y,vy:Math.sin(u)*y-140,life:.7+Math.random()*.7,color:Math.random()>.4?"#fde047":"#fb7185"}}),b=Array.from({length:36},()=>({x:a+(Math.random()-.5)*240,y:r+(Math.random()-.5)*110,vx:(Math.random()-.5)*56,vy:-28-Math.random()*60,r:40+Math.random()*82,alpha:.45+Math.random()*.3,warm:Math.random()>.65})),p=document.createElement("canvas");p.className="mlab-boom-canvas";let m=Math.min(2,window.devicePixelRatio||1);p.width=Math.round(window.innerWidth*m),p.height=Math.round(window.innerHeight*m),document.body.appendChild(p);let i=p.getContext("2d");this.panelEl.style.transition="none",this.panelEl.style.opacity="0";let f=performance.now(),v=2650,h=f,A=u=>{let y=u-f,$=Math.min(.05,(u-h)/1e3);if(h=u,i){if(i.save(),i.scale(m,m),i.clearRect(0,0,window.innerWidth,window.innerHeight),y<220){let s=1-y/220,w=i.createRadialGradient(a,r,4,a,r,240);w.addColorStop(0,`rgba(255, 250, 220, ${s*.9})`),w.addColorStop(.5,`rgba(251, 146, 60, ${s*.48})`),w.addColorStop(1,"rgba(251, 146, 60, 0)"),i.fillStyle=w,i.beginPath(),i.arc(a,r,240,0,Math.PI*2),i.fill()}if(y<560){let s=y/560;if(i.beginPath(),i.arc(a,r,24+s*430,0,Math.PI*2),i.strokeStyle=`rgba(250, 204, 21, ${(1-s)*.78})`,i.lineWidth=12*(1-s)+1,i.stroke(),y>70){let w=Math.min(1,(y-70)/490);i.beginPath(),i.arc(a,r,16+w*340,0,Math.PI*2),i.strokeStyle=`rgba(251, 113, 133, ${(1-w)*.55})`,i.lineWidth=6*(1-w)+1,i.stroke()}}for(let s of b){if(s.x+=s.vx*$,s.y+=s.vy*$,s.r+=28*$,s.alpha=Math.max(0,s.alpha-.2*$),s.alpha<=.01)continue;let w=i.createRadialGradient(s.x,s.y,4,s.x,s.y,s.r),H=s.warm&&y<900?"196, 132, 92":"126, 132, 146";w.addColorStop(0,`rgba(${H}, ${s.alpha})`),w.addColorStop(1,"rgba(20, 22, 28, 0)"),i.fillStyle=w,i.beginPath(),i.arc(s.x,s.y,s.r,0,Math.PI*2),i.fill()}for(let s of l)s.vy+=680*$,s.vx*=Math.pow(.45,$),s.x+=s.vx*$,s.y+=s.vy*$,s.life-=$,!(s.life<=0)&&(i.globalAlpha=Math.max(0,Math.min(1,s.life/.8)),i.strokeStyle=s.color,i.lineWidth=2.2,i.beginPath(),i.moveTo(s.x,s.y),i.lineTo(s.x-s.vx*.028,s.y-s.vy*.028),i.stroke());i.globalAlpha=1;for(let s of t){s.vy+=1350*$,s.vx*=Math.pow(.88,$),s.x+=s.vx*$,s.y+=s.vy*$,s.rot+=s.vrot*$,s.tilt+=s.vtilt*$;let w=Math.max(.18,Math.abs(Math.cos(s.tilt)));i.save(),i.translate(s.x+s.w/2,s.y+s.h/2),i.rotate(s.rot),i.scale(1,w),i.fillStyle=s.color,i.strokeStyle="rgba(255,255,255,0.22)",i.lineWidth=1,i.beginPath(),i.roundRect(-s.w/2,-s.h/2,s.w,s.h,6),i.fill(),i.stroke(),s.text&&(i.fillStyle="#f3f4f6",i.font="600 10px system-ui, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText(s.text,0,0)),i.restore()}i.restore()}if(y<v)requestAnimationFrame(A);else{p.remove(),this.slots=[],this.heat="low",this.brewing=!1,this.panelEl.dataset.heat="low",this.brewBtnEl.dataset.heat="low",this.flaskSlotEl.dataset.heat="low",this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing","is-danger");for(let s of this.panelEl.querySelectorAll(".mlab-heat-btn"))s.classList.toggle("is-active",s.dataset.heat==="low");this.activeBadgeSymbol="H",this.activeModelTitle="Hydrogen",this.updateActivePill(),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi(),this.panelEl.style.transition="opacity 360ms ease",this.panelEl.style.opacity="1",this.showBirthToast({symbol:"\u{1F4A5}",name:"\u914D\u65B9\u5931\u7A33\u70B8\u7089 \xB7 \u5DF2\u7D27\u6025\u91CD\u5EFA",tone:"coral",color:"#de663e",accent:"#f7a588"},`\u8BF1\u56E0\uFF1A${e} \xB7 \u81EA\u52A8\u91CD\u7F6E\u4E3A\u5B89\u5168\u6001 Hydrogen`)}};requestAnimationFrame(A)}};var be="agy-prism-l2-style",O="data-agy-prism-inline-monitor",Z="data-agy-prism-lp-bound",M="agy-prism-l2-popover",n="agy-prism-l2-mlab-popup",j="agy-prism-l2-ctxmenu";function te(d){return String(d).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Y(d){return d>=1e6?`${(d/1e6).toFixed(2)}M`:d>=1e3?`${(d/1e3).toFixed(1)}K`:String(Math.round(d))}function ie(d){if(!d)return"\u672A\u8BA1\u91CD\u7F6E";let e=d-Date.now();if(e<=0)return"\u5373\u5C06\u91CD\u7F6E";let o=Math.floor(e/1e3),t=Math.floor(o/86400),a=Math.floor(o%86400/3600),r=Math.floor(o%3600/60);return t>0?`${t}\u5929${a}\u65F6`:a>0?`${a}\u65F6${r}\u5206`:`${r}\u5206`}function me(){let d=document.documentElement;if(d.classList.contains("dark")||d.getAttribute("data-theme")==="dark")return!0;if(d.classList.contains("light")||d.getAttribute("data-theme")==="light")return!1;let o=(getComputedStyle(document.body).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return o?.299*Number(o[1])+.587*Number(o[2])+.114*Number(o[3])<135:!0}function he(d){if(!d)return null;let e=Object.keys(d).find(i=>i.startsWith("__reactFiber$")||i.startsWith("__reactInternalInstance$"));if(!e)return null;let o=d[e],t=[],a,r,l,b,p,m=0;for(;o&&m<420;){m++;let i=o.memoizedProps??o.pendingProps,f=o.memoizedState,v=[];i&&typeof i=="object"&&(v.push(i),i.value&&typeof i.value=="object"&&v.push(i.value)),f&&typeof f=="object"&&f.memoizedState&&typeof f.memoizedState=="object"&&v.push(f.memoizedState);for(let h of v)t.length===0&&Array.isArray(h.modelOptions)&&h.modelOptions.length>0&&(t=h.modelOptions,h.selectedModel&&typeof h.selectedModel=="object"&&(a=h.selectedModel)),!r&&typeof h.conversationId=="string"&&h.conversationId.length>8&&(r=h.conversationId),!l&&typeof h.setModelConfigByLabelForConversation=="function"&&(l=h.setModelConfigByLabelForConversation?.bind(h)),!b&&typeof h.unwrappedSetSelectedModel=="function"&&(b=h.unwrappedSetSelectedModel?.bind(h)),!p&&typeof h.setCurrentModelConfigByLabel=="function"&&(p=h.setCurrentModelConfigByLabel?.bind(h));if(t.length>0&&(l||b||p))break;o=o.return??null}return t.length===0&&!l&&!b&&!p?null:{modelOptions:t,selectedModel:a,conversationId:r,setByLabel:l,setSelected:b,setCurrentByLabel:p}}function ue(d){let e=(d?.textContent||"").trim();return/extra\s*high|\bxhigh\b/i.test(e)?"xhigh":/\bhigh\b/i.test(e)?"high":/\bmedium\b|\bmed\b/i.test(e)?"medium":"low"}function se(d,e){let o=he(d);if(!o||o.modelOptions.length===0)return{ok:!1};let t=_.find(p=>p.id===e.targetEffort)||_[0],r=(e.targetModelHint||o.selectedModel?.label||(d?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(p=>p.length>=2),l,b=-1;for(let p of o.modelOptions){let m=String(p.label||"");if(!m)continue;let i=0,f=m.toLowerCase();for(let v of r)f.includes(v)&&(i+=10);(t.matchRegex.test(m)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(m))&&(i+=25),i>b&&(b=i,l=p)}if(!l?.label)return{ok:!1};try{if(o.setByLabel)return o.setByLabel(l.label,o.conversationId,!1),{ok:!0,appliedLabel:l.label};if(o.setCurrentByLabel)return o.setCurrentByLabel(l.label),{ok:!0,appliedLabel:l.label};if(o.setSelected)return o.setSelected(l),{ok:!0,appliedLabel:l.label}}catch{return{ok:!1}}return{ok:!1}}function ge(d,e){let o=d==="obsidian"?!0:d==="crystal"?!1:me(),t=e?o?`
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
    `:"",a=o?"linear-gradient(180deg, rgba(22, 24, 32, 0.95) 0%, rgba(14, 15, 21, 0.96) 100%)":"linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(244, 248, 255, 0.94) 100%)",r=o?"rgba(255, 255, 255, 0.045)":"rgba(232, 238, 246, 0.65)",l=o?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",b=o?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.44) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.48) 50%, transparent 92%)",p=o?"#eceef2":"#0f172a",m=o?"#989fae":"#64748b",i=o?"rgba(255, 255, 255, 0.05)":"rgba(15, 23, 42, 0.045)";return`${t}
  @keyframes apPrismSpringIn {
    0% { opacity: 0; transform: translateY(10px) scale(0.955); }
    72% { opacity: 1; transform: translateY(-1.5px) scale(1.006); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }

  /* \u5BF9\u8BDD\u6846\u5E95\u680F\u5185\u5D4C\uFF1A\u7D27\u8D34\u6A21\u578B\u9009\u62E9\u53F3\u4FA7\u7684\u53CC\u5706\u5F62\u73AF\u72B6\u4EEA\u8868 */
  [${O}] {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: 8px;
    flex-shrink: 0;
    vertical-align: middle;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    user-select: none;
  }
  .ap-ring-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid transparent;
    background: transparent;
    color: ${p};
    cursor: pointer;
    transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), background 150ms ease, border-color 150ms ease, box-shadow 180ms ease;
  }
  .ap-ring-btn:hover {
    background: ${i};
    border-color: ${l};
    box-shadow: 0 4px 12px rgba(15, 23, 42, ${o?"0.35":"0.08"});
    transform: translateY(-1px) scale(1.08);
  }
  .ap-ring-btn:active { transform: scale(0.95); }
  .ap-ring-svg {
    width: 28px;
    height: 28px;
    transform: rotate(-90deg);
    display: block;
  }
  .ap-ring-svg circle { fill: none; stroke-width: 2.5; }
  .ap-ring-svg .tr { stroke: rgba(148, 163, 184, 0.24); }
  .ap-ring-svg .fg { stroke-linecap: round; transition: stroke-dashoffset 360ms cubic-bezier(0.22, 1, 0.36, 1), stroke 220ms ease; }
  .ap-ring-num {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1;
    pointer-events: none;
  }
  .ap-ring-val {
    font-size: 9px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.03em;
  }
  .ap-ring-tag {
    font-size: 6.5px;
    font-weight: 600;
    color: ${m};
    letter-spacing: 0.01em;
    margin-top: 1px;
  }
  .ap-speed-chip {
    font-size: 10.5px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: ${m};
    padding: 0 2px;
    white-space: nowrap;
  }
  .ap-lab-dot-btn {
    display: inline-grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 999px;
    border: 1px solid ${l};
    background: ${i};
    color: ${o?"#c4b5fd":"#6d28d9"};
    font-size: 12px;
    cursor: pointer;
    transition: background 150ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease;
  }
  .ap-lab-dot-btn:hover {
    background: rgba(139, 92, 246, 0.16);
    border-color: rgba(139, 92, 246, 0.55);
    box-shadow: 0 0 14px rgba(139, 92, 246, 0.28);
    transform: rotate(18deg) scale(1.08);
  }

  /* \u957F\u6309\u84C4\u529B\u68F1\u955C\u5149\u73AF\u53CD\u9988 */
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.55), 0 0 18px rgba(56, 189, 248, 0.34) !important;
    border-radius: 10px !important;
    transition: box-shadow 160ms ease !important;
  }

  /* \u5C55\u5F00\u7684\u5149\u5B66\u5207\u9762\u76D1\u63A7\u8BE6\u5355\u6D6E\u5C42\uFF08\u963B\u5C3C\u5F39\u7C27\u5165\u573A + \u9876\u5149\u6298\u5C04\u8FB9 + 4 \u6863\u5207\u5DE5\u6ED1\u8F68\uFF09 */
  #${M} {
    position: fixed;
    z-index: 10030;
    width: 416px;
    max-width: calc(100vw - 24px);
    background: ${a};
    border: 1px solid ${l};
    border-radius: 20px;
    padding: 15px 17px 16px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, ${o?"0.12":"0.96"}),
      0 26px 60px -12px rgba(15, 23, 42, ${o?"0.72":"0.2"}),
      0 4px 14px rgba(15, 23, 42, ${o?"0.35":"0.06"});
    backdrop-filter: blur(26px) saturate(165%);
    color: ${p};
    font: 12.5px/1.45 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    transform-origin: bottom center;
    animation: apPrismSpringIn 260ms cubic-bezier(0.22, 1, 0.36, 1);
    overflow: hidden;
  }
  #${M}::before {
    content: "";
    position: absolute;
    left: 22px;
    right: 22px;
    top: 0;
    height: 1px;
    background: ${b};
    pointer-events: none;
  }
  #${M} .ap-pop-head {
    display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;
  }
  #${M} .ap-pop-title {
    display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 13px; letter-spacing: -0.01em;
  }
  #${M} .ap-pop-hero {
    display: flex; align-items: center; gap: 14px; margin-bottom: 12px;
    padding: 10px 12px; border-radius: 14px; background: ${r}; border: 1px solid ${l};
  }
  #${M} canvas.ap-pop-vial { width: 60px; height: 94px; flex-shrink: 0; }
  #${M} .ap-pop-grid {
    display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 12px;
  }
  #${M} .ap-pop-tile {
    display: flex; align-items: center; gap: 9px;
    background: ${r}; border: 1px solid ${l}; border-radius: 13px; padding: 8px 10px;
  }
  #${M} .ap-pop-ring-sm { width: 32px; height: 32px; transform: rotate(-90deg); flex-shrink: 0; }
  #${M} .ap-pop-ring-sm circle { fill: none; stroke-width: 3; }
  #${M} .ap-pop-lbl { font-size: 10.5px; color: ${m}; }
  #${M} .ap-pop-val { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 1px; }
  #${M} .ap-eff-row {
    display: flex; flex-direction: column; gap: 7px;
    padding-top: 10px; border-top: 1px solid ${l};
  }
  #${M} .ap-eff-top { display: flex; align-items: center; justify-content: space-between; }
  #${M} .ap-eff-seg {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;
    background: ${r}; padding: 3px; border-radius: 12px; border: 1px solid ${l};
  }
  #${M} .ap-eff-btn {
    border: 1px solid transparent; background: transparent; color: ${m}; font-size: 11px; font-weight: 600;
    padding: 5px 4px; border-radius: 9px; cursor: pointer; transition: all 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  #${M} .ap-eff-btn:hover { color: ${p}; background: rgba(148,163,184,0.12); }
  #${M} .ap-eff-btn.is-active[data-lv="low"] {
    background: linear-gradient(135deg, rgba(59,130,246,0.22), rgba(56,189,248,0.18));
    border-color: rgba(96,165,250,0.48); color: ${o?"#93c5fd":"#1d4ed8"};
    box-shadow: 0 2px 10px rgba(59,130,246,0.2);
  }
  #${M} .ap-eff-btn.is-active[data-lv="medium"] {
    background: linear-gradient(135deg, rgba(245,158,11,0.22), rgba(251,191,36,0.18));
    border-color: rgba(245,158,11,0.48); color: ${o?"#fcd34d":"#b45309"};
    box-shadow: 0 2px 10px rgba(245,158,11,0.2);
  }
  #${M} .ap-eff-btn.is-active[data-lv="high"] {
    background: linear-gradient(135deg, rgba(249,115,22,0.22), rgba(244,63,94,0.18));
    border-color: rgba(249,115,22,0.48); color: ${o?"#fdba74":"#c2410c"};
    box-shadow: 0 2px 10px rgba(249,115,22,0.22);
  }
  #${M} .ap-eff-btn.is-active[data-lv="xhigh"] {
    background: linear-gradient(135deg, rgba(168,85,247,0.26), rgba(236,72,153,0.2));
    border-color: rgba(192,132,252,0.58); color: ${o?"#e9d5ff":"#7e22ce"};
    box-shadow: 0 2px 12px rgba(168,85,247,0.28);
  }
  #${M} .ap-pop-btn {
    border: 1px solid ${l}; background: ${r}; color: ${p};
    border-radius: 9px; padding: 3px 9px; font-size: 11px; font-weight: 500; cursor: pointer;
    transition: all 140ms ease;
  }
  #${M} .ap-pop-btn:hover { border-color: rgba(56, 189, 248, 0.55); transform: translateY(-1px); }
  #${M} .ap-bar-track { height: 5px; border-radius: 99px; background: rgba(148,163,184,0.2); overflow: hidden; margin-top: 3px; }
  #${M} .ap-bar-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #10b981, #38bdf8); }

  /* \u957F\u6309\u5F39\u51FA\u7684 118 \u683C Model Lab \u5149\u5B66\u9ED1\u66DC\u5B9E\u9A8C\u5BA4\u6D6E\u5C42 */
  #${n} {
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
  #${n} .mlab-panel::before {
    content: "";
    position: absolute;
    left: 28px;
    right: 28px;
    top: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent 5%, rgba(147, 197, 253, 0.45) 50%, transparent 95%);
    pointer-events: none;
  }
  #${n} .mlab-shell { position: relative; }
  #${n} .mlab-trigger-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    background: #18191f; border: 1px solid rgba(255,255,255,0.1); border-radius: 14px;
    padding: 7px 11px; margin-bottom: 7px; color: #eceef2; box-shadow: 0 10px 26px rgba(0,0,0,0.45);
  }
  #${n} .mlab-trigger-left { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #989fae; }
  #${n} .mlab-trigger-right { display: flex; align-items: center; gap: 7px; }
  #${n} .mlab-stability-pill { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.1); color: #989fae; }
  #${n} .mlab-stability-pill.is-volatile { background: rgba(244,200,106,0.15); border-color: rgba(244,200,106,0.42); color: #f4c86a; }
  #${n} .mlab-stability-pill.is-critical { background: rgba(251,113,133,0.2); border-color: rgba(251,113,133,0.55); color: #fda4af; }
  #${n} .mlab-active-pill { display: inline-flex; align-items: center; gap: 5px; background: #25272e; border: 1px solid rgba(255,255,255,0.12); color: #f3f4f6; border-radius: 9px; padding: 3px 9px; font-size: 11.5px; cursor: pointer; }
  #${n} .mlab-pill-sym { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; background: rgba(60,198,158,0.2); border: 1px solid #3cc69e; color: #7be8c7; font-size: 10px; font-weight: 700; }
  #${n} .mlab-panel { position: relative; background: #141519; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 13px 15px 15px; box-shadow: 0 26px 68px rgba(0,0,0,0.72); overflow: hidden; }
  #${n} .mlab-panel[data-stability="critical"] { border-color: rgba(251,113,133,0.5); box-shadow: 0 0 28px rgba(251,113,133,0.2), 0 26px 68px rgba(0,0,0,0.72); }
  #${n} .mlab-panel.is-overload-shake { animation: apShake 85ms linear infinite; }
  @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-3px,2px)} 50%{transform:translate(3px,-2px)} 75%{transform:translate(-2px,-1px)} 100%{transform:translate(2px,2px)} }
  #${n} .mlab-panel-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
  #${n} .mlab-head-title { font-size: 13.5px; font-weight: 600; }
  #${n} .mlab-head-hint { font-size: 10.5px; color: #666c7a; margin-left: auto; }
  #${n} .mlab-table-wrap { overflow-x: auto; }
  #${n} .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(22px, 1fr)); gap: 3px; }
  #${n} .mlab-f-grid { margin-top: 8px; }
  #${n} .mlab-recess { grid-column: 3 / 13; grid-row: 1 / 4; display: flex; flex-direction: column; justify-content: center; padding: 2px 8px 2px 10px; pointer-events: none; }
  #${n} .mlab-recess-brand { font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
  #${n} .mlab-recess-sub { font-size: 10.5px; color: #989fae; margin-top: 2px; }
  #${n} .mlab-bio-card { display: flex; align-items: center; gap: 9px; padding: 5px 9px; border-radius: 11px; background: #1c1e25; border: 1px solid rgba(255,255,255,0.16); }
  #${n} .mlab-bio-badge { width: 38px; height: 38px; border-radius: 9px; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.2); background: #252832; }
  #${n} .mlab-bio-badge.tone-mint { background: rgba(60,198,158,0.2); border-color: #3cc69e; }
  #${n} .mlab-bio-badge.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; }
  #${n} .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
  #${n} .mlab-bio-badge.tone-amber { background: rgba(244,200,106,0.2); border-color: #f4c86a; }
  #${n} .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; }
  #${n} .mlab-bio-z { font-size: 8px; opacity: 0.72; line-height: 1; }
  #${n} .mlab-bio-sym { font-size: 14px; font-weight: 700; line-height: 1.1; }
  #${n} .mlab-bio-body { min-width: 0; flex: 1; }
  #${n} .mlab-bio-head { display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; }
  #${n} .mlab-bio-en { font-size: 10px; color: #989fae; }
  #${n} .mlab-bio-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 99px; background: rgba(148,163,184,0.16); color: #cbd5e1; }
  #${n} .mlab-bio-mass { font-size: 9.5px; color: #666c7a; margin-left: auto; }
  #${n} .mlab-bio-intro { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; line-height: 1.3; }
  #${n} .mlab-bio-quota { font-size: 10px; color: #4ee2b5; margin-top: 2px; }
  #${n} .mlab-range-marker { display: grid; place-items: center; font-size: 8px; color: #5e626c; }
  #${n} .mlab-cell { appearance: none; aspect-ratio: 1; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); background: #1e2026; color: #e1e3e8; font-size: 10px; font-weight: 500; padding: 0; display: grid; place-items: center; cursor: pointer; transition: transform 130ms ease, background 130ms ease, border-color 130ms ease, box-shadow 140ms ease; }
  #${n} .mlab-cell:hover { transform: translateY(-2px) scale(1.1); background: #2a2d37; border-color: rgba(255,255,255,0.22); z-index: 2; }
  #${n} .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.92); }
  #${n} .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(125,211,252,0.58); box-shadow: 0 0 10px rgba(56,189,248,0.34); }
  #${n} .mlab-cell.is-featured.tone-mint { background: rgba(60,198,158,0.18); border-color: #3cc69e; color: #ecfff9; box-shadow: 0 0 10px rgba(60,198,158,0.24); }
  #${n} .mlab-cell.is-featured.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; color: #f7f0ff; box-shadow: 0 0 10px rgba(164,111,242,0.28); }
  #${n} .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: #fff5f0; box-shadow: 0 0 10px rgba(227,110,69,0.26); }
  #${n} .mlab-console { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
  #${n} .mlab-flask-slot { position: relative; width: 70px; height: 80px; flex-shrink: 0; }
  #${n} .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
  #${n} .flask-svg { width: 100%; height: 100%; overflow: visible; }
  #${n} .flask-outline { stroke: #7a7e87; }
  #${n} .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 14px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 220ms ease; pointer-events: none; }
  #${n} .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
  #${n} .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
  #${n} .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }
  #${n} .mlab-controls { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
  #${n} .mlab-slots-row { display: flex; gap: 6px; }
  #${n} .mlab-slot { width: 32px; height: 32px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.18); background: rgba(255,255,255,0.02); display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }
  #${n} .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
  #${n} .mlab-slot.tone-neutral { background: #262830; border-color: #4a4e5a; }
  #${n} .mlab-slot.tone-mint { background: rgba(60,198,158,0.22); border-color: #3cc69e; }
  #${n} .mlab-slot.tone-violet { background: rgba(164,111,242,0.24); border-color: #a46ff2; }
  #${n} .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
  #${n} .mlab-slot.tone-amber { background: rgba(244,200,106,0.22); border-color: #f4c86a; }
  #${n} .mlab-slot.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; color: #f6fbab; }
  #${n} .mlab-heat-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  #${n} .mlab-heat-label { font-size: 11px; color: #989fae; font-weight: 600; }
  #${n} .mlab-heat-seg { display: inline-flex; background: #1c1e25; border: 1px solid rgba(255,255,255,0.09); border-radius: 9px; padding: 2px; gap: 2px; }
  #${n} .mlab-heat-btn { border: 1px solid transparent; background: transparent; color: #989fae; border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 160ms ease; }
  #${n} .mlab-heat-btn.is-active[data-heat="low"] { background: #21324b; border-color: rgba(138,180,248,0.38); color: #94bff9; }
  #${n} .mlab-heat-btn.is-active[data-heat="medium"] { background: #3f331e; border-color: rgba(244,200,106,0.42); color: #f4c86a; }
  #${n} .mlab-heat-btn.is-active[data-heat="high"] { background: #4a291f; border-color: rgba(242,155,126,0.42); color: #f29b7e; }
  #${n} .mlab-heat-btn.is-active[data-heat="xhigh"] { background: #3b1d52; border-color: rgba(192,132,252,0.55); color: #e9d5ff; }
  #${n} .mlab-chaos-btn { border: 1px solid rgba(251,113,133,0.38); background: rgba(251,113,133,0.14); color: #fda4af; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 600; cursor: pointer; }
  #${n} .mlab-clear-btn { border: none; background: transparent; color: #666c7a; font-size: 11px; cursor: pointer; padding: 3px 5px; }
  #${n} .mlab-action-col { margin-left: auto; }
  #${n} .mlab-brew-btn { border: none; border-radius: 999px; padding: 8px 18px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 200ms ease; }
  #${n} .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #93bef6, #a4c8f9); color: #0d1829; }
  #${n} .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #ebc372, #f5d38c); color: #241a08; }
  #${n} .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #e6a896, #f0b6a5); color: #26110b; }
  #${n} .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #c084fc, #f472b6); color: #1c0826; }
  #${n} .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #fb7185, #f97316) !important; color: #fff !important; }
  #${n} .mlab-birth-toast { position: absolute; top: 10px; right: 12px; display: flex; align-items: center; gap: 10px; background: #18191e; border: 1px solid #353740; border-radius: 13px; padding: 9px 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.65); color: #f8fafc; opacity: 0; transform: translateY(-6px); transition: all 220ms ease; z-index: 20; }
  #${n} .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
  #${n} .mlab-toast-badge { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; border: 1.5px solid transparent; }
  #${n} .mlab-toast-badge.tone-coral { background: #462218; border-color: #e36e45; }
  #${n} .mlab-toast-badge.tone-violet { background: #35234e; border-color: #a478f0; }
  #${n} .mlab-toast-badge.tone-mint { background: #143831; border-color: #3cc69e; }
  #${n} .mlab-toast-badge.tone-amber { background: #3f331e; border-color: #f4c86a; }
  #${n} .mlab-toast-name { font-size: 12.5px; font-weight: 600; }
  #${n} .mlab-toast-sub { font-size: 10.5px; color: #9ca3af; }
  .mlab-fly-drop { position: fixed; width: 26px; height: 26px; border-radius: 6px; background: var(--drop-color, #3cc69e); color: #0b0d12; font-size: 10.5px; font-weight: 700; display: grid; place-items: center; box-shadow: 0 0 16px var(--drop-color, #3cc69e); pointer-events: none; z-index: 10050; }
  .mlab-boom-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 10060; }

  /* \u53F3\u952E /btw \u4E0E\u5FEB\u6377\u659C\u6760\u81EA\u9002\u5E94\u73BB\u7483\u83DC\u5355 */
  #${j} {
    position: fixed;
    z-index: 10050;
    min-width: 184px;
    padding: 5px;
    border-radius: 13px;
    background: ${a};
    border: 1px solid ${l};
    box-shadow: 0 18px 44px rgba(0, 0, 0, ${o?"0.6":"0.16"});
    backdrop-filter: blur(18px);
    color: ${p};
    font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
  }
  #${j} button {
    width: 100%; text-align: left; border: none; background: transparent; color: ${p};
    padding: 7px 10px; border-radius: 8px; cursor: pointer; display: flex; justify-content: space-between; font-size: 12px;
  }
  #${j} button:hover { background: rgba(60, 198, 158, 0.16); color: ${o?"#7be8c7":"#0f766e"}; }
  #${j} hr { border: none; border-top: 1px solid ${l}; margin: 4px 0; }
  `}function fe(){let d=window.__AGY_PRISM_L2_CONFIG__;if(!d)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}let e=[],o=(g,c,x,T)=>{g.addEventListener(c,x,T),e.push(()=>g.removeEventListener(c,x,T))},t=null,a=null,r=null,l=null,b=null,p=null,m=document.createElement("style");m.id=be,m.textContent=ge(d.themeMode,d.flags.theme),document.head.appendChild(m),e.push(()=>m.remove());let i=(g=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{window.__agyPrismLayer2Bridge(JSON.stringify({docGen:d.docGen,type:"pull_metrics",forceRefresh:g}))}catch{}},f=()=>{r?.destroy(),r=null,a&&(a.remove(),a=null)},v=()=>{b?.destroy(),b=null,l&&(l.remove(),l=null)},h=()=>{p&&(p.remove(),p=null)};e.push(f,v,h);let A=(g,c)=>{if(a){f();return}v(),h();let x=document.createElement("div");x.id=M,document.body.appendChild(x),a=x,(()=>{let k=t?.session,B=t?.groups??[],G=ue(c);x.innerHTML=`
        <div class="ap-pop-head">
          <div class="ap-pop-title"><span>\u2726</span><span>Prism \u5149\u5B66\u9065\u6D4B \xB7 5h / 7d \u989D\u5EA6</span></div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="ap-pop-btn" data-act="refresh">\u5237\u65B0</button>
            <button type="button" class="ap-pop-btn" data-act="open-lab">\u5143\u7D20\u53F0 \u2726</button>
          </div>
        </div>
        <div class="ap-pop-hero">
          <canvas class="ap-pop-vial"></canvas>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${te(k?.title||"\u5F53\u524D\u5BF9\u8BDD")}</div>
            <div class="ap-pop-lbl" style="margin-top:2px;">
              ${k?`${Y(k.contextUsedTokens)} / ${k.contextMaxTokens>0?Y(k.contextMaxTokens):"\u2014"} \xB7 \u538B\u7F29 ${k.compactionCount} \u6B21 \xB7 \u7F13\u5B58 ${k.cacheHitRate}%`:"\u7B49\u5F85\u8BFB\u53D6\u672C\u673A\u53EA\u8BFB\u6570\u636E\u5E93..."}
            </div>
            <div class="ap-pop-lbl" style="margin-top:2px;">
              \u901F\u5EA6\uFF1A${k?.streamingTps?`${k.streamingTps} tok/s`:"\u2014"} \xB7 TTFT\uFF1A${k?.avgTtftMs?`${k.avgTtftMs}ms`:"\u2014"}
            </div>
            ${(k?.categories??[]).slice(0,3).map(C=>`
              <div style="margin-top:4px;">
                <div style="display:flex;justify-content:space-between;font-size:10.5px;"><span>${te(C.label)}</span><span>${Y(C.tokens)} (${C.percent}%)</span></div>
                <div class="ap-bar-track"><div class="ap-bar-fill" style="width:${Math.min(100,C.percent)}%"></div></div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="ap-pop-grid">
          ${B.flatMap(C=>C.buckets.map(F=>{let N=2*Math.PI*12,W=N*(1-F.remainingFraction);return`
            <div class="ap-pop-tile">
              <svg class="ap-pop-ring-sm" viewBox="0 0 32 32">
                <circle cx="16" cy="16" r="12" stroke="rgba(148,163,184,0.22)" />
                <circle cx="16" cy="16" r="12" stroke="${F.remainingPercent<=15?"#f43f5e":F.remainingPercent<=35?"#f59e0b":"#0ea5e9"}" stroke-linecap="round" stroke-dasharray="${N.toFixed(1)}" stroke-dashoffset="${W.toFixed(1)}" />
              </svg>
              <div style="min-width:0;flex:1;">
                <div class="ap-pop-lbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${te(C.displayName)} \xB7 ${F.window==="5h"?"5h":"7d"}</div>
                <div class="ap-pop-val">${F.remainingPercent}% <span class="ap-pop-lbl">${ie(F.resetAtMs)}</span></div>
              </div>
            </div>`})).slice(0,4).join("")||'<div class="ap-pop-lbl">\u6B63\u5728\u8BFB\u53D6\u672C\u673A\u53EA\u8BFB\u989D\u5EA6...</div>'}
        </div>

        <div class="ap-eff-row">
          <div class="ap-eff-top">
            <span class="ap-pop-lbl">\u63A8\u7406\u7B49\u7EA7\u5207\u5DE5\u6ED1\u8F68</span>
            <span class="ap-pop-lbl">\u652F\u6301 Low / Med / High / Extra High</span>
          </div>
          <div class="ap-eff-seg">
            ${_.map(C=>`<button type="button" class="ap-eff-btn ${G===C.id?"is-active":""}" data-lv="${C.id}" title="${C.desc}">${C.label}</button>`).join("")}
          </div>
        </div>
      `;let R=x.querySelector("canvas.ap-pop-vial");R&&(r?.destroy(),r=new V(R),r.setPercent(k?.contextUsagePercent??0,d.vialAnimation)),x.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>i(!0)),x.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{f(),u(c||g)});for(let C of x.querySelectorAll(".ap-eff-btn"))C.addEventListener("click",()=>{let F=C.dataset.lv||"medium",q=se(c,{targetEffort:F});for(let N of x.querySelectorAll(".ap-eff-btn"))N.classList.toggle("is-active",N===C);q.ok||(C.title="\u672A\u5728\u5F53\u524D\u6A21\u578B\u4E0B\u627E\u5230\u8BE5\u6863\u4F4D\uFF0C\u8BF7\u70B9\u6A21\u578B\u540D\u786E\u8BA4")})})();let S=g.getBoundingClientRect(),E=x.getBoundingClientRect(),L=Math.max(12,Math.min(window.innerWidth-E.width-12,S.left-40)),P=Math.max(12,S.top-E.height-12);x.style.left=`${L}px`,x.style.top=`${P}px`,i(!1)},u=g=>{if(l){v();return}f(),h();let c=document.createElement("div");c.id=n,document.body.appendChild(c),l=c,b=new Q(c,{onModelPicked:(L,P)=>{se(g,{targetModelHint:L,targetEffort:P})}}),b.setAnimated(d.vialAnimation),t?.models&&b.setModels(t.models);let x=g.getBoundingClientRect(),T=c.getBoundingClientRect(),S=Math.max(12,Math.min(window.innerWidth-T.width-12,x.left-24)),E=Math.max(12,x.top-T.height-12);c.style.left=`${S}px`,c.style.top=`${E}px`,i(!1)},y=g=>{let c=g;for(let x=0;x<5;x++){let T=c.parentElement;if(!T||T===document.body)break;let S=getComputedStyle(T);if((S.display==="flex"||S.display==="inline-flex")&&S.flexDirection!=="column"&&S.flexDirection!=="column-reverse")return{container:T,anchorNode:c};c=T}return g.parentElement?{container:g.parentElement,anchorNode:g}:null},$=g=>{let c=t?.session?.contextUsagePercent??0,x=t?.session?.contextUsedTokens??0,T=t?.session?.contextMaxTokens??0,S=t?.session?.streamingTps,E=t?.groups?.[0]?.primaryBucket,L=E?E.remainingPercent:null,P=E?.window==="weekly"?"7d":"5h",B=2*Math.PI*12,G=g.querySelector(".ap-ctx-ring-btn"),R=g.querySelector(".ap-ctx-ring-fg"),C=g.querySelector(".ap-ctx-ring-val");R&&(R.style.strokeDasharray=B.toFixed(1),R.style.strokeDashoffset=(B*(1-Math.min(1,c/100))).toFixed(1),R.style.stroke=c>=80?"#f43f5e":c>=58?"#f59e0b":"#10b981"),C&&(C.textContent=`${Math.round(c)}`),G&&(G.title=T>0?`\u4E0A\u4E0B\u6587\u6C34\u4F4D\uFF1A${c}%\uFF08${Y(x)} / ${Y(T)}\uFF09\xB7 \u70B9\u51FB\u5C55\u5F00\u8BE6\u5355`:`\u4E0A\u4E0B\u6587\u6C34\u4F4D\uFF1A${c}% \xB7 \u70B9\u51FB\u5C55\u5F00\u8BE6\u5355`);let F=g.querySelector(".ap-quota-ring-btn"),q=g.querySelector(".ap-quota-ring-fg"),N=g.querySelector(".ap-quota-ring-val"),W=g.querySelector(".ap-quota-ring-tag"),ae=L!==null?Math.max(0,Math.min(1,L/100)):0;if(q&&(q.style.strokeDasharray=B.toFixed(1),q.style.strokeDashoffset=(B*(1-ae)).toFixed(1),q.style.stroke=L===null?"#94a3b8":L<=15?"#f43f5e":L<=35?"#f59e0b":"#0ea5e9"),N&&(N.textContent=L!==null?`${Math.round(L)}`:"--"),W&&(W.textContent=P),F){let le=E?ie(E.resetAtMs):"\u672A\u77E5";F.title=L!==null?`\u5F53\u524D\u4F59\u989D (${P})\uFF1A\u5269\u4F59 ${L}%\uFF08\u91CD\u7F6E\uFF1A${le}\uFF09\xB7 \u70B9\u51FB\u5C55\u5F00\u8BE6\u5355`:"\u6B63\u5728\u8BFB\u53D6\u5F53\u524D\u6A21\u578B\u4F59\u989D..."}let U=g.querySelector(".ap-speed-chip");U&&(S?(U.hidden=!1,U.textContent=`${S} t/s`):U.hidden=!0)},s=()=>{let g=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');for(let c of g){if(c.closest('[data-testid="subagent-tab-conversation"]'))continue;if(d.flags.effortSlider&&!c.hasAttribute(Z)){c.setAttribute(Z,"1");let L=null,P=!1,k=()=>{L!==null&&(window.clearTimeout(L),L=null),c.removeAttribute("data-agy-prism-pressing")};c.addEventListener("pointerdown",B=>{B.button===0&&(P=!1,c.setAttribute("data-agy-prism-pressing","1"),L=window.setTimeout(()=>{L=null,P=!0,c.removeAttribute("data-agy-prism-pressing"),u(c)},340))}),c.addEventListener("pointerup",k),c.addEventListener("pointerleave",k),c.addEventListener("pointercancel",k),c.addEventListener("click",B=>{P&&(P=!1,B.preventDefault(),B.stopPropagation())},!0)}if(!d.flags.vial)continue;let x=y(c);if(!x)continue;let{container:T,anchorNode:S}=x,E=T.querySelector(`:scope > [${O}]`);if(!E){c.closest('[data-testid="agent-input-box"], .surface-composer-card')?.querySelectorAll(`[${O}]`).forEach(R=>R.remove()),E=document.createElement("span"),E.setAttribute(O,"1"),E.innerHTML=`
          <button type="button" class="ap-ring-btn ap-ctx-ring-btn" aria-label="\u4E0A\u4E0B\u6587\u6C34\u4F4D">
            <svg class="ap-ring-svg" viewBox="0 0 30 30"><circle class="tr" cx="15" cy="15" r="12"/><circle class="fg ap-ctx-ring-fg" cx="15" cy="15" r="12"/></svg>
            <span class="ap-ring-num"><span class="ap-ring-val ap-ctx-ring-val">--</span><span class="ap-ring-tag">CTX</span></span>
          </button>
          <button type="button" class="ap-ring-btn ap-quota-ring-btn" aria-label="\u6A21\u578B\u4F59\u989D">
            <svg class="ap-ring-svg" viewBox="0 0 30 30"><circle class="tr" cx="15" cy="15" r="12"/><circle class="fg ap-quota-ring-fg" cx="15" cy="15" r="12"/></svg>
            <span class="ap-ring-num"><span class="ap-ring-val ap-quota-ring-val">--</span><span class="ap-ring-tag ap-quota-ring-tag">5h</span></span>
          </button>
          <span class="ap-speed-chip" hidden></span>
          <button type="button" class="ap-lab-dot-btn" title="\u6253\u5F00 Model Lab \u5143\u7D20\u5468\u671F\u8868\uFF08\u4EA6\u652F\u6301\u957F\u6309\u6A21\u578B\u540D\u79F0\u6253\u5F00\uFF09">\u2726</button>
        `,S.insertAdjacentElement("afterend",E);let P=R=>C=>{C.stopPropagation(),A(R,c)},k=E.querySelector(".ap-ctx-ring-btn"),B=E.querySelector(".ap-quota-ring-btn"),G=E.querySelector(".ap-lab-dot-btn");k.addEventListener("click",P(k)),B.addEventListener("click",P(B)),G.addEventListener("click",R=>{R.stopPropagation(),u(c)})}$(E)}};if(o(document,"mousedown",g=>{let c=g.target;a&&c&&!a.contains(c)&&!c.closest?.(`[${O}]`)&&f(),l&&c&&!l.contains(c)&&!c.closest?.(".ap-lab-dot-btn")&&v(),p&&c&&!p.contains(c)&&h()}),o(document,"keydown",g=>{g.key==="Escape"&&(f(),v(),h())}),d.flags.contextMenuBtw){let g=c=>{let x=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(x){x.focus();try{document.execCommand("insertText",!1,`${c} `)}catch{x.textContent=`${c} `,x.dispatchEvent(new Event("input",{bubbles:!0}))}}};o(document,"contextmenu",c=>{let x=c,T=window.getSelection?String(window.getSelection()||"").trim():"";if(!T)return;x.preventDefault(),h();let S=document.createElement("div");S.id=j,S.style.left=`${Math.min(window.innerWidth-200,x.clientX)}px`,S.style.top=`${Math.min(window.innerHeight-210,x.clientY)}px`,S.innerHTML=['<button data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>','<button data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>',"<hr/>",'<button data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>','<button data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>','<button data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>','<button data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>'].join(""),document.body.appendChild(S),p=S,S.addEventListener("click",E=>{let L=E.target?.closest("button[data-act]");if(!L)return;let P=L.dataset.act||"";if(P==="copy")navigator.clipboard?.writeText(T).catch(()=>{});else if(P==="btw"){let k=document.querySelector('[data-testid="selection-btw-button"]');k?k.click():g(`/btw \u5173\u4E8E\u300C${T.slice(0,120)}\u300D\uFF1A`)}else P.startsWith("/")&&g(P);h()})})}window.__agyPrismLayer2PushTelemetry=g=>{t=g;for(let c of document.querySelectorAll(`[${O}]`))$(c);b&&g.models&&b.setModels(g.models)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let w=!1,H=new MutationObserver(()=>{w||(w=!0,window.setTimeout(()=>{w=!1,s()},180))});H.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>H.disconnect());let I=window.setInterval(()=>i(!1),6e4);e.push(()=>window.clearInterval(I)),s(),window.setTimeout(()=>i(!1),500),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}for(let g of document.querySelectorAll(`[${O}]`))g.remove();for(let g of document.querySelectorAll(`[${Z}]`))g.removeAttribute(Z);delete window.__agyPrismLayer2Cleanup}}fe();})();
