/* KING JOTTA I.A — ícones personalizados, coroa 3D e efeitos 2D */
const IC={
  chart:'<path d="M3 17l5-6 4 3 8-9" /><path d="M15 5h5v5"/><circle cx="8" cy="11" r="1.4" class="f"/><circle cx="12" cy="14" r="1.4" class="f"/>',
  wallet:'<path d="M4 7.5A2.5 2.5 0 016.5 5H18v3"/><rect x="3.5" y="8" width="17" height="11.5" rx="3"/><path d="M16 13.5h4.5v3H16a1.5 1.5 0 010-3z" class="f"/>',
  lock:'<rect x="5" y="10.5" width="14" height="9.5" rx="3"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/><circle cx="12" cy="15" r="1.5" class="f"/>',
  mail:'<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M4 8l8 5.5L20 8"/>',
  horn:'<path d="M4 10v4h3l8 4V6L7 10H4z"/><path d="M18.5 9.5a4 4 0 010 5"/><path d="M7 14l1.2 5h2.3L9.6 15.6" />',
  stop:'<path d="M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3z"/><path d="M12 8v5"/><circle cx="12" cy="16" r=".9" class="f"/>',
  ok:'<circle cx="12" cy="12" r="9"/><path d="M7.8 12.4l3 3 5.6-6.2"/>',
  hand:'<path d="M8 12V6.5a1.5 1.5 0 013 0V11"/><path d="M11 11V5a1.5 1.5 0 013 0v6"/><path d="M14 11V6.5a1.5 1.5 0 013 0V13"/><path d="M8 12.2L6.7 10.8a1.5 1.5 0 00-2.3 1.9l3 4.9A5 5 0 0011.7 20H13a4 4 0 004-4v-3"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  bolt:'<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" class="f"/>',
  gem:'<path d="M6.5 4h11l3.5 5-9 11L3 9z"/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5"/>',
  user:'<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0115 0"/>'
};
function ic(name,size){size=size||22;return `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[name]||''}</svg>`}
function icoEl(name,size,cls){const s=document.createElement('span');s.className='ic '+(cls||'');s.innerHTML=ic(name,size);return s}
(function(){const s=document.createElement('style');s.textContent=`.ico .f{fill:currentColor;fill-opacity:.28}.ic{display:inline-grid;place-items:center}`;document.head.appendChild(s)})();

/* ---------- Coroa 3D ---------- */
function crownImg(opts){
  opts=opts||{};
  const stars=Array.from({length:opts.stars||14},(_,i)=>{
    const a=Math.random()*6.283,r=.52+Math.random()*.2;
    return `<i class="st" style="left:${50+Math.cos(a)*r*100}%;top:${46+Math.sin(a)*r*72}%;--d:${(Math.random()*3).toFixed(2)}s;--s:${(.5+Math.random()*.9).toFixed(2)}"></i>`}).join('');
  return `<div class="c3d${opts.big?' big':''}"><div class="c3d-in">
    <div class="c3d-glow"></div>
    <div class="c3d-ring r1"></div><div class="c3d-ring r2"></div>
    <div class="c3d-orbit o1"><b></b></div><div class="c3d-orbit o2"><b></b></div><div class="c3d-orbit o3"><b></b></div>
    <div class="c3d-crown"><img src="/crown.png" alt="KING JOTTA I.A" draggable="false"><span class="shine"></span></div>
    <div class="c3d-floor"></div>${stars}
  </div></div>`;
}
function crownSvg(){return '<img class="cmini" src="/crown-sm.png" alt="" draggable="false">'}
/* inclina com o rato / dedo */
function tilt3d(root){
  const el=(root||document).querySelectorAll('.c3d');
  el.forEach(c=>{
    const inn=c.querySelector('.c3d-in');let raf=0,tx=0,ty=0;
    const set=()=>{raf=0;inn.style.setProperty('--rx',tx+'deg');inn.style.setProperty('--ry',ty+'deg')};
    const mv=e=>{const p=e.touches?e.touches[0]:e,r=c.getBoundingClientRect();
      ty=((p.clientX-(r.left+r.width/2))/Math.max(r.width,260))*38;tx=-((p.clientY-(r.top+r.height/2))/Math.max(r.height,200))*22;
      ty=Math.max(-32,Math.min(32,ty));tx=Math.max(-20,Math.min(20,tx));if(!raf)raf=requestAnimationFrame(set)};
    window.addEventListener('pointermove',mv,{passive:true});
    c.addEventListener('pointerdown',()=>{c.classList.remove('spin');void c.offsetWidth;c.classList.add('spin')});
  });
}

/* ---------- animação de entrada: aparece sempre que a página abre ou faz refresh ---------- */
(function(){
  const el=document.getElementById('intro');if(!el)return;
  document.body.classList.add('introon');
  const b=document.getElementById('introBrand');
  'KING JOTTA I.A'.split('').forEach((ch,i)=>{const s=document.createElement('span');s.style.setProperty('--i',i);s.textContent=ch===' '?'\u00a0':ch;if(ch===' ')s.className='sp';if(i>=11)s.className='a';b.appendChild(s)});
  document.getElementById('introCrown').innerHTML=crownImg({big:true,stars:12});
  const t0=performance.now(),MIN=matchMedia('(prefers-reduced-motion:reduce)').matches?500:2300;
  let done=false;
  const close=()=>{if(done)return;done=true;el.classList.add('out');document.body.classList.remove('introon');setTimeout(()=>el.remove(),800)};
  const go=()=>setTimeout(close,Math.max(0,MIN-(performance.now()-t0)));
  if(document.readyState==='complete')go();else addEventListener('load',go);
  setTimeout(close,6000); // segurança
  el.addEventListener('click',close);
})();
