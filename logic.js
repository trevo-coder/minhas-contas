(function(g){
var DB='contas-db',ST='kv';
function idb(){return new Promise(function(res,rej){var r=indexedDB.open(DB,1);r.onupgradeneeded=function(){r.result.createObjectStore(ST);};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});}
function idbGet(k){return idb().then(function(d){return new Promise(function(res,rej){var q=d.transaction(ST).objectStore(ST).get(k);q.onsuccess=function(){res(q.result);};q.onerror=function(){rej(q.error);};});});}
function idbSet(k,v){return idb().then(function(d){return new Promise(function(res,rej){var t=d.transaction(ST,'readwrite');t.objectStore(ST).put(v,k);t.oncomplete=function(){res();};t.onerror=function(){rej(t.error);};});});}
function dim(y,m){return new Date(y,m+1,0).getDate();}
function sod(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate());}
function ym(d){return d.getFullYear()+'-'+(d.getMonth()+1);}
function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function dueIn(y,m,day){return new Date(y,m,Math.min(day,dim(y,m)));}
function info(b,now){
  var t=sod(now||new Date()),key=ym(t),paid=!!(b.paid&&b.paid[key]);
  var d=dueIn(t.getFullYear(),t.getMonth(),b.day),diff=Math.round((d-t)/864e5),rolled=false;
  if(diff<0&&paid){d=dueIn(t.getFullYear(),t.getMonth()+1,b.day);diff=Math.round((d-t)/864e5);rolled=true;}
  return {paid:paid,date:d,diff:diff,overdue:diff<0&&!paid,rolled:rolled};
}
function brl(n){return n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
function defaults(){return {bills:[],settings:{days:1,time:'09:00'}};}
function slot(now,t){var h=String(t).split(':');return new Date(now.getFullYear(),now.getMonth(),now.getDate(),+h[0],+h[1]);}
function pending(state,now,second){
  now=now||new Date();
  var s=state.settings||{days:1,time:'09:00'},at=slot(now,s.time);
  if(now<at) return [];
  var out=[];
  (state.bills||[]).forEach(function(b){
    var i=info(b,now);if(i.paid)return;
    var v=b.value!=null?' ('+brl(b.value)+')':'';
    if(i.overdue) out.push({id:b.id,type:'atraso',title:'Conta em atraso',body:b.name+v+' venceu há '+(-i.diff)+(i.diff===-1?' dia':' dias')});
    else if(i.diff===0) out.push({id:b.id,type:'hoje',title:'Vence hoje',body:b.name+v+' vence hoje.'});
    else if(i.diff===s.days) out.push({id:b.id,type:'antes',title:s.days===1?'Vence amanhã':'Vence em '+s.days+' dias',body:b.name+v+' vence '+(s.days===1?'amanhã':'em '+s.days+' dias')+' (dia '+b.day+').'});
  });
  if(second&&s.time2&&slot(now,s.time2)>at&&now>=slot(now,s.time2)){out.slice().forEach(function(p){out.push({id:p.id,type:p.type+'2',title:'Lembrete: '+p.title,body:p.body});});}
  return out;
}
function checkAndNotify(show){
  return Promise.all([idbGet('state'),idbGet('notified')]).then(function(r){
    var state=r[0],seen=r[1]||{};if(!state)return 0;
    var today=iso(new Date()),n={};
    Object.keys(seen).forEach(function(k){if(k.indexOf('|'+today+'|')>-1)n[k]=1;});
    var list=pending(state,null,true).filter(function(p){return !n[p.id+'|'+today+'|'+p.type];});
    return Promise.all(list.map(function(p){n[p.id+'|'+today+'|'+p.type]=1;return show(p.title,p.body,p.id+'-'+p.type);})).then(function(){return idbSet('notified',n);}).then(function(){return list.length;});
  });
}
g.Logic={idbGet:idbGet,idbSet:idbSet,info:info,brl:brl,defaults:defaults,pending:pending,checkAndNotify:checkAndNotify,dim:dim,sod:sod,ym:ym};
})(typeof self!=='undefined'?self:this);
