/* Chat da comunidade + painel de admin */
const XI={chat:'<path d="M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1H10l-5 4v-4H4a1 1 0 01-1-1V6a1 1 0 011-1z"/><path d="M8 10h8M8 13h5"/>',
 admin:'<path d="M12 3l8 3v6c0 4.6-3.2 8-8 9-4.8-1-8-4.4-8-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>'};
let chatT=0,chatLast=0,chatInit=false,chatMsgs=[];
function hm(t){const d=new Date(t);return d.toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'})}
function mkSection(id){let s=document.getElementById('s-'+id);if(!s){s=document.createElement('section');s.className='scr';s.id='s-'+id;document.getElementById('s-perfil').after(s)}return s}

/* ---------- chat ---------- */
function buildChat(){
  const s=mkSection('chat');s.replaceChildren();
  const h=el('div');h.append(el('div','h1','Comunidade'),el('div','sub','Fala com os outros membros. Sê respeitador e não partilhes dados pessoais.'));
  const card=el('div','cd chatcd');const list=el('div','chatlist');list.id='chatList';
  const bar=el('form','chatbar');const inp=el('input');inp.id='chatIn';inp.maxLength=500;inp.placeholder='Escreve uma mensagem…';inp.autocomplete='off';
  const b=el('button','btn sm');b.type='submit';b.innerHTML=ic('bolt',18);b.title='Enviar';
  bar.append(inp,b);card.append(list,bar);s.append(h,card);
  bar.onsubmit=async e=>{e.preventDefault();const t=inp.value.trim();if(!t)return;b.disabled=true;inp.value='';
    const r=await post('/api/chat',{text:t});b.disabled=false;if(!r.ok)toast(r.d.error||'Não consegui enviar.');await pollChat(true);inp.focus()};
}
function paintChat(me){
  const l=document.getElementById('chatList');if(!l)return;
  const atEnd=l.scrollHeight-l.scrollTop-l.clientHeight<80;
  l.replaceChildren();
  if(!chatMsgs.length){l.append(el('div','chatempty','Ainda ninguém escreveu. Sê o primeiro a dizer olá.'))}
  chatMsgs.forEach(m=>{
    const mine=m.user_id===me;const row=el('div','msg'+(mine?' me':''));if(!mine)row.append(avatar(m.name,30,m));
    const b=el('div','bub');
    const hd=el('div','mh');hd.append(el('b','',mine?'Tu':m.name));if(m.role==='admin')hd.append(el('span','bdg ad','ADMIN'));hd.append(el('time','',hm(m.ts)));
    b.append(hd,el('div','mt',m.text));
    if(mine||S.user.role==='admin'){const x=el('button','mx','');x.innerHTML=ic('x',12);x.title='Apagar';x.onclick=async()=>{await del('/api/chat/'+m.id);pollChat(true)};b.append(x)}
    row.append(b);l.append(row)});
  if(atEnd||!chatInit)l.scrollTop=l.scrollHeight;
}
async function pollChat(force){
  const r=await get('/api/chat');if(!r.ok)return;
  const last=r.d.messages.length?r.d.messages[r.d.messages.length-1].id:0;
  const sig=r.d.messages.map(m=>m.id).join(',');
  if(force||sig!==chatMsgs.map(m=>m.id).join(',')||!chatInit){
    const fresh=chatInit&&last>chatLast&&S.tab!=='chat';
    chatMsgs=r.d.messages;paintChat(r.d.me);
    if(fresh)chatUnread(true);
  }
  chatLast=last;chatInit=true;
}
function chatUnread(on){const b=document.querySelector('#nav button[data-k=chat]');if(b)b.classList.toggle('dot',!!on)}
function startChat(){buildChat();if(S.user.role==='admin')mkSection('admin');pollChat(true);clearInterval(chatT);chatT=setInterval(()=>{if(!document.hidden)pollChat()},4000)}

/* ---------- admin ---------- */
async function renderAdmin(){
  const s=mkSection('admin');
  const r=await get('/api/admin/users');if(!r.ok){s.replaceChildren(el('div','sub',r.d.error||'Sem acesso.'));return}
  s.replaceChildren();
  const h=el('div');h.append(el('div','h1','Painel de admin'),el('div','sub','Membros, avisos e controlo da comunidade.'));s.append(h);
  const st=r.d.stats,g=el('div','atiles');
  [['Membros',st.users],['Ativos 24h',st.active24],['Análises',st.analyses],['Trades',st.trades]].forEach(([l,v])=>{const t=el('div','atile');t.append(el('b','mono',v),el('span','',l));g.append(t)});
  s.append(g);
  // aviso
  const nc=el('div','cd'),nh=el('div','cd-h');nh.append(el('b','','Aviso para todos'),el('span','','aparece no topo de Analisar'));
  const nb=el('div','pad');const ni=el('input');ni.maxLength=300;ni.placeholder='Escreve um aviso (vazio = remover)';ni.value=(S.notice&&S.notice.text)||'';
  const nbtn=el('button','btn sm','Guardar');nbtn.style.marginTop='10px';
  nbtn.onclick=async()=>{nbtn.disabled=true;const x=await put('/api/notice',{text:ni.value});nbtn.disabled=false;if(x.ok){S.notice={text:x.d.text};renderNotice();toast(x.d.text?'Aviso publicado ✓':'Aviso removido ✓')}else toast(x.d.error||'Falhou.')};
  nb.append(ni,nbtn);nc.append(nh,nb);s.append(nc);
  // membros
  const mc=el('div','cd'),mh=el('div','cd-h');mh.append(el('b','','Membros'),el('span','',r.d.users.length+' contas'));
  const ml=el('div','pad ulist');
  r.d.users.forEach(u=>{
    const row=el('div','urow');row.append(avatar(u.name,38,u));
    const m=el('div','um');const t=el('b','',u.name);if(u.role==='admin')t.append(' ',el('span','bdg ad','ADMIN'));
    const em=el('span','ue',u.email);
    const mt=el('span','uk',u.analyses+' análises · '+u.trades+' trades · último acesso '+(u.last_login?new Date(u.last_login).toLocaleDateString('pt-PT'):'—'));
    m.append(t,em,mt);row.append(m);
    if(u.id!==S.user.id){
      const a=el('div','ua');
      const b1=el('button','btn sm ghost',u.role==='admin'?'Tirar admin':'Fazer admin');b1.onclick=async()=>{const x=await post('/api/admin/users/'+u.id+'/role',{role:u.role==='admin'?'user':'admin'});if(x.ok)renderAdmin();else toast(x.d.error||'Falhou.')};
      const b2=el('button','btn sm ghost','Terminar sessões');b2.onclick=async()=>{const x=await post('/api/admin/users/'+u.id+'/logout');toast(x.ok?'Sessões terminadas ✓':'Falhou.')};
      const b3=el('button','btn sm ghost danger','Apagar');b3.onclick=async()=>{if(b3.dataset.c!=='1'){b3.dataset.c='1';b3.textContent='Confirmar?';setTimeout(()=>{b3.dataset.c='';b3.textContent='Apagar'},2600);return}
        const x=await del('/api/admin/users/'+u.id);if(x.ok){toast('Conta apagada.');renderAdmin()}else toast(x.d.error||'Falhou.')};
      a.append(b1,b2,b3);row.append(a)}
    ml.append(row)});
  mc.append(mh,ml);s.append(mc);
}
