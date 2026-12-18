(function(){
var API='https://liiofzhaftkpqfwheatw.supabase.co/functions/v1/push';
var KEY='contas-v2',L=Logic,state=L.defaults(),filter='todas',editId=null,deferred=null,sub=null,syncT=null;
var $=function(i){return document.getElementById(i);};
var MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
var TITLES={inicio:'Início',contas:'Contas',avisos:'Avisos',ajustes:'Ajustes'};
try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.bills)state=s;}catch(e){}
state.settings=state.settings||{days:1,time:'09:00'};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function parseVal(s){s=String(s||'').replace(/[^\d,.-]/g,'');if(!s)return null;if(s.indexOf(',')>-1)s=s.replace(/\./g,'').replace(',','.');var n=parseFloat(s);return isNaN(n)?null:n;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}L.idbSet('state',state).catch(function(){});clearTimeout(syncT);syncT=setTimeout(sync,800);}
function reg(){return 'serviceWorker' in navigator?navigator.serviceWorker.ready:Promise.reject();}
function post(o){return fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)}).then(function(r){return r.json();});}
function label(i){
  if(i.paid)return ['PAGA',true,'Paga neste mês'];
  if(i.overdue)return ['ATRASADA',true,'Venceu há '+(-i.diff)+(i.diff===-1?' dia':' dias')];
  if(i.diff===0)return ['HOJE',true,'Vence hoje'];
  if(i.diff===1)return ['AMANHÃ',true,'Vence amanhã'];
  return ['',false,'Vence em '+i.diff+' dias'];
}
function rowsAll(){var r=state.bills.map(function(b){return {b:b,i:L.info(b)};});r.sort(function(a,c){return (a.i.paid-c.i.paid)||(a.i.diff-c.i.diff);});return r;}
function renderInicio(rows){
  var tot=0,paid=0,np=0;rows.forEach(function(r){if(r.i.paid)np++;if(r.b.value!=null){tot+=r.b.value;if(r.i.paid)paid+=r.b.value;}});
  $('sTotal').textContent=L.brl(tot);$('sPaid').textContent=L.brl(paid);$('sLeft').textContent=L.brl(tot-paid);
  var pct=tot?Math.round(paid/tot*100):0;$('sBar').style.width=pct+'%';$('sPct').textContent=pct+'% do total já foi pago';
  $('sCount').textContent=np+' de '+rows.length;
  var al='';
  rows.forEach(function(r){if(r.i.paid)return;
    if(r.i.overdue)al+='<div class="box inv" role="status"><b>Em atraso</b><span class="row">'+esc(r.b.name)+' · venceu há '+(-r.i.diff)+(r.i.diff===-1?' dia':' dias')+'</span></div>';
    else if(r.i.diff<=1)al+='<div class="box inv" role="status"><b>'+(r.i.diff===0?'Vence hoje':'Vence amanhã')+'</b><span class="row">'+esc(r.b.name)+(r.b.value!=null?' · '+L.brl(r.b.value):'')+'</span></div>';});
  if(!al&&rows.length)al='<div class="box" role="status"><b>Tudo em dia.</b> Nenhuma conta vence hoje ou amanhã.</div>';
  $('alerts').innerHTML=al;
  var nx=rows.filter(function(r){return !r.i.paid;}).slice(0,5),h='';
  nx.forEach(function(r){var l=label(r.i);h+='<div class="mini"><b>'+esc(r.b.name)+'</b><span class="row">Dia '+r.b.day+' · '+l[2]+(r.b.value!=null?'<br>'+L.brl(r.b.value):'')+'</span></div>';});
  $('next').innerHTML=h||'<div class="empty">'+(rows.length?'Todas as contas deste mês estão pagas.':'Ainda não há contas.<br>Toque em Contas e depois em “+ Nova conta”.')+'</div>';
  var c={};rows.forEach(function(r){if(r.b.value!=null){var k=r.b.cat||'Sem categoria';c[k]=(c[k]||0)+r.b.value;}});
  h='';Object.keys(c).sort(function(a,b){return c[b]-c[a];}).forEach(function(k){h+='<div class="mini"><b>'+esc(k)+'</b><span class="row">'+L.brl(c[k])+'</span></div>';});
  $('cats').innerHTML=h||'<div class="empty">Sem valores cadastrados.</div>';
}
function renderContas(rows){
  var vis=rows.filter(function(r){return filter==='todas'||(filter==='pend'&&!r.i.paid)||(filter==='pagas'&&r.i.paid);}),h='';
  if(!vis.length)h='<div class="empty">'+(rows.length?'Nenhuma conta neste filtro.':'Ainda não há contas.<br>Toque em “+ Nova conta”.')+'</div>';
  vis.forEach(function(r){
    var b=r.b,i=r.i,l=label(i),cls=i.paid?'paga':((i.overdue||i.diff<=1)?'soon':'');
    h+='<div class="bill '+cls+'"><div class="day"><small>DIA</small>'+b.day+'</div><div class="n">'+esc(b.name)+'</div>'+
      (l[0]?'<span class="tag '+(l[1]?'f':'')+'">'+l[0]+'</span>':'')+'<div class="l">'+l[2]+'</div>'+
      '<div class="l">Data: '+i.date.getDate()+' de '+MESES[i.date.getMonth()]+'</div>'+
      (b.value!=null?'<div class="l">Valor: '+L.brl(b.value)+'</div>':'')+(b.cat?'<div class="l">Categoria: '+esc(b.cat)+'</div>':'')+(b.obs?'<div class="l">Obs.: '+esc(b.obs)+'</div>':'')+
      '<div class="acts"><button class="btn'+(i.paid?' o':'')+'" data-a="pay" data-id="'+b.id+'" type="button">'+(i.paid?'Desfazer pagamento':'Marcar como paga')+'</button>'+
      '<button class="lnk" data-a="edit" data-id="'+b.id+'" type="button">Editar</button><button class="lnk" data-a="del" data-id="'+b.id+'" type="button">Remover</button></div></div>';
  });
  $('list').innerHTML=h;
}
function renderAvisos(){
  var p=L.pending(state),h='';
  p.forEach(function(x){h+='<div class="mini"><b>'+esc(x.title)+'</b><span class="row">'+esc(x.body)+'</span></div>';});
  $('hoje').innerHTML=h||'<div class="empty">Nenhum aviso para hoje até agora.</div>';
}
function render(){var r=rowsAll();renderInicio(r);renderContas(r);renderAvisos();}
$('list').addEventListener('click',function(e){
  var el=e.target.closest('button[data-a]');if(!el)return;
  var id=el.getAttribute('data-id'),b=state.bills.filter(function(x){return x.id===id;})[0];if(!b)return;
  var a=el.getAttribute('data-a');
  if(a==='pay'){b.paid=b.paid||{};var k=L.ym(new Date());if(b.paid[k])delete b.paid[k];else b.paid[k]=true;}
  else if(a==='edit'){openSheet(b);return;}
  else if(a==='del'){if(el.getAttribute('data-c')!=='1'){el.setAttribute('data-c','1');el.textContent='Toque de novo para confirmar';return;}state.bills=state.bills.filter(function(x){return x.id!==id;});}
  save();render();
});
document.querySelectorAll('.tab').forEach(function(t){t.addEventListener('click',function(){filter=t.getAttribute('data-f');document.querySelectorAll('.tab').forEach(function(x){x.setAttribute('aria-pressed',x===t?'true':'false');});render();});});
function openSheet(b){editId=b?b.id:null;$('f').reset();
  if(b){$('nome').value=b.name;$('dia').value=b.day;$('valor').value=b.value!=null?String(b.value).replace('.',','):'';$('cat').value=b.cat||'';$('obs').value=b.obs||'';}
  $('fTitle').textContent=b?'Editar conta':'Nova conta';$('sheet').classList.remove('hide');$('nome').focus();}
function closeSheet(){$('sheet').classList.add('hide');editId=null;}
$('fab').addEventListener('click',function(){openSheet(null);});
$('fCancel').addEventListener('click',closeSheet);
$('f').addEventListener('submit',function(e){
  e.preventDefault();
  var name=$('nome').value.trim(),day=parseInt($('dia').value,10);if(!name||!(day>=1&&day<=31))return;
  var d={name:name,day:day,value:parseVal($('valor').value),cat:$('cat').value,obs:$('obs').value.trim()};
  if(editId){var b=state.bills.filter(function(x){return x.id===editId;})[0];if(b)Object.assign(b,d);}
  else{d.id=String(Date.now())+Math.random().toString(36).slice(2,6);d.paid={};state.bills.push(d);}
  closeSheet();save();render();
});
$('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;
$('sDays').addEventListener('change',function(){state.settings.days=parseInt(this.value,10);save();render();});
$('sTime').addEventListener('change',function(){state.settings.time=this.value||'09:00';save();render();});
/* push */
function b64(s){var p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o;}
function sync(){
  if(!sub)return;
  var tz='America/Sao_Paulo';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||tz;}catch(e){}
  post({action:'sync',subscription:sub.toJSON(),bills:state.bills,settings:state.settings,tz:tz}).catch(function(){});
}
function status(){
  var el=$('nStatus'),en=$('nEnable'),te=$('nTest'),of=$('nOff');
  [en,te,of].forEach(function(x){x.classList.add('hide');});
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)){el.textContent='Este navegador não suporta notificações. No iPhone, instale o app na Tela de Início primeiro.';return;}
  if(Notification.permission==='denied'){el.textContent='Bloqueadas. Libere nas configurações do navegador ou do app.';return;}
  if(sub){el.textContent='Ativas. Você recebe os avisos mesmo com o app fechado.';te.classList.remove('hide');of.classList.remove('hide');}
  else{el.textContent='Desativadas.';en.classList.remove('hide');}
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
$('nTest').addEventListener('click',function(){if(!sub)return;var el=$('nStatus');post({action:'sync',subscription:sub.toJSON(),bills:state.bills,settings:state.settings,tz:Intl.DateTimeFormat().resolvedOptions().timeZone}).then(function(){return post({action:'test',endpoint:sub.endpoint});}).then(function(r){el.textContent=r.ok?'Teste enviado. A notificação deve chegar em instantes.':'Falha ao enviar o teste.';}).catch(function(){el.textContent='Falha ao enviar o teste.';});});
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
  document.querySelectorAll('nav a').forEach(function(a){if(a.getAttribute('data-v')===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('ttl').textContent=TITLES[v];$('fab').classList.toggle('hide',v!=='contas');window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
var d=new Date();$('mes').textContent=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][d.getMonth()]+' '+d.getFullYear();
route();render();status();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(function(){return reg();}).then(function(r){return r.pushManager?r.pushManager.getSubscription():null;}).then(function(s){sub=s;status();sync();}).catch(status);}
document.addEventListener('visibilitychange',function(){if(!document.hidden){render();sync();}});
setInterval(render,60000);
})();
