(function(){
var API='https://liiofzhaftkpqfwheatw.supabase.co/functions/v1/push';
var KEY='contas-v2',L=Logic,state=L.defaults(),filter='todas',editId=null,detId=null,deferred=null,sub=null,syncT=null;
var $=function(i){return document.getElementById(i);};
var MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
var MESL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
var TITLES={inicio:'Início',contas:'Contas',avisos:'Avisos',ajustes:'Ajustes'};
var IC={warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  bad:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>',
  ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>'};
try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.bills)state=s;}catch(e){}
state.settings=state.settings||{days:1,time:'09:00'};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function parseVal(s){s=String(s||'').replace(/[^\d,.-]/g,'');if(!s)return null;if(s.indexOf(',')>-1)s=s.replace(/\./g,'').replace(',','.');var n=parseFloat(s);return isNaN(n)?null:n;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}L.idbSet('state',state).catch(function(){});clearTimeout(syncT);syncT=setTimeout(sync,800);}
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
/* push */
function b64(s){var p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o;}
function payload(){return {action:'sync',subscription:sub.toJSON(),bills:state.bills,settings:state.settings,tz:tzone()};}
function sync(){if(!sub)return;post(payload()).catch(function(){});}
function status(){
  var el=$('nStatus'),en=$('nEnable'),te=$('nTest'),of=$('nOff');
  [en,te,of].forEach(function(x){x.classList.add('hide');});
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)){el.textContent='Este navegador não suporta notificações. No iPhone, instale o app na Tela de Início primeiro.';return;}
  if(Notification.permission==='denied'){el.textContent='Bloqueadas. Libere nas configurações do navegador ou do app.';return;}
  if(sub){el.textContent='Ativas. Você recebe os avisos mesmo com o app fechado, às '+state.settings.time+'.';te.classList.remove('hide');of.classList.remove('hide');}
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
$('nTest').addEventListener('click',function(){if(!sub)return;var el=$('nStatus');post(payload()).then(function(){return post({action:'test',endpoint:sub.endpoint});}).then(function(r){el.textContent=r.ok?'Teste enviado. A notificação deve chegar em instantes.':'Falha ao enviar o teste.';}).catch(function(){el.textContent='Falha ao enviar o teste.';});});
$('nOff').addEventListener('click',function(){if(!sub)return;var ep=sub.endpoint;post({action:'unsubscribe',endpoint:ep}).catch(function(){});sub.unsubscribe().then(function(){sub=null;status();});});
/* instalar e backup */
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;$('install').classList.remove('hide');$('instNote').classList.add('hide');});
$('install').addEventListener('click',function(){if(!deferred)return;deferred.prompt();deferred=null;$('install').classList.add('hide');});
$('exp').addEventListener('click',function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,1)],{type:'application/json'}));a.download='contas-backup.json';document.body.appendChild(a);a.click();a.remove();});
$('imp').addEventListener('change',function(){
  var f=this.files[0];if(!f)return;var r=new FileReader();
  r.onload=function(){try{var d=JSON.parse(r.result);if(!d||!Array.isArray(d.bills))throw 0;state={bills:d.bills,settings:d.settings||state.settings};$('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;save();render();alert('Backup restaurado.');}catch(e){alert('Arquivo de backup inválido.');}};
  r.readAsText(f);this.value='';
});
/* rotas */
function route(){
  var v=(location.hash||'#inicio').slice(1);if(!TITLES[v])v='inicio';
  document.querySelectorAll('.view').forEach(function(s){s.classList.toggle('on',s.id==='v-'+v);});
  document.querySelectorAll('.dock a').forEach(function(a){if(a.getAttribute('data-v')===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('ttl').textContent=TITLES[v];window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
var d=new Date();$('mes').textContent=MESL[d.getMonth()]+' de '+d.getFullYear();$('hMes').textContent='Falta pagar em '+MESL[d.getMonth()];
route();render();status();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(function(){return reg();}).then(function(r){return r.pushManager?r.pushManager.getSubscription():null;}).then(function(s){sub=s;status();sync();}).catch(status);}
document.addEventListener('visibilitychange',function(){if(!document.hidden){render();sync();}});
setInterval(render,60000);
})();
