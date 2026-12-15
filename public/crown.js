let CU=0;
function crownSvg(intro){
  const u='k'+(++CU),yb=x=>70+5*(1-Math.pow((x-60)/46,2)),by=x=>79+5*(1-Math.pow((x-60)/46,2));
  const sp=[[22,34,-2],[41,24,0],[60,14,0],[79,24,0],[98,34,2]];
  let spikes='',clip='',pearls='';
  sp.forEach(([cx,yt,dx],i)=>{
    const b=yb(cx)+4,ax=cx+dx,mid=(b+yt)/2+6;
    const d=`M${cx-13.5} ${b} Q${cx-5.5} ${mid} ${ax} ${yt+3} Q${cx+5.5} ${mid} ${cx+13.5} ${b} Z`;
    const hl=`M${cx-11} ${b-2} Q${cx-5 } ${mid} ${ax-.9} ${yt+5.5}`;
    clip+=`<path d="${d}"/>`;
    spikes+=`<g class="spk" style="--i:${i}"><path d="${d}" fill="url(#m${u})" stroke="#4b5566" stroke-width=".7" stroke-linejoin="round"/><path d="${hl}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.2" stroke-linecap="round"/></g>`;
    const r=i===2?5.2:4.3;
    pearls+=`<g class="pl" style="--i:${i}"><circle cx="${ax}" cy="${yt}" r="${r}" fill="url(#p${u})"/><circle cx="${ax-r*.35}" cy="${yt-r*.35}" r="${r*.28}" fill="#fff" fill-opacity=".9"/></g>`;
  });
  const bandD='M14 70Q60 80 106 70L106 88Q60 98 14 88Z';clip+=`<path d="${bandD}"/>`;
  const gem=(x,rx,ry,i)=>{const y=by(x);return `<g class="gm" style="--i:${i}"><ellipse cx="${x}" cy="${y}" rx="${rx+1.7}" ry="${ry+1.7}" fill="#e9eff7" stroke="#566174" stroke-width=".6"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#e${u})"/><path d="M${x-rx*.6} ${y}L${x} ${y-ry*.65}L${x+rx*.6} ${y}L${x} ${y+ry*.65}Z" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width=".6"/><ellipse cx="${x-rx*.35}" cy="${y-ry*.4}" rx="${rx*.32}" ry="${ry*.2}" fill="#fff" fill-opacity=".75"/></g>`};
  const bp=x=>`<g class="gm" style="--i:5"><circle cx="${x}" cy="${by(x)}" r="2.3" fill="url(#p${u})"/></g>`;
  const gems=gem(60,6,7.6,0)+gem(36,4.2,5.2,1)+gem(84,4.2,5.2,2)+[24,48,72,96].map(bp).join('');
  const halo=(x,c)=>`<circle class="ha ${c}" cx="${x}" cy="${by(x)}" r="6.5" fill="#00E676"/>`;
  const sk=[[2,24,0],[118,22,.9],[32,2,1.7],[90,0,.4],[60,-6,1.3],[112,64,2.1],[8,66,.2]].map(([x,y,d])=>`<g transform="translate(${x} ${y})"><path class="sk" style="--d:${d}s" d="M0-7 1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8z"/></g>`).join('');
  return `<svg class="crw${intro?' in':''}"${intro?' style="--t:1.9s"':''} viewBox="0 0 120 100" aria-hidden="true"><defs>
<linearGradient id="m${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d889a"/><stop offset=".3" stop-color="#f4f7fb"/><stop offset=".55" stop-color="#c3ccd9"/><stop offset="1" stop-color="#667184"/></linearGradient>
<linearGradient id="b${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5d687a"/><stop offset=".1" stop-color="#cfd8e5"/><stop offset=".28" stop-color="#fbfdff"/><stop offset=".5" stop-color="#b3bdcc"/><stop offset=".74" stop-color="#e9eff7"/><stop offset=".92" stop-color="#7b879a"/><stop offset="1" stop-color="#505b6d"/></linearGradient>
<radialGradient id="p${u}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#cdd6e3"/><stop offset="1" stop-color="#6a7587"/></radialGradient>
<radialGradient id="e${u}" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#8affc8"/><stop offset=".5" stop-color="#00E676"/><stop offset="1" stop-color="#00662f"/></radialGradient>
<radialGradient id="v${u}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#e03a66"/><stop offset=".55" stop-color="#8a1030"/><stop offset="1" stop-color="#3a0716"/></radialGradient>
<radialGradient id="d${u}"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="s${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="c${u}">${clip}</clipPath></defs>
<g class="fg2"><ellipse cx="60" cy="97" rx="42" ry="3.6" fill="url(#d${u})"/>
<path class="vel" d="M24 74C22 36 98 36 96 74Z" fill="url(#v${u})"/>
${spikes}
<g class="band"><path d="${bandD}" fill="url(#b${u})" stroke="#4b5566" stroke-width=".8" stroke-linejoin="round"/><path d="M14 71.5Q60 81.5 106 71.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".9"/><path d="M14 74Q60 84 106 74" fill="none" stroke="#000" stroke-opacity=".16" stroke-width=".7"/><path d="M14 85Q60 95 106 85" fill="none" stroke="#000" stroke-opacity=".16" stroke-width=".7"/><path d="M14 86.8Q60 96.8 106 86.8" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".7"/></g>
${gems}${pearls}
<g clip-path="url(#c${u})"><rect class="sw" x="-30" y="0" width="22" height="100" fill="url(#s${u})"/></g>
${halo(60,'h1')}${halo(36,'h2')}${halo(84,'h3')}${sk}</g></svg>`}
