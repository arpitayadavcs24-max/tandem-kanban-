(function(){
"use strict";
var PAL=["#3b6fdc","#c2410c","#0f8b8d","#7c3aed","#2f9e6b","#b45309","#be185d","#4d7c0f","#0369a1","#9333ea","#dc2626","#0d9488"];
var COLS=[{id:"todo",name:"To Do",c:"var(--todo)"},{id:"prog",name:"In Progress",c:"var(--prog)"},{id:"done",name:"Done",c:"var(--done)"}];
var PRI={high:{n:"High",c:"#d64545"},med:{n:"Medium",c:"#e8912d"},low:{n:"Low",c:"#3b6fdc"}};
var PKEY="tandem-profiles",SKEY="tandem-session",DKEY="tandem-data-",TKEY="tandem-theme";
var memStore={},profiles=[],me=null,D=null,rt={},f={q:"",who:"",pri:""};
var dragId=null,pendingRender=false,simOn=false,conflictSet={},youTimer=null,editingId=null,curEls={},delArmed=false;

/* storage with in-memory fallback */
function lsGet(k){try{var v=localStorage.getItem(k);if(v!==null)return v}catch(e){}return k in memStore?memStore[k]:null}
function lsSet(k,v){memStore[k]=v;try{localStorage.setItem(k,v)}catch(e){}}
function lsDel(k){delete memStore[k];try{localStorage.removeItem(k)}catch(e){}}

/* helpers */
function $(id){return document.getElementById(id)}
function pad(n){return n<10?"0"+n:""+n}
function iso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function inDays(n){var d=new Date();d.setDate(d.getDate()+n);return iso(d)}
function uid(p){return p+Date.now().toString(36)+Math.floor(Math.random()*46656).toString(36)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function ini(n){var p=String(n).trim().split(/\s+/);return((p[0]||"?")[0]+(p.length>1?p[p.length-1][0]:"")).toUpperCase()}
function clock(){return new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"})}
function getCol(id){return COLS.filter(function(c){return c.id===id})[0]}
function member(id){return D.team.filter(function(m){return m.id===id})[0]}
function label(id){return id==="me"?"You":(member(id)?member(id).name:"Someone")}
function task(id){return D.tasks.filter(function(t){return t.id===id})[0]}
function validEmail(s){return !s||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)}
function note(m,bad){D.log.unshift({t:clock(),m:m,bad:!!bad});D.log=D.log.slice(0,40)}
function saveProfiles(){lsSet(PKEY,JSON.stringify(profiles))}
function saveData(){if(me)lsSet(DKEY+me.id,JSON.stringify(D))}
function toast(msg,lbl,fn){
 var box=$("toasts"),el=document.createElement("div"),s=document.createElement("span");
 el.className="toast";s.textContent=msg;el.appendChild(s);
 if(lbl){var b=document.createElement("button");b.type="button";b.textContent=lbl;b.onclick=function(){fn();el.remove()};el.appendChild(b)}
 box.appendChild(el);setTimeout(function(){el.remove()},5500);while(box.children.length>3)box.firstChild.remove();
}

/* data */
function clean(o){
 if(!o||!Array.isArray(o.tasks)||!Array.isArray(o.team))return null;
 var team=[{id:"me",name:me.name,color:PAL[0]}],ids={me:1};
 o.team.forEach(function(m){if(m&&typeof m.id==="string"&&typeof m.name==="string"&&m.name.trim()&&!ids[m.id]&&team.length<12){ids[m.id]=1;team.push({id:m.id,name:m.name.trim().slice(0,30),color:PAL[team.length%PAL.length]})}});
 var tasks=[],seen={},nid=1;
 o.tasks.forEach(function(t){
  if(t&&typeof t.id==="number"&&!seen[t.id]&&typeof t.title==="string"&&t.title.trim()&&getCol(t.st)&&PRI[t.pri]){
   seen[t.id]=1;tasks.push({id:t.id,title:t.title.trim().slice(0,80),desc:typeof t.desc==="string"?t.desc.slice(0,240):"",who:ids[t.who]?t.who:"me",pri:t.pri,st:t.st,due:/^\d{4}-\d{2}-\d{2}$/.test(t.due||"")?t.due:""});
   if(t.id>=nid)nid=t.id+1}});
 var log=(Array.isArray(o.log)?o.log:[]).filter(function(l){return l&&typeof l.m==="string"}).slice(0,40).map(function(l){return{t:String(l.t||""),m:l.m,bad:!!l.bad}});
 return{ws:typeof o.ws==="string"&&o.ws.trim()?o.ws.trim().slice(0,40):"",team:team,tasks:tasks,nextId:nid,log:log};
}
function loadData(){
 var d=null;try{d=clean(JSON.parse(lsGet(DKEY+me.id)))}catch(e){}
 return d||{ws:"",team:[{id:"me",name:me.name,color:PAL[0]}],tasks:[],nextId:1,log:[]};
}
function wsName(){return D.ws||me.name+"’s workspace"}

/* views */
function showViews(){
 $("landing").hidden=!!me;$("appView").hidden=!me;document.body.classList.toggle("in-app",!!me);renderNav();
 if(!me)renderLanding();
}
function renderNav(){
 $("navUser").innerHTML=me?
  '<button class="btn" type="button" data-nav="team">Team</button><button class="btn me" type="button" data-nav="prof" aria-label="Open profile"><span class="bigav" style="background:'+PAL[0]+'">'+esc(ini(me.name))+'</span><span class="nm2">'+esc(me.name.split(" ")[0])+'</span></button><button class="btn" type="button" data-nav="out">Sign out</button>':
  '<a class="btn primary" href="#start">Get started</a>';
}
function renderLanding(){
 $("profilesBox").hidden=!profiles.length;$("startTitle").textContent=profiles.length?"New profile":"Create your profile";
 $("plist").innerHTML=profiles.map(function(p,i){return '<button class="pbtn" type="button" data-pid="'+esc(p.id)+'"><span class="bigav" style="background:'+PAL[(i+1)%PAL.length]+'">'+esc(ini(p.name))+'</span><span><b>'+esc(p.name)+'</b><small>'+esc(p.role||"Profile")+'</small></span></button>'}).join("");
}
function start(p){
 me=p;lsSet(SKEY,p.id);D=loadData();rt={me:{focus:null,online:true}};simOn=false;conflictSet={};f={q:"",who:"",pri:""};
 $("q").value="";$("fPri").value="";buildSelects();syncSim();showViews();render();window.scrollTo(0,0);
}
function signOut(){me=null;D=null;lsDel(SKEY);simOn=false;showViews();window.scrollTo(0,0)}
function buildSelects(){
 var opts=D.team.map(function(m){return '<option value="'+esc(m.id)+'">'+esc(m.id==="me"?m.name+" (you)":m.name)+'</option>'}).join("");
 $("fAssign").innerHTML=opts;$("fWho").innerHTML='<option value="">Everyone</option>'+opts;
 if(!member(f.who))f.who="";$("fWho").value=f.who;
}
function syncSim(){
 var can=D&&D.team.length>1;$("simBtn").hidden=!can;
 if(!can)simOn=false;
 $("simBtn").textContent=simOn?"Stop simulation":"Simulate teammates";$("simBtn").setAttribute("aria-pressed",String(simOn));
 D&&D.team.forEach(function(m){if(m.id!=="me")rt[m.id]={focus:null,online:true}});
}

/* board logic */
function visible(t){
 if(f.who&&t.who!==f.who)return false;if(f.pri&&t.pri!==f.pri)return false;
 if(f.q&&(t.title+" "+t.desc).toLowerCase().indexOf(f.q.toLowerCase())<0)return false;return true;
}
function filtering(){return !!(f.q||f.who||f.pri)}
function conflicts(){
 var by={},out={};
 D.team.forEach(function(m){var r=rt[m.id];if(r&&r.online&&r.focus!=null&&task(r.focus))(by[r.focus]=by[r.focus]||[]).push(m.id)});
 Object.keys(by).forEach(function(k){if(by[k].length>1)out[k]=by[k]});return out;
}
function move(id,to,actor){
 var t=task(id);if(!t||t.st===to||!getCol(to))return false;
 var cf=conflicts()[id];
 if(cf&&actor!=="me"&&cf.indexOf("me")>-1){note(label(actor)+" tried to move “"+t.title+"” while you were on it. Move blocked.",true);return false}
 var from=getCol(t.st).name;t.st=to;note(label(actor)+" moved “"+t.title+"” from "+from+" to "+getCol(to).name+".");return true;
}
function dueInfo(t){
 if(!t.due)return null;
 var today=iso(new Date()),lbl=new Date(t.due+"T00:00:00").toLocaleDateString([],{month:"short",day:"numeric"});
 if(t.st==="done")return{cls:"",txt:lbl};
 if(t.due<today)return{cls:"late",txt:"Overdue · "+lbl};
 if(t.due===today)return{cls:"today",txt:"Due today"};
 return{cls:"",txt:lbl};
}
function rects(){var m={};document.querySelectorAll(".card").forEach(function(el){m[el.dataset.id]=el.getBoundingClientRect()});return m}
function cardHtml(t,ci,cf,onCard){
 var u=member(t.who)||member("me"),isC=!!cf[t.id],di=dueInfo(t);
 var chips=(onCard[t.id]||[]).filter(function(m){return m.id!=="me"||D.team.length>1}).map(function(m){return '<span class="chip" title="'+esc(label(m.id))+' is on this card" style="background:'+m.color+'">'+esc(ini(m.name))+'</span>'}).join("");
 return '<article class="card'+(isC?" conflict":"")+'" draggable="true" tabindex="0" data-id="'+t.id+'" style="--p:'+PRI[t.pri].c+'" aria-label="'+esc(t.title)+', '+PRI[t.pri].n+' priority, '+esc(u.name)+(isC?', possible conflict':"")+'. Enter to edit, arrow keys to move.">'+
 '<div class="t">'+esc(t.title)+'</div>'+(t.desc?'<div class="d">'+esc(t.desc)+'</div>':"")+
 '<div class="meta"><span class="tags"><span>'+esc(u.name)+'</span><span>'+PRI[t.pri].n+'</span>'+(di?'<span class="due '+di.cls+'">'+esc(di.txt)+'</span>':"")+'</span>'+
 '<span class="acts"><button type="button" data-act="back" data-id="'+t.id+'" aria-label="Move back"'+(ci===0?" disabled":"")+'>◀</button><button type="button" data-act="fwd" data-id="'+t.id+'" aria-label="Move forward"'+(ci===COLS.length-1?" disabled":"")+'>▶</button></span></div>'+
 '<div class="chips">'+chips+'</div>'+(isC?'<div class="warn">⚠ Possible conflict: '+esc(cf[t.id].map(label).join(" & "))+' are on this card</div>':"")+'</article>';
}
function render(){
 if(!me||!D)return;
 if(dragId!=null){pendingRender=true;return}
 pendingRender=false;
 var before=rects(),cf=conflicts(),onCard={},ae=document.activeElement,keep=ae&&ae.dataset&&ae.dataset.act?ae.dataset.act+":"+ae.dataset.id:null;
 D.team.forEach(function(m){var r=rt[m.id];if(r&&r.online&&r.focus!=null)(onCard[r.focus]=onCard[r.focus]||[]).push(m)});
 $("board").innerHTML=COLS.map(function(col,ci){
  var list=D.tasks.filter(function(t){return t.st===col.id&&visible(t)});
  var body=list.length?list.map(function(t){return cardHtml(t,ci,cf,onCard)}).join(""):'<div class="empty">'+(filtering()?"No matching tasks":"Drop a card here")+'</div>';
  return '<section class="col" data-col="'+col.id+'" style="--c:'+col.c+'" aria-label="'+col.name+'"><h3>'+col.name+'<span class="count">'+list.length+'</span></h3>'+body+'</section>';
 }).join("");
 cursors();
 if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
  document.querySelectorAll(".card").forEach(function(el){
   var b=before[el.dataset.id];if(!b||!el.animate)return;
   var a=el.getBoundingClientRect(),dx=b.left-a.left,dy=b.top-a.top;
   if(Math.abs(dx)>1||Math.abs(dy)>1)el.animate([{transform:"translate("+dx+"px,"+dy+"px)"},{transform:"none"}],{duration:340,easing:"cubic-bezier(.2,.8,.2,1)"});
  });
 }
 if(keep){var p=keep.split(":"),el=document.querySelector('[data-act="'+p[0]+'"][data-id="'+p[1]+'"]');if(el&&!el.disabled)el.focus()}
 Object.keys(cf).forEach(function(k){if(!conflictSet[k]){var t=task(+k);if(t)note("Conflict: "+cf[k].map(label).join(" & ")+" are on “"+t.title+"” at the same time.",true)}});
 conflictSet=cf;
 $("welcome").hidden=D.tasks.length>0;
 renderHead();renderDash();renderPresence();renderLog();saveData();
}
function renderHead(){
 var h=new Date().getHours(),g=h<12?"Good morning":h<18?"Good afternoon":"Good evening";
 $("wsTitle").textContent=g+", "+me.name.split(" ")[0];
 $("wsSub").textContent=wsName()+" · "+new Date().toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"});
}
function cursors(){
 var layer=$("cursors"),wr=$("boardWrap").getBoundingClientRect();
 D.team.forEach(function(m,i){
  if(m.id==="me")return;
  var el=curEls[m.id];
  if(!el){el=document.createElement("div");el.className="cursor hide";el.style.setProperty("--c",m.color);
   el.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16"><path d="M1 1l5 14 2-6 6-2z" fill="currentColor"/></svg><span></span>';el.lastChild.textContent=m.name;layer.appendChild(el);curEls[m.id]=el}
  var r0=rt[m.id],card=simOn&&r0&&r0.online&&r0.focus!=null?document.querySelector('.card[data-id="'+r0.focus+'"]'):null;
  if(!card){el.classList.add("hide");return}
  var r=card.getBoundingClientRect();el.classList.remove("hide");
  el.style.transform="translate("+Math.round(r.left-wr.left+r.width*(0.35+(i%4)*0.12))+"px,"+Math.round(r.top-wr.top+r.height*0.5)+"px)";
 });
 Object.keys(curEls).forEach(function(k){if(!member(k)){curEls[k].remove();delete curEls[k]}});
}
function renderDash(){
 var n=D.tasks.length,c={todo:0,prog:0,done:0},open={},late=0,today=iso(new Date());
 D.tasks.forEach(function(t){c[t.st]++;if(t.st!=="done"){open[t.who]=(open[t.who]||0)+1;if(t.due&&t.due<today)late++}});
 var pct=n?Math.round(c.done/n*100):0,st,col;
 if(!n){st="Not started";col="#59697e"}else if(c.done===n){st="All done";col="#2f9e6b"}else if(pct>=60){st="On track";col="#2f9e6b"}else if(pct>=30){st="In progress";col="#b8650c"}else if(late){st="Needs attention";col="#d64545"}else{st="Getting started";col="#3b6fdc"}
 var w=function(v){return n?v/n*100:0},C=2*Math.PI*38;
 var ppl=D.team.filter(function(m){return open[m.id]}).map(function(m){return esc(m.id==="me"?"You":m.name)+" "+open[m.id]}).join(" · ")||"nothing open";
 $("dash").innerHTML=
 '<div class="ring"><svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="38" fill="none" stroke="var(--line)" stroke-width="9"/><circle cx="46" cy="46" r="38" fill="none" stroke="var(--done)" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(C*pct/100).toFixed(1)+' '+C.toFixed(1)+'"/></svg><b>'+pct+'%</b></div>'+
 '<div class="stat"><b>'+n+'</b><span>Total tasks</span></div>'+
 '<div class="stat"><b style="color:var(--todo)">'+c.todo+'</b><span>To Do</span></div>'+
 '<div class="stat"><b style="color:var(--prog)">'+c.prog+'</b><span>In Progress</span></div>'+
 '<div class="stat"><b style="color:var(--done)">'+c.done+'</b><span>Done</span></div>'+
 '<div class="stat"><b style="color:'+(late?"var(--bad)":"inherit")+'">'+late+'</b><span>Overdue</span></div>'+
 '<div class="stat"><span class="badge" style="background:'+col+'">'+st+'</span><br><span>Status</span></div>'+
 '<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="Progress"><i style="width:'+w(c.done)+'%;background:var(--done)"></i><i style="width:'+w(c.prog)+'%;background:var(--prog)"></i><i style="width:'+w(c.todo)+'%;background:var(--todo)"></i></div>'+
 '<div class="load">Open work: '+ppl+'</div>';
}
function renderPresence(){
 $("avatars").innerHTML=D.team.map(function(m){
  var r=rt[m.id],cls=m.id==="me"?"on":simOn&&r?(r.online?"on":"off"):"";
  return '<span class="av '+cls+'" style="background:'+m.color+'" title="'+esc(m.name)+'">'+esc(ini(m.name))+'</span>'}).join("");
}
function renderLog(){
 $("log").innerHTML=D.log.length?D.log.map(function(l){return '<li class="'+(l.bad?"bad":"")+'"><time>'+esc(l.t)+'</time>'+esc(l.m)+'</li>'}).join(""):'<li>Nothing yet. Add a task or move a card and it will show up here.</li>';
}

/* simulation (only for teammates the user added) */
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function tick(){
 if(!me||!simOn||document.hidden||dragId!=null||document.querySelector("dialog[open]")||!D.tasks.length)return;
 var bots=D.team.filter(function(m){return m.id!=="me"});if(!bots.length)return;
 var u=pick(bots),r=rt[u.id]||(rt[u.id]={focus:null,online:true});
 if(Math.random()<0.1){r.online=!r.online;if(!r.online)r.focus=null;render();return}
 if(!r.online){render();return}
 var t=pick(D.tasks),busy=D.team.filter(function(x){var y=rt[x.id];return x!==u&&y&&y.online&&y.focus!=null&&task(y.focus)});
 if(busy.length&&Math.random()<0.4)t=task(rt[pick(busy).id].focus);
 r.focus=t.id;
 if(Math.random()<0.35&&!conflicts()[t.id]){
  var i=COLS.findIndex(function(c){return c.id===t.st}),to=(i===0||(i<COLS.length-1&&Math.random()<0.75))?COLS[i+1]:COLS[i-1];
  if(to)move(t.id,to.id,u.id);
 }
 bots.forEach(function(b){if(b!==u&&rt[b.id]&&Math.random()<0.35)rt[b.id].focus=null});
 render();
}
function youFocus(id){rt.me.focus=id;clearTimeout(youTimer);youTimer=setTimeout(function(){if(rt.me){rt.me.focus=null;render()}},5000)}

/* dialogs */
function openDlg(d){if(typeof d.showModal==="function")d.showModal();else d.setAttribute("open","")}
function closeDlg(d){if(typeof d.close==="function")d.close();else d.removeAttribute("open")}
function openTask(id){
 editingId=id||null;var t=id?task(id):null;
 $("fErr").textContent="";$("dlgTitle").textContent=t?"Edit task":"New task";
 buildSelects();
 $("fTitle").value=t?t.title:"";$("fDesc").value=t?t.desc:"";$("fAssign").value=t?t.who:(f.who||"me");
 $("fPrio").value=t?t.pri:"med";$("fDue").value=t?t.due:"";$("fStatus").value=t?t.st:"todo";
 $("delBtn").hidden=!t;if(t)youFocus(t.id);
 openDlg($("dlg"));$("fTitle").focus();
}
function removeTask(id){
 var i=D.tasks.findIndex(function(t){return t.id===id});if(i<0)return;
 var t=D.tasks.splice(i,1)[0];Object.keys(rt).forEach(function(k){if(rt[k].focus===id)rt[k].focus=null});
 note("You deleted “"+t.title+"”.");render();
 toast("Deleted “"+t.title+"”","Undo",function(){D.tasks.splice(Math.min(i,D.tasks.length),0,t);note("You restored “"+t.title+"”.");render()});
}
function renderTeam(){
 $("teamList").innerHTML=D.team.map(function(m){return '<li><span class="bigav" style="background:'+m.color+';width:30px;height:30px;font-size:12px">'+esc(ini(m.name))+'</span><span class="nm">'+esc(m.name)+(m.id==="me"?" (you)":"")+'</span>'+(m.id==="me"?"":'<button type="button" data-rm="'+esc(m.id)+'" aria-label="Remove '+esc(m.name)+'">Remove</button>')+'</li>'}).join("");
}
function openProfile(){
 delArmed=false;$("delProf").textContent="Delete profile";$("pErr").textContent="";$("bk").value="";
 $("pName").value=me.name;$("pEmail").value=me.email||"";$("pRole").value=me.role||"";$("pWs").value=D.ws||"";openDlg($("profDlg"));
}

/* events */
document.addEventListener("click",function(e){
 var n=e.target.closest("[data-nav]");
 if(n){var a=n.dataset.nav;if(a==="team"){renderTeam();$("tErr").textContent="";openDlg($("teamDlg"))}else if(a==="prof")openProfile();else if(a==="out"){signOut()}return}
 var pb=e.target.closest("[data-pid]");
 if(pb){var p=profiles.filter(function(x){return x.id===pb.dataset.pid})[0];if(p)start(p);return}
 if(e.target.closest("[data-close]")){var d=e.target.closest("dialog");if(d)closeDlg(d)}
});
$("startForm").addEventListener("submit",function(e){
 e.preventDefault();
 var name=$("sName").value.trim().replace(/\s+/g," "),email=$("sEmail").value.trim(),err=$("sErr");
 if(!name){err.textContent="Enter your name to continue.";$("sName").focus();return}
 if(!validEmail(email)){err.textContent="That email doesn’t look right. Fix it or leave it blank.";$("sEmail").focus();return}
 err.textContent="";
 var p={id:uid("p"),name:name,email:email,role:$("sRole").value.trim(),created:Date.now()};
 profiles.push(p);saveProfiles();
 lsSet(DKEY+p.id,JSON.stringify({ws:$("sWs").value.trim().slice(0,40),team:[],tasks:[],nextId:1,log:[]}));
 this.reset();start(p);toast("Welcome, "+name.split(" ")[0]+". Your board is ready.");
});
var board=$("board");
board.addEventListener("click",function(e){
 var b=e.target.closest("button[data-act]");
 if(b){var id=+b.dataset.id,t=task(id);if(!t)return;youFocus(id);
  var i=COLS.findIndex(function(c){return c.id===t.st}),to=COLS[i+(b.dataset.act==="fwd"?1:-1)];
  if(to)move(id,to.id,"me");render();return}
 var c=e.target.closest(".card");if(c)openTask(+c.dataset.id);
});
board.addEventListener("mouseover",function(e){var c=e.target.closest(".card");if(c&&dragId==null&&D.team.length>1){var id=+c.dataset.id;if(rt.me.focus!==id)youFocus(id)}});
board.addEventListener("dragstart",function(e){
 var c=e.target.closest&&e.target.closest(".card");if(!c)return;
 dragId=+c.dataset.id;youFocus(dragId);
 try{e.dataTransfer.setData("text/plain",String(dragId));e.dataTransfer.effectAllowed="move"}catch(x){}
 setTimeout(function(){c.classList.add("drag")},0);
});
board.addEventListener("dragover",function(e){
 var col=e.target.closest(".col");if(!col||dragId==null)return;e.preventDefault();
 document.querySelectorAll(".col.over").forEach(function(x){if(x!==col)x.classList.remove("over")});col.classList.add("over");
});
board.addEventListener("drop",function(e){
 var col=e.target.closest(".col");if(!col||dragId==null)return;e.preventDefault();
 var id=dragId;dragId=null;move(id,col.dataset.col,"me");render();
});
board.addEventListener("dragend",function(){
 dragId=null;document.querySelectorAll(".col.over,.card.drag").forEach(function(x){x.classList.remove("over","drag")});if(pendingRender)render();
});
board.addEventListener("keydown",function(e){
 var c=e.target.closest&&e.target.closest(".card");if(!c||e.target!==c)return;
 var id=+c.dataset.id,t=task(id),i=COLS.findIndex(function(x){return x.id===t.st}),to=null;
 if(e.key==="Enter"){e.preventDefault();openTask(id);return}
 if(e.key==="ArrowRight")to=COLS[i+1];else if(e.key==="ArrowLeft")to=COLS[i-1];
 if(to){e.preventDefault();youFocus(id);move(id,to.id,"me");render();var el=document.querySelector('.card[data-id="'+id+'"]');if(el)el.focus()}
});
$("taskForm").addEventListener("submit",function(e){
 e.preventDefault();
 var title=$("fTitle").value.trim().replace(/\s+/g," ");
 if(!title){$("fErr").textContent="Enter a title for the task.";$("fTitle").focus();return}
 var data={title:title.slice(0,80),desc:$("fDesc").value.trim().slice(0,240),who:$("fAssign").value,pri:$("fPrio").value,due:$("fDue").value||"",st:$("fStatus").value};
 if(!member(data.who))data.who="me";
 if(editingId){var t=task(editingId);if(t){Object.assign(t,data);note("You updated “"+t.title+"”.");toast("Task saved")}}
 else{var nt=Object.assign({id:D.nextId++},data);D.tasks.push(nt);note("You added “"+nt.title+"” to "+getCol(nt.st).name+(nt.who!=="me"?" for "+label(nt.who):"")+".");toast("Task added")}
 closeDlg($("dlg"));render();
});
$("delBtn").addEventListener("click",function(){var id=editingId;closeDlg($("dlg"));if(id)removeTask(id)});
["dlg","teamDlg","profDlg"].forEach(function(id){$(id).addEventListener("click",function(e){if(e.target===this)closeDlg(this)})});
$("newBtn").addEventListener("click",function(){openTask()});
$("firstBtn").addEventListener("click",function(){openTask()});
$("q").addEventListener("input",function(){f.q=this.value.trim();render()});
$("fWho").addEventListener("change",function(){f.who=this.value;render()});
$("fPri").addEventListener("change",function(){f.pri=this.value;render()});
$("simBtn").addEventListener("click",function(){
 simOn=!simOn;if(!simOn)Object.keys(rt).forEach(function(k){if(k!=="me")rt[k].focus=null});
 syncSim();note(simOn?"Teammate simulation started.":"Teammate simulation stopped.");render();
});
$("teamForm").addEventListener("submit",function(e){
 e.preventDefault();var inp=$("tName"),name=inp.value.trim().replace(/\s+/g," "),err=$("tErr");
 if(!name){err.textContent="Enter a name.";inp.focus();return}
 if(D.team.length>=12){err.textContent="A workspace can have up to 12 people.";return}
 if(D.team.some(function(m){return m.name.toLowerCase()===name.toLowerCase()})){err.textContent="Someone with that name is already on the team.";inp.focus();return}
 err.textContent="";D.team.push({id:uid("m"),name:name,color:PAL[D.team.length%PAL.length]});
 inp.value="";note("You added "+name+" to the team.");buildSelects();syncSim();renderTeam();render();inp.focus();
});
$("teamList").addEventListener("click",function(e){
 var b=e.target.closest("[data-rm]");if(!b)return;
 var id=b.dataset.rm,m=member(id);if(!m)return;
 var moved=0;D.tasks.forEach(function(t){if(t.who===id){t.who="me";moved++}});
 D.team=D.team.filter(function(x){return x.id!==id});delete rt[id];
 note("You removed "+m.name+" from the team"+(moved?" and took over "+moved+" task"+(moved>1?"s":""):"")+".");
 buildSelects();syncSim();renderTeam();render();
});
$("profForm").addEventListener("submit",function(e){
 e.preventDefault();var name=$("pName").value.trim().replace(/\s+/g," "),email=$("pEmail").value.trim();
 if(!name){$("pErr").textContent="Name can’t be empty.";return}
 if(!validEmail(email)){$("pErr").textContent="That email doesn’t look right.";return}
 me.name=name;me.email=email;me.role=$("pRole").value.trim();D.ws=$("pWs").value.trim().slice(0,40);
 member("me").name=name;saveProfiles();renderNav();buildSelects();closeDlg($("profDlg"));render();toast("Profile saved");
});
$("showBk").addEventListener("click",function(){$("bk").value=JSON.stringify({app:"tandem",version:1,ws:D.ws,team:D.team.map(function(m){return{id:m.id,name:m.name}}),tasks:D.tasks,log:D.log});$("bk").select();$("pErr").textContent=""});
$("loadBk").addEventListener("click",function(){
 var d=null;try{var o=JSON.parse($("bk").value);if(o&&o.app==="tandem")d=clean(o)}catch(x){}
 if(!d){$("pErr").textContent="That doesn’t look like a Tandem backup. Paste the full text and try again.";return}
 var old=D;D=d;rt={me:{focus:null,online:true}};simOn=false;note("You restored a backup.");buildSelects();syncSim();closeDlg($("profDlg"));render();
 toast("Backup restored","Undo",function(){D=old;rt={me:{focus:null,online:true}};buildSelects();syncSim();render()});
});
$("delProf").addEventListener("click",function(){
 if(!delArmed){delArmed=true;this.textContent="Click again to delete everything";return}
 var id=me.id;profiles=profiles.filter(function(p){return p.id!==id});saveProfiles();lsDel(DKEY+id);closeDlg($("profDlg"));signOut();toast("Profile deleted");
});
document.addEventListener("keydown",function(e){
 if(!me||document.querySelector("dialog[open]")||e.ctrlKey||e.metaKey||e.altKey)return;
 var tg=(e.target.tagName||"").toLowerCase();if(tg==="input"||tg==="textarea"||tg==="select")return;
 if(e.key==="n"||e.key==="N"){e.preventDefault();openTask()}else if(e.key==="/"){e.preventDefault();$("q").focus()}
});
window.addEventListener("resize",function(){if(me)cursors()});
function setTheme(t){document.documentElement.setAttribute("data-theme",t);$("themeBtn").textContent=t==="dark"?"Light mode":"Dark mode";lsSet(TKEY,t)}
$("themeBtn").addEventListener("click",function(){setTheme(document.documentElement.getAttribute("data-theme")==="dark"?"light":"dark")});

/* init */
(function(){
 var th=lsGet(TKEY);if(th!=="dark"&&th!=="light")th=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";setTheme(th);
 try{var ps=JSON.parse(lsGet(PKEY)||"[]");profiles=Array.isArray(ps)?ps.filter(function(p){return p&&typeof p.id==="string"&&typeof p.name==="string"&&p.name}):[]}catch(e){profiles=[]}
 var sid=lsGet(SKEY),p=profiles.filter(function(x){return x.id===sid})[0];
 if(p)start(p);else{me=null;showViews()}
 setInterval(tick,2200);
})();
})();
