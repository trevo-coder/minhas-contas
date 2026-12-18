(function(){
var DK='contas-dirty',SK='contas-sess';var adopting=false,sess=null;try{sess=JSON.parse(localStorage.getItem(SK)||'null');}catch(e){}
var API='https://liiofzhaftkpqfwheatw.supabase.co/functions/v1/push';
var KEY='contas-v2',L=Logic,state=L.defaults(),filter='todas',editId=null,detId=null,deferred=null,sub=null,syncT=null;
var $=function(i){return document.getElementById(i);};
var MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
var MESL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
var TITLES={inicio:'Início',contas:'Contas',meses:'Mês a mês',avisos:'Avisos',ajustes:'Ajustes'};
var IC={warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  bad:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>',
  ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>'};
try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.bills)state=s;}catch(e){}
state.settings=state.settings||{days:1,time:'09:00'};if(state.settings.time2==null)state.settings.time2='';
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function parseVal(s){s=String(s||'').replace(/[^\d,.-]/g,'');if(!s)return null;if(s.indexOf(',')>-1)s=s.replace(/\./g,'').replace(',','.');var n=parseFloat(s);return isNaN(n)?null:n;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}L.idbSet('state',state).catch(function(){});if(!adopting){try{localStorage.setItem(DK,'1');}catch(e){}clearTimeout(syncT);syncT=setTimeout(syncAll,800);}}
function reg(){return 'serviceWorker' in navigator?navigator.serviceWorker.ready:Promise.reject();}
function post(o){return fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)}).then(function(r){return r.json();});}
function tzone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Sao_Paulo';}catch(e){return 'America/Sao_Paulo';}}
/* estado visual da conta: [texto da etiqueta, classe, descrição] */
function stat(i){
  if(i.paid)return ['Paga','ok','Paga neste mês'];
  if(i.overdue)return ['Atrasada','bad','Venceu há '+(-i.diff)+(i.diff===-1?' dia':' dias')];
  if(i.diff===0)return ['Hoje','warn','Vence hoje'];
  if(i.diff===1)return ['Amanhã','warn','Vence amanhã'];
  return ['','','Vence em '+i.diff+' dias'];
}
function rowsAll(){var r=state.bills.map(function(b){return {b:b,i:L.info(b)};});r.sort(function(a,c){return (a.i.paid-c.i.paid)||(a.i.diff-c.i.diff);});return r;}
function item(r){
  var b=r.b,i=r.i,t=stat(i);
  return '<button class="item'+(i.paid?' paga':'')+'" type="button" data-id="'+b.id+'"><div class="dayb"><b>'+i.date.getDate()+'</b><small>'+MES[i.date.getMonth()]+'</small></div>'+
    '<div class="im"><div class="nm">'+esc(b.name)+'</div><div class="sb">'+t[2]+(b.cat?' · '+esc(b.cat):'')+'</div></div>'+
    '<div class="rt"><div class="vl">'+(b.value!=null?L.brl(b.value):'—')+'</div>'+(t[0]?'<span class="chip '+t[1]+'">'+t[0]+'</span>':'')+'</div></button>';
}
function renderInicio(rows){
  var tot=0,paid=0,np=0,late=0;
  rows.forEach(function(r){if(r.i.paid)np++;if(r.i.overdue)late++;if(r.b.value!=null){tot+=r.b.value;if(r.i.paid)paid+=r.b.value;}});
  $('sTotal').textContent=L.brl(tot);$('sPaid').textContent=L.brl(paid);$('sLeft').textContent=L.brl(tot-paid);
  var pct=tot?Math.round(paid/tot*100):0;$('sBar').style.width=pct+'%';$('sPct').textContent=pct+'% do total já foi pago';
  $('sCount').textContent=np+' de '+rows.length;$('sLate').textContent=late;
  var al='';
  rows.forEach(function(r){if(r.i.paid)return;
    if(r.i.overdue)al+='<div class="alert bad" role="status"><div class="ic">'+IC.bad+'</div><div><b>Em atraso</b><span>'+esc(r.b.name)+' · '+stat(r.i)[2].toLowerCase()+'</span></div></div>';
    else if(r.i.diff<=1)al+='<div class="alert warn" role="status"><div class="ic">'+IC.warn+'</div><div><b>'+(r.i.diff===0?'Vence hoje':'Vence amanhã')+'</b><span>'+esc(r.b.name)+(r.b.value!=null?' · '+L.brl(r.b.value):'')+'</span></div></div>';});
  if(!al)al=rows.length?'<div class="alert ok" role="status"><div class="ic">'+IC.ok+'</div><div><b>Tudo em dia</b><span>Nenhuma conta vence hoje ou amanhã.</span></div></div>':'<div class="empty">Nenhuma conta ainda.<br>Toque no <b>+</b> para cadastrar a primeira.</div>';
  $('alerts').innerHTML=al;
  var nx=rows.filter(function(r){return !r.i.paid;}).slice(0,5);
  $('next').innerHTML=nx.map(item).join('')||'<div class="empty">'+(rows.length?'Todas as contas do mês estão pagas.':'Sem contas por aqui.')+'</div>';
  var c={},mx=0;rows.forEach(function(r){if(r.b.value!=null){var k=r.b.cat||'Sem categoria';c[k]=(c[k]||0)+r.b.value;mx=Math.max(mx,c[k]);}});
  $('cats').innerHTML=Object.keys(c).sort(function(a,b){return c[b]-c[a];}).map(function(k){return '<div class="catr"><div><span>'+esc(k)+'</span><span>'+L.brl(c[k])+'</span></div><div class="pb"><i style="width:'+Math.round(c[k]/mx*100)+'%"></i></div></div>';}).join('')||'<div class="empty">Cadastre valores para ver o total por categoria.</div>';
}
function renderContas(rows){
  var vis=rows.filter(function(r){return filter==='todas'||(filter==='pend'&&!r.i.paid)||(filter==='pagas'&&r.i.paid);});
  $('list').innerHTML=vis.map(item).join('')||'<div class="empty">'+(rows.length?'Nenhuma conta neste filtro.':'Ainda não há contas.<br>Toque no <b>+</b> para cadastrar.')+'</div>';
}
function renderAvisos(){
  var p=L.pending(state);
  $('hoje').innerHTML=p.map(function(x){return '<div class="alert warn"><div class="ic">'+IC.warn+'</div><div><b>'+esc(x.title)+'</b><span>'+esc(x.body)+'</span></div></div>';}).join('')||'<div class="empty">Nenhum aviso para hoje até agora.</div>';
  var n=state.bills.filter(function(b){var i=L.info(b);return !i.paid&&(i.overdue||i.diff<=1);}).length;
  $('bellN').textContent=n;$('bellN').classList.toggle('hide',!n);
}
function render(){var r=rowsAll();renderInicio(r);renderContas(r);renderAvisos();}
/* sheets */
function openSc(id){$(id).classList.add('on');}
function closeSc(id){$(id).classList.remove('on');}
document.querySelectorAll('.scrim').forEach(function(sc){sc.addEventListener('click',function(e){if(e.target===sc)sc.classList.remove('on');});});
document.addEventListener('keydown',function(e){if(e.key==='Escape')document.querySelectorAll('.scrim.on').forEach(function(s){s.classList.remove('on');});});
function openForm(b){editId=b?b.id:null;$('f').reset();
  if(b){$('nome').value=b.name;$('dia').value=b.day;$('valor').value=b.value!=null?String(b.value).replace('.',','):'';$('cat').value=b.cat||'';$('obs').value=b.obs||'';}
  $('fTitle').textContent=b?'Editar conta':'Nova conta';openSc('scForm');setTimeout(function(){$('nome').focus();},300);}
function openDet(id){
  var b=state.bills.filter(function(x){return x.id===id;})[0];if(!b)return;detId=id;var i=L.info(b),t=stat(i);
  $('dNome').textContent=b.name;$('dVal').textContent=b.value!=null?L.brl(b.value):'Sem valor';
  var kv=[['Situação',t[2]],['Vencimento','Todo dia '+b.day],['Próxima data',i.date.getDate()+' de '+MESL[i.date.getMonth()]]];
  if(b.cat)kv.push(['Categoria',b.cat]);if(b.obs)kv.push(['Observação',b.obs]);
  $('dKv').innerHTML=kv.map(function(x){return '<div class="kv"><span>'+x[0]+'</span><span>'+esc(x[1])+'</span></div>';}).join('');
  $('dPay').textContent=i.paid?'Desfazer pagamento':'Marcar como paga';$('dPay').className='btn'+(i.paid?' o':' ok');
  $('dDel').textContent='Remover conta';$('dDel').removeAttribute('data-c');openSc('scDet');
}
['next','list'].forEach(function(id){$(id).addEventListener('click',function(e){var el=e.target.closest('.item');if(el)openDet(el.getAttribute('data-id'));});});
$('dPay').addEventListener('click',function(){var b=state.bills.filter(function(x){return x.id===detId;})[0];if(!b)return;b.paid=b.paid||{};var k=L.ym(new Date());if(b.paid[k])delete b.paid[k];else b.paid[k]=true;save();render();closeSc('scDet');});
$('dEdit').addEventListener('click',function(){var b=state.bills.filter(function(x){return x.id===detId;})[0];closeSc('scDet');if(b)openForm(b);});
$('dDel').addEventListener('click',function(){
  if(this.getAttribute('data-c')!=='1'){this.setAttribute('data-c','1');this.textContent='Toque de novo para confirmar';return;}
  state.bills=state.bills.filter(function(x){return x.id!==detId;});save();render();closeSc('scDet');
});
$('add').addEventListener('click',function(){openForm(null);});
$('fCancel').addEventListener('click',function(){closeSc('scForm');});
$('f').addEventListener('submit',function(e){
  e.preventDefault();
  var name=$('nome').value.trim(),day=parseInt($('dia').value,10);if(!name||!(day>=1&&day<=31))return;
  var d={name:name,day:day,value:parseVal($('valor').value),cat:$('cat').value,obs:$('obs').value.trim()};
  if(editId){var b=state.bills.filter(function(x){return x.id===editId;})[0];if(b)Object.assign(b,d);}
  else{d.id=String(Date.now())+Math.random().toString(36).slice(2,6);d.paid={};state.bills.push(d);}
  closeSc('scForm');save();render();
});
document.querySelectorAll('.seg button').forEach(function(t){t.addEventListener('click',function(){filter=t.getAttribute('data-f');document.querySelectorAll('.seg button').forEach(function(x){x.setAttribute('aria-pressed',x===t?'true':'false');});render();});});
$('bell').addEventListener('click',function(){location.hash='#avisos';});
$('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;
$('sDays').addEventListener('change',function(){state.settings.days=parseInt(this.value,10);save();render();status();});
$('sTime').addEventListener('change',function(){state.settings.time=this.value||'09:00';save();render();status();});
$('sTime2').value=state.settings.time2||'';
$('sTime2').addEventListener('change',function(){state.settings.time2=this.value||'';save();render();status();});
/* push */
function b64(s){var p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o;}
function payload(){return {action:'sync',subscription:sub.toJSON(),tz:tzone()};}
function sync(){if(!sub||!sess)return Promise.resolve();return authed(payload()).catch(function(){});}
function status(){
  var el=$('nStatus'),en=$('nEnable'),te=$('nTest'),of=$('nOff');
  [en,te,of].forEach(function(x){x.classList.add('hide');});
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)){el.textContent='Este navegador não suporta notificações. No iPhone, instale o app na Tela de Início primeiro.';return;}
  if(Notification.permission==='denied'){el.textContent='Bloqueadas. Libere nas configurações do navegador ou do app.';return;}
  if(sub){el.textContent='Ativas. Você recebe os avisos mesmo com o app fechado, às '+state.settings.time+(state.settings.time2&&state.settings.time2>state.settings.time?' e às '+state.settings.time2:'')+'.';te.classList.remove('hide');of.classList.remove('hide');}
  else{el.textContent='Desativadas. Ative para ser avisado antes de cada vencimento.';en.classList.remove('hide');}
}
$('nEnable').addEventListener('click',function(){
  var el=$('nStatus');el.textContent='Ativando…';
  Notification.requestPermission().then(function(p){
    if(p!=='granted'){status();return;}
    return Promise.all([reg(),fetch(API).then(function(r){return r.json();})]).then(function(x){
      return x[0].pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(x[1].publicKey)});
    }).then(function(s){sub=s;sync();status();});
  }).catch(function(){el.textContent='Não foi possível ativar. Verifique a internet e tente de novo.';});
});
$('nTest').addEventListener('click',function(){if(!sub)return;var el=$('nStatus');authed(payload()).then(function(){return authed({action:'test',endpoint:sub.endpoint});}).then(function(r){el.textContent=r.ok?'Teste enviado. A notificação deve chegar em instantes.':'Falha ao enviar o teste.';}).catch(function(){el.textContent='Falha ao enviar o teste.';});});
$('nOff').addEventListener('click',function(){if(!sub)return;var ep=sub.endpoint;post({action:'unsubscribe',endpoint:ep}).catch(function(){});sub.unsubscribe().then(function(){sub=null;status();});});

/* login e sincronização */
var mode='login';
function saveSess(r){sess={access:r.access_token,refresh:r.refresh_token,exp:r.expires_at,email:r.email||(sess&&sess.email)||''};try{localStorage.setItem(SK,JSON.stringify(sess));}catch(e){}}
function showAuth(){$('auth').classList.remove('hide');}
function hideAuth(){$('auth').classList.add('hide');$('aWho').textContent=sess?sess.email:'';}
function dropSess(){sess=null;try{localStorage.removeItem(SK);}catch(e){}showAuth();}
function tok(){
  if(!sess)return Promise.reject(new Error('sem sessão'));
  if(sess.exp-60>Date.now()/1000)return Promise.resolve(sess.access);
  return post({action:'refresh',refresh_token:sess.refresh}).then(function(r){if(!r.ok){dropSess();throw new Error('sessão expirada');}saveSess(r);return sess.access;});
}
function authed(o){return tok().then(function(t){return post(Object.assign({token:t},o));}).then(function(r){if(r&&r.error==='Não autenticado.'){dropSess();}return r;});}
function aSet(t){$('aStatus').textContent=t;}
function adopt(st,rev){
  adopting=true;state.bills=st.bills||[];state.settings=st.settings||{days:1,time:'09:00'};if(state.settings.time2==null)state.settings.time2='';state.rev=rev;
  $('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;$('sTime2').value=state.settings.time2||'';save();adopting=false;
  try{localStorage.removeItem(DK);}catch(e){}render();status();
}
function stOnly(){return {bills:state.bills,settings:state.settings};}
function acctSync(){
  if(!sess)return Promise.resolve();
  if(!navigator.onLine){aSet('Sem conexão. Suas alterações serão enviadas quando voltar a internet.');return Promise.resolve();}
  return authed({action:'acct_get'}).then(function(g){
    if(!g.ok)throw 0;
    var dirty=false;try{dirty=localStorage.getItem(DK)==='1';}catch(e){}
    var first=!state.rev&&g.state.bills.length===0&&state.bills.length>0;
    if(!first&&g.rev>(state.rev||0)){adopt(g.state,g.rev);aSet('Sincronizado. Contas atualizadas a partir da nuvem.');return;}
    if(!dirty&&!first){aSet('Sincronizado. Suas contas estão salvas na nuvem.');return;}
    return authed({action:'acct_put',baseRev:first?g.rev:(state.rev||0),state:stOnly()}).then(function(r){
      if(r.conflict){adopt(r.state,r.rev);aSet('Contas atualizadas a partir da nuvem (havia alterações mais novas em outro aparelho).');return;}
      state.rev=r.rev;adopting=true;save();adopting=false;try{localStorage.removeItem(DK);}catch(e){}aSet('Sincronizado. Suas contas estão salvas na nuvem.');
    });
  }).catch(function(){if(sess)aSet('Não foi possível sincronizar agora. Tentaremos de novo.');});
}
function syncAll(){return acctSync().then(sync).then(function(){bankLoad();});}
function setMode(m){mode=m;$('mLogin').setAttribute('aria-pressed',m==='login');$('mSignup').setAttribute('aria-pressed',m==='signup');$('aGo').textContent=m==='login'?'Entrar':'Criar conta';$('aPass').setAttribute('autocomplete',m==='login'?'current-password':'new-password');$('aErr').textContent='';$('authSub').textContent=m==='login'?'Entre para ver suas contas em qualquer aparelho.':'Crie sua conta para salvar suas contas na nuvem.';}
$('mLogin').addEventListener('click',function(){setMode('login');});$('mSignup').addEventListener('click',function(){setMode('signup');});
$('aSee').addEventListener('change',function(){$('aPass').type=this.checked?'text':'password';});
$('authForm').addEventListener('submit',function(e){
  e.preventDefault();var go=$('aGo'),err=$('aErr');err.textContent='';go.disabled=true;
  post({action:mode==='login'?'login':'signup',email:$('aEmail').value.trim(),password:$('aPass').value}).then(function(r){
    if(!r.ok){err.textContent=r.error||'Não foi possível entrar.';return;}
    saveSess(r);$('aPass').value='';$('aSee').checked=false;$('aPass').type='password';hideAuth();aSet('Sincronizando…');syncAll();
  }).catch(function(){err.textContent='Sem conexão. Tente de novo.';}).then(function(){go.disabled=false;});
});
$('logout').addEventListener('click',function(){
  if(!confirm('Sair da conta? As contas deste aparelho serão apagadas (elas continuam salvas na nuvem).'))return;
  var ep=sub&&sub.endpoint;if(ep)post({action:'unsubscribe',endpoint:ep}).catch(function(){});
  if(sub)sub.unsubscribe().catch(function(){});sub=null;
  try{localStorage.removeItem(SK);localStorage.removeItem(KEY);localStorage.removeItem(DK);localStorage.removeItem('contas-bank');localStorage.removeItem('contas-assets');localStorage.removeItem('contas-loanx');localStorage.removeItem('contas-hist');}catch(e){}
  L.idbSet('state',null).catch(function(){});L.idbSet('notified',{}).catch(function(){});
  sess=null;state=L.defaults();$('sDays').value='1';$('sTime').value='09:00';$('sTime2').value='';render();status();$('aEmail').value='';setMode('login');showAuth();
});
$('pwToggle').addEventListener('click',function(){$('pwForm').classList.toggle('hide');});
$('pwForm').addEventListener('submit',function(e){
  e.preventDefault();var m=$('pwMsg');m.textContent='Salvando…';
  authed({action:'change_password',current:$('pwCur').value,next:$('pwNew').value}).then(function(r){
    if(r.ok){m.textContent='Senha alterada.';$('pwCur').value='';$('pwNew').value='';}else m.textContent=r.error||'Não foi possível alterar.';
  }).catch(function(){m.textContent='Sem conexão. Tente de novo.';});
});
window.addEventListener('online',syncAll);

/* Open Finance (Pluggy Passport) */
var BANK='https://liiofzhaftkpqfwheatw.supabase.co/functions/v1/bank',BK='contas-bank';
var CATC=['#8A05BE','#2563EB','#0891B2','#16A34A','#CA8A04','#EA580C','#DB2777','#64748B'];
var bankData=null,cardIx=null;
function dmy(iso){if(!iso)return '—';var d=new Date(iso);return isNaN(d)?'—':('0'+d.getUTCDate()).slice(-2)+'/'+('0'+(d.getUTCMonth()+1)).slice(-2);}
function daysTo(iso){if(!iso)return null;var t=new Date(),a=Date.UTC(t.getFullYear(),t.getMonth(),t.getDate()),d=new Date(iso);return Math.round((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-a)/864e5);}
function closeTxt(c){var n=daysTo(c.closeDate);if(n==null)return '';if(n<0)return 'Fechada';if(n===0)return 'Fecha hoje';if(n===1)return 'Fecha amanhã';return 'Fecha em '+n+' dias';}
function last4(a){var n=String(a.number||'').replace(/\D/g,'');return n.length>=4?n.slice(-4):'';}
function cap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1).toLowerCase();}
function bankColor(a){var c=String(a.color||'').replace('#','');return /^[0-9a-f]{6}$/i.test(c)?'#'+c:'#1E40AF';}
var LOGOS={'Nubank':'img/nubank.svg','Bradesco':'img/bradesco.svg','Mercado Pago':'img/mercadopago.svg'};
function logoH(a,cl){var i=bankInst(a).charAt(0),s=LOGOS[bankInst(a)];return '<span class="'+cl+'">'+(s?'<img src="'+s+'" alt="" onerror="this.remove()">':'')+'<em>'+esc(i)+'</em></span>';}
var SUBT={CHECKING_ACCOUNT:'Conta corrente',SAVINGS_ACCOUNT:'Poupança'};
function bankInst(a){return a.institution||'Cartão';}
function cardSub(a){var c=a.credit||{},t=[];if(a.name&&a.name.toLowerCase()!==bankInst(a).toLowerCase())t.push(a.name);if(c.brand)t.push(c.brand);return t.map(cap).join(' · ');}
function pctUsed(c){return (c.limit&&c.available!=null)?Math.min(100,Math.max(0,Math.round((c.limit-c.available)/c.limit*100))):0;}
function cardHtml(a,ix){
  var c=a.credit,l4=last4(a),v=c.openAmount!=null?c.openAmount:(a.balance||0);
  return '<button class="cc" type="button" data-ci="'+ix+'" style="background-color:'+bankColor(a)+'" aria-label="Detalhes do cartão '+esc(bankInst(a))+'">'+
    '<div class="cct"><b class="bn">'+logoH(a,'ll')+esc(bankInst(a))+'</b><span>'+esc(cardSub(a))+'</span></div>'+
    '<div class="ccl">Fatura atual'+(c.estimated?' · estimada':'')+'</div><div class="ccv">'+L.brl(v)+'</div>'+
    '<div class="ccs">'+closeTxt(c)+' · vence '+dmy(c.dueDate)+'</div>'+
    (c.limit?'<div class="ccb"><i style="width:'+pctUsed(c)+'%"></i></div><div class="ccf"><span>Disponível '+L.brl(c.available||0)+'</span><span>'+(l4?'•••• '+l4:'Limite '+L.brl(c.limit))+'</span></div>':'')+'</button>';
}
function accHtml(a){
  return '<div class="acc">'+logoH(a,'lg').replace('class="lg"','class="lg" style="background:'+bankColor(a)+'"')+'<div class="im"><div class="nm">'+esc(bankInst(a))+' · '+esc(SUBT[a.subtype]||'Conta')+'</div><div class="sb">Saldo em conta</div></div><div class="vl">'+L.brl(a.balance||0)+'</div></div>';
}
var bankRaw=null,ASK='contas-assets',LXK='contas-loanx',assets=[],loanx={},loansData=[];
try{assets=JSON.parse(localStorage.getItem(ASK)||'[]')||[];}catch(e){assets=[];}
try{loanx=JSON.parse(localStorage.getItem(LXK)||'{}')||{};}catch(e){loanx={};}
function saveAssets(){try{localStorage.setItem(ASK,JSON.stringify(assets));localStorage.setItem(LXK,JSON.stringify(loanx));}catch(e){}}
function numBR(s){s=String(s==null?'':s).replace(/[^\d,.\-]/g,'');if(!s)return NaN;if(s.indexOf(',')>=0)s=s.replace(/\./g,'').replace(',','.');return parseFloat(s);}
function nextDue(first){var d=new Date(first);if(isNaN(d))return null;var n=new Date(),day=d.getUTCDate(),t0=new Date(n.getFullYear(),n.getMonth(),n.getDate()),c=new Date(n.getFullYear(),n.getMonth(),day);if(c<t0)c=new Date(n.getFullYear(),n.getMonth()+1,day);return c.getFullYear()+'-'+('0'+(c.getMonth()+1)).slice(-2)+'-'+('0'+c.getDate()).slice(-2);}
function loanHtml(l,ix){var bits=[],nd=nextDue(l.first),pc=loanx[l.contractNo]!=null?loanx[l.contractNo]:l.nextAmount;
  if(l.total&&l.paid!=null)bits.push(l.paid+' de '+l.total+' parcelas');
  if(nd)bits.push('vence '+dmy(nd));
  var val=l.balance!=null?l.balance:l.contract;
  return '<div class="acc" data-li="'+ix+'" style="cursor:pointer">'+logoH(l,'lg').replace('class="lg"','class="lg" style="background:'+bankColor(l)+'"')+'<div class="im"><div class="nm">'+esc(l.name||'Financiamento')+'</div><div class="sb">'+esc(bankInst(l)+(bits.length?' · '+bits.join(' · '):''))+'</div>'+(pc?'<div class="sb">Parcela atual '+L.brl(pc)+'</div>':'<div class="sb" style="color:var(--blue)">Toque para informar a parcela</div>')+'</div><div class="vl">'+L.brl(val||0)+'<div class="sb" style="text-align:right;font-weight:500">'+(l.balance!=null?'saldo devedor':'valor contratado')+'</div></div></div>';}
function paintAssets(){var tot=0,h='<div class="h2r"><h2>Meus ativos</h2><button class="rf" id="asAdd" type="button" aria-label="Adicionar ativo" style="font-size:22px;font-weight:600">+</button></div>';
  assets.forEach(function(a,i){tot+=a.v||0;h+='<div class="acc" data-ai="'+i+'" style="cursor:pointer"><div class="lg" style="background:#0F766E">'+esc(String(a.n||'?').charAt(0).toUpperCase())+'</div><div class="im"><div class="nm">'+esc(a.n)+'</div><div class="sb">Ativo manual</div></div><div class="vl">'+L.brl(a.v||0)+'</div></div>';});
  if(!assets.length)h+='<div class="empty">Cofrinhos e investimentos que a Open Finance não traz. Toque em + para cadastrar.</div>';
  else h+='<div class="kv" style="margin-top:10px"><span>Total em ativos</span><span><b>'+L.brl(tot)+'</b></span></div>';
  $('bankAssets').innerHTML=h;}
$('bankAssets').addEventListener('click',function(e){
  if(e.target.closest('#asAdd')){var n=prompt('Nome do ativo (ex.: Cofrinho Mercado Pago)');if(!n||!n.trim())return;var v=numBR(prompt('Valor atual em R$'));if(isNaN(v))return;assets.push({n:n.trim().slice(0,40),v:Math.round(v*100)/100});saveAssets();paintAssets();return;}
  var r=e.target.closest('[data-ai]');if(!r)return;var a=assets[+r.getAttribute('data-ai')];if(!a)return;
  var s=prompt(a.n+' — novo valor em R$ (deixe vazio para remover)',String(a.v).replace('.',','));if(s===null)return;
  if(!s.trim()){if(confirm('Remover "'+a.n+'"?'))assets.splice(+r.getAttribute('data-ai'),1);}else{var v=numBR(s);if(isNaN(v))return;a.v=Math.round(v*100)/100;}
  saveAssets();paintAssets();});
$('bankLoans').addEventListener('click',function(e){var r=e.target.closest('[data-li]');if(!r)return;var l=loansData[+r.getAttribute('data-li')];if(!l)return;
  var s=prompt('Valor da parcela atual de '+(l.name||'financiamento')+' (R$). Vazio = limpar.',loanx[l.contractNo]!=null?String(loanx[l.contractNo]).replace('.',','):'');if(s===null)return;
  if(!s.trim())delete loanx[l.contractNo];else{var v=numBR(s);if(isNaN(v))return;loanx[l.contractNo]=Math.round(v*100)/100;}
  saveAssets();paintBank(bankRaw);});
function ago(iso){var m=Math.round((Date.now()-new Date(iso).getTime())/60000);if(isNaN(m))return '';if(m<1)return 'agora mesmo';if(m<60)return 'há '+m+' min';return 'há '+Math.round(m/60)+' h';}
function paintBank(r){
  var sec=$('bankSec');if(!r||!r.enabled){sec.classList.add('hide');return;}
  sec.classList.remove('hide');bankRaw=r;bankData=r.accounts||[];
  var cards=[],accs=[];bankData.forEach(function(a,ix){if(a.type==='CREDIT'&&a.credit)cards.push(cardHtml(a,ix));else accs.push(accHtml(a));});
  $('bank').innerHTML=cards.join('')||'';$('bank').classList.toggle('hide',!cards.length);
  $('bankDots').innerHTML=cards.length>1?cards.map(function(x,i){return '<i'+(i?'':' class="on"')+'></i>';}).join(''):'';
  $('bankAcc').innerHTML=accs.join('')||(cards.length?'':'<div class="empty">Nenhuma conta encontrada no Open Finance.</div>');
  loansData=r.loans||[];$('bankLoans').innerHTML=loansData.map(loanHtml).join('');paintAssets();
  $('bankUpd').textContent=r.updatedAt?'Atualizado '+ago(r.updatedAt):'';
}
function bankLoad(force){
  if(!sess)return;
  if(!bankData){try{var c=JSON.parse(localStorage.getItem(BK)||'null');if(c&&c.enabled)paintBank(c);}catch(e){}}
  if(!navigator.onLine)return;
  var rf=$('bankRf');rf.classList.add('spin');
  tok().then(function(t){return fetch(BANK,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:t,action:'summary',force:!!force})}).then(function(r){return r.json();});}).then(function(r){
    rf.classList.remove('spin');if(!r||r.error)return;
    try{localStorage.setItem(BK,JSON.stringify(r));}catch(e){}
    paintBank(r);if(cardIx!=null&&$('scCard').classList.contains('on'))openCard(cardIx);
  }).catch(function(){rf.classList.remove('spin');});
}
$('bankRf').addEventListener('click',function(){bankLoad(true);});
$('bank').addEventListener('scroll',function(){
  var el=this,kids=el.children;if(kids.length<2)return;var best=0,bd=1e9,mid=el.scrollLeft+el.clientWidth/2;
  for(var i=0;i<kids.length;i++){var d=Math.abs(kids[i].offsetLeft+kids[i].offsetWidth/2-mid);if(d<bd){bd=d;best=i;}}
  var ds=$('bankDots').children;for(var j=0;j<ds.length;j++)ds[j].className=j===best?'on':'';
},{passive:true});
function openCard(ix){
  var a=(bankData||[])[ix];if(!a||!a.credit)return;cardIx=ix;var c=a.credit;
  $('cNome').textContent=bankInst(a)+(cardSub(a)?' · '+cardSub(a):'');
  $('cVal').textContent=L.brl(c.openAmount!=null?c.openAmount:(a.balance||0));
  var kv=[['Fatura atual',(c.estimated?'Estimada · ':'')+closeTxt(c)],['Fechamento',dmy(c.closeDate)],['Vencimento',dmy(c.dueDate)]];
  if(c.limit){kv.push(['Limite total',L.brl(c.limit)]);kv.push(['Limite disponível',L.brl(c.available||0)]);}
  if(c.used!=null)kv.push(['Total usado (com parcelas futuras)',L.brl(c.used)]);
  var h=kv.map(function(x){return '<div class="kv"><span>'+x[0]+'</span><span>'+esc(x[1])+'</span></div>';}).join('');
  var cats=c.cats||{},ks=Object.keys(cats).sort(function(x,y){return cats[y]-cats[x];}),tot=0;ks.forEach(function(k){tot+=cats[k];});
  if(ks.length){h+='<h4>Gastos por categoria</h4>'+ks.slice(0,7).map(function(k,i){return '<div class="cbar"><span class="tx">'+esc(k)+'</span><span class="tr"><i style="width:'+Math.max(4,Math.round(cats[k]/cats[ks[0]]*100))+'%;background:'+CATC[i%CATC.length]+'"></i></span><span class="vv">'+L.brl(cats[k])+'</span></div>';}).join('');}
  if(c.recent&&c.recent.length){h+='<h4>Últimas compras</h4>'+c.recent.map(function(t){return '<div class="tx2"><span>'+esc(t.n||'Compra')+'<small>'+dmy(t.d)+' · '+esc(t.c)+'</small></span><b>'+L.brl(t.v)+'</b></div>';}).join('');}
  if(a.bills&&a.bills.length){h+='<h4>Faturas anteriores</h4>'+a.bills.slice(0,4).map(function(b){return '<div class="tx2"><span>Venceu em '+dmy(b.dueDate)+'</span><b>'+L.brl(b.total||0)+'</b></div>';}).join('');}
  $('cBody').innerHTML=h;
  var has=!!c.dueDate;$('cAdd').classList.toggle('hide',!has);$('cAdd').disabled=false;$('cAdd').textContent='Adicionar fatura às minhas contas';
  openSc('scCard');
}
$('bank').addEventListener('click',function(e){var b=e.target.closest('.cc');if(b)openCard(+b.getAttribute('data-ci'));});
$('cClose').addEventListener('click',function(){closeSc('scCard');});
$('cAdd').addEventListener('click',function(){
  var a=(bankData||[])[cardIx];if(!a||!a.credit)return;
  var day=new Date(a.credit.dueDate).getUTCDate(),nm=bankInst(a)+' (fatura)';
  var ex=state.bills.filter(function(x){return x.name===nm;})[0];
  var d={name:nm,day:day,value:(a.credit.openAmount!=null?a.credit.openAmount:null),cat:'Cartão',obs:'Importado do Open Finance'};
  if(ex)Object.assign(ex,d);else{d.id=String(Date.now())+Math.random().toString(36).slice(2,6);d.paid={};state.bills.push(d);}
  save();render();this.textContent='Fatura adicionada em Contas';this.disabled=true;
});
/* Mês a mês */
var HK='contas-hist',histData=null,histLoading=false,mSel=null;
try{histData=JSON.parse(localStorage.getItem(HK)||'null');}catch(e){}
function mkey(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);}
function mAdd(k,n){var p=k.split('-');return mkey(new Date(+p[0],+p[1]-1+n,1));}
function mLabel(k){var p=k.split('-');return MESL[+p[1]-1]+' de '+p[0];}
function mShort(k){return MES[+k.split('-')[1]-1];}
function sumMonth(k){
  var r={inn:0,out:0,bill:0,oin:0,oout:0,cats:{},ins:{},bills:[]};
  ((histData&&histData.accounts)||[]).forEach(function(a){var m=a.months&&a.months[k];if(!m)return;
    if(a.type==='CREDIT'){if(m.bill){r.bill+=m.bill;r.bills.push({n:a.institution||'Cartão',v:m.bill});}}
    else{r.inn+=m.inn!=null?m.inn:(m['in']||0);r.out+=m.out||0;r.oin+=m.ownIn||0;r.oout+=m.ownOut||0;var c;for(c in (m.cats||{}))r.cats[c]=(r.cats[c]||0)+m.cats[c];for(c in (m.ins||{}))r.ins[c]=(r.ins[c]||0)+m.ins[c];}});
  return r;
}
function planned(k){var p=k.split('-'),pk=p[0]+'-'+(+p[1]),t=0,pd=0,n=0;state.bills.forEach(function(b){if(b.value==null)return;t+=b.value;n++;if(b.paid&&b.paid[pk])pd+=b.value;});return {t:t,pd:pd,n:n};}
function catRows(o,color){
  var ks=Object.keys(o).sort(function(x,y){return o[y]-o[x];});if(!ks.length)return '';
  return ks.slice(0,6).map(function(k,i){return '<div class="cbar"><span class="tx">'+esc(k)+'</span><span class="tr"><i style="width:'+Math.max(4,Math.round(o[k]/o[ks[0]]*100))+'%;background:'+(color||CATC[i%CATC.length])+'"></i></span><span class="vv">'+L.brl(o[k])+'</span></div>';}).join('');
}
function renderMeses(){
  var cur=mkey(new Date());if(!mSel)mSel=cur;
  $('mLbl').textContent=mLabel(mSel);$('mNext').disabled=mSel>=cur;
  var h='',s=sumMonth(mSel),has=!!histData,pl=planned(mSel);
  if(has){
    var res=s.inn-s.out-s.bill;
    h+='<div class="msum"><div class="stat w"><small>Resultado do mês (entradas − saídas − faturas)</small><b>'+L.brl(res)+'</b></div>'+
      '<div class="stat"><small>Entradas</small><b class="pos">'+L.brl(s.inn)+'</b></div>'+
      '<div class="stat"><small>Saídas na conta</small><b class="neg">'+L.brl(s.out)+'</b></div>'+
      '<div class="stat"><small>Faturas de cartão</small><b>'+L.brl(s.bill)+'</b></div>'+
      '<div class="stat"><small>Total que saiu</small><b>'+L.brl(s.out+s.bill)+'</b></div></div>';
    var ms=[],i,mx=1;for(i=5;i>=0;i--)ms.push(mAdd(mSel,-i));
    var vals=ms.map(function(k){var x=sumMonth(k);var o=x.out+x.bill;mx=Math.max(mx,x.inn,o);return {k:k,i:x.inn,o:o};});
    h+='<h2>Últimos 6 meses</h2><div class="chart">'+vals.map(function(v){return '<div class="col'+(v.k===mSel?' on':'')+'"><div class="bars"><i style="height:'+Math.round(v.i/mx*100)+'%;background:#16A34A"></i><i style="height:'+Math.round(v.o/mx*100)+'%;background:#DC2626"></i></div>'+mShort(v.k)+'</div>';}).join('')+'</div>'+
      '<div class="leg"><span><i style="background:#16A34A"></i>Entradas</span><span><i style="background:#DC2626"></i>Saídas + faturas</span></div>';
    if(s.oin||s.oout)h+='<div class="kv" style="margin-top:10px"><span>Entre suas contas (fora do resultado)</span><span>+'+L.brl(s.oin)+' / −'+L.brl(s.oout)+'</span></div>';
    if(s.bills.length)h+='<h2>Faturas que vencem no mês</h2>'+s.bills.map(function(b){return '<div class="kv"><span>'+esc(b.n)+'</span><span>'+L.brl(b.v)+'</span></div>';}).join('');
    var ci=catRows(s.ins,'#16A34A');if(ci)h+='<h2>De onde entrou</h2>'+ci;
    var co=catRows(s.cats);if(co)h+='<h2>Para onde saiu (conta)</h2>'+co;
    if(!s.inn&&!s.out&&!s.bill)h+='<div class="empty" style="margin-top:12px">Sem movimentações neste mês nos bancos conectados.</div>';
  }else{
    h+='<div class="empty">'+(histLoading?'Carregando seus bancos…':'Conecte um banco no Passport para ver entradas e saídas mês a mês.')+'</div>';
  }
  if(pl.n)h+='<h2>Minhas contas cadastradas</h2><div class="card"><div class="kv"><span>Previsto no mês</span><span>'+L.brl(pl.t)+'</span></div><div class="kv"><span>Já pago</span><span>'+L.brl(pl.pd)+'</span></div><div class="kv" style="border:0"><span>Falta pagar</span><span>'+L.brl(pl.t-pl.pd)+'</span></div></div>';
  if(has&&histData.updatedAt)h+='<div class="upd" style="margin-top:8px">Atualizado '+ago(histData.updatedAt)+' · <a href="#meses" id="mRf" style="color:var(--blue)">atualizar</a></div>';
  $('mesBody').innerHTML=h;
}
function histLoad(force){
  if(!sess||!navigator.onLine||histLoading)return;
  if(!force&&histData&&histData.updatedAt&&Date.now()-new Date(histData.updatedAt).getTime()<5*60000)return;
  histLoading=true;renderMeses();
  tok().then(function(t){return fetch(BANK,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:t,action:'history',force:!!force})}).then(function(r){return r.json();});}).then(function(r){
    histLoading=false;if(r&&r.enabled){histData=r;try{localStorage.setItem(HK,JSON.stringify(r));}catch(e){}}renderMeses();
  }).catch(function(){histLoading=false;renderMeses();});
}
$('mPrev').addEventListener('click',function(){mSel=mAdd(mSel||mkey(new Date()),-1);renderMeses();});
$('mNext').addEventListener('click',function(){mSel=mAdd(mSel||mkey(new Date()),1);renderMeses();});
$('mesBody').addEventListener('click',function(e){if(e.target.id==='mRf'){e.preventDefault();histLoad(true);}});
/* instalar e backup */
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;$('install').classList.remove('hide');$('instNote').classList.add('hide');});
$('install').addEventListener('click',function(){if(!deferred)return;deferred.prompt();deferred=null;$('install').classList.add('hide');});
$('exp').addEventListener('click',function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.assign({},state,{assets:assets,loanx:loanx}),null,1)],{type:'application/json'}));a.download='contas-backup.json';document.body.appendChild(a);a.click();a.remove();});
$('imp').addEventListener('change',function(){
  var f=this.files[0];if(!f)return;var r=new FileReader();
  r.onload=function(){try{var d=JSON.parse(r.result);if(!d||!Array.isArray(d.bills))throw 0;state={bills:d.bills,settings:d.settings||state.settings};if(Array.isArray(d.assets)){assets=d.assets;loanx=d.loanx||{};saveAssets();}$('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;$('sTime2').value=state.settings.time2||'';save();render();alert('Backup restaurado.');}catch(e){alert('Arquivo de backup inválido.');}};
  r.readAsText(f);this.value='';
});
/* rotas */
function route(){
  var v=(location.hash||'#inicio').slice(1);if(!TITLES[v])v='inicio';
  document.querySelectorAll('.view').forEach(function(s){s.classList.toggle('on',s.id==='v-'+v);});
  document.querySelectorAll('.dock a').forEach(function(a){if(a.getAttribute('data-v')===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('ttl').textContent=TITLES[v];window.scrollTo(0,0);if(v==='meses'){renderMeses();histLoad();}
}
window.addEventListener('hashchange',route);
var d=new Date();$('mes').textContent=MESL[d.getMonth()]+' de '+d.getFullYear();$('hMes').textContent='Falta pagar em '+MESL[d.getMonth()];
route();render();status();if(sess){hideAuth();acctSync().then(function(){bankLoad();});}else showAuth();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(function(){return reg();}).then(function(r){return r.pushManager?r.pushManager.getSubscription():null;}).then(function(s){sub=s;status();acctSync().then(sync);}).catch(status);}
document.addEventListener('visibilitychange',function(){if(!document.hidden){render();syncAll();}});
setInterval(render,60000);
})();
