(function(){
var KEY='contas-v2',L=Logic,state=L.defaults(),filter='todas',editId=null,deferred=null;
var $=function(i){return document.getElementById(i);};
var MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.bills)state=s;}catch(e){}
state.settings=state.settings||{days:1,time:'09:00'};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function parseVal(s){s=String(s||'').replace(/[^\d,.-]/g,'');if(!s)return null;if(s.indexOf(',')>-1)s=s.replace(/\./g,'').replace(',','.');var n=parseFloat(s);return isNaN(n)?null:n;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}L.idbSet('state',state).catch(function(){});}
function reg(){return 'serviceWorker' in navigator?navigator.serviceWorker.ready:Promise.reject();}
function show(t,b,tag){return reg().then(function(r){return r.showNotification(t,{body:b,tag:tag,icon:'icon-192.png',badge:'icon-192.png',data:{url:'./'}});});}
function label(i){
  if(i.paid)return ['PAGA',true,'Paga neste mês'];
  if(i.overdue)return ['ATRASADA',true,'Venceu há '+(-i.diff)+(i.diff===-1?' dia':' dias')];
  if(i.diff===0)return ['HOJE',true,'Vence hoje'];
  if(i.diff===1)return ['AMANHÃ',true,'Vence amanhã'];
  return ['',false,'Vence em '+i.diff+' dias'];
}
function render(){
  var rows=state.bills.map(function(b){return {b:b,i:L.info(b)};});
  rows.sort(function(a,c){return (a.i.paid-c.i.paid)||(a.i.diff-c.i.diff);});
  var tot=0,paid=0;rows.forEach(function(r){if(r.b.value!=null){tot+=r.b.value;if(r.i.paid)paid+=r.b.value;}});
  $('sCount').textContent=rows.length;$('sTotal').textContent=L.brl(tot);$('sPaid').textContent=L.brl(paid);$('sLeft').textContent=L.brl(tot-paid);
  var al='',s=state.settings;
  var soon=rows.filter(function(r){return !r.i.paid&&!r.i.overdue&&r.i.diff>=0&&r.i.diff<=1;});
  var late=rows.filter(function(r){return r.i.overdue;});
  soon.forEach(function(r){al+='<div class="box inv" role="status"><b>'+(r.i.diff===0?'Vence hoje':'Vence amanhã')+'</b><span class="row">'+esc(r.b.name)+(r.b.value!=null?' · '+L.brl(r.b.value):'')+'</span></div>';});
  late.forEach(function(r){al+='<div class="box inv" role="status"><b>Em atraso</b><span class="row">'+esc(r.b.name)+' · venceu há '+(-r.i.diff)+(r.i.diff===-1?' dia':' dias')+'</span></div>';});
  if(!al&&rows.length)al='<div class="box" role="status"><b>Tudo em dia.</b> Nenhuma conta vence hoje ou amanhã.</div>';
  $('alerts').innerHTML=al;
  var vis=rows.filter(function(r){return filter==='todas'||(filter==='pend'&&!r.i.paid)||(filter==='pagas'&&r.i.paid);});
  var h='';
  if(!vis.length)h='<div class="empty">'+(rows.length?'Nenhuma conta neste filtro.':'Ainda não há contas.<br>Adicione a primeira no formulário abaixo.')+'</div>';
  vis.forEach(function(r){
    var b=r.b,i=r.i,l=label(i),cls=i.paid?'paga':((i.overdue||i.diff<=1)?'soon':'');
    h+='<div class="bill '+cls+'"><div class="day"><small>DIA</small>'+b.day+'</div>'+
      '<div class="n">'+esc(b.name)+'</div>'+
      (l[0]?'<span class="tag '+(l[1]?'f':'')+'">'+l[0]+'</span>':'')+
      '<div class="l">'+l[2]+'</div>'+
      '<div class="l">Data: '+i.date.getDate()+' de '+MESES[i.date.getMonth()]+'</div>'+
      (b.value!=null?'<div class="l">Valor: '+L.brl(b.value)+'</div>':'')+
      (b.cat?'<div class="l">Categoria: '+esc(b.cat)+'</div>':'')+
      (b.obs?'<div class="l">Obs.: '+esc(b.obs)+'</div>':'')+
      '<div class="acts"><button class="btn'+(i.paid?' o':'')+'" data-a="pay" data-id="'+b.id+'" type="button">'+(i.paid?'Desfazer pagamento':'Marcar como paga')+'</button>'+
      '<button class="lnk" data-a="edit" data-id="'+b.id+'" type="button">Editar</button>'+
      '<button class="lnk" data-a="del" data-id="'+b.id+'" type="button">Remover</button></div></div>';
  });
  $('list').innerHTML=h;
}
$('list').addEventListener('click',function(e){
  var el=e.target.closest('button[data-a]');if(!el)return;
  var id=el.getAttribute('data-id'),b=state.bills.filter(function(x){return x.id===id;})[0];if(!b)return;
  var a=el.getAttribute('data-a');
  if(a==='pay'){b.paid=b.paid||{};var k=L.ym(new Date());if(b.paid[k])delete b.paid[k];else b.paid[k]=true;}
  else if(a==='edit'){editId=id;$('nome').value=b.name;$('dia').value=b.day;$('valor').value=b.value!=null?String(b.value).replace('.',','):'';$('cat').value=b.cat||'';$('obs').value=b.obs||'';$('fTitle').textContent='Editar conta';$('fSave').textContent='Salvar alterações';$('fCancel').classList.remove('hide');$('f').scrollIntoView({behavior:'smooth'});return;}
  else if(a==='del'){if(el.getAttribute('data-c')!=='1'){el.setAttribute('data-c','1');el.textContent='Toque de novo para confirmar';return;}state.bills=state.bills.filter(function(x){return x.id!==id;});}
  save();render();
});
document.querySelectorAll('.tab').forEach(function(t){t.addEventListener('click',function(){filter=t.getAttribute('data-f');document.querySelectorAll('.tab').forEach(function(x){x.setAttribute('aria-pressed',x===t?'true':'false');});render();});});
function resetForm(){editId=null;$('f').reset();$('fTitle').textContent='Adicionar conta';$('fSave').textContent='Adicionar conta';$('fCancel').classList.add('hide');}
$('fCancel').addEventListener('click',resetForm);
$('f').addEventListener('submit',function(e){
  e.preventDefault();
  var name=$('nome').value.trim(),day=parseInt($('dia').value,10);if(!name||!(day>=1&&day<=31))return;
  var data={name:name,day:day,value:parseVal($('valor').value),cat:$('cat').value,obs:$('obs').value.trim()};
  if(editId){var b=state.bills.filter(function(x){return x.id===editId;})[0];if(b)Object.assign(b,data);}
  else{data.id=String(Date.now())+Math.random().toString(36).slice(2,6);data.paid={};state.bills.push(data);}
  resetForm();save();render();notifyCheck();
});
$('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;
$('sDays').addEventListener('change',function(){state.settings.days=parseInt(this.value,10);save();notifyCheck();});
$('sTime').addEventListener('change',function(){state.settings.time=this.value||'09:00';save();notifyCheck();});
/* notificações */
function status(){
  var el=$('nStatus'),en=$('nEnable'),te=$('nTest');
  if(!('Notification' in window)||!('serviceWorker' in navigator)){el.textContent='Este navegador não suporta notificações. No iPhone, instale o app na Tela de Início primeiro.';en.classList.add('hide');te.classList.add('hide');return;}
  var p=Notification.permission;
  if(p==='granted'){el.textContent='Ativadas. Avisos '+(state.settings.days===0?'no dia':state.settings.days+' dia(s) antes')+', às '+state.settings.time+'.';en.classList.add('hide');te.classList.remove('hide');}
  else if(p==='denied'){el.textContent='Bloqueadas. Libere nas configurações do navegador ou do app.';en.classList.add('hide');te.classList.add('hide');}
  else{el.textContent='Desativadas.';en.classList.remove('hide');te.classList.add('hide');}
}
function notifyCheck(){if(!('Notification' in window)||Notification.permission!=='granted')return;L.checkAndNotify(show).catch(function(){});}
$('nEnable').addEventListener('click',function(){
  Notification.requestPermission().then(function(){status();registerPeriodic();notifyCheck();});
});
$('nTest').addEventListener('click',function(){show('Teste de notificação','Está funcionando. Você receberá os avisos de vencimento aqui.','teste').catch(function(){});});
function registerPeriodic(){
  reg().then(function(r){if(r.periodicSync){return r.periodicSync.register('check-bills',{minInterval:6*60*60*1000});}}).catch(function(){});
}
/* instalar */
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;$('install').classList.remove('hide');});
$('install').addEventListener('click',function(){if(!deferred)return;deferred.prompt();deferred=null;$('install').classList.add('hide');});
/* backup */
$('exp').addEventListener('click',function(){
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,1)],{type:'application/json'}));a.download='contas-backup.json';document.body.appendChild(a);a.click();a.remove();
});
$('imp').addEventListener('change',function(){
  var f=this.files[0];if(!f)return;var r=new FileReader();
  r.onload=function(){try{var d=JSON.parse(r.result);if(!d||!Array.isArray(d.bills))throw 0;state={bills:d.bills,settings:d.settings||state.settings};$('sDays').value=String(state.settings.days);$('sTime').value=state.settings.time;save();render();status();}catch(e){alert('Arquivo de backup inválido.');}};
  r.readAsText(f);this.value='';
});
/* start */
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(function(){status();if(Notification.permission==='granted'){registerPeriodic();notifyCheck();}}).catch(status);}
save();render();status();
document.addEventListener('visibilitychange',function(){if(!document.hidden){render();notifyCheck();}});
setInterval(function(){render();notifyCheck();},60000);
})();
