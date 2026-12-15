/* Fundo animado: orbes de luz, linha de preço a fluir, velas ao longe e partículas. Leve e pausa quando o separador está escondido. */
(function(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const cv=document.createElement('canvas');cv.id='fxbg';document.body.prepend(cv);
  const orbs=document.createElement('div');orbs.id='fxorbs';orbs.innerHTML='<i></i><i></i><i></i>';document.body.prepend(orbs);
  const g=cv.getContext('2d');let W=0,H=0,D=1,t=0,mx=.5,my=.5,run=true;
  const rs=()=>{D=Math.min(devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;cv.width=W*D;cv.height=H*D;cv.style.width=W+'px';cv.style.height=H+'px';g.setTransform(D,0,0,D,0,0)};
  rs();addEventListener('resize',rs);
  addEventListener('pointermove',e=>{mx=e.clientX/W;my=e.clientY/H},{passive:true});
  document.addEventListener('visibilitychange',()=>{run=!document.hidden;if(run)loop()});
  const P=Array.from({length:(innerWidth<700?32:60)},()=>({x:Math.random(),y:Math.random(),z:.3+Math.random()*.9,v:.00004+Math.random()*.00012,p:Math.random()*6.28}));
  const K=Array.from({length:26},(_,i)=>({o:i,h:20+Math.random()*90,y:Math.random(),up:Math.random()>.45}));
  const n=(x)=>Math.sin(x)*.5+Math.sin(x*2.17+1.3)*.3+Math.sin(x*.53+4)*.4;
  function frame(){
    t+=.008;g.clearRect(0,0,W,H);
    // velas ao longe a deslizar
    const cw=W/20,sp=(t*14)%cw;
    g.globalAlpha=.55;
    K.forEach((k,i)=>{const x=((i*cw*.8)-sp+W*2)%(W+cw)-cw*.5;const base=H*(.62+.1*n(i*.7+t*.3));const h=k.h*(.7+.3*Math.sin(t*1.5+i));
      g.fillStyle=k.up?'rgba(0,230,118,.09)':'rgba(255,59,105,.08)';g.fillRect(x,base-h/2,cw*.45,h);g.fillRect(x+cw*.2,base-h*.9,2,h*1.8)});
    // linha de preço a fluir (com brilho)
    const line=(a,al,w,off)=>{g.beginPath();for(let x=-10;x<=W+10;x+=8){const y=H*(.5+off)+(n(x*.004+t*.9+off*9)*H*.13)+(my-.5)*30;x<0?g.moveTo(x,y):g.lineTo(x,y)}
      g.strokeStyle=`rgba(${a},${al})`;g.lineWidth=w;g.shadowColor=`rgba(${a},.9)`;g.shadowBlur=14;g.stroke();g.shadowBlur=0};
    line('0,230,118',.28,2.2,0);line('127,233,255',.16,1.5,.09);line('0,230,118',.09,1,-.12);
    // partículas
    P.forEach(p=>{p.y-=p.v*(1+my*.6);p.x+=Math.sin(t+p.p)*.00007;if(p.y<-.02){p.y=1.02;p.x=Math.random()}
      const x=(p.x+(mx-.5)*.02*p.z)*W,y=p.y*H,a=(.25+.35*Math.sin(t*2+p.p))*p.z;
      g.globalAlpha=Math.max(0,a);g.fillStyle=p.z>.8?'#bff4ff':'#00E676';g.beginPath();g.arc(x,y,p.z*1.6,0,6.283);g.fill()});
    g.globalAlpha=1;
  }
  function loop(){if(!run)return;frame();requestAnimationFrame(loop)}
  loop();
})();
