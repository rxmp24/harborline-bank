(()=>{'use strict';
/* ---------- helpers ---------- */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r2=n=>Math.round(n*100)/100;
const ic=(n,c='')=>`<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const T=new Date();T.setHours(12,0,0,0);
const dAgo=n=>{const d=new Date(T);d.setDate(d.getDate()-n);return d};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const addBiz=(d,n)=>{const x=new Date(d);while(n>0){x.setDate(x.getDate()+1);if(x.getDay()%6)n--}return x};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fromIso=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
const dShort=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
const dLong=d=>d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const sameDay=(a,b)=>a.toDateString()===b.toDateString();
const code=(p)=>p+Math.random().toString(36).slice(2,10).toUpperCase();
const fm=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
const money=n=>S.hide?'$••••••':fm(n);
const moneyA=(a,n)=>S.hide?(cu(a)==='EUR'?'€••••••':'$••••••'):fa(a,n);
const SUPABASE_URL='https://ssoidrfqygryqoeibcuz.supabase.co';
const SUPABASE_KEY='sb_publishable_dhcgJPdhRXxEFn7tZtbS9Q_yY-y3SAT';
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const cu=a=>(a&&a.cur)||'USD';
const fe=n=>n.toLocaleString('en-US',{style:'currency',currency:'EUR'});
const fa=(a,n)=>cu(a)==='EUR'?fe(n):fm(n);
const FX={mid:1.0872,margin:.005};
const mkIban=(cc,body)=>{const n=(body+cc+'00').replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);let m=0;for(const ch of n)m=(m*10+(+ch))%97;return cc+String(98-m).padStart(2,'0')+body};
const fmtIban=v=>v.replace(/(.{4})/g,'$1 ').trim();
const eurAcct=(n,bal=0)=>({id:'eur',kind:'Euro account',name:'Euro Account',cur:'EUR',last4:n.slice(-4),bal,avail:bal,acct:'8830'+n,iban:mkIban('LU','001'+('88'+n).padStart(13,'0')),bic:'HBLNUS33'});
const CAT={groceries:'Groceries',dining:'Dining',transport:'Travel & rides',shopping:'Shopping',bills:'Bills & utilities',income:'Income',transfer:'Transfer',fuel:'Gas',subs:'Subscriptions',cash:'Cash',wire:'Transfers out',fee:'Fees',home:'Housing'};
const HUE={groceries:150,dining:24,transport:210,shopping:275,bills:45,income:165,transfer:195,fuel:5,subs:330,cash:95,home:35,wire:205,fee:20};

/* ---------- application state (backed by Supabase) ---------- */
const defaultPrefs=()=>({lowbal:true,lowAmt:100,large:true,largeAmt:500,paper:false});
const S={
  user:null,uid:null,email:'',phone4:'0000',hide:false,showNums:false,cardTab:'debit',flt:'all',q:'',prefill:null,
  a:{},tx:{chk:[],sav:[],cc:[],eur:[]},recips:[],sentToday:0,lim:{ach:0,wire:0,intl:0},payto:[],payees:[],sched:[],alerts:[],
  cardState:{debit:{locked:false,online:true,intl:false,tap:true,replaced:false},autopay:false,autoKind:'min'},
  travel:[],passkeys:[],prefs:defaultPrefs(),has:{chk:0,sav:0,cc:0},card:{last4:'0000',exp:'--/--'},ccCard:{last4:'0000',exp:'--/--'},
  fresh:true,since:T.getFullYear(),failed:0,lockUntil:0,introDone:false,sessionAt:null
};
try{if(localStorage.getItem('hl-intro')==='1'||localStorage.getItem('hl-has-account')==='1'||localStorage.getItem('hl-user'))S.introDone=true}catch(e){}
const isDark=()=>document.documentElement.dataset.theme==='dark'||(document.documentElement.dataset.theme!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches);
function applyTheme(mode){
  if(mode==='dark'||mode==='light'){
    document.documentElement.dataset.theme=mode;
    try{localStorage.setItem('hl-theme',mode)}catch(e){}
  }
  const m=$('meta[name="theme-color"]');
  if(m)m.content=isDark()?'#081015':'#0A5E6E';
}
try{const savedTheme=localStorage.getItem('hl-theme');if(savedTheme==='dark'||savedTheme==='light')applyTheme(savedTheme);else applyTheme()}catch(e){}
function markHasAccount(){S.introDone=true;try{localStorage.setItem('hl-intro','1');localStorage.setItem('hl-has-account','1')}catch(e){}}
let booting=true;
function showLoading(msg,busy=true){
  const el=$('#splash'),m=$('#spMsg');
  if(m)m.textContent=msg||'Loading…';
  if(el){el.classList.remove('out');el.classList.toggle('busy',!!busy);el.hidden=false}
}
function hideLoading(){
  const el=$('#splash');if(!el||el.hidden)return;
  el.hidden=true;el.classList.remove('out','busy');
}
function fadeSplash(){
  const el=$('#splash');if(!el||el.hidden)return Promise.resolve();
  if(calm()){hideLoading();return Promise.resolve()}
  el.classList.add('out');
  return new Promise(r=>setTimeout(()=>{hideLoading();r()},360));
}
let installPrompt=null;
const isStandalone=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
const isIos=()=>/iphone|ipad|ipod/i.test(navigator.userAgent);
function refreshInstallUI(){
  const hide=isStandalone();
  const bar=$('#instBar');if(bar)bar.hidden=hide;
  const row=$('#instMore');if(row)row.hidden=hide;
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;refreshInstallUI()});
addEventListener('appinstalled',()=>{installPrompt=null;refreshInstallUI();toast('Harborline Bank installed!')});
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  let swReloading=false;
  const hadCtrl=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(hadCtrl&&!swReloading){swReloading=true;location.reload()}
  });
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    const chk=()=>reg.update().catch(()=>{});
    chk();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()});
    addEventListener('focus',chk);
  }).catch(()=>{});
}
addEventListener('offline',()=>toast('You\'re offline. Some actions need an internet connection.'));
addEventListener('online',()=>toast('Back online'));
function errMsg(e,fallback='Something went wrong. Please try again.'){
  if(!navigator.onLine)return 'You appear to be offline. Check your internet connection and try again.';
  const m=(e&&e.message)?String(e.message):'';
  if(/failed to fetch|networkerror|load failed|network request failed/i.test(m))return 'Could not reach Harborline servers. Check your connection and try again.';
  return m||fallback;
}
function resetState(){
  S.user=null;S.uid=null;S.email='';S.phone4='0000';S.hide=false;S.showNums=false;S.cardTab='debit';S.flt='all';S.q='';S.prefill=null;
  S.a={};S.tx={chk:[],sav:[],cc:[],eur:[]};S.recips=[];S.sentToday=0;S.lim={ach:0,wire:0,intl:0};S.payto=[];S.payees=[];S.sched=[];S.alerts=[];
  S.cardState={debit:{locked:false,online:true,intl:false,tap:true,replaced:false},autopay:false,autoKind:'min'};
  S.travel=[];S.passkeys=[];S.prefs=defaultPrefs();S.has={chk:0,sav:0,cc:0};S.card={last4:'0000',exp:'--/--'};S.ccCard={last4:'0000',exp:'--/--'};
  S.fresh=true;S.since=T.getFullYear();S.sessionAt=null;
}
/* ---------- WebAuthn / Passkey Biometrics ---------- */
const PASSKEY_FN=SUPABASE_URL+'/functions/v1/passkey-auth';
const webAuthnOk=()=>!!(window.PublicKeyCredential&&navigator.credentials&&location.protocol.startsWith('http'));
function b64uToBuf(s){
  const pad='='.repeat((4-(s.length%4))%4);
  const bin=atob((s+pad).replace(/-/g,'+').replace(/_/g,'/'));
  const out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
}
function bufToB64u(buf){
  const bytes=new Uint8Array(buf);let bin='';
  for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function deviceLabel(){
  const ua=navigator.userAgent||'';
  if(/iphone/i.test(ua))return 'iPhone (Face ID / Touch ID)';
  if(/ipad/i.test(ua))return 'iPad (Face ID / Touch ID)';
  if(/android/i.test(ua))return 'Android device';
  if(/macintosh|mac os/i.test(ua))return 'Mac (Touch ID)';
  if(/windows/i.test(ua))return 'Windows (Windows Hello)';
  return 'This device';
}
async function callPasskeyFn(payload,withAuth){
  const hdrs={'Content-Type':'application/json',apikey:SUPABASE_KEY};
  if(withAuth){
    const {data:{session}}=await sb.auth.getSession();
    if(!session?.access_token)throw new Error('Please sign in first.');
    hdrs.Authorization='Bearer '+session.access_token;
  }
  const res=await fetch(PASSKEY_FN,{method:'POST',headers:hdrs,body:JSON.stringify(payload)});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||data.error)throw new Error(data.error||'Biometric authentication failed.');
  return data;
}
async function registerPasskey(){
  if(!webAuthnOk())throw new Error('Biometrics requires HTTPS on a supported browser.');
  const avail=await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(()=>false);
  if(!avail)throw new Error('This device does not have Face ID, Touch ID, or biometrics set up.');
  const {options,challengeId}=await callPasskeyFn({action:'register-options'},true);
  const pubKey={
    ...options,
    challenge:b64uToBuf(options.challenge),
    user:{...options.user,id:b64uToBuf(options.user.id)},
    excludeCredentials:(options.excludeCredentials||[]).map(c=>({...c,id:b64uToBuf(c.id)}))
  };
  let cred;
  try{cred=await navigator.credentials.create({publicKey:pubKey})}
  catch(e){
    if(e.name==='NotAllowedError')throw new Error('Biometric setup was cancelled.');
    if(e.name==='InvalidStateError')throw new Error('This device is already enabled for Face ID / Biometrics.');
    throw new Error(e.message||'Could not access device biometrics.');
  }
  if(!cred)throw new Error('No biometric credential was created.');
  const resp={
    id:cred.id,
    rawId:bufToB64u(cred.rawId),
    type:cred.type,
    authenticatorAttachment:cred.authenticatorAttachment||undefined,
    clientExtensionResults:cred.getClientExtensionResults?cred.getClientExtensionResults():{},
    response:{
      clientDataJSON:bufToB64u(cred.response.clientDataJSON),
      attestationObject:bufToB64u(cred.response.attestationObject),
      transports:cred.response.getTransports?cred.response.getTransports():['internal']
    }
  };
  await callPasskeyFn({action:'register-verify',challengeId,response:resp,label:deviceLabel()},true);
  try{localStorage.setItem('hl-bio-ready','1')}catch(e){}
  await loadUserData();
}
async function loginWithPasskey(){
  if(!webAuthnOk())throw new Error('Biometrics requires HTTPS on a supported browser.');
  const idInput=$('#u');
  const identifier=(idInput?idInput.value.trim().toLowerCase():'')||'';
  const {options,challengeId}=await callPasskeyFn({action:'login-options',identifier},false);
  const pubKey={
    ...options,
    challenge:b64uToBuf(options.challenge),
    ...(options.allowCredentials?{allowCredentials:options.allowCredentials.map(c=>({...c,id:b64uToBuf(c.id)}))}:{})
  };
  let cred;
  try{cred=await navigator.credentials.get({publicKey:pubKey})}
  catch(e){
    if(e.name==='NotAllowedError')throw new Error('Biometric sign-in was cancelled.');
    throw new Error(e.message||'Biometric sign-in failed.');
  }
  if(!cred)throw new Error('Biometric sign-in failed.');
  const resp={
    id:cred.id,
    rawId:bufToB64u(cred.rawId),
    type:cred.type,
    authenticatorAttachment:cred.authenticatorAttachment||undefined,
    clientExtensionResults:cred.getClientExtensionResults?cred.getClientExtensionResults():{},
    response:{
      clientDataJSON:bufToB64u(cred.response.clientDataJSON),
      authenticatorData:bufToB64u(cred.response.authenticatorData),
      signature:bufToB64u(cred.response.signature),
      userHandle:cred.response.userHandle?bufToB64u(cred.response.userHandle):undefined
    }
  };
  const verified=await callPasskeyFn({action:'login-verify',challengeId,response:resp},false);
  const {data,error}=await sb.auth.verifyOtp({token_hash:verified.token_hash,type:'magiclink'});
  if(error||!data?.user)throw new Error(error?.message||'Could not complete biometric sign-in.');
  try{localStorage.setItem('hl-bio-ready','1')}catch(e){}
  markHasAccount();
  writeLastActive(Date.now());
  await enter(data.user);
}
async function loadUserData(authUser){
  const u=authUser||(await sb.auth.getUser()).data.user;
  if(!u)return false;
  const uid=u.id;
  const [profR,acctR,txR,cardR,recR,wireR,payR,schedR,alR,trvR,limR,pkR]=await Promise.all([
    sb.from('profiles').select('*').eq('id',uid).maybeSingle(),
    sb.from('accounts').select('*').eq('user_id',uid),
    sb.from('transactions').select('*').eq('user_id',uid).order('tx_date',{ascending:false}).order('id',{ascending:false}).limit(300),
    sb.from('cards').select('id,card_type,last4,exp,locked,online_enabled,intl_enabled,tap_enabled,replaced,autopay,autopay_kind').eq('user_id',uid),
    sb.from('recipients').select('*').eq('user_id',uid).order('created_at',{ascending:true}),
    sb.from('wire_recipients').select('*').eq('user_id',uid).order('created_at',{ascending:true}),
    sb.from('payees').select('*').eq('user_id',uid).order('created_at',{ascending:true}),
    sb.from('scheduled_payments').select('*').eq('user_id',uid).eq('status','scheduled').order('scheduled_date',{ascending:true}),
    sb.from('alerts').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(100),
    sb.from('travel_notices').select('*').eq('user_id',uid).order('date_from',{ascending:true}),
    sb.from('daily_limits').select('*').eq('user_id',uid).eq('limit_date',iso(T)).maybeSingle(),
    sb.from('user_passkeys').select('id,label,created_at,last_used_at').eq('user_id',uid).order('created_at',{ascending:false})
  ]);
  if(profR.error||acctR.error)throw new Error((profR.error||acctR.error).message);
  const prof=profR.data||{};
  S.uid=uid;
  S.email=prof.email||u.email||'';
  S.phone4=prof.phone_last4||'0000';
  S.user={name:prof.full_name||u.user_metadata?.full_name||'Customer',first:prof.first_name||u.user_metadata?.first_name||'Customer',username:prof.username||u.user_metadata?.username||''};
  S.hide=!!prof.hide_balances;
  S.prefs={...defaultPrefs(),...(prof.prefs||{})};
  if(S.prefs.theme==='dark'||S.prefs.theme==='light')applyTheme(S.prefs.theme);
  S.since=prof.member_since||T.getFullYear();
  S.sessionAt=S.sessionAt||new Date();
  S.a={};
  (acctR.data||[]).forEach(r=>{
    S.a[r.code]={
      id:r.code,dbId:r.id,kind:r.kind,name:r.name,cur:r.currency,last4:r.last4,
      bal:Number(r.balance),avail:Number(r.available_balance),acct:r.account_number,
      routing:r.routing_number||undefined,iban:r.iban||undefined,bic:r.bic||undefined,
      apy:r.apy||undefined,limit:r.credit_limit!=null?Number(r.credit_limit):undefined,
      min:r.min_payment!=null?Number(r.min_payment):undefined,due:r.due_date?fromIso(r.due_date):undefined
    };
  });
  S.tx={chk:[],sav:[],cc:[],eur:[]};
  (txR.data||[]).forEach(r=>{
    if(!S.tx[r.account_code])S.tx[r.account_code]=[];
    S.tx[r.account_code].push({id:r.id,acct:r.account_code,date:new Date(r.tx_date),desc:r.description,cat:r.category,amt:Number(r.amount),pending:!!r.pending,ref:r.reference||'',meta:r.metadata||{}});
  });
  S.has={chk:S.a.chk?1:0,sav:S.a.sav?1:0,cc:S.a.cc?1:0};
  const deb=(cardR.data||[]).find(c=>c.card_type==='debit');
  const cre=(cardR.data||[]).find(c=>c.card_type==='credit');
  S.card=deb?{dbId:deb.id,last4:deb.last4,exp:deb.exp}:{last4:'0000',exp:'--/--'};
  S.ccCard=cre?{dbId:cre.id,last4:cre.last4,exp:cre.exp}:{last4:(S.a.cc&&S.a.cc.last4)||'0000',exp:'--/--'};
  S.cardState={
    debit:deb?{locked:!!deb.locked,online:!!deb.online_enabled,intl:!!deb.intl_enabled,tap:!!deb.tap_enabled,replaced:!!deb.replaced}:{locked:false,online:true,intl:false,tap:true,replaced:false},
    autopay:cre?!!cre.autopay:false,
    autoKind:(cre&&cre.autopay_kind)||'min'
  };
  S.recips=(recR.data||[]).map(r=>({id:r.id,name:r.name,to:r.contact,enrolled:!!r.enrolled}));
  S.payto=(wireR.data||[]).map(r=>({id:r.id,type:r.transfer_type,key:r.dedupe_key,name:r.name,bank:r.bank_name||'',f:r.fields||{}}));
  S.sched=(schedR.data||[]).map(s=>({id:s.id,kind:s.kind,title:s.title,amt:Number(s.amount),date:fromIso(s.scheduled_date),repeat:s.repeat_interval,payeeId:s.payee_id}));
  S.payees=(payR.data||[]).map(p=>{
    const hit=S.sched.find(s=>s.payeeId===p.id);
    return{id:p.id,name:p.name,cat:p.category,ebill:p.ebill_amount!=null?Number(p.ebill_amount):null,due:p.due_date?fromIso(p.due_date):null,scheduled:!!hit,sid:hit?hit.id:null};
  });
  S.alerts=(alR.data||[]).map(a=>({id:a.id,t:new Date(a.created_at),title:a.title,body:a.body,read:!!a.is_read}));
  S.travel=(trvR.data||[]).map(t=>({id:t.id,dest:t.destination,range:t.range_label}));
  S.passkeys=(pkR&&pkR.data||[]).map(k=>({id:k.id,label:k.label||'Biometric device',createdAt:new Date(k.created_at),lastUsed:k.last_used_at?new Date(k.last_used_at):null}));
  const lm=limR.data;
  S.sentToday=lm?Number(lm.send_used):0;
  S.lim=lm?{ach:Number(lm.ach_used),wire:Number(lm.wire_used),intl:Number(lm.intl_used)}:{ach:0,wire:0,intl:0};
  const created=prof.created_at?new Date(prof.created_at):new Date();
  S.fresh=(created.getFullYear()===T.getFullYear()&&created.getMonth()===T.getMonth());
  return true;
}
async function insertAlert(title,body){
  if(!S.uid)return;
  await sb.from('alerts').insert({user_id:S.uid,title,body,is_read:false});
}
const own=ids=>ids.filter(i=>S.a[i]);
const allTx=()=>Object.values(S.tx).flat().sort((x,y)=>y.date-x.date||y.id-x.id);
const unread=()=>S.alerts.filter(a=>!a.read).length;
const nm=a=>`${a.name} ••${a.last4}`;

/* ---------- sheets, toast ---------- */
let idleOpen=false,cardRevealT=null;
function closeSheet(){if(cardRevealT){clearInterval(cardRevealT);cardRevealT=null}const s=$('#scrim');if(s)s.remove()}
function openSheet(html,locked){
  closeSheet();
  const el=document.createElement('div');el.className='scrim';el.id='scrim';
  el.innerHTML=`<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div class="sbody g">${html}</div></div>`;
  $('#layer').appendChild(el);
  if(!locked)el.addEventListener('click',e=>{if(e.target===el)closeSheet()});
  setTimeout(()=>{const f=el.querySelector('input:not([type=file]),select,textarea');if(f)f.focus({preventScroll:true})},40);
  return el;
}
const sh=(title)=>`<h2><span>${title}</span><button class="x" data-act="close" aria-label="Close">${ic('x','sm')}</button></h2>`;
function toast(msg){
  const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=msg;
  $('#layer').appendChild(t);setTimeout(()=>t.remove(),2800);
}
function confirmAction(title,question,btnLabel,fn,onBack){
  openSheet(`<div class="center"><div class="okmark" style="background:var(--brand-soft);color:var(--brand)">${ic('shield')}</div><h2 style="justify-content:center">${title}</h2><p class="hint" style="margin-top:8px;line-height:1.5">${question}</p></div>
    <div id="cerr" class="err-box" role="alert" hidden></div>
    <div class="btns"><button class="btn ghost" id="cback">Go back</button><button class="btn" id="cyes">${btnLabel}</button></div>`);
  $('#cback').onclick=()=>{if(onBack)onBack();else closeSheet()};
  $('#cyes').onclick=async()=>{
    const b=$('#cyes'),ce=$('#cerr');
    if(ce){ce.hidden=true;ce.innerHTML=''}
    b.disabled=true;b.textContent='Processing…';
    try{await fn()}catch(e){
      b.disabled=false;b.textContent=btnLabel;
      const msg=errMsg(e,'Unable to complete this transfer.');
      if(ce){ce.innerHTML=`${ic('warn','sm')}<span>${esc(msg)}</span>`;ce.hidden=false}
      else toast(msg);
    }
  };
}
function review(title,rows,label,fn,note,confirmText){
  const showReview=()=>{
    openSheet(`${sh(title)}<dl class="kv">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${note?`<p class="note">${note}</p>`:''}
      <div id="rerr" class="err-box" role="alert" hidden></div>
      <div class="btns"><button class="btn ghost" data-act="close">Edit</button><button class="btn" id="cfm">${confirmText?'Continue':label}</button></div>`);
    $('#cfm').onclick=async ()=>{
      if(confirmText){
        confirmAction('Confirm transfer',confirmText,label,fn,showReview);
        return;
      }
      const b=$('#cfm'),re=$('#rerr');
      if(re){re.hidden=true;re.innerHTML=''}
      b.disabled=true;b.textContent='Processing…';
      try{await fn()}catch(e){
        b.disabled=false;b.textContent=label;
        const msg=errMsg(e,'Unable to complete request.');
        if(re){re.innerHTML=`${ic('warn','sm')}<span>${esc(msg)}</span>`;re.hidden=false}
        else toast(msg);
      }
    };
  };
  showReview();
}
function success(title,msg,rows,ref){
  openSheet(`<div class="center"><div class="okmark">${ic('check')}</div><h2 style="justify-content:center">${title}</h2><p class="hint" style="margin-top:4px">${msg}</p></div>
    <dl class="kv">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}${ref?`<div><dt>Confirmation</dt><dd class="num">${ref}</dd></div>`:''}</dl>
    <div class="btns"><button class="btn" data-act="done">Done</button></div>`);
}
function pendingSheet(title,msg,rows,ref){
  openSheet(`<div class="center"><div class="okmark" style="background:color-mix(in srgb,var(--accent) 20%,var(--surface));color:var(--accent)">${ic('clock')}</div><h2 style="justify-content:center">${title}</h2><p class="hint" style="margin-top:4px">${msg}</p></div>
    <dl class="kv"><div><dt>Status</dt><dd><span class="status warn">Awaiting confirmation</span></dd></div>${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}${ref?`<div><dt>Reference</dt><dd class="num">${ref}</dd></div>`:''}</dl>
    <div class="btns"><button class="btn" data-act="done">Done</button></div>`);
}
const amt=(id='amt')=>{const v=(($('#'+id)||{}).value||'').replace(/[$,\s]/g,'');return /^\d+(\.\d{1,2})?$/.test(v)?r2(parseFloat(v)):NaN};
function bindAmt(id='amt'){const i=$('#'+id);if(!i)return;i.addEventListener('blur',()=>{const a=amt(id);if(!isNaN(a))i.value=a.toFixed(2)})}
const setErr=m=>{const e=$('#err');if(e)e.textContent=m||''};
const opts=(ids,sel)=>own(ids).map(i=>{const a=S.a[i];return `<option value="${i}" ${i===sel?'selected':''}>${esc(nm(a))} · ${a.id==='cc'?'owes '+fm(a.bal):fa(a,a.avail)}</option>`}).join('');

/* ---------- money movement ---------- */
const upcoming=()=>{
  const out=S.sched.map(s=>({date:s.date,title:s.title,sub:s.kind+' · '+s.repeat,amt:s.amt,go:'move'}));
  S.payees.forEach(p=>{if(p.ebill&&!p.scheduled)out.push({date:p.due,title:p.name+' due',sub:'eBill',amt:p.ebill,go:'bills'})});
  if(S.a.cc&&S.a.cc.due)out.push({date:S.a.cc.due,title:'Rewards Card payment due',sub:'Minimum payment',amt:S.a.cc.min||0,go:'cards'});
  return out.filter(x=>x.date>=T).sort((x,y)=>x.date-y.date);
};
function spend(){
  const cut=dAgo(30),m={};
  ['chk','cc'].forEach(k=>(S.tx[k]||[]).forEach(t=>{if(t.amt<0&&t.date>=cut&&!['transfer','home'].includes(t.cat))m[t.cat]=(m[t.cat]||0)-t.amt}));
  return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,4);
}

/* ---------- transaction receipt helpers ---------- */
function receiptInfo(t,a){
  const isCredit=t.amt>0;
  const meta=t.meta||{};
  let sender=meta.sender||'',remark=meta.remark||meta.memo||'';
  if(!sender&&isCredit){
    const m1=String(t.desc||'').match(/^Transfer from (.+?)\s+[—–-]\s+(.+)$/i);
    if(m1){sender=m1[1].trim();if(!remark)remark=m1[2].trim()}
    else{
      const m2=String(t.desc||'').match(/^Transfer from (.+)$/i);
      if(m2)sender=m2[1].trim();
    }
  }
  const ref=t.ref||('HL'+(100000+Number(t.id)*7919).toString(36).toUpperCase());
  const d=t.date instanceof Date?t.date:new Date(t.date);
  const when=d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})+' · '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const signedAmt=(isCredit?'+':'−')+fa(a,Math.abs(t.amt));
  const txType=isCredit?(sender?'Incoming Transfer':(t.cat==='income'?'Credit Deposit':'Credit')):(t.cat==='transfer'?'Transfer Out':t.cat==='wire'?'External Transfer':'Debit');
  const headline=isCredit&&sender?`From ${sender}`:t.desc;
  const rows=[];
  rows.push(['Transaction type',txType,false]);
  if(isCredit){
    if(sender)rows.push(['Sender',sender,false]);
    if(S.user&&S.user.name)rows.push(['Recipient',S.user.name,false]);
    rows.push(['Credited account',nm(a),false]);
    if(a.iban)rows.push(['IBAN',fmtIban(a.iban),true]);
    else if(a.acct)rows.push(['Account number',a.acct,true]);
  }else{
    rows.push(['Description',t.desc,false]);
    rows.push(['From account',nm(a),false]);
  }
  rows.push(['Category',CAT[t.cat]||t.cat,false]);
  return {isCredit,sender,remark,ref,when,signedAmt,txType,headline,rows};
}
function renderReceiptBlob(t,a){
  return new Promise(resolve=>{
    try{
      const rc=receiptInfo(t,a);
      const W=840,pad=48,rowH=62;
      const remarkH=rc.remark?114:0;
      const totalRows=rc.rows.length+1;
      const H=470+remarkH+totalRows*rowH+120;
      const c=document.createElement('canvas');c.width=W;c.height=H;
      const g=c.getContext('2d');
      const rrect=(x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};

      // Background canvas
      g.fillStyle='#EDF3F6';g.fillRect(0,0,W,H);

      // Receipt card container
      const cx=36,cy=36,cw=W-72,ch=H-72;
      g.save();
      g.shadowColor='rgba(6,40,52,0.12)';g.shadowBlur=28;g.shadowOffsetY=12;
      rrect(cx,cy,cw,ch,30);g.fillStyle='#FFFFFF';g.fill();
      g.restore();

      // Clip card
      g.save();
      rrect(cx,cy,cw,ch,30);g.clip();

      // Deep Harborline teal top header band
      const hg=g.createLinearGradient(cx,cy,cx+cw,cy+130);
      hg.addColorStop(0,'#0D6C7C');hg.addColorStop(1,'#063B49');
      g.fillStyle=hg;g.fillRect(cx,cy,cw,132);

      // Brand paper airplane badge in header
      const bx=cx+42,by=cy+34,bs=64;
      rrect(bx,by,bs,bs,16);g.fillStyle='rgba(255,255,255,0.14)';g.fill();
      g.save();g.translate(bx+bs/2+1,by+bs/2-1);g.rotate(22*Math.PI/180);
      g.fillStyle='#FFFFFF';
      g.beginPath();g.moveTo(0,-19);g.lineTo(-18,11);g.lineTo(-3.5,7.5);g.closePath();g.fill();
      g.fillStyle='#DFF2F6';
      g.beginPath();g.moveTo(0,-19);g.lineTo(3.5,7.5);g.lineTo(18,11);g.closePath();g.fill();
      g.fillStyle='#7CC8D4';
      g.beginPath();g.moveTo(0,-19);g.lineTo(-1,16);g.lineTo(3.5,7.5);g.closePath();g.fill();
      g.restore();

      g.fillStyle='#FFFFFF';g.font='700 30px "Space Grotesk",system-ui,sans-serif';
      g.textAlign='left';g.textBaseline='alphabetic';
      g.fillText('Harborline Bank',bx+82,cy+66);
      g.fillStyle='rgba(255,255,255,0.78)';g.font='600 17px Inter,system-ui,sans-serif';
      g.fillText('ELECTRONIC TRANSACTION RECEIPT',bx+82,cy+93);

      // Hero status + amount
      let y=cy+184;
      const pillBg=t.pending?'#FEF3DC':rc.isCredit?'#E3F6EE':'#DCEFF3';
      const pillFg=t.pending?'#9C6506':rc.isCredit?'#0F7B55':'#0A5E6E';
      const pillTxt=t.pending?'PENDING · AWAITING CONFIRMATION':rc.isCredit?'CREDIT · SUCCESSFUL':'COMPLETED';
      g.font='700 17px Inter,system-ui,sans-serif';
      const pw=g.measureText(pillTxt).width+44;
      rrect(W/2-pw/2,y-22,pw,36,18);g.fillStyle=pillBg;g.fill();
      g.fillStyle=pillFg;g.textAlign='center';
      g.fillText(pillTxt,W/2,y+2);

      y+=78;
      g.fillStyle=rc.isCredit?'#0F7B55':'#0D1B2A';
      g.font='700 66px "Space Grotesk",system-ui,sans-serif';
      g.fillText(rc.signedAmt,W/2,y);

      y+=42;
      g.fillStyle='#0D1B2A';g.font='600 25px Inter,system-ui,sans-serif';
      g.fillText(rc.headline,W/2,y);

      y+=32;
      g.fillStyle='#58697C';g.font='500 20px Inter,system-ui,sans-serif';
      g.fillText(rc.when,W/2,y);

      // Perforated ticket divider
      y+=38;
      g.save();g.strokeStyle='#D3DEE6';g.lineWidth=2.5;g.setLineDash([10,8]);
      g.beginPath();g.moveTo(cx+26,y);g.lineTo(cx+cw-26,y);g.stroke();
      g.restore();
      g.fillStyle='#EDF3F6';
      g.beginPath();g.arc(cx,y,16,0,Math.PI*2);g.fill();
      g.beginPath();g.arc(cx+cw,y,16,0,Math.PI*2);g.fill();

      // Remark box
      y+=28;
      if(rc.remark){
        rrect(cx+pad,y,cw-pad*2,88,16);g.fillStyle='#F4F8FA';g.fill();
        g.strokeStyle='#DCE5EC';g.lineWidth=1.5;g.stroke();
        g.textAlign='left';g.fillStyle='#58697C';g.font='700 15px Inter,system-ui,sans-serif';
        g.fillText('REMARK',cx+pad+22,y+30);
        g.fillStyle='#0D1B2A';g.font='600 23px Inter,system-ui,sans-serif';
        g.fillText(rc.remark,cx+pad+22,y+64);
        y+=112;
      }

      // Key-value rows
      const allRows=[...rc.rows,['Reference',rc.ref,true]];
      allRows.forEach(([k,v],idx)=>{
        const ry=y+idx*rowH;
        g.textAlign='left';g.fillStyle='#58697C';g.font='500 21px Inter,system-ui,sans-serif';
        g.fillText(k,cx+pad,ry+38);
        g.textAlign='right';g.fillStyle='#0D1B2A';g.font='600 21px Inter,system-ui,sans-serif';
        g.fillText(String(v),cx+cw-pad,ry+38);
        if(idx<allRows.length-1){
          g.strokeStyle='#E6EEF3';g.lineWidth=1.5;
          g.beginPath();g.moveTo(cx+pad,ry+rowH);g.lineTo(cx+cw-pad,ry+rowH);g.stroke();
        }
      });

      // Footer strip
      const fy=cy+ch-66;
      g.fillStyle='#F4F8FA';g.fillRect(cx,fy,cw,66);
      g.strokeStyle='#E2EBF0';g.lineWidth=1.5;
      g.beginPath();g.moveTo(cx,fy);g.lineTo(cx+cw,fy);g.stroke();
      g.textAlign='center';g.fillStyle='#58697C';g.font='600 17px Inter,system-ui,sans-serif';
      g.fillText('Verified by Harborline Bank · Online & Mobile Banking',W/2,fy+40);

      g.restore();
      c.toBlob(blob=>resolve(blob),'image/png');
    }catch(e){resolve(null)}
  });
}

/* ---------- transaction rows ---------- */
const txRow=t=>`<button class="item" data-act="tx" data-a="${t.acct}" data-i="${t.id}">
  <span class="av" style="--h:${HUE[t.cat]||200}">${ic('c-'+(CAT[t.cat]?t.cat:'transfer'))}</span>
  <span class="t"><b>${esc(t.desc)}</b><small>${CAT[t.cat]}${t.pending?' · Pending':''}</small></span>
  <span class="r num ${t.amt>0?'pos':''}"><b>${t.amt>0?'+':'−'}${moneyA(S.a[t.acct],Math.abs(t.amt))}</b></span></button>`;
function groupTx(list){
  if(!list.length)return '<div class="card pc hint">No transactions match.</div>';
  let out='',last='';
  list.forEach(t=>{
    const k=sameDay(t.date,T)?'Today':sameDay(t.date,dAgo(1))?'Yesterday':dShort(t.date);
    if(k!==last){if(last)out+='</div>';out+=`<div class="dh">${k}</div><div class="card">`;last=k}
    out+=txRow(t);
  });
  return out+'</div>';
}

/* ---------- screens ---------- */
const Screens={};
function trend(ids){
  const tx=ids.flatMap(k=>S.tx[k]||[]);
  if(tx.length<2)return{show:false};
  let bal=ids.reduce((n,k)=>n+S.a[k].bal,0);const pts=[];
  for(let d=0;d<=30;d++){
    const cut=dAgo(d);
    pts.push(bal-tx.filter(t=>!t.pending&&t.date>cut&&!sameDay(t.date,cut)).reduce((n,t)=>n+t.amt,0));
  }
  pts.reverse();
  const mn=Math.min(...pts),mx=Math.max(...pts),W=300,H=46,sp=mx-mn||1;
  const X=i=>i/30*W,Y=v=>H-6-(v-mn)/sp*(H-14);
  const line=pts.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('');
  const last=pts[30];
  return{show:true,d:last-pts[0],svg:`<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Balance over the last 30 days"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="${line}L${W} ${H}L0 ${H}Z" fill="url(#sg)"/><path d="${line}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`};
}
Screens.home=()=>{
  const c=S.a.chk,s=S.a.sav,cc=S.a.cc,hr=new Date().getHours();
  const g=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';
  const sp=spend(),mx=sp.length?sp[0][1]:1,up=upcoming().slice(0,3),rec=allTx().slice(0,5),mine=own(['chk','sav']);
  const tot=mine.reduce((n,k)=>n+S.a[k].avail,0),tr=trend(mine);
  const row=a=>`<button class="item" data-go="acct-${a.id}"><span class="av br">${ic(a.id==='chk'?'bill':a.id==='eur'?'globe':'wave','sm')}</span><span class="t"><b>${esc(a.name)}</b><small>${a.kind} ••${a.last4}</small></span><span class="r num"><b>${moneyA(a,a.avail)}</b><small style="color:var(--muted);font-size:12px">Available</small></span>${ic('chev','chev sm')}</button>`;
  return{tab:'home',html:`
  <p class="greet">${g}, ${esc(S.user.first)}</p>
  <div class="hero"><div class="hero-top"><span class="hero-lbl"><small>Total available</small><button type="button" class="eye-pill" data-act="hide" aria-label="${S.hide?'Show':'Hide'} balances">${ic(S.hide?'eyeoff':'eye','sm')}</button></span>${tr.show?`<span class="delta num">${S.hide?'30 days':(tr.d>=0?'+':'−')+fm(Math.abs(tr.d))+' · 30 days'}</span>`:''}</div><div class="big num">${money(r2(tot))}</div>
    <div class="hsub num">${[...mine,...own(['eur'])].map(k=>`<span>${S.a[k].kind} ${moneyA(S.a[k],S.a[k].avail)}</span>`).join('')}</div>${tr.show?tr.svg:''}</div>
  <div class="qa sec" style="margin-top:14px">
    <button data-go="transfer">${ic('swap')}Transfer</button><button data-go="sendmoney">${ic('send')}Send</button>
    <button data-go="bills">${ic('bill')}Pay bills</button><button data-go="deposit">${ic('cam')}Deposit</button></div>
  <div class="sec"><h2>Accounts</h2><div class="card">
    ${[...mine,...own(['eur'])].map(k=>row(S.a[k])).join('')}
    ${cc?`<button class="item" data-go="acct-cc"><span class="av br">${ic('card','sm')}</span><span class="t"><b>${esc(cc.name)}</b><small>Credit card ••${cc.last4}</small></span><span class="r num"><b>${money(cc.bal)}</b><small style="color:var(--muted);font-size:12px">Balance owed</small></span>${ic('chev','chev sm')}</button>`:''}
    ${S.a.eur?'':`<button class="item" data-act="openEur"><span class="av br">${ic('globe','sm')}</span><span class="t"><b>Open a Euro account</b><small>Hold and send euros · No monthly fee</small></span>${ic('chev','chev sm')}</button>`}
  </div></div>
  ${up.length?`<div class="sec"><h2>Coming up</h2><div class="card">${up.map(u=>`<button class="item" data-go="${u.go}"><span class="av br num" style="font-size:12px;line-height:1.1;text-align:center">${dShort(u.date).replace(' ','<br>')}</span><span class="t"><b>${esc(u.title)}</b><small>${esc(u.sub)}</small></span><span class="r num"><b>${money(u.amt)}</b></span></button>`).join('')}</div></div>`:''}
  <div class="sec"><div class="sech"><span>Recent activity</span>${rec.length?`<button data-go="acct-${mine[0]}">See all</button>`:''}</div><div class="card">${rec.length?rec.map(txRow).join(''):`<div class="item"><span class="t"><b>No activity yet</b><small class="wrap">Deposit a check or move money in to get started.</small></span></div>`}</div></div>
  ${sp.length?`<div class="sec"><h2>Everyday spending · 30 days</h2><div class="card bars">${sp.map(([k,v])=>`<div class="bar"><span>${CAT[k]}</span><span class="tr"><i style="width:${Math.max(4,v/mx*100)}%"></i></span><span class="num r">${S.hide?'••••':fm(v)}</span></div>`).join('')}</div></div>`:''}`};
};

Screens.acct=id=>{
  const a=S.a[id];if(!a)return Screens.home();
  const cc=id==='cc';
  const head=cc?`<div class="acct-top"><small>Balance owed</small><button type="button" class="eye-pill sub" data-act="hide" aria-label="${S.hide?'Show':'Hide'} balances">${ic(S.hide?'eyeoff':'eye','sm')}</button></div><div class="big num">${money(a.bal)}</div>
      <div class="meter" role="img" aria-label="${Math.round(a.bal/a.limit*100)} percent of credit limit used"><i style="width:${a.bal/a.limit*100}%"></i></div>
      <div class="mini num"><div><b>${money(a.avail)}</b>Available credit</div><div><b>${fm(a.limit)}</b>Credit limit</div><div><b>${fm(a.min)}</b>Min. due ${dShort(a.due)}</div></div>
      <div class="btns"><button class="btn sm" data-act="payCard" style="flex:none">Make a payment</button></div>`
    :`<div class="acct-top"><small>Available balance</small><button type="button" class="eye-pill sub" data-act="hide" aria-label="${S.hide?'Show':'Hide'} balances">${ic(S.hide?'eyeoff':'eye','sm')}</button></div><div class="big num">${moneyA(a,a.avail)}</div>
      <div class="mini num"><div><b>${moneyA(a,a.bal)}</b>Current balance</div>${a.apy?`<div><b>${a.apy}%</b>APY</div>`:''}</div>
      <div class="btns" style="flex-wrap:wrap"><button class="btn sm" data-go="transfer" style="flex:none">${a.cur==='EUR'?'Convert':'Transfer'}</button>${a.cur==='EUR'?`<button class="btn sm" data-act="sendEur" style="flex:none">Send euros</button>`:''}<button class="btn sm ghost" data-act="nums" style="flex:none">${S.showNums?'Hide':'Show'} account numbers</button></div>
      ${S.showNums?(a.cur==='EUR'?`<dl class="rcpt-rows" style="margin-top:10px"><div><dt>IBAN</dt><dd class="num"><span>${fmtIban(a.iban)}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(a.iban)}" aria-label="Copy IBAN">${ic('copy','sm')}</button></dd></div><div><dt>BIC</dt><dd class="num"><span>${a.bic}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(a.bic)}" aria-label="Copy BIC">${ic('copy','sm')}</button></dd></div><div><dt>Account holder</dt><dd>${esc(S.user.name)}</dd></div></dl><p class="note">Use these details to receive SEPA payments.</p>`:`<dl class="rcpt-rows" style="margin-top:10px"><div><dt>Account</dt><dd class="num"><span>${a.acct}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(a.acct)}" aria-label="Copy account number">${ic('copy','sm')}</button></dd></div><div><dt>Routing</dt><dd class="num"><span>${a.routing}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(a.routing)}" aria-label="Copy routing number">${ic('copy','sm')}</button></dd></div></dl><p class="note">Use these numbers for direct deposit and ACH transfers.</p>`):''}`;
  return{title:a.name,parent:'home',tab:'home',after:()=>{S.flt='all';S.q='';drawTx(id)},html:`
  <div class="acct-head">${head}</div>
  <div class="sec" style="margin-top:16px">
    <label class="in search-in">${ic('search','sm')}<input id="q" placeholder="Search transactions" aria-label="Search transactions"></label>
    <div class="seg" role="group" aria-label="Filter"><button data-act="flt" data-a="all" aria-pressed="true">All</button><button data-act="flt" data-a="in" aria-pressed="false">Money in</button><button data-act="flt" data-a="out" aria-pressed="false">Money out</button><button data-act="flt" data-a="pend" aria-pressed="false">Pending</button></div>
    <div id="txl" data-acct="${id}"></div></div>`};
};
function drawTx(id){
  const el=$('#txl');if(!el)return;
  const q=S.q.toLowerCase();
  const l=(S.tx[id]||[]).filter(t=>(!q||t.desc.toLowerCase().includes(q)||(CAT[t.cat]||'').toLowerCase().includes(q))&&(S.flt==='all'||(S.flt==='in'&&t.amt>0)||(S.flt==='out'&&t.amt<0)||(S.flt==='pend'&&t.pending)))
    .sort((x,y)=>y.date-x.date||y.id-x.id);
  el.innerHTML=groupTx(l);
  $$('.seg [data-act=flt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.a===S.flt));
}

Screens.move=()=>({title:'Move money',tab:'move',html:`
  <div class="card">
    ${[['transfer','swap','Transfer','Between your accounts or pay your card'],['sendmoney','send','Send money','Friends, other banks, wires and international'],['bills','bill','Pay bills','Schedule payments to companies'],['deposit','cam','Deposit a check','Snap the front and back']].map(([g,i,t,d])=>`<button class="item" data-go="${g}"><span class="av br">${ic(i,'sm')}</span><span class="t"><b>${t}</b><small>${d}</small></span>${ic('chev','chev sm')}</button>`).join('')}</div>
  <div class="sec"><h2>Scheduled</h2>${S.sched.length?`<div class="card">${S.sched.map(s=>`<div class="item"><span class="t"><b>${esc(s.title)}</b><small>${dShort(s.date)} · ${s.repeat}</small></span><span class="r num"><b>${fm(s.amt)}</b><button data-act="cancel" data-a="${s.id}" style="color:var(--bad);font-size:13px;font-weight:600">Cancel</button></span></div>`).join('')}</div>`:'<div class="card pc hint">Nothing scheduled. Transfers and bill payments you schedule show up here.</div>'}</div>`});

Screens.transfer=()=>{
  const pre=S.prefill||{};S.prefill=null;
  const have=own(['chk','sav','eur','cc']);
  if(have.length<2)return{title:'Transfer',parent:'move',tab:'move',html:`<div class="card pc"><b>You need two accounts to transfer</b><p class="hint" style="text-align:left;margin-top:6px">Open a second Harborline account to move money between your own accounts. You can still send money, pay bills and deposit checks.</p>${S.a.eur?'':`<button class="btn sm" style="margin-top:14px" data-act="openEur">Open a Euro account</button>`}</div>`};
  const from=pre.from||have[0],to=pre.to||(from!=='sav'&&have.includes('sav')?'sav':have.find(i=>i!==from));
  return{title:'Transfer',parent:'move',tab:'move',after:()=>{bindAmt();toggleWhen();fillTo(to)},html:`
  <label class="f" for="from">From</label><select id="from" class="in" data-act="fromChg">${opts(['chk','sav','eur'],from)}</select>
  <label class="f" for="to">To</label><select id="to" class="in"></select>
  <div class="amt"><span id="cur">$</span><input id="amt" inputmode="decimal" placeholder="0.00" autocomplete="off" aria-label="Amount"></div>
  <p class="hint" id="fxn" style="text-align:center;margin-top:6px;line-height:1.5"></p>
  <label class="f" for="memo">Memo (optional)</label><input id="memo" class="in" maxlength="40" placeholder="Rent, savings goal…">
  <label class="f" for="when">When</label><select id="when" class="in" data-act="whenChg"><option value="now">Today</option><option value="later">Schedule for later</option></select>
  <div id="later" hidden><label class="f" for="date">Date</label><input id="date" type="date" class="in" min="${iso(addDays(T,1))}" value="${iso(addDays(T,1))}">
  <label class="f" for="rep">Repeat</label><select id="rep" class="in"><option>Once</option><option>Weekly</option><option>Every 2 weeks</option><option>Monthly</option></select></div>
  <p class="err" id="err" role="alert"></p>
  <button class="btn" data-act="xferReview">Review transfer</button>`};
};
function fillTo(sel){
  const f=$('#from').value,t=$('#to');if(!t)return;
  const ids=own(['chk','sav','eur','cc']).filter(i=>i!==f);
  t.innerHTML=ids.map(i=>{const a=S.a[i];return `<option value="${i}" ${i===sel?'selected':''}>${i==='cc'?'Pay '+esc(nm(a))+' · owes '+fm(a.bal):esc(nm(a))+' · '+fa(a,a.avail)}</option>`}).join('');
  fxPreview();
}
function fxPreview(){
  const F=S.a[($('#from')||{}).value],X=S.a[($('#to')||{}).value],n=$('#fxn'),c=$('#cur');if(!F||!X||!n)return;
  if(c)c.textContent=cu(F)==='EUR'?'€':'$';
  if(cu(F)===cu(X)){n.textContent='';return}
  const a=amt(),r=cu(F)==='USD'?fxBuy():fxSell();
  n.innerHTML=`Rate: 1 EUR = ${r.toFixed(4)} USD (includes a 0.5% Harborline margin)${isNaN(a)||a<=0?'':'<br><b>They receive about '+fa(X,conv(cu(F),cu(X),a))+'</b>'}`;
}
document.addEventListener('input',e=>{if(e.target.id==='amt'||e.target.id==='from'||e.target.id==='to')fxPreview()});
document.addEventListener('change',e=>{if(e.target.id==='to'||e.target.id==='from')fxPreview()});
function toggleWhen(){const w=$('#when'),l=$('#later');if(w&&l)l.hidden=w.value!=='later'}

Screens.send=()=>{
  return{title:'Harborline Send',parent:'sendmoney',tab:'move',after:()=>{bindAmt();pickR(S.recips[0]&&S.recips[0].id)},html:`
  <div class="sech"><span>Send to</span><button data-act="newR">+ Add recipient</button></div>
  ${S.recips.length?'':'<p class="hint" style="text-align:left">Add a recipient to send your first payment.</p>'}<div class="chips" id="chips">${S.recips.map(r=>`<button class="chip" data-act="pickR" data-a="${r.id}" aria-pressed="false"><span class="av br">${esc(r.name[0])}</span><span class="n">${esc(r.name)}</span></button>`).join('')}</div>
  <p class="hint" id="rinfo" style="text-align:left"></p>
  <div class="amt"><span>$</span><input id="amt" inputmode="decimal" placeholder="0.00" autocomplete="off" aria-label="Amount"></div>
  <label class="f" for="from">From</label><select id="from" class="in">${opts(['chk','sav'],'chk')}</select>
  <label class="f" for="memo">Note (optional)</label><input id="memo" class="in" maxlength="60" placeholder="Dinner, concert tickets…">
  <div class="banner">${ic('warn','sm')}<span>Only send money to people you know and trust. Payments to the wrong person can't be reversed.</span></div>
  <p class="err" id="err" role="alert"></p>
  <button class="btn" data-act="sendReview">Review payment</button>`};
};
let selR=null;
function pickR(id){selR=S.recips.find(r=>String(r.id)===String(id))||null;$$('#chips .chip').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.a)===String(id)));
  const i=$('#rinfo');if(i&&selR)i.textContent=selR.to+(selR.enrolled?'':' · Not enrolled yet. Funds wait up to 14 days for them to sign up.')}

Screens.bills=()=>({title:'Pay bills',parent:'move',tab:'move',html:`
  ${S.payees.length?`<div class="card">${S.payees.map(p=>`<div class="item"><span class="av br">${ic('c-'+({Electric:'bills',Internet:'bills',Rent:'home',Water:'fuel'}[p.cat]||'bills'))}</span><span class="t"><b>${esc(p.name)}</b><small>${p.scheduled?'Payment scheduled':p.ebill?`${fm(p.ebill)} due ${dShort(p.due)}`:p.cat}</small></span><button class="btn sm ghost" data-act="payBill" data-a="${p.id}">Pay</button></div>`).join('')}</div>`:`<div class="card pc hint">No payees yet. Add a company or person below to schedule a bill payment.</div>`}
  <button class="btn ghost" style="margin-top:12px" data-act="newPayee">${ic('plus','sm')} Add a payee</button>
  <div class="sec"><h2>Scheduled payments</h2>${S.sched.filter(s=>s.kind==='Bill').length?`<div class="card">${S.sched.filter(s=>s.kind==='Bill').map(s=>`<div class="item"><span class="t"><b>${esc(s.title)}</b><small>Arrives ${dShort(s.date)}</small></span><span class="r num"><b>${fm(s.amt)}</b><button data-act="cancel" data-a="${s.id}" style="color:var(--bad);font-size:13px;font-weight:600">Cancel</button></span></div>`).join('')}</div>`:'<div class="card pc hint">No scheduled bill payments.</div>'}</div>
  <p class="note">Electronic payments usually arrive in 1 to 2 business days. Choose a date at least 2 business days before it is due.</p>`});

Screens.deposit=()=>({title:'Deposit a check',parent:'move',tab:'move',after:()=>{bindAmt();imgs.front=imgs.back=null},html:`
  <div class="amt"><span>$</span><input id="amt" inputmode="decimal" placeholder="0.00" autocomplete="off" aria-label="Check amount"></div>
  <p class="hint">Limit $5,000 per day</p>
  <label class="f" for="to">Deposit to</label><select id="to" class="in">${opts(['chk','sav'],'chk')}</select>
  <div class="prev"><button data-act="pickImg" data-a="front" id="pf">${ic('cam')}<span>Front of check</span></button><button data-act="pickImg" data-a="back" id="pb">${ic('cam')}<span>Back of check</span></button></div>
  <input type="file" id="file" accept="image/png,image/jpeg,image/webp" hidden>
  <div class="banner">${ic('warn','sm')}<span>Sign the back and write "For mobile deposit only." Keep the paper check for 14 days, then destroy it.</span></div>
  <p class="err" id="err" role="alert"></p>
  <button class="btn" data-act="depReview">Review deposit</button>
  <p class="note">Capture or upload a clear photo of the front and back of your endorsed check.</p>`});
const imgs={front:null,back:null};
let imgSide='front';
function setImg(side,url){imgs[side]=url;const b=$(side==='front'?'#pf':'#pb');if(b)b.innerHTML=`<img alt="${side} of check" src="${url}">`}

Screens.cards=()=>{
  const d=S.cardState.debit,cc=S.a.cc,tab=cc?S.cardTab:'debit',CN=esc(S.user.name.toUpperCase());
  if(!S.has.chk)return{title:'Cards',tab:'cards',html:`<div class="card pc"><b>No cards yet</b><p class="hint" style="text-align:left;margin-top:6px">A debit card comes with Everyday Checking. Savings accounts don't have a card.</p></div>`};
  const deb=`<button type="button" class="pcard card-tap ${d.locked?'locked':''}" data-act="cardAuth" data-a="debit" aria-label="View full debit card details"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font:700 16px var(--display)">Harborline</span><span class="tapi">DEBIT ${ic('tap')}</span></div>
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="chip2"></div><span class="card-pill">${ic('eye','sm')} Tap for details</span></div><div><div class="pn num">•••• •••• •••• ${S.card.last4}</div><div class="row2" style="margin-top:8px"><span>${CN}</span><span class="num">${S.card.exp}</span></div></div>
    ${d.locked?`<div class="lock">${ic('lock')}${d.replaced?'Replacement on the way':'Card locked'}</div>`:''}</button>
    <div class="card" style="margin-top:14px">
      ${[['locked','Lock card','Declines new purchases and ATM use',d.locked],['online','Online purchases','Allow card-not-present payments',d.online],['intl','International use','Allow purchases outside the US',d.intl],['tap','Tap to pay','Contactless payments',d.tap]].map(([k,t,s,v])=>`<div class="setrow"><span class="t"><b>${t}</b><small class="wrap">${s}</small></span><button class="sw" role="switch" aria-checked="${v}" aria-label="${t}" data-act="tgl" data-a="${k}"></button></div>`).join('')}</div>
    <div class="card" style="margin-top:14px">
      <button class="item" data-act="travel"><span class="t"><b>Travel notice</b><small>${S.travel.length?S.travel.map(t=>esc(t.dest)+' '+t.range).join(' · '):'Tell us where you are going'}</small></span>${ic('chev','chev sm')}</button>
      <div class="item"><span class="t"><b>Limits</b><small>$600 ATM · $5,000 purchases per day</small></span></div>
      <button class="item" data-act="lost"><span class="t"><b style="color:var(--bad)">Report lost or stolen</b><small>Locks this card and orders a new one</small></span>${ic('chev','chev sm')}</button></div>`;
  const cre=!cc?'':`<button type="button" class="pcard cc card-tap" data-act="cardAuth" data-a="credit" aria-label="View full credit card details"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font:700 16px var(--display)">Harborline</span><span class="tapi">REWARDS ${ic('tap')}</span></div>
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="chip2"></div><span class="card-pill">${ic('eye','sm')} Tap for details</span></div><div><div class="pn num">•••• •••• •••• ${S.ccCard.last4}</div><div class="row2" style="margin-top:8px"><span>${CN}</span><span class="num">${S.ccCard.exp}</span></div></div></button>
    <div class="acct-head" style="margin-top:14px"><div class="acct-top"><small>Balance owed</small><button type="button" class="eye-pill sub" data-act="hide" aria-label="${S.hide?'Show':'Hide'} balances">${ic(S.hide?'eyeoff':'eye','sm')}</button></div><div class="big num" style="font-size:30px">${money(cc.bal)}</div>
      <div class="meter"><i style="width:${cc.bal/cc.limit*100}%"></i></div>
      <div class="mini num"><div><b>${money(cc.avail)}</b>Available credit</div><div><b>${fm(cc.min)}</b>Minimum due</div><div><b>${dShort(cc.due)}</b>Due date</div></div>
      <div class="btns"><button class="btn" data-act="payCard">Make a payment</button></div></div>
    <div class="card" style="margin-top:14px"><div class="setrow"><span class="t"><b>Autopay</b><small class="wrap">${S.cardState.autopay?'On · pays the '+(S.cardState.autoKind==='min'?'minimum':'statement balance')+' from Everyday Checking':'Never miss a due date'}</small></span><button class="sw" role="switch" aria-checked="${S.cardState.autopay}" aria-label="Autopay" data-act="autopay"></button></div>
      <button class="item" data-go="acct-cc"><span class="t"><b>View transactions</b></span>${ic('chev','chev sm')}</button></div>`;
  return{title:'Cards',tab:'cards',html:`${cc?`<div class="seg" role="group" aria-label="Card"><button data-act="ctab" data-a="debit" aria-pressed="${tab==='debit'}">Debit ••${S.card.last4}</button><button data-act="ctab" data-a="cc" aria-pressed="${tab==='cc'}">Rewards ••${cc.last4}</button></div>`:''}<div style="margin-top:14px">${tab==='debit'?deb:cre}</div>`};
};

Screens.more=()=>{
  const dark=isDark();
  return{title:'More',tab:'more',html:`
  <div class="card pc" style="display:flex;align-items:center;gap:14px"><span class="av br" style="width:52px;height:52px;font-size:18px;--h:195">${esc(S.user.name.split(' ').map(w=>w[0]).join('').slice(0,2))}</span><span class="t"><b style="font-size:17px">${esc(S.user.name)}</b><small>Member since ${S.since}</small></span></div>
  <div class="card" style="margin-top:14px">
    ${[['security','shield','Alerts & security','Sign-in, passwords, alert rules'],['statements','doc','Statements','Monthly summaries'],['atm','pin','ATMs & branches','Find one near a ZIP code'],['help','help','Help & contact','Call us or send a message']].map(([g,i,t,d])=>`<button class="item" data-go="${g}"><span class="av br">${ic(i,'sm')}</span><span class="t"><b>${t}</b><small>${d}</small></span>${ic('chev','chev sm')}</button>`).join('')}
    ${isStandalone()?'':`<button class="item" id="instMore" data-act="installApp"><span class="av br">${ic('install','sm')}</span><span class="t"><b>Install app</b><small>Add Harborline to your home screen</small></span>${ic('chev','chev sm')}</button>`}
    <div class="setrow"><span class="av br">${ic(dark?'moon':'sun','sm')}</span><span class="t"><b>Dark mode</b><small>${dark?'Dark theme active':'Light theme active'}</small></span><button class="sw" role="switch" aria-checked="${dark}" aria-label="Dark mode" data-act="toggleTheme"></button></div>
    <div class="setrow"><span class="av br">${ic(S.hide?'eyeoff':'eye','sm')}</span><span class="t"><b>Hide balances</b><small>Mask amounts on screen</small></span><button class="sw" role="switch" aria-checked="${S.hide}" aria-label="Hide balances" data-act="hide"></button></div></div>
  <button class="btn ghost" style="margin-top:14px" data-act="signout">${ic('out','sm')} Sign out</button>
  <p class="note center">Harborline Bank · Online &amp; Mobile Banking</p>`};
};

Screens.alerts=()=>{
  const isLong=b=>String(b||'').length>140||String(b||'').includes('\n');
  return{title:'Notifications',parent:'home',tab:'home',html:`
  <div class="sech"><span>${unread()} unread</span>${unread()?`<button data-act="readAll">Mark all read</button>`:''}</div>
  <div class="card">${S.alerts.length?S.alerts.map(a=>{
    const long=isLong(a.body);
    return `<button type="button" class="item alert-item" style="align-items:flex-start" data-act="openAlert" data-a="${esc(a.id)}">${a.read?'<span class="dot" style="background:transparent"></span>':'<span class="dot" style="margin-top:7px"></span>'}<span class="t"><b style="white-space:normal">${esc(a.title)}</b><small class="${long?'wrap alert-preview':'wrap'}">${esc(a.body)}</small>${long?'<span class="alert-more">Read more</span>':''}<small style="margin-top:4px">${dShort(a.t)}</small></span></button>`;
  }).join(''):`<div class="item"><span class="t"><b>No notifications yet</b><small class="wrap">Account alerts and transfer notices will appear here.</small></span></div>`}</div>`};
};

Screens.security=()=>{
  const p=S.prefs,pks=S.passkeys||[];
  const row=(k,t,s)=>`<div class="setrow"><span class="t"><b>${t}</b><small class="wrap">${s}</small></span><button class="sw" role="switch" aria-checked="${p[k]}" aria-label="${t}" data-act="pref" data-a="${k}"></button></div>`;
  return{title:'Alerts & security',parent:'more',tab:'more',html:`
  <div class="sec" style="margin-top:6px"><h2>Sign-in</h2><div class="card">
    <button class="item" data-act="setupBio"><span class="av br">${ic('face','sm')}</span><span class="t"><b>Face ID / Biometrics</b><small class="wrap">${pks.length?`Active on ${pks.length} ${pks.length===1?'device':'devices'} · Tap to add this device`:'Sign in faster using your phone\'s Face ID or fingerprint'}</small></span>${ic('chev','chev sm')}</button>
    <button class="item" data-act="chPw"><span class="av br">${ic('lock','sm')}</span><span class="t"><b>Change password</b><small>Use 8+ characters with a number</small></span>${ic('chev','chev sm')}</button></div></div>
  ${pks.length?`<div class="sec"><h2>Biometric devices</h2><div class="card">${pks.map(k=>`<div class="item"><span class="av br">${ic('face','sm')}</span><span class="t"><b>${esc(k.label)}</b><small>${k.lastUsed?'Last used '+dShort(k.lastUsed):'Added '+dShort(k.createdAt)}</small></span><button data-act="delBio" data-a="${esc(k.id)}" style="color:var(--bad);font-size:13px;font-weight:600">Remove</button></div>`).join('')}</div></div>`:''}
  <div class="sec"><h2>Alerts</h2><div class="card">
    ${row('lowbal','Low balance','Alert when Checking falls below '+fm(p.lowAmt))}${row('large','Large purchases','Alert for any transaction over '+fm(p.largeAmt))}${row('paper','Paperless statements','View statements in the app only')}</div></div>
  <div class="sec"><h2>Signed-in devices</h2><div class="card">
    <div class="item"><span class="t"><b>This browser</b><small>Active session · ${S.sessionAt?dShort(S.sessionAt):'now'}</small></span><span class="status">Active</span></div></div></div>
  <p class="note">For your safety you're signed out after 5 minutes of inactivity.</p>`};
};

Screens.statements=()=>({title:'Statements',parent:'more',tab:'more',html:`
  <label class="f" for="sa" style="margin-top:6px">Account</label><select id="sa" class="in" data-act="stmtAcct">${opts(['chk','sav','eur','cc'],'chk')}</select>
  <div class="card" id="stl" style="margin-top:14px"></div>`,after:()=>drawStmt()});
function drawStmt(){
  const id=$('#sa').value,el=$('#stl');
  const rows=[];if(S.fresh){el.innerHTML='<div class="item"><span class="t"><b>No statements yet</b><small class="wrap">Your first statement appears after your first full month.</small></span></div>';return}
  for(let i=1;i<=6;i++){const d=new Date(T.getFullYear(),T.getMonth()-i,1);rows.push(d)}
  el.innerHTML=rows.map((d,i)=>`<button class="item" data-act="stmt" data-a="${id}" data-i="${i+1}"><span class="av br">${ic('doc','sm')}</span><span class="t"><b>${d.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</b><small>Statement</small></span>${ic('chev','chev sm')}</button>`).join('');
}

Screens.atm=()=>({title:'ATMs & branches',parent:'more',tab:'more',html:`
  <div class="map" aria-hidden="true"><svg viewBox="0 0 340 150" preserveAspectRatio="xMidYMid slice"><rect width="340" height="150" fill="var(--raised)"/><path d="M-10 112C60 96 90 60 170 66S290 30 350 20" fill="none" stroke="var(--brand-soft)" stroke-width="16" stroke-linecap="round"/><g stroke="var(--line)" stroke-width="5" stroke-linecap="round" fill="none"><path d="M40 0v150M120 0v150M200 0v150M280 0v150M0 38h340M0 92h340"/></g><g fill="var(--surface)" stroke="var(--line)"><rect x="52" y="48" width="56" height="34" rx="6"/><rect x="132" y="100" width="56" height="38" rx="6"/><rect x="212" y="48" width="56" height="34" rx="6"/></g><g fill="var(--brand)"><circle cx="80" cy="30" r="9"/><circle cx="238" cy="112" r="9"/><circle cx="160" cy="66" r="11"/></g><g fill="#fff"><circle cx="80" cy="30" r="3.4"/><circle cx="238" cy="112" r="3.4"/><circle cx="160" cy="66" r="4"/></g></svg></div>
  <label class="f" for="zip" style="margin-top:14px">ZIP code</label>
  <div style="display:flex;gap:10px"><input id="zip" class="in" inputmode="numeric" maxlength="5" placeholder="98101" style="flex:1"><button class="btn sm" style="margin-top:6px" data-act="zip">Search</button></div>
  <p class="err" id="err" role="alert"></p><div id="zl"></div>
  <p class="note">Enter a 5-digit ZIP code to locate nearby Harborline ATMs and branches.</p>`});

Screens.help=()=>({title:'Help & contact',parent:'more',tab:'more',html:`
  <div class="card"><div class="item"><span class="t"><b>Call 24/7</b><small class="num">1-800-555-0142</small></span><button class="btn sm ghost" data-act="copy" data-a="1-800-555-0142">Copy</button></div>
    <div class="item"><span class="t"><b>Lost or stolen card</b><small class="num">1-800-555-0199</small></span><button class="btn sm ghost" data-act="copy" data-a="1-800-555-0199">Copy</button></div></div>
  <div class="sec"><h2>Secure message</h2><label class="f" for="sub" style="margin-top:0">Topic</label><select id="sub" class="in"><option>Account question</option><option>Dispute a charge</option><option>Technical problem</option><option>Feedback</option></select>
    <label class="f" for="msg">Message</label><textarea id="msg" class="in" maxlength="500" placeholder="How can we help?"></textarea>
    <p class="err" id="err" role="alert"></p><button class="btn" data-act="msg">Send message</button></div>
  <div class="sec"><h2>Common questions</h2><div class="card">
    <details class="faq"><summary>How long do transfers take?</summary><p>Transfers between your Harborline accounts post right away. Bill payments take 1 to 2 business days.</p></details>
    <details class="faq"><summary>When are check deposits available?</summary><p>The first $225 is available right away. The rest is usually available the next business day.</p></details>
    <details class="faq"><summary>How do I lock my card?</summary><p>Open Cards, choose your debit card and switch on Lock card. Turn it off any time to use the card again.</p></details>
    <details class="faq"><summary>How do I dispute a transaction?</summary><p>Open your account, select the transaction you want to review, and choose Dispute this charge to open a case.</p></details></div></div>`});

/* ---------- render shell ---------- */
const PARENT_TABS=[['home','home','Home'],['move','move','Move'],['cards','card','Cards'],['more','more','More']];
let curRoute='',alertsViewed=false;
function render(){
  if(!idleOpen)closeSheet();
  if(E&&!$('#enroll').hidden)return;
  if(!S.user){curRoute='';alertsViewed=false;S.introDone?showLogin():showIntro();return}
  if(!booting)hideLoading();
  $('#login').hidden=true;$('#enroll').hidden=true;$('#shell').hidden=false;
  const r=location.hash.slice(1)||'home';
  if(curRoute==='alerts'&&r!=='alerts'&&alertsViewed){
    alertsViewed=false;
    S.alerts.forEach(a=>a.read=true);
  }
  curRoute=r;
  if(r==='alerts'&&unread()>0){
    alertsViewed=true;
    if(S.uid)sb.from('alerts').update({is_read:true}).eq('user_id',S.uid).eq('is_read',false).then(()=>{},()=>{});
  }
  let sc;
  if(r.startsWith('acct-'))sc=Screens.acct(r.slice(5));
  else sc=(Object.hasOwn(Screens,r)&&r!=='acct'?Screens[r]:Screens.home)();
  const n=unread();
  $('#top').innerHTML=(sc.parent?`<button class="ib" data-go="${sc.parent}" aria-label="Back">${ic('back')}</button><h1>${esc(sc.title)}</h1>`
    :sc.title?`<h1>${esc(sc.title)}</h1>`:`<div class="brandmark"><span class="logo">${ic('brand','sm')}</span>Harborline</div>`)
    +`<button class="ib" data-go="alerts" aria-label="Notifications, ${n} unread">${ic('bell')}${n?`<span class="badge">${n}</span>`:''}</button>`;
  $('#tabs').innerHTML=PARENT_TABS.map(([g,i,l])=>`<button data-go="${g}" ${sc.tab===g?'aria-current="page"':''}>${ic(i)}${l}</button>`).join('');
  const m=$('#main');m.innerHTML=`<div class="pad g">${sc.html}</div>`;m.scrollTop=0;
  if(sc.after)sc.after();
  scheduleIdle();
}

/* ---------- onboarding ---------- */
const NSL=3;let ii=0;
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function introSet(i){
  ii=i;
  $$('#intro .in-slide').forEach((s,k)=>s.classList.toggle('on',k===i));
  $$('#intro .dots button').forEach((d,k)=>d.setAttribute('aria-current',k===i?'true':'false'));
  $('#inNext').textContent=i===NSL-1?'Get started':'Next';
}
function introGo(i){const t=$('#track');t.scrollTo({left:i*t.clientWidth,behavior:calm()?'auto':'smooth'});introSet(i)}
function showIntro(){
  if(!booting)hideLoading();
  $('#shell').hidden=true;$('#login').hidden=true;
  const I=$('#intro');if(!I.hidden)return;
  I.hidden=false;$('#track').scrollLeft=0;introSet(0);
}
function endIntro(){S.introDone=true;try{localStorage.setItem('hl-intro','1')}catch(e){}$('#intro').hidden=true;showLogin()}
$('#track').addEventListener('scroll',()=>{const t=$('#track'),i=Math.round(t.scrollLeft/t.clientWidth);if(i!==ii&&i>=0&&i<NSL)introSet(i)},{passive:true});
addEventListener('resize',()=>{if(!$('#intro').hidden){const t=$('#track');t.scrollLeft=ii*t.clientWidth}});

/* ---------- login ---------- */
function showLogin(){
  if(!booting)hideLoading();
  $('#shell').hidden=true;$('#intro').hidden=true;$('#enroll').hidden=true;const L=$('#login');L.hidden=false;
  const top=`<div class="lg-top g"><div class="brandmark"><span class="logo">${ic('brand')}</span>Harborline</div><h1>Bank from anywhere, safely.</h1><p>Checking, savings, cards, and global transfers in one place.</p></div>`;
  let remembered='';try{remembered=localStorage.getItem('hl-user')||''}catch(e){}
  L.innerHTML=`${top}<div class="lg-card g"><h2>Sign in</h2>
    <form id="lf" autocomplete="on"><label class="f" for="u">Username or email</label><input id="u" class="in" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(remembered)}">
    <label class="f" for="p">Password</label><div class="pw"><input id="p" class="in" type="password" autocomplete="current-password"><button type="button" data-act="showPw" aria-label="Show password">${ic('eye','sm')}</button></div>
    <label class="chk"><input type="checkbox" id="rm" ${remembered?'checked':''}> Remember my username</label>
    <p class="err" id="err" role="alert"></p><button class="btn" id="lbtn" type="submit">Sign in</button></form>
    ${webAuthnOk()?`<button class="btn ghost" id="biobtn" style="margin-top:10px" data-act="bioLogin">${ic('face','sm')} Sign in with Face ID / Biometrics</button>`:''}
    <div class="links"><button data-act="forgot">Forgot password?</button><button data-act="enroll">Enroll</button></div>
    ${isStandalone()?'':`<div class="inst-bar" id="instBar"><span class="av br">${ic('install','sm')}</span><span class="t"><b>Install Harborline app</b><small>Open directly from your home screen</small></span><button class="btn sm" data-act="installApp">Install</button></div>`}</div>`;
  $('#lf').addEventListener('submit',async e=>{e.preventDefault();
    const now=Date.now();
    if(now<S.lockUntil){setErr(`Too many attempts. Try again in ${Math.ceil((S.lockUntil-now)/1000)} seconds.`);return}
    const u=$('#u').value.trim().toLowerCase(),p=$('#p').value;
    if(!u||!p){setErr('Enter your username and password.');return}
    const btn=$('#lbtn');btn.disabled=true;btn.textContent='Signing in…';setErr('');
    try{
      const {data:email,error:rpcErr}=await sb.rpc('resolve_login_email',{p_identifier:u});
      if(rpcErr||!email)throw new Error('Username or password is incorrect.');
      const {data,error}=await sb.auth.signInWithPassword({email,password:p});
      if(error){
        if(/confirm/i.test(error.message))throw new Error('Please confirm your email address from the link we sent before signing in.');
        throw new Error('Username or password is incorrect.');
      }
      S.failed=0;
      markHasAccount();
      writeLastActive(Date.now());
      try{$('#rm').checked?localStorage.setItem('hl-user',u):localStorage.removeItem('hl-user')}catch(ex){}
      await enter(data.user);
    }catch(err){
      btn.disabled=false;btn.textContent='Sign in';
      if(/confirm/i.test(err.message)){setErr(err.message);return}
      S.failed++;
      if(S.failed>=3){S.lockUntil=Date.now()+20000;S.failed=0;setErr('Too many attempts. Sign-in is paused for 20 seconds.')}
      else setErr(`Username or password is incorrect. ${3-S.failed} ${3-S.failed===1?'try':'tries'} left.`);
    }});
}
async function enter(authUser,keepSplash){
  if(!keepSplash)showLoading('Loading your accounts…',true);
  try{
    const ok=await loadUserData(authUser);
    if(!ok){if(!keepSplash)hideLoading();showLogin();return}
    markHasAccount();
    if(location.hash!=='#home')location.hash='#home';
    render();
    if(!keepSplash)await fadeSplash();
  }catch(e){
    hideLoading();
    openSheet(`<div class="center"><div class="okmark" style="background:color-mix(in srgb,var(--bad) 15%,var(--surface));color:var(--bad)">${ic('warn')}</div><h2 style="justify-content:center">Connection problem</h2><p class="hint" style="margin-top:8px">${esc(errMsg(e,'We couldn\'t load your accounts right now.'))}</p></div>
      <div class="btns"><button class="btn ghost" data-act="outNow">Sign out</button><button class="btn" id="retryLoad">Try again</button></div>`,true);
    $('#retryLoad').onclick=()=>{closeSheet();enter(authUser)};
  }
}
let signingOut=false;
async function signout(msg){
  if(signingOut)return;
  signingOut=true;
  idleOpen=false;closeSheet();clearTimeout(idleT);clearInterval(cd);
  clearLastActive();
  showLoading('Signing out…');
  try{await sb.auth.signOut()}catch(e){}
  try{if(navigator.credentials&&navigator.credentials.preventSilentAccess)await navigator.credentials.preventSilentAccess()}catch(e){}
  resetState();
  S.introDone=true;
  history.replaceState(null,'',location.pathname+location.search);
  signingOut=false;
  showLogin();if(msg)toast(msg);
}

/* ---------- idle timeout (5 minutes total, persisted across reloads/closes, warns at 4m30s) ---------- */
const IDLE_TOTAL=5*60*1000,IDLE_WARN=4.5*60*1000,IDLE_KEY='hl-last-active';
let idleT,cd,lastActive=Date.now();
function readLastActive(){try{const v=+localStorage.getItem(IDLE_KEY);return Number.isFinite(v)&&v>0?v:0}catch(e){return 0}}
function writeLastActive(ts){lastActive=ts;try{localStorage.setItem(IDLE_KEY,String(ts))}catch(e){}}
function clearLastActive(){try{localStorage.removeItem(IDLE_KEY)}catch(e){}}
function isSessionExpired(){const last=readLastActive();return !last||(Date.now()-last)>=IDLE_TOTAL}
function scheduleIdle(){
  clearTimeout(idleT);
  if(!S.user||idleOpen)return;
  const elapsed=Date.now()-lastActive;
  if(elapsed>=IDLE_WARN){checkIdle();return}
  idleT=setTimeout(checkIdle,IDLE_WARN-elapsed);
}
function bump(){
  clearTimeout(idleT);
  writeLastActive(Date.now());
  if(!S.user||idleOpen)return;
  idleT=setTimeout(checkIdle,IDLE_WARN);
}
function checkIdle(){
  if(!S.user||signingOut)return;
  const stored=readLastActive();
  if(stored&&stored>lastActive)lastActive=stored;
  const elapsed=Date.now()-lastActive;
  if(!stored||elapsed>=IDLE_TOTAL){
    clearTimeout(idleT);clearInterval(cd);
    signout('You were signed out after 5 minutes of inactivity.');
    return;
  }
  if(elapsed>=IDLE_WARN&&!idleOpen){
    warn(Math.max(1,Math.ceil((IDLE_TOTAL-elapsed)/1000)));
  }else if(!idleOpen){
    clearTimeout(idleT);
    idleT=setTimeout(checkIdle,IDLE_WARN-elapsed);
  }
}
function warn(secs=30){
  if(!S.user)return;idleOpen=true;
  openSheet(`<div class="center"><h2 style="justify-content:center">Still there?</h2><p class="hint" style="margin-top:6px">For your security we'll sign you out in <b id="cdn" class="num">${secs}</b> seconds.</p></div>
    <div class="btns"><button class="btn ghost" data-act="outNow">Sign out</button><button class="btn" data-act="stay">Stay signed in</button></div>`,true);
  clearInterval(cd);
  cd=setInterval(()=>{
    const left=Math.ceil((IDLE_TOTAL-(Date.now()-lastActive))/1000);
    const e=$('#cdn');if(e)e.textContent=Math.max(0,left);
    if(left<=0){clearInterval(cd);signout('You were signed out after 5 minutes of inactivity.')}
  },1000);
}
['pointerdown','touchstart','keydown','scroll'].forEach(ev=>addEventListener(ev,()=>{if(S.user&&!idleOpen)bump()},{passive:true,capture:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.user)checkIdle()});
addEventListener('focus',()=>{if(S.user)checkIdle()});
addEventListener('pageshow',()=>{if(S.user)checkIdle()});
addEventListener('storage',e=>{
  if(e.key!==IDLE_KEY||!S.user)return;
  if(!e.newValue){signout('You were signed out.');return}
  const v=+e.newValue;if(Number.isFinite(v)&&v>lastActive){lastActive=v;scheduleIdle()}
});
setInterval(()=>{if(S.user)checkIdle()},15000);

/* ---------- actions ---------- */
let disputeTx=null;
const ACT={
  close:()=>{if(!idleOpen)closeSheet()},
  inNext:()=>{ii<NSL-1?introGo(ii+1):endIntro()},
  inGo:d=>introGo(+d.a),
  skipIntro:()=>endIntro(),
  replay:()=>{$('#login').hidden=true;showIntro()},
  installApp:async()=>{
    if(isStandalone()){toast('Harborline Bank is already installed.');return}
    if(installPrompt){
      installPrompt.prompt();
      const res=await installPrompt.userChoice;
      installPrompt=null;refreshInstallUI();
      if(res&&res.outcome==='accepted')toast('Installing Harborline Bank…');
      return;
    }
    if(isIos()){
      openSheet(`${sh('Install Harborline')}
        <div class="ios-app"><img src="./icons/hb-plane-192.png" alt="Harborline icon"><span class="t"><b>Harborline Bank</b><small>Opens full-screen from your home screen</small></span></div>
        <div class="ios-steps">
          <div class="ios-step"><span class="num-b">1</span><span class="ic-box">${ic('share')}</span><span class="t"><b>Tap the Share button</b><small>In Safari's bottom toolbar</small></span></div>
          <div class="ios-step"><span class="num-b">2</span><span class="ic-box">${ic('addhome')}</span><span class="t"><b>Tap Add to Home Screen</b><small>Then tap <b>Add</b> in the top-right corner</small></span></div>
        </div>
        <p class="note">Using Chrome or an in-app browser on iPhone? Open this page in Safari first.</p>
        <div class="btns"><button class="btn" data-act="close">Done</button></div>`);
      return;
    }
    openSheet(`${sh('Install Harborline')}
      <div class="ios-app"><img src="./icons/hb-plane-192.png" alt="Harborline icon"><span class="t"><b>Harborline Bank</b><small>Launch directly without opening your browser</small></span></div>
      <div class="ios-steps">
        <div class="ios-step"><span class="num-b">1</span><span class="ic-box">${ic('globe')}</span><span class="t"><b>Open in Chrome, Edge, or Safari</b><small>Make sure you're on the hosted HTTPS link</small></span></div>
        <div class="ios-step"><span class="num-b">2</span><span class="ic-box">${ic('install')}</span><span class="t"><b>Select Install app</b><small>Click the install icon in the address bar or browser menu</small></span></div>
      </div>
      <div class="btns"><button class="btn" data-act="close">Done</button></div>`);
  },
  done:()=>{closeSheet();render()},
  toggleTheme:async()=>{
    const prev=isDark()?'dark':'light',next=prev==='dark'?'light':'dark';
    applyTheme(next);S.prefs.theme=next;render();
    if(S.uid){
      const {error}=await sb.from('profiles').update({prefs:S.prefs,updated_at:new Date().toISOString()}).eq('id',S.uid);
      if(error){applyTheme(prev);S.prefs.theme=prev;render();toast(errMsg(error,'Could not save theme preference.'))}
    }
  },
  hide:async()=>{
    const prev=S.hide;S.hide=!S.hide;render();
    if(S.uid){
      const {error}=await sb.from('profiles').update({hide_balances:S.hide,updated_at:new Date().toISOString()}).eq('id',S.uid);
      if(error){S.hide=prev;render();toast(errMsg(error,'Could not update preference.'))}
    }
  },
  signout:()=>signout('You\'ve been signed out.'),
  outNow:()=>{signout()},
  stay:()=>{idleOpen=false;clearInterval(cd);closeSheet();bump()},
  showPw:(d,el)=>{const p=$('#p');p.type=p.type==='password'?'text':'password';el.innerHTML=ic(p.type==='password'?'eye':'eyeoff','sm')},
  bioLogin:async()=>{
    const b=$('#biobtn');
    setErr('');
    if(b){b.disabled=true;b.innerHTML=`${ic('face','sm')} Checking biometrics…`}
    try{
      await loginWithPasskey();
    }catch(e){
      if(b){b.disabled=false;b.innerHTML=`${ic('face','sm')} Sign in with Face ID / Biometrics`}
      setErr(errMsg(e,'Biometric sign-in failed.'));
    }
  },
  setupBio:async()=>{
    openSheet(`<div class="center"><div class="okmark" style="background:var(--brand-soft);color:var(--brand)">${ic('face')}</div><h2 style="justify-content:center">Face ID &amp; Biometrics</h2><p class="hint" style="margin-top:8px;line-height:1.5">Use your device's Face ID, Touch ID, or fingerprint to sign in securely without typing your password. Your biometric data never leaves your phone.</p></div>
      <div id="bioerr" class="err-box" role="alert" hidden></div>
      <div class="btns"><button class="btn ghost" data-act="close">Not now</button><button class="btn" id="enBioBtn">Enable on this device</button></div>`);
    $('#enBioBtn').onclick=async()=>{
      const b=$('#enBioBtn'),er=$('#bioerr');
      if(er){er.hidden=true;er.innerHTML=''}
      b.disabled=true;b.textContent='Waiting for device…';
      try{
        await registerPasskey();
        closeSheet();render();toast('Face ID / Biometrics enabled');
      }catch(e){
        b.disabled=false;b.textContent='Enable on this device';
        const msg=errMsg(e,'Could not enable biometrics.');
        if(er){er.innerHTML=`${ic('warn','sm')}<span>${esc(msg)}</span>`;er.hidden=false}
      }
    };
  },
  delBio:async d=>{
    const {error}=await sb.from('user_passkeys').delete().eq('id',d.a).eq('user_id',S.uid);
    if(error){toast(errMsg(error,'Could not remove biometric device.'));return}
    await loadUserData();
    if(!S.passkeys.length){try{localStorage.removeItem('hl-bio-ready')}catch(e){}}
    render();toast('Biometric device removed');
  },
  forgot:()=>{openSheet(`${sh('Reset password')}<p class="hint" style="text-align:left">Enter your username or email and we'll send a reset link.</p><label class="f" for="fu">Username or email</label><input id="fu" class="in" autocapitalize="none"><p class="err" id="err"></p><button class="btn" id="fbtn" data-act="doForgot">Send reset link</button>`)},
  doForgot:async()=>{
    const u=$('#fu').value.trim();if(!u){setErr('Enter your username or email.');return}
    const b=$('#fbtn');if(b){b.disabled=true;b.textContent='Sending…'}
    try{
      const {data:email}=await sb.rpc('resolve_login_email',{p_identifier:u});
      if(email)await sb.auth.resetPasswordForEmail(email);
    }catch(e){}
    closeSheet();toast('If an account matches, a password reset link has been sent.');
  },
  nums:()=>{S.showNums=!S.showNums;render()},
  flt:(d)=>{S.flt=d.a;drawTx($('#txl').dataset.acct)},
  readAll:async()=>{
    const prev=S.alerts.map(a=>a.read);S.alerts.forEach(a=>a.read=true);render();
    if(S.uid){
      const {error}=await sb.from('alerts').update({is_read:true}).eq('user_id',S.uid).eq('is_read',false);
      if(error){S.alerts.forEach((a,i)=>a.read=prev[i]);render();toast(errMsg(error,'Could not mark alerts as read.'))}
    }
  },
  openAlert:d=>{
    const a=S.alerts.find(x=>String(x.id)===String(d.a));
    if(!a)return;
    const when=a.t.toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
    openSheet(`
      ${sh(esc(a.title))}
      <p class="alert-full-meta">${esc(when)}</p>
      <div class="alert-full-body">${esc(a.body)}</div>
      <div class="btns"><button type="button" class="btn" data-act="close">Done</button></div>`);
  },
  ctab:d=>{S.cardTab=d.a;render()},
  cardAuth:d=>{
    const kind=d.a==='credit'?'credit':'debit';
    const label=kind==='credit'?'Rewards Credit':'Harborline Debit';
    openSheet(`
      <div class="center">
        <div class="okmark" style="background:var(--brand-soft);color:var(--brand)">${ic('lock')}</div>
        <h2 style="justify-content:center">Verify your password</h2>
        <p class="hint" style="margin-top:6px;line-height:1.45">Enter your Harborline password to reveal the full card number, expiry date, and CVV for your <b>${label}</b> card.</p>
      </div>
      <form id="cardAuthForm" autocomplete="off">
        <label class="f" for="cardPw">Password</label>
        <div class="pw"><input id="cardPw" class="in" type="password" autocomplete="current-password" placeholder="Enter your password"><button type="button" data-act="eye" data-a="cardPw" aria-label="Show or hide password">${ic('eye','sm')}</button></div>
        <div id="cardErr" class="err-box" role="alert" hidden></div>
        <div class="btns"><button type="button" class="btn ghost" data-act="close">Cancel</button><button type="submit" class="btn" id="cardAuthBtn">Reveal details</button></div>
      </form>`);
    $('#cardAuthForm').addEventListener('submit',async e=>{
      e.preventDefault();
      const inp=$('#cardPw'),pw=inp?inp.value:'';
      const errEl=$('#cardErr'),btn=$('#cardAuthBtn');
      const showE=m=>{if(errEl){errEl.innerHTML=`${ic('warn','sm')}<span>${esc(m)}</span>`;errEl.hidden=false}};
      if(errEl){errEl.hidden=true;errEl.innerHTML=''}
      if(!pw){showE('Enter your password to continue.');if(inp)inp.focus();return}
      btn.disabled=true;btn.textContent='Verifying…';
      try{
        const {error:authErr}=await sb.auth.signInWithPassword({email:S.email,password:pw});
        if(authErr)throw new Error('Incorrect password. Please try again.');
        const {data:card,error:cardErr}=await sb.from('cards').select('card_number,cvv,exp,last4,card_type').eq('user_id',S.uid).eq('card_type',kind).maybeSingle();
        if(cardErr||!card||!card.card_number)throw new Error('Could not load card details right now.');
        if(inp)inp.value='';
        const fmtPan=String(card.card_number).replace(/(\d{4})(?=\d)/g,'$1 ');
        const holder=S.user.name,holderUp=holder.toUpperCase();
        const isCc=kind==='credit';
        const expiresAt=Date.now()+60000;
        openSheet(`
          <div class="rcpt-head">
            <span class="rcpt-brand"><span class="logo">${ic('brand','sm')}</span><span><b>${isCc?'Rewards Card':'Debit Card'}</b><small>Full card details</small></span></span>
            <button class="x" data-act="close" aria-label="Close">${ic('x','sm')}</button>
          </div>
          <div class="pcard ${isCc?'cc':''}" style="margin-top:4px">
            <div style="display:flex;justify-content:space-between;align-items:center"><span style="font:700 16px var(--display)">Harborline</span><span class="tapi">${isCc?'REWARDS':'DEBIT'} ${ic('tap')}</span></div>
            <div><div class="chip2"></div></div>
            <div>
              <div class="pn num" style="letter-spacing:.11em">${esc(fmtPan)}</div>
              <div class="row2" style="margin-top:10px">
                <span>${esc(holderUp)}</span>
                <span class="num" style="display:inline-flex;gap:14px"><span>EXP ${esc(card.exp)}</span><span>CVV ${esc(card.cvv)}</span></span>
              </div>
            </div>
          </div>
          <div class="card" style="margin-top:14px;padding:4px 16px 10px">
            <dl class="rcpt-rows">
              <div><dt>Card number</dt><dd class="num"><span>${esc(fmtPan)}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(card.card_number)}" aria-label="Copy card number">${ic('copy','sm')}</button></dd></div>
              <div><dt>Cardholder</dt><dd><span>${esc(holder)}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(holder)}" aria-label="Copy cardholder name">${ic('copy','sm')}</button></dd></div>
              <div><dt>Expiry date</dt><dd class="num"><span>${esc(card.exp)}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(card.exp)}" aria-label="Copy expiry date">${ic('copy','sm')}</button></dd></div>
              <div><dt>Security code (CVV)</dt><dd class="num"><span>${esc(card.cvv)}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(card.cvv)}" aria-label="Copy CVV">${ic('copy','sm')}</button></dd></div>
            </dl>
          </div>
          <div class="card-sec-note">${ic('shield','sm')}<span>For your security, details auto-hide in <b id="cardHideSec" class="num">60</b>s</span></div>
          <div class="btns" style="margin-top:14px"><button class="btn" data-act="close">Hide card details</button></div>`);
        cardRevealT=setInterval(()=>{
          const left=Math.ceil((expiresAt-Date.now())/1000);
          const el=$('#cardHideSec');
          if(el)el.textContent=Math.max(0,left);
          if(left<=0){closeSheet();toast('Card details hidden for your security.')}
        },1000);
      }catch(err){
        btn.disabled=false;btn.textContent='Reveal details';
        showE(errMsg(err,'Could not verify password.'));
        if(inp){inp.select();inp.focus()}
      }
    });
  },
  tgl:async d=>{
    const c=S.cardState.debit;
    if(c.replaced&&d.a==='locked'){toast('Your card is locked until the replacement arrives.');return}
    c[d.a]=!c[d.a];render();
    const col={locked:'locked',online:'online_enabled',intl:'intl_enabled',tap:'tap_enabled'}[d.a];
    if(S.uid&&col){
      const {error}=await sb.from('cards').update({[col]:c[d.a]}).eq('user_id',S.uid).eq('card_type','debit');
      if(error){c[d.a]=!c[d.a];render();toast('Could not update card setting.');return}
    }
    toast(d.a==='locked'?(c.locked?'Card locked':'Card unlocked'):'Updated');
  },
  autopay:async()=>{
    if(S.cardState.autopay){
      S.cardState.autopay=false;render();
      if(S.uid){
        const {error}=await sb.from('cards').update({autopay:false}).eq('user_id',S.uid).eq('card_type','credit');
        if(error){S.cardState.autopay=true;render();toast(errMsg(error,'Could not turn off autopay.'));return}
      }
      toast('Autopay off');return;
    }
    openSheet(`${sh('Set up autopay')}<label class="f" for="ak">Pay each month</label><select id="ak" class="in"><option value="min">Minimum payment</option><option value="stmt">Statement balance</option></select><p class="note">Paid from Everyday Checking on the due date.</p><div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="autoOn">Turn on</button></div>`);
  },
  autoOn:async()=>{
    const kind=$('#ak').value,prevOn=S.cardState.autopay,prevKind=S.cardState.autoKind;
    S.cardState.autopay=true;S.cardState.autoKind=kind;closeSheet();render();
    if(S.uid){
      const {error}=await sb.from('cards').update({autopay:true,autopay_kind:kind}).eq('user_id',S.uid).eq('card_type','credit');
      if(error){S.cardState.autopay=prevOn;S.cardState.autoKind=prevKind;render();toast(errMsg(error,'Could not enable autopay.'));return}
    }
    toast('Autopay is on');
  },
  payCard:()=>{S.prefill={from:'chk',to:'cc'};location.hash='#transfer'},
  travel:()=>openSheet(`${sh('Travel notice')}<label class="f" for="td">Destination</label><input id="td" class="in" maxlength="40" placeholder="Lisbon, Portugal"><label class="f" for="t1">From</label><input id="t1" type="date" class="in" min="${iso(T)}" value="${iso(T)}"><label class="f" for="t2">To</label><input id="t2" type="date" class="in" min="${iso(T)}" value="${iso(addDays(T,7))}"><p class="err" id="err" role="alert"></p><button class="btn" data-act="saveTravel">Save notice</button>`),
  saveTravel:async(d,el)=>{const td=$('#td'),n=td.value.trim(),a=$('#t1').value,b=$('#t2').value;
    if(!n||n.length<2){setErr('Invalid format: Enter a valid destination.');td.focus();return}if(!a||!b||b<a){setErr('The end date must be on or after the start date.');return}
    if(el){el.disabled=true;el.textContent='Saving…'}
    const range=dShort(fromIso(a))+' – '+dShort(fromIso(b));
    const {error}=await sb.from('travel_notices').insert({user_id:S.uid,destination:n,date_from:a,date_to:b,range_label:range});
    if(error){if(el){el.disabled=false;el.textContent='Save notice'}setErr(error.message);return}
    await loadUserData();closeSheet();render();toast('Travel notice saved')},
  lost:()=>openSheet(`${sh('Report lost or stolen')}<p class="hint" style="text-align:left">We'll lock debit card ••${S.card.last4} right away and order a replacement. It arrives in 5 to 7 business days.</p><div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn danger" data-act="lostOk">Lock and replace</button></div>`),
  lostOk:async(d,el)=>{
    if(el){el.disabled=true;el.textContent='Locking…'}
    const {error}=await sb.from('cards').update({locked:true,replaced:true}).eq('user_id',S.uid).eq('card_type','debit');
    if(error){if(el){el.disabled=false;el.textContent='Lock and replace'}toast('Could not lock card. Try again.');return}
    await insertAlert('Card replacement ordered','Debit card ••'+S.card.last4+' is locked. A new card arrives in 5 to 7 business days.');
    await loadUserData();closeSheet();render();toast('Card locked. Replacement ordered.')},
  pref:async d=>{
    const prev=S.prefs[d.a];S.prefs[d.a]=!prev;render();
    if(S.uid){
      const {error}=await sb.from('profiles').update({prefs:S.prefs,updated_at:new Date().toISOString()}).eq('id',S.uid);
      if(error){S.prefs[d.a]=prev;render();toast(errMsg(error,'Could not save alert preference.'))}
    }
  },
  chPw:()=>openSheet(`${sh('Change password')}<label class="f" for="o">Current password</label><input id="o" type="password" class="in" autocomplete="current-password"><label class="f" for="n">New password</label><input id="n" type="password" class="in" autocomplete="new-password"><label class="f" for="n2">Confirm new password</label><input id="n2" type="password" class="in" autocomplete="new-password"><p class="err" id="err" role="alert"></p><button class="btn" id="pwbtn" data-act="pwOk">Update password</button>`),
  pwOk:async()=>{const o=$('#o').value,n=$('#n').value,n2=$('#n2').value;
    if(!o){setErr('Enter your current password.');return}
    if(n.length<8||!/\d/.test(n)||!/[A-Z]/.test(n)){setErr('Use at least 8 characters with a capital letter and a number.');return}
    if(n!==n2){setErr('The new passwords don\'t match.');return}
    const b=$('#pwbtn');if(b){b.disabled=true;b.textContent='Updating…'}
    const {error:vErr}=await sb.auth.signInWithPassword({email:S.email,password:o});
    if(vErr){if(b){b.disabled=false;b.textContent='Update password'}setErr('Your current password is incorrect.');return}
    const {error:uErr}=await sb.auth.updateUser({password:n});
    if(uErr){if(b){b.disabled=false;b.textContent='Update password'}setErr(uErr.message);return}
    await insertAlert('Password changed','Your password was updated just now.');
    await loadUserData();closeSheet();toast('Password updated')},
  tx:d=>{
    const t=(S.tx[d.a]||[]).find(x=>String(x.id)===String(d.i)),a=S.a[d.a];if(!t||!a)return;
    const rc=receiptInfo(t,a);
    const heroCls=t.pending?'pending':rc.isCredit?'credit':'';
    const badgeIc=t.pending?'clock':rc.isCredit?'check':('c-'+(CAT[t.cat]?t.cat:'transfer'));
    const pillTxt=t.pending?'Pending · Awaiting confirmation':rc.isCredit?'Credit · Successful':'Completed';
    openSheet(`
      <div class="rcpt-head">
        <span class="rcpt-brand"><span class="logo">${ic('brand','sm')}</span><span><b>Harborline Bank</b><small>Transaction receipt</small></span></span>
        <button class="x" data-act="close" aria-label="Close">${ic('x','sm')}</button>
      </div>
      <div class="rcpt-card">
        <div class="rcpt-hero ${heroCls}">
          <div class="rcpt-ic">${ic(badgeIc)}</div>
          <span class="rcpt-pill"><i></i>${pillTxt}</span>
          <div class="rcpt-amt num ${rc.isCredit?'pos':''}">${rc.signedAmt}</div>
          <div class="rcpt-party">${esc(rc.headline)}</div>
          <div class="rcpt-when">${esc(rc.when)}</div>
        </div>
        <div class="rcpt-perf" aria-hidden="true"><span></span></div>
        <div class="rcpt-body">
          ${rc.remark?`<div class="rcpt-remark"><small>Remark</small><p>${esc(rc.remark)}</p></div>`:''}
          <dl class="rcpt-rows">
            ${rc.rows.map(([k,v,num])=>`<div><dt>${esc(k)}</dt><dd class="${num?'num':''}">${esc(v)}</dd></div>`).join('')}
            <div><dt>Reference</dt><dd class="num"><span>${esc(rc.ref)}</span><button class="rcpt-copy" data-act="copy" data-a="${esc(rc.ref)}" aria-label="Copy reference">${ic('copy','sm')}</button></dd></div>
          </dl>
        </div>
        <div class="rcpt-foot">${ic('shield','sm')}<span>Verified by Harborline Bank · Electronic receipt</span></div>
      </div>
      <div class="btns">
        <button class="btn ghost" data-act="shareRcpt" data-a="${d.a}" data-i="${t.id}">${ic('share','sm')} Share</button>
        <button class="btn" data-act="dlRcpt" data-a="${d.a}" data-i="${t.id}">${ic('dl','sm')} Save image</button>
      </div>
      ${t.amt<0&&t.cat!=='transfer'?`<button class="rcpt-dispute" data-act="dispute" data-a="${d.a}" data-i="${t.id}">Report or dispute this charge</button>`:''}`);
  },
  shareRcpt:async d=>{
    const t=(S.tx[d.a]||[]).find(x=>String(x.id)===String(d.i)),a=S.a[d.a];if(!t||!a)return;
    const rc=receiptInfo(t,a);
    const summary=[
      'Harborline Bank — Transaction Receipt',
      `Status: ${t.pending?'Pending · Awaiting confirmation':rc.isCredit?'Credit · Successful':'Completed'}`,
      `Amount: ${rc.signedAmt}`,
      rc.sender?`From: ${rc.sender}`:`Description: ${t.desc}`,
      rc.remark?`Remark: ${rc.remark}`:null,
      `Account: ${nm(a)}`,
      `Date: ${rc.when}`,
      `Reference: ${rc.ref}`
    ].filter(Boolean).join('\n');
    try{
      const blob=await renderReceiptBlob(t,a);
      const file=blob&&typeof File!=='undefined'?new File([blob],`Harborline-Receipt-${rc.ref}.png`,{type:'image/png'}):null;
      if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
        await navigator.share({title:'Harborline Bank Receipt',text:summary,files:[file]});
        return;
      }
      if(navigator.share){
        await navigator.share({title:'Harborline Bank Receipt',text:summary});
        return;
      }
    }catch(e){
      if(e&&e.name==='AbortError')return;
    }
    try{await navigator.clipboard.writeText(summary);toast('Receipt copied to clipboard')}
    catch(e){toast('Reference: '+rc.ref)}
  },
  dlRcpt:async d=>{
    const t=(S.tx[d.a]||[]).find(x=>String(x.id)===String(d.i)),a=S.a[d.a];if(!t||!a)return;
    const rc=receiptInfo(t,a);
    try{
      const blob=await renderReceiptBlob(t,a);
      if(!blob)throw new Error('Could not generate image');
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=`Harborline-Receipt-${rc.ref}.png`;
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      toast('Receipt saved');
    }catch(e){
      toast('Could not save receipt image.');
    }
  },
  dispute:d=>{const t=(S.tx[d.a]||[]).find(x=>String(x.id)===String(d.i));if(!t)return;
    disputeTx={id:t.id,desc:t.desc,amt:t.amt};
    openSheet(`${sh('Dispute a charge')}<p class="hint" style="text-align:left">${esc(t.desc)} · ${fm(Math.abs(t.amt))}</p><label class="f" for="rs">What happened?</label><select id="rs" class="in"><option>I don't recognize this charge</option><option>I was charged twice</option><option>Wrong amount</option><option>I cancelled but was still charged</option></select><div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="disputeOk">Submit</button></div>`)},
  disputeOk:async(d,el)=>{
    if(el){el.disabled=true;el.textContent='Submitting…'}
    const c=code('DS'),rs=$('#rs')?$('#rs').value:'Dispute';
    const {error}=await sb.from('support_messages').insert({user_id:S.uid,kind:'dispute',topic:rs,body:(disputeTx?disputeTx.desc+' · '+fm(Math.abs(disputeTx.amt)):'Disputed charge'),case_ref:c,transaction_id:disputeTx?disputeTx.id:null});
    if(error){if(el){el.disabled=false;el.textContent='Submit'}toast(errMsg(error,'Could not submit dispute. Please try again.'));return}
    await insertAlert('Dispute opened','Case '+c+' is open. We\'ll update you within 10 business days.');
    await loadUserData();closeSheet();render();toast('Dispute opened · '+c)},
  stmtAcct:()=>drawStmt(),
  stmt:d=>{
    const a=S.a[d.a],m=+d.i,dt=new Date(T.getFullYear(),T.getMonth()-m,1);
    const list=(S.tx[d.a]||[]).filter(t=>t.date.getFullYear()===dt.getFullYear()&&t.date.getMonth()===dt.getMonth());
    const inn=r2(list.filter(t=>t.amt>0).reduce((n,t)=>n+t.amt,0));
    const out=r2(list.filter(t=>t.amt<0).reduce((n,t)=>n-t.amt,0));
    const close=r2(a.bal||0),open=r2(close-(inn-out));
    openSheet(`${sh(dt.toLocaleDateString('en-US',{month:'long',year:'numeric'}))}<p class="hint" style="text-align:left">${esc(nm(a))}</p><dl class="kv"><div><dt>Opening balance</dt><dd class="num">${fa(a,open)}</dd></div><div><dt>${d.a==='cc'?'Payments & credits':'Deposits'}</dt><dd class="num">${fa(a,inn)}</dd></div><div><dt>${d.a==='cc'?'Purchases':'Withdrawals'}</dt><dd class="num">${fa(a,out)}</dd></div><div><dt>Closing balance</dt><dd class="num">${fa(a,close)}</dd></div></dl><p class="note">Monthly statement summary for ${esc(nm(a))}.</p>`)},
  zip:()=>{const z=$('#zip').value.trim();if(!zipUsOk(z)){setErr('Invalid format: Enter a valid 5-digit U.S. ZIP code.');return}setErr('');
    const names=['Market Street Branch','Riverside Plaza ATM','Harbor Grocery ATM','Union Station ATM','Westgate Branch'];const k=+z.slice(0,5)%5;
    $('#zl').innerHTML=`<div class="card">${[0,1,2,3].map(i=>{const n=names[(k+i)%5],br=n.includes('Branch');return `<div class="item"><span class="av br">${ic('pin','sm')}</span><span class="t"><b>${n}</b><small>${(0.3+i*0.7+k*0.1).toFixed(1)} mi · ${br?'Open 9 to 5':'Open 24 hours'} · No fee</small></span><a href="https://www.google.com/maps/search/?api=1&query=ATM+near+${z}" target="_blank" rel="noopener" class="btn sm ghost" style="text-decoration:none">Map</a></div>`}).join('')}</div>`},
  copy:d=>{(navigator.clipboard?navigator.clipboard.writeText(d.a):Promise.reject()).then(()=>toast('Copied')).catch(()=>toast('Copy it manually: '+d.a))},
  msg:async(d,el)=>{const m=$('#msg').value.trim(),topic=$('#sub').value;if(m.length<5){setErr('Write a short message first.');return}
    if(el){el.disabled=true;el.textContent='Sending…'}
    const {error}=await sb.from('support_messages').insert({user_id:S.uid,kind:'message',topic,body:m});
    if(error){if(el){el.disabled=false;el.textContent='Send message'}setErr(error.message);return}
    $('#msg').value='';setErr('');
    await insertAlert('Message received','We got your message about "'+topic+'". A specialist will reply within 1 business day.');
    await loadUserData();toast('Message sent');render()},
  cancel:async d=>{
    const {error}=await sb.from('scheduled_payments').update({status:'cancelled'}).eq('id',d.a).eq('user_id',S.uid);
    if(error){toast('Could not cancel payment.');return}
    await loadUserData();render();toast('Cancelled')},
  /* transfer */
  fromChg:()=>fillTo(),
  whenChg:()=>toggleWhen(),
  xferReview:()=>{
    const f=$('#from').value,t=$('#to').value,a=amt(),later=$('#when').value==='later',d=later?$('#date').value:null,rep=later?$('#rep').value:'Once',memo=$('#memo').value.trim();
    const F=S.a[f],X=S.a[t],cross=cu(F)!==cu(X);
    if(isNaN(a)||a<=0)return setErr('Enter an amount greater than '+fa(F,0)+'.');
    if(a>F.avail)return setErr(`You only have ${fa(F,F.avail)} available in ${F.name}.`);
    if(t==='cc'&&cross)return setErr('Pay your card from a US dollar account.');
    if(t==='cc'&&a>S.a.cc.bal)return setErr(`That's more than the ${fm(S.a.cc.bal)} you owe on this card.`);
    if(cross&&later)return setErr('Currency conversions happen right away. Choose Today.');
    if(later&&(!d||fromIso(d)<=T))return setErr('Pick a date after today.');
    setErr('');
    const got=cross?conv(cu(F),cu(X),a):a;
    const xferMsg=`Are you sure you want to ${later?'schedule a transfer of':cross?'convert':'transfer'} <b>${fa(F,a)}</b> from <b>${esc(F.name)}</b> to <b>${esc(X.name)}</b>${cross?' ('+fa(X,got)+')':''}?`;
    review('Review transfer',[['From',esc(nm(F))],['To',esc(nm(X))],['You send',`<span class="num">${fa(F,a)}</span>`],...(cross?[['Exchange rate',`<span class="num">1 EUR = ${(cu(F)==='USD'?fxBuy():fxSell()).toFixed(4)} USD</span>`],['They receive',`<b class="num">${fa(X,got)}</b>`],['Fee',`<span class="num">${fa(F,0)}</span>`]]:[]),['When',later?dShort(fromIso(d))+' · '+rep:'Today'],...(memo?[['Memo',esc(memo)]]:[])],'Yes, confirm',async()=>{
      const ref=code('HL');
      if(later){
        const {error}=await sb.from('scheduled_payments').insert({user_id:S.uid,kind:'Transfer',title:F.name+' to '+X.name,amount:a,scheduled_date:d,repeat_interval:rep,from_account_code:f,to_account_code:t});
        if(error)throw new Error(error.message);
      }else{
        const {error}=await sb.rpc('execute_internal_transfer',{p_from_code:f,p_to_code:t,p_amount:a,p_credit_amount:got,p_memo:memo,p_ref:ref});
        if(error)throw new Error(error.message);
      }
      await loadUserData();
      success(later?'Transfer scheduled':cross?'Conversion complete':'Transfer complete',later?'We\'ll move it on '+dShort(fromIso(d))+'.':'Your money is already there.',[[cross?'You sent':'Amount',`<span class="num">${fa(F,a)}</span>`],...(cross?[['They receive',`<span class="num">${fa(X,got)}</span>`]]:[]),['To',esc(X.name)]],ref);
    },'',xferMsg);
  },
  /* send */
  pickR:d=>pickR(d.a),
  newR:()=>openSheet(`${sh('Add recipient')}<label class="f" for="rn">Name</label><input id="rn" class="in" maxlength="30"><label class="f" for="rc">Email or U.S. mobile number</label><input id="rc" class="in" autocapitalize="none" placeholder="name@example.com"><p class="err" id="err" role="alert"></p><button class="btn" data-act="saveR">Add recipient</button>`),
  saveR:async(d,el)=>{const rn=$('#rn'),rc=$('#rc'),n=rn.value.trim(),c=rc.value.trim();
    rn.removeAttribute('aria-invalid');rc.removeAttribute('aria-invalid');
    if(!n||!nameOk(n)){rn.setAttribute('aria-invalid','true');rn.focus();return setErr('Invalid format: Enter a valid recipient name (letters only).')}
    const dg=dig(c),isEmail=/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(c),isPhone=dg.length===10&&!/^[01]/.test(dg)&&!/^(\d)\1+$/.test(dg)&&/^[\d\s().+-]+$/.test(c);
    if(!isEmail&&!isPhone){rc.setAttribute('aria-invalid','true');rc.focus();return setErr('Invalid format: Enter a valid email address or 10-digit U.S. mobile number.')}
    if(el){el.disabled=true;el.textContent='Adding…'}
    const {error}=await sb.from('recipients').insert({user_id:S.uid,name:n,contact:c,enrolled:true});
    if(error){if(el){el.disabled=false;el.textContent='Add recipient'}return setErr(error.message)}
    await loadUserData();closeSheet();render();
    if(S.recips.length)pickR(S.recips[S.recips.length-1].id);
    toast(n+' added')},
  sendReview:()=>{
    const a=amt(),f=$('#from').value,memo=$('#memo').value.trim(),ai=$('#amt');
    if(ai)ai.removeAttribute('aria-invalid');
    if(!selR)return setErr('Choose who to pay.');
    if(isNaN(a)||a<=0){if(ai){ai.setAttribute('aria-invalid','true');ai.focus()}return setErr('Invalid format: Enter a valid dollar amount (e.g. 250.00).')}
    if(a>S.a[f].avail)return setErr(`You only have ${fm(S.a[f].avail)} available in ${S.a[f].name}.`);
    setErr('');
    review('Review payment',[['To',esc(selR.name)],['Sent to',esc(selR.to)],['Amount',`<span class="num">${fm(a)}</span>`],['From',esc(nm(S.a[f]))],['Status','Pending · Awaiting confirmation'],...(memo?[['Note',esc(memo)]]:[])],'Yes, send '+fm(a),async()=>{
      const ref=code('SD'),R=selR;
      const {error}=await sb.rpc('execute_p2p_send',{p_from_code:f,p_recipient_name:R.name,p_amount:a,p_memo:memo,p_ref:ref});
      if(error)throw new Error(error.message);
      await loadUserData();
      pendingSheet('Transaction pending','Awaiting confirmation. We\'ll notify you once your payment to '+esc(R.name)+' settles.',[['To',esc(R.name)],['Amount',`<span class="num">${fm(a)}</span>`]],ref);
    },'',`Are you sure you want to send <b>${fm(a)}</b> to <b>${esc(selR.name)}</b>? Payments cannot be reversed once sent.`);
  },
  /* bills */
  newPayee:()=>openSheet(`${sh('Add a payee')}<label class="f" for="pn">Company or person</label><input id="pn" class="in" maxlength="40"><label class="f" for="pa">Account number</label><input id="pa" class="in" inputmode="numeric" maxlength="17"><p class="err" id="err" role="alert"></p><button class="btn" data-act="savePayee">Add payee</button>`),
  savePayee:async(d,el)=>{const pn=$('#pn'),pa=$('#pa'),n=pn.value.trim(),a=pa.value.trim();
    pn.removeAttribute('aria-invalid');pa.removeAttribute('aria-invalid');
    if(!bankOk(n)){pn.setAttribute('aria-invalid','true');pn.focus();return setErr('Invalid format: Enter a valid company or recipient name.')}
    if(!/^\d{6,17}$/.test(a)||/^0+$/.test(a)){pa.setAttribute('aria-invalid','true');pa.focus();return setErr('Invalid format: Account number must be 6 to 17 digits.')}
    if(el){el.disabled=true;el.textContent='Adding…'}
    const {error}=await sb.from('payees').insert({user_id:S.uid,name:n,category:'Account ••'+a.slice(-4),account_number_last4:a.slice(-4)});
    if(error){if(el){el.disabled=false;el.textContent='Add payee'}return setErr(error.message)}
    await loadUserData();closeSheet();render();toast(n+' added')},
  payBill:d=>{const p=S.payees.find(x=>String(x.id)===String(d.a)),min=addBiz(T,2);if(!p)return;
    openSheet(`${sh('Pay '+esc(p.name))}${p.ebill?`<p class="hint" style="text-align:left">eBill ${fm(p.ebill)} due ${dShort(p.due)}</p>`:''}
      <div class="amt"><span>$</span><input id="bamt" inputmode="decimal" placeholder="0.00" value="${p.ebill?p.ebill.toFixed(2):''}" aria-label="Amount"></div>
      <label class="f" for="bf">Pay from</label><select id="bf" class="in">${opts(['chk','sav'],'chk')}</select>
      <label class="f" for="bd">Deliver by</label><input id="bd" type="date" class="in" min="${iso(min)}" value="${iso(min)}"><p class="err" id="err" role="alert"></p>
      <button class="btn" data-act="billReview" data-a="${p.id}">Review payment</button>`);bindAmt('bamt');},
  billReview:d=>{
    const p=S.payees.find(x=>String(x.id)===String(d.a)),a=amt('bamt'),f=$('#bf').value,dt=$('#bd').value;if(!p)return;
    if(isNaN(a)||a<=0)return setErr('Enter an amount greater than $0.00.');
    if(a>S.a[f].avail)return setErr(`You only have ${fm(S.a[f].avail)} available in ${S.a[f].name}.`);
    if(!dt||fromIso(dt)<addBiz(T,2))return setErr('Pick a date at least 2 business days from today.');
    const late=p.due&&fromIso(dt)>p.due;
    review('Review bill payment',[['Payee',esc(p.name)],['Amount',`<span class="num">${fm(a)}</span>`],['From',esc(nm(S.a[f]))],['Arrives',dLong(fromIso(dt))]],'Yes, schedule',async()=>{
      const ref=code('BP');
      const {error}=await sb.from('scheduled_payments').insert({user_id:S.uid,kind:'Bill',title:p.name,amount:a,scheduled_date:dt,repeat_interval:'Once',payee_id:p.id,from_account_code:f});
      if(error)throw new Error(error.message);
      await insertAlert('Bill payment scheduled',fm(a)+' to '+p.name+' arrives '+dShort(fromIso(dt))+'.');
      await loadUserData();
      success('Payment scheduled','We\'ll send it so it arrives on '+dShort(fromIso(dt))+'.',[['Payee',esc(p.name)],['Amount',`<span class="num">${fm(a)}</span>`]],ref);
    },late?'This payment arrives after the due date. A late fee may apply.':'',`Are you sure you want to schedule a <b>${fm(a)}</b> payment to <b>${esc(p.name)}</b>?`);
  },
  /* deposit */
  pickImg:d=>{imgSide=d.a;$('#file').click()},
  depReview:()=>{
    const a=amt(),t=$('#to').value;
    if(isNaN(a)||a<=0)return setErr('Enter the amount written on the check.');
    if(a>5000)return setErr('The mobile deposit limit is $5,000 per day.');
    if(!imgs.front||!imgs.back)return setErr('Add a photo of the front and the back of the check.');
    setErr('');const now=Math.min(a,225);
    review('Review deposit',[['Deposit to',esc(nm(S.a[t]))],['Amount',`<span class="num">${fm(a)}</span>`],['Available now',`<span class="num">${fm(now)}</span>`],['Rest available',a>now?dShort(addBiz(T,1)):'—']],'Deposit check',async()=>{
      const ref=code('CD');
      const {error}=await sb.rpc('execute_check_deposit',{p_to_code:t,p_amount:a,p_avail_now:now,p_ref:ref});
      if(error)throw new Error(error.message);
      await loadUserData();
      success('Deposit received','We\'re reviewing your check. Keep it for 14 days.',[['Amount',`<span class="num">${fm(a)}</span>`],['Available now',`<span class="num">${fm(now)}</span>`]],ref);
    },'Funds from checks are held until the check clears. The first $225 is available right away.');
  }
};
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-go],[data-act]');if(!el)return;
  if(el.dataset.go){closeSheet();if(location.hash==='#'+el.dataset.go)render();else location.hash='#'+el.dataset.go;return}
  if(el.tagName==='SELECT')return;
  const f=ACT[el.dataset.act];if(f){e.preventDefault();f(el.dataset,el,e)}
});
document.addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;const t=$('#txl');if(t)drawTx(t.dataset.acct)}});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='file'&&el.files[0]){
    const f=el.files[0];
    if(!/^image\/(png|jpe?g|webp)$/.test(f.type)||f.size>8e6){setErr('Choose a PNG, JPG or WebP photo under 8 MB.');el.value='';return}
    const r=new FileReader();r.onload=()=>{setImg(imgSide,r.result);setErr('')};r.readAsDataURL(f);el.value='';
  }else if(el.dataset&&el.dataset.act&&['fromChg','whenChg','stmtAcct'].includes(el.dataset.act))ACT[el.dataset.act]();
});
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!idleOpen)closeSheet();
  if(!$('#intro').hidden){
    if(e.key==='ArrowRight'&&ii<NSL-1)introGo(ii+1);
    if(e.key==='ArrowLeft'&&ii>0)introGo(ii-1);
  }
});
addEventListener('hashchange',render);
/* ---------- send money: ACH, wires, international, euro account ---------- */
const CT={
  AT:['Austria','EUR',1,20],BE:['Belgium','EUR',1,16],FR:['France','EUR',1,27],DE:['Germany','EUR',1,22],IE:['Ireland','EUR',1,22],
  IT:['Italy','EUR',1,27],NL:['Netherlands','EUR',1,18],ES:['Spain','EUR',1,24],PT:['Portugal','EUR',1,25],
  GB:['United Kingdom','GBP',0,22],CA:['Canada','CAD',0,0],GH:['Ghana','GHS',0,0],
  IN:['India','INR',0,0],MX:['Mexico','MXN',0,0],JP:['Japan','JPY',0,0],AU:['Australia','AUD',0,0]
};
const LIM={ach:25000,wire:50000,intl:25000};
const fc$=(c,n)=>c==='EUR'?fe(n):fm(n);
const fxBuy=()=>Math.round(FX.mid*(1+FX.margin)*1e4)/1e4;
const fxSell=()=>Math.round(FX.mid*(1-FX.margin)*1e4)/1e4;
const conv=(from,to,n)=>from===to?n:from==='USD'?r2(n/fxBuy()):r2(n*fxSell());
const uetr=()=>'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
function etNow(){
  const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date());
  const g=t=>p.find(x=>x.type===t).value;return{dow:g('weekday'),mins:(+g('hour')%24)*60+(+g('minute'))};
}
function sameDayOk(cut){const e=etNow();return !['Sat','Sun'].includes(e.dow)&&e.mins<cut}
const gv=id=>{const e=$('#'+id);return e?e.value.trim():''};
function ibanOk(v,cc){
  const s=v.replace(/\s+/g,'').toUpperCase();
  if(!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s))return `Invalid format: Enter a valid ${CT[cc][0]} IBAN (starts with ${cc} followed by 2 check digits).`;
  if(s.slice(0,2)!==cc)return `Invalid format: ${CT[cc][0]} IBANs must start with "${cc}".`;
  if(s.length!==CT[cc][3])return `Invalid format: ${CT[cc][0]} IBANs must be exactly ${CT[cc][3]} characters.`;
  const n=(s.slice(4)+s.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);let m=0;for(const ch of n)m=(m*10+(+ch))%97;
  return m===1||`Invalid format: That ${CT[cc][0]} IBAN failed checksum verification.`;
}
const nameOk=v=>/^[\p{L} .'\-,]{2,60}$/u.test(v)&&/[\p{L}]{2}/u.test(v);
const bankOk=v=>/^[\p{L}\d .,&'\/\-]{2,50}$/u.test(v)&&/[\p{L}]{2}/u.test(v);
const streetOk=v=>v.length>=5&&/\d/.test(v)&&/[\p{L}]{2}/u.test(v)&&/^[\p{L}\d .,#\-'\/]{5,60}$/u.test(v);
const cityOk=v=>/^[\p{L} .'\-]{2,40}$/u.test(v)&&/[\p{L}]{2}/u.test(v);
const zipUsOk=v=>/^\d{5}(-\d{4})?$/.test(v)&&!/^0{5}/.test(v);
const INTL_POST={
  GB:[/^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i,'SW1A 1AA'],
  CA:[/^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i,'K1A 0B1'],
  NL:[/^\d{4}\s?[A-Z]{2}$/i,'1012 JS'],
  PT:[/^\d{4}-\d{3}$/,'1100-148'],
  IE:[/^[A-Z0-9]{3}\s?[A-Z0-9]{4}$/i,'D02 X285'],
  JP:[/^\d{3}-?\d{4}$/,'100-0001'],
  DE:[/^\d{5}$/,'10115'],FR:[/^\d{5}$/,'75001'],ES:[/^\d{5}$/,'28001'],IT:[/^\d{5}$/,'00118'],MX:[/^\d{5}$/,'06500'],
  AT:[/^\d{4}$/,'1010'],BE:[/^\d{4}$/,'1000'],AU:[/^\d{4}$/,'2000'],
  IN:[/^\d{6}$/,'110001'],
  GH:[/^[A-Z0-9\- ]{3,12}$/i,'GA-183-8164']
};
function intlPostOk(v,cc){
  const rule=INTL_POST[cc];
  if(!rule)return /^[A-Z0-9\- ]{3,12}$/i.test(v)||'Invalid format: Enter a valid postal code.';
  return rule[0].test(v)||`Invalid format: Enter a valid ${CT[cc][0]} postal code (e.g. ${rule[1]}).`;
}
const INTL_ACCT={
  GH:[/^\d{10,16}$/,'10 to 16-digit bank account number','012345678901'],
  MX:[/^\d{18}$/,'18-digit CLABE number','032180000118359719'],
  JP:[/^\d{7}$/,'7-digit bank account number','1234567'],
  CA:[/^\d{7,12}$/,'7 to 12-digit account number','123456789'],
  AU:[/^\d{6,10}$/,'6 to 10-digit account number','12345678'],
  IN:[/^\d{9,18}$/,'9 to 18-digit account number','123456789012']
};
function intlAcctOk(v,cc){
  const clean=v.replace(/\s+/g,'');
  const rule=INTL_ACCT[cc];
  if(rule){
    if(!rule[0].test(clean)||/^0+$/.test(clean))return `Invalid format: ${CT[cc][0]} requires a ${rule[1]}.`;
    return true;
  }
  if(!/^\d{6,20}$/.test(clean)||/^0+$/.test(clean))return 'Invalid format: Enter a valid 6 to 20-digit account number.';
  return true;
}

/* form helpers */
const FI=(id,l,o={})=>`<label class="f" for="${id}">${l}</label><input id="${id}" class="in" autocomplete="off" ${o.m?`maxlength="${o.m}"`:''} ${o.i?`inputmode="${o.i}"`:''} ${o.p?`placeholder="${o.p}"`:''}>${o.h?`<p class="fh">${o.h}</p>`:''}`;
const FS=(id,l,o,sel)=>`<label class="f" for="${id}">${l}</label><select id="${id}" class="in">${o.map(([v,t])=>`<option value="${esc(v)}"${sel!==undefined&&String(v)===String(sel)?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
const SEC=t=>`<div class="sec" style="margin-top:22px"><h2>${t}</h2></div>`;
const fromOpts=ids=>own(ids).map(i=>[i,`${nm(S.a[i])} · ${fa(S.a[i],S.a[i].avail)}`]);
const savedSel=type=>{const l=S.payto.filter(r=>r.type===type);return l.length?FS('w-saved','Send to',[['','New recipient'],...l.map(r=>[r.id,r.name+(r.bank?' · '+r.bank:'')])]):''};
const warnBox=`<div class="banner">${ic('warn','sm')}<span>Wires can't be reversed once sent. Never send money to someone who contacted you and asked you to "move" or "protect" your funds. That is a scam.</span></div>`;

Screens.sendmoney=()=>({title:'Send money',parent:'move',tab:'move',html:`
  <div class="card">
    ${[['send','send','Harborline Send','To friends and family with an email or mobile number (USD). Usually within minutes. No fee.'],
       ['ach','swap','Bank transfer (ACH)','To an account at another U.S. bank (USD). 1 to 3 business days. No fee.'],
       ['wireus','bank','Domestic wire','To any U.S. bank (USD), same business day. $25 fee.'],
       ['wireintl','globe','International transfer','To banks in 16 countries. Send USD or EUR via SEPA or SWIFT.']]
      .map(([g,i,t,d])=>`<button class="item" data-go="${g}"><span class="av br">${ic(i,'sm')}</span><span class="t"><b>${t}</b><small class="wrap">${d}</small></span>${ic('chev','chev sm')}</button>`).join('')}</div>
  ${S.a.eur?`<div class="sec"><h2>Euro account</h2><div class="card"><button class="item" data-act="sendEur"><span class="av br">${ic('globe','sm')}</span><span class="t"><b>Send Euros (SEPA / SWIFT)</b><small class="wrap">Available ${fe(S.a.eur.avail)} · Free SEPA in Eurozone or EUR SWIFT wire worldwide.</small></span>${ic('chev','chev sm')}</button></div></div>`:`<div class="sec"><h2>Sending to Europe?</h2><div class="card"><button class="item" data-act="openEur"><span class="av br">${ic('globe','sm')}</span><span class="t"><b>Open a Euro account</b><small class="wrap">Hold euros and send free SEPA transfers within Europe.</small></span>${ic('chev','chev sm')}</button></div></div>`}`});

/* ----- ACH ----- */
Screens.ach=()=>({title:'Bank transfer',parent:'sendmoney',tab:'move',after:()=>{bindAmt();wChg()},html:`<div id="wf" data-kind="ach">
  ${FS('w-from','From',fromOpts(['chk','sav']))}
  ${savedSel('ach')}
  ${SEC('Recipient')}
  ${FI('w-name','Account holder name',{m:60})}
  ${FI('w-bank','Bank name',{m:40})}
  ${FI('w-rout','Routing number',{i:'numeric',m:9,h:'9-digit ABA routing number'})}
  ${FI('w-acct','Account number',{i:'numeric',m:17})}
  ${FS('w-atype','Account type',[['Checking','Checking'],['Savings','Savings']])}
  ${SEC('Amount')}
  <div class="amt"><span>$</span><input id="amt" inputmode="decimal" placeholder="0.00" autocomplete="off" aria-label="Amount"></div>
  ${FS('w-speed','Speed',[['std','Standard · 1 to 3 business days · $0'],['same','Same day · $5 · before 4:45 PM ET']])}
  ${FI('w-memo','Memo (optional)',{m:40})}
  <label class="cb"><input type="checkbox" id="w-save"><span>Save this recipient</span></label>
  <div class="card pc" id="wq" style="margin-top:16px"></div>
  <p class="err" id="err" role="alert"></p>
  <button class="btn" data-act="wireReview" data-a="ach">Review transfer</button></div>`});

/* ----- domestic wire ----- */
Screens.wireus=()=>({title:'Domestic wire',parent:'sendmoney',tab:'move',after:()=>{bindAmt();wChg()},html:`<div id="wf" data-kind="wireus">
  ${FS('w-from','From',fromOpts(['chk','sav']))}
  ${savedSel('wire')}
  ${SEC('Recipient')}
  ${FI('w-name','Recipient name',{m:60})}
  ${FI('w-street','Street address',{m:60})}
  <div style="display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:10px"><div>${FI('w-city','City',{m:40})}</div><div>${FS('w-state','State',[['','State'],...STATES.map(s=>[s,s])])}</div><div>${FI('w-post','ZIP',{i:'numeric',m:5})}</div></div>
  ${SEC('Recipient\'s bank')}
  ${FI('w-bank','Bank name',{m:40})}
  ${FI('w-rout','ABA routing number',{i:'numeric',m:9,h:'Wire routing numbers can differ from ACH routing numbers.'})}
  ${FI('w-acct','Account number',{i:'numeric',m:17})}
  ${SEC('Amount')}
  <div class="amt"><span>$</span><input id="amt" inputmode="decimal" placeholder="0.00" autocomplete="off" aria-label="Amount"></div>
  ${FI('w-memo','Message to recipient (optional)',{m:60})}
  <label class="cb"><input type="checkbox" id="w-save"><span>Save this recipient</span></label>
  <div class="card pc" id="wq" style="margin-top:16px"></div>
  ${warnBox}<p class="err" id="err" role="alert"></p>
  <button class="btn" data-act="wireReview" data-a="wireus">Review wire</button></div>`});

/* ----- international ----- */
Screens.wireintl=()=>{
  const pre=S.prefill||{};S.prefill=null;
  const fromDef=pre.from&&S.a[pre.from]?pre.from:undefined;
  return{title:'International transfer',parent:'sendmoney',tab:'move',after:()=>{bindAmt();wChg()},html:`<div id="wf" data-kind="wireintl">
  ${FS('w-from','From',fromOpts(['chk','sav','eur']),fromDef)}
  ${savedSel('intl')}
  ${SEC('Recipient')}
  ${FS('w-country','Country',[['','Select a country'],...Object.entries(CT).map(([k,v])=>[k,v[0]])])}
  ${FI('w-name','Full name',{m:60,h:'As it appears on their bank account.'})}
  ${FI('w-street','Street address',{m:60})}
  <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:10px"><div>${FI('w-city','City',{m:40})}</div><div>${FI('w-post','Postal code',{m:12})}</div></div>
  ${SEC('Recipient\'s bank')}
  ${FI('w-bank','Bank name',{m:50})}
  <div data-w="bic">${FI('w-bic','SWIFT / BIC code',{m:11,h:'8 or 11 character bank identifier code (SWIFT/BIC).'})}</div>
  ${FI('w-acct','Account number',{m:34,h:''})}
  ${SEC('Amount')}
  ${FS('w-cur','Recipient gets',[['USD','US dollars (USD)']])}
  <div class="amt"><span id="cur">$</span><input id="amt" inputmode="decimal" placeholder="0.00" autocomplete="off" aria-label="Amount"></div>
  ${FS('w-purpose','Purpose of payment',[['','Select'],['family','Family support'],['edu','Education or tuition'],['goods','Goods or services'],['rent','Rent or property'],['gift','Gift'],['invest','Investment'],['other','Other']])}
  <div data-w="fee">${FS('w-fee','Who pays bank fees?',[['SHA','Shared · I pay Harborline\'s fee'],['OUR','I pay all fees · +$15']])}</div>
  <label class="cb"><input type="checkbox" id="w-save"><span>Save this recipient</span></label>
  <div class="card pc" id="wq" style="margin-top:16px"></div>
  ${warnBox}<p class="err" id="err" role="alert"></p>
  <button class="btn" data-act="wireReview" data-a="wireintl">Review transfer</button></div>`};
};

/* ----- quotes ----- */
function intlQuote(){
  const F=S.a[gv('w-from')]||S.a.chk||S.a.sav,fc=cu(F),info=CT[gv('w-country')],cur=gv('w-cur')||(fc==='EUR'?'EUR':'USD'),a=amt();
  const eu=!!(info&&info[2]),sepa=fc==='EUR'&&cur==='EUR'&&eu,q={F,fc,cur,sepa,a,eu};
  q.our=!sepa&&gv('w-fee')==='OUR';
  q.fee=sepa?0:fc==='USD'?45+(q.our?15:0):40+(q.our?13:0);
  q.conv=fc==='USD'&&cur==='EUR';
  q.debit=isNaN(a)?NaN:(q.conv?r2(a*fxBuy()):a);
  q.total=isNaN(a)?NaN:r2(q.debit+q.fee);
  q.usd=isNaN(a)?NaN:(fc==='USD'?q.total:r2(q.total*FX.mid));
  return q;
}
function usQuote(kind){
  const F=S.a[gv('w-from')]||S.a.chk||S.a.sav,a=amt(),same=gv('w-speed')==='same';
  const fee=kind==='wireus'?25:(same?5:0);
  let arr;
  if(kind==='wireus')arr=sameDayOk(17*60)?'Today':dLong(addBiz(T,1))+' · after the 5:00 PM ET cutoff';
  else if(same)arr=sameDayOk(16*60+45)?'Today':dLong(addBiz(T,1))+' · after the 4:45 PM ET cutoff';
  else arr=dShort(addBiz(T,1))+' to '+dShort(addBiz(T,3));
  return{F,a,fee,same,arr,total:isNaN(a)?NaN:r2(a+fee),usd:isNaN(a)?NaN:r2(a+fee)};
}
const qrow=(k,v,t)=>`<div class="qrow${t?' t':''}"><span>${k}</span><span class="num">${v}</span></div>`;
function drawQuote(){
  const w=$('#wf'),el=$('#wq');if(!w||!el)return;const kind=w.dataset.kind;
  if(kind==='wireintl'){
    const q=intlQuote();
    if(isNaN(q.a)||q.a<=0){el.innerHTML=`<p class="hint" style="text-align:left">Enter an amount to see fees and the exchange rate.</p>`;return}
    el.innerHTML=qrow('Recipient gets',fc$(q.cur,q.a))
      +(q.conv?qrow('Exchange rate',`1 EUR = ${fxBuy().toFixed(4)} USD`):'')
      +(q.conv?qrow('Converted amount',fm(q.debit)):'')
      +qrow('Transfer fee',q.sepa?'Free':fc$(q.fc,q.fee))
      +qrow('Total from your account',fc$(q.fc,q.total),1)
      +`<p class="fh" style="margin-top:8px">${q.sepa?`SEPA transfer · Free. Arrives ${dLong(addBiz(T,1))}.`:`${q.cur==='EUR'?'SWIFT international wire in EUR. ':''}Typically arrives ${dShort(addBiz(T,1))} to ${dShort(addBiz(T,3))}. Other banks on the way may deduct their own fees.`}${q.conv?' Indicative rate including a 0.5% Harborline margin.':''}</p>`;
  }else{
    const q=usQuote(kind);
    if(isNaN(q.a)||q.a<=0){el.innerHTML=`<p class="hint" style="text-align:left">Enter an amount to see the fee and delivery date.</p>`;return}
    el.innerHTML=qrow('Amount',fm(q.a))+qrow('Fee',q.fee?fm(q.fee):'Free')+qrow('Total from your account',fm(q.total),1)+`<p class="fh" style="margin-top:8px">Arrives: ${q.arr}</p>`;
  }
}
function wChg(){
  const w=$('#wf');if(!w)return;
  if(w.dataset.kind==='wireintl'){
    const info=CT[gv('w-country')],F=S.a[gv('w-from')],fc=cu(F),eu=!!(info&&info[2]);
    const cs=$('#w-cur'),keep=cs.value;
    const list=fc==='EUR'?[['EUR','Euros (EUR)']]:eu?[['USD','US dollars (USD)'],['EUR','Euros (EUR)']]:[['USD','US dollars (USD)']];
    if(cs.options.length!==list.length||[...cs.options].some((o,i)=>o.value!==list[i][0])){cs.innerHTML=list.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');if(list.some(x=>x[0]===keep))cs.value=keep}
    const cur=cs.value,sepa=fc==='EUR'&&cur==='EUR'&&eu,cc=gv('w-country');
    $('#cur').textContent=cur==='EUR'?'€':'$';
    $('[data-w=bic]').hidden=sepa;$('[data-w=fee]').hidden=sepa;
    const feSel=$('#w-fee');if(feSel&&feSel.options[1])feSel.options[1].text=fc==='EUR'?'I pay all fees · +€13':'I pay all fees · +$15';
    const iban=info&&info[3],ar=INTL_ACCT[cc],pr=INTL_POST[cc];
    const lab=$('label[for=w-acct]');lab.textContent=iban?'IBAN':(cc==='MX'?'CLABE number':'Account number');
    $('#w-acct').placeholder=iban?(cc==='DE'?'DE89 3704 0044 0532 0130 00':cc+'00 0000 0000 0000'):(ar?ar[2]:'');
    const h=$('#w-acct').nextElementSibling;if(h&&h.classList.contains('fh'))h.textContent=iban?`Enter the recipient's ${CT[cc][3]}-character IBAN.`:(ar?`Enter the recipient's ${ar[1]}.`:(cc?'Account number as shown by the recipient\'s bank.':''));
    const pe=$('#w-post');if(pe)pe.placeholder=pr?pr[1]:'';
  }
  drawQuote();
}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#wf')){e.target.removeAttribute('aria-invalid');wChg()}});
document.addEventListener('change',e=>{
  const t=e.target;if(!t.closest||!t.closest('#wf'))return;
  t.removeAttribute('aria-invalid');
  if(t.id==='w-saved'){
    const r=S.payto.find(x=>x.id===t.value);
    if(r){Object.entries(r.f).forEach(([k,v])=>{const el=$('#'+k);if(el)el.value=v});wChg()}
  }
  wChg();
});

/* ----- validate + review ----- */
function failField(id,msg){
  const el=$('#'+id);
  if(el){el.setAttribute('aria-invalid','true');el.focus()}
  return setErr(msg);
}
function reviewSend(kind){
  $$('#wf [aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
  const F0=S.a[gv('w-from')];if(!F0)return failField('w-from','Choose an account to send from.');
  const name=gv('w-name'),a=amt();
  if(!name||!nameOk(name))return failField('w-name','Invalid format: Enter a valid recipient full name (letters only).');
  if(kind==='ach'||kind==='wireus'){
    if(kind==='wireus'){
      if(!streetOk(gv('w-street')))return failField('w-street','Invalid format: Enter a valid street address (e.g. 123 Main St).');
      if(!cityOk(gv('w-city')))return failField('w-city','Invalid format: Enter a valid city name (letters only).');
      if(!gv('w-state'))return failField('w-state','Choose the recipient\'s state.');
      if(!zipUsOk(gv('w-post')))return failField('w-post','Invalid format: Enter a valid 5-digit U.S. ZIP code.');
    }
    if(!bankOk(gv('w-bank')))return failField('w-bank','Invalid format: Enter a valid bank name.');
    const r=abaOk(gv('w-rout'));if(r!==true)return failField('w-rout',r);
    const ac=gv('w-acct');
    if(!/^\d{4,17}$/.test(ac)||/^0+$/.test(ac))return failField('w-acct','Invalid format: Account number must be 4 to 17 digits.');
  }else{
    const ct=gv('w-country'),info=CT[ct];
    if(!info)return failField('w-country','Choose the recipient\'s country.');
    if(!streetOk(gv('w-street')))return failField('w-street','Invalid format: Enter a valid street address (e.g. 123 High St).');
    if(!cityOk(gv('w-city')))return failField('w-city','Invalid format: Enter a valid city name (letters only).');
    const pr=intlPostOk(gv('w-post'),ct);if(pr!==true)return failField('w-post',pr);
    if(!bankOk(gv('w-bank')))return failField('w-bank','Invalid format: Enter a valid bank name.');
    const q=intlQuote();
    if(!q.sepa){
      const b=gv('w-bic').replace(/\s+/g,'').toUpperCase();
      if(!/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(b))return failField('w-bic','Invalid format: SWIFT/BIC must be 8 or 11 characters (e.g. DEUTDEFF).');
      if(b.slice(4,6)!==ct)return failField('w-bic',`Invalid format: SWIFT/BIC country code must match ${info[0]} (${ct}).`);
    }
    if(info[3]){const ir=ibanOk(gv('w-acct'),ct);if(ir!==true)return failField('w-acct',ir)}
    else{const ar=intlAcctOk(gv('w-acct'),ct);if(ar!==true)return failField('w-acct',ar)}
    if(!gv('w-purpose'))return failField('w-purpose','Choose the purpose of payment.');
    if(q.err)return setErr(q.err);
  }
  if(isNaN(a)||a<=0)return failField('amt','Invalid format: Enter a valid amount (e.g. 250.00).');
  const Q=kind==='wireintl'?intlQuote():usQuote(kind),fcur=kind==='wireintl'?Q.fc:'USD';
  if(Q.total>F0.avail)return failField('amt',`You need ${fc$(fcur,Q.total)} including fees, but only have ${fc$(fcur,F0.avail)} available in ${F0.name}.`);
  setErr('');
  const f=gv('w-from'),acctRaw=gv('w-acct').replace(/\s+/g,'').toUpperCase();
  const last4=acctRaw.slice(-4);
  let rows,title;
  if(kind==='wireintl'){
    title='Review international transfer';
    rows=[['To',esc(name)],['Country',esc(CT[gv('w-country')][0])],['Bank',esc(gv('w-bank'))+(Q.sepa?'':' · '+esc(gv('w-bic').replace(/\s+/g,'').toUpperCase()))],[CT[gv('w-country')][3]?'IBAN':'Account','••••'+esc(last4)],
      ['Recipient gets',`<span class="num">${fc$(Q.cur,Q.a)}</span>`],...(Q.conv?[['Exchange rate',`<span class="num">1 EUR = ${fxBuy().toFixed(4)} USD</span>`]]:[]),
      ['Fee',`<span class="num">${Q.sepa?'Free':fc$(Q.fc,Q.fee)}</span>`],['Total from you',`<b class="num">${fc$(Q.fc,Q.total)}</b>`],['From',esc(nm(Q.F))],['Arrives',Q.sepa?dLong(addBiz(T,1)):dShort(addBiz(T,1))+' to '+dShort(addBiz(T,3))]];
  }else if(kind==='wireus'){
    title='Review wire';
    rows=[['To',esc(name)],['Bank',esc(gv('w-bank'))],['Account','••••'+esc(last4)],['Amount',`<span class="num">${fm(Q.a)}</span>`],['Fee',`<span class="num">${fm(Q.fee)}</span>`],['Total from you',`<b class="num">${fm(Q.total)}</b>`],['From',esc(nm(Q.F))],['Arrives',esc(Q.arr)]];
  }else{
    title='Review bank transfer';
    rows=[['To',esc(name)],['Bank',esc(gv('w-bank'))],['Account',esc(gv('w-atype'))+' ••••'+esc(last4)],['Amount',`<span class="num">${fm(Q.a)}</span>`],['Fee',`<span class="num">${Q.fee?fm(Q.fee):'Free'}</span>`],['From',esc(nm(Q.F))],['Arrives',esc(Q.arr)]];
  }
  const sendAmt=kind==='wireintl'?fc$(Q.cur,Q.a):fm(Q.a);
  const totalAmt=fc$(fcur,Q.total);
  const cfmMsg=`Are you sure you want to send <b>${sendAmt}</b>${Q.fee>0?' (total <b>'+totalAmt+'</b> including fees)':''} to <b>${esc(name)}</b>?`;
  review(title,rows,'Yes, send money',()=>finishSend(kind,Q,f,name,last4),'Wires and international transfers can\'t be cancelled once sent.',cfmMsg);
}
async function finishSend(kind,Q,f,name,last4){
  const ref=kind==='wireintl'?uetr():code(kind==='ach'?'AC':'WR');
  const principal=kind==='wireintl'?Q.debit:Q.a,fee=Q.fee;
  const ccy=kind==='wireintl'?Q.fc:'USD';
  const meta={bank:gv('w-bank'),last4,purpose:gv('w-purpose')||undefined,country:gv('w-country')||undefined,memo:gv('w-memo')||undefined};
  const {error}=await sb.rpc('execute_outbound_transfer',{
    p_from_code:f,p_kind:kind,p_recipient_name:name,p_principal:principal,p_fee:fee,p_usd_equiv:Q.usd,p_is_sepa:!!Q.sepa,p_ref:ref,p_meta:meta
  });
  if(error)throw new Error(error.message);
  if($('#w-save')&&$('#w-save').checked){
    const fld={};$$('#wf input[id^=w-],#wf select[id^=w-]').forEach(e=>{if(['w-from','w-saved','w-cur','w-purpose','w-fee','w-speed','w-save'].includes(e.id)||e.type==='checkbox')return;fld[e.id]=e.value});
    const type=kind==='wireintl'?'intl':kind==='wireus'?'wire':'ach',key=name.toLowerCase()+last4;
    await sb.from('wire_recipients').upsert({user_id:S.uid,transfer_type:type,dedupe_key:key,name,bank_name:gv('w-bank'),fields:fld},{onConflict:'user_id,transfer_type,dedupe_key'});
  }
  await loadUserData();
  const amtTxt=kind==='wireintl'?fc$(Q.cur,Q.a):fm(Q.a);
  const rows=[['To',esc(name)],[kind==='wireintl'?'Recipient gets':'Amount',`<span class="num">${amtTxt}</span>`],['Total from you',`<span class="num">${fc$(ccy,Q.total)}</span>`],['Est. arrival',kind==='wireintl'?(Q.sepa?dLong(addBiz(T,1)):dShort(addBiz(T,1))+' to '+dShort(addBiz(T,3))):esc(Q.arr)]];
  pendingSheet('Transaction pending','Awaiting confirmation. Your transfer to '+esc(name)+' is being verified and processed.',kind==='wireintl'?[...rows,['Tracking number',`<span class="num" style="font-size:12px;word-break:break-all;text-align:right">${ref}</span>`]]:rows,kind==='wireintl'?'':ref);
}

/* ----- euro account ----- */
Object.assign(ACT,{
  wireReview:d=>reviewSend(d.a),
  sendEur:()=>{S.prefill={from:'eur'};if(location.hash==='#wireintl')render();else location.hash='#wireintl'},
  openEur:()=>openSheet(`${sh('Open a Euro account')}<p class="hint" style="text-align:left">Hold euros, receive SEPA payments and send euros across Europe.</p>
    <dl class="kv"><div><dt>Monthly fee</dt><dd>$0</dd></div><div><dt>Receive SEPA payments</dt><dd>Free</dd></div><div><dt>Send SEPA payments</dt><dd>Free</dd></div><div><dt>Convert USD and EUR</dt><dd>Harborline rate · 0.5% margin</dd></div></dl>
    <p class="note">Includes an IBAN. Fund it by converting from a US dollar account.</p>
    <div class="btns"><button class="btn ghost" data-act="close">Not now</button><button class="btn" data-act="openEurOk">Open account</button></div>`),
  openEurOk:async(d,el)=>{
    if(el){el.disabled=true;el.textContent='Opening…'}
    const n=String(100000+Math.floor(Math.random()*899999));
    const eu=eurAcct(n,0);
    const {error}=await sb.from('accounts').insert({
      user_id:S.uid,code:'eur',kind:eu.kind,name:eu.name,currency:'EUR',
      account_number:eu.acct,last4:eu.last4,iban:eu.iban,bic:eu.bic,balance:0,available_balance:0
    });
    if(error){if(el){el.disabled=false;el.textContent='Open account'}toast(error.message);return}
    await insertAlert('Euro account opened','Your IBAN is '+fmtIban(eu.iban)+'. Convert dollars to start using it.');
    await loadUserData();closeSheet();render();toast('Euro account opened');
  }
});

/* ---------- enrollment: open an account ---------- */
const STATES='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const SN=['products','about','contact','work','fund','agree','review','result','creds','done'];
let E=null;
const dig=s=>String(s||'').replace(/\D/g,'');
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
const val=id=>{
  if(E&&E.rendering){const x=E.d[id];return x===undefined?'':x}
  const el=$('#f-'+id);
  if(!el)return E&&E.d[id]!==undefined?E.d[id]:'';
  return el.type==='checkbox'?el.checked:el.value.trim();
};
const depAmt=()=>{const n=parseFloat(String(val('dep')||'').replace(/,/g,''));return isNaN(n)?0:n};
const yearsAgo=n=>{const d=new Date(T);d.setFullYear(d.getFullYear()-n);return iso(d)};
const OPT=a=>a.map(x=>Array.isArray(x)?x:[x,x]);
const nameV=v=>/^[A-Za-z][A-Za-z .'-]{0,29}$/.test(v)||'Use letters only, as it appears on your ID.';
function abaOk(v){
  const d=dig(v);
  if(d.length!==9||/^0+$/.test(d))return 'Invalid format: Routing number must be 9 digits.';
  const p=+d.slice(0,2);
  const validPrefix=(p>=0&&p<=12)||(p>=21&&p<=32)||(p>=61&&p<=72)||p===80;
  const n=d.split('').map(Number);
  const checkOk=(3*(n[0]+n[3]+n[6])+7*(n[1]+n[4]+n[7])+(n[2]+n[5]+n[8]))%10===0;
  return (validPrefix&&checkOk)||'Invalid format: Enter a valid 9-digit ABA routing number.';
}
const pwRules=v=>{const u=String(val('user')||'').toLowerCase();return[
  ['At least 8 characters',v.length>=8],['Upper and lowercase letters',/[A-Z]/.test(v)&&/[a-z]/.test(v)],
  ['A number',/\d/.test(v)],['A symbol, like ! or #',/[^A-Za-z0-9]/.test(v)],['Doesn\'t contain your username',!u||!v.toLowerCase().includes(u)]]};
const fundOn=()=>depAmt()>0;
const emp2=()=>['emp','self'].includes(val('emp'));
const zipV=v=>/^\d{5}(-\d{4})?$/.test(v)||'Enter a 5-digit ZIP code.';
const cityV=v=>/^[A-Za-z .'-]{2,}$/.test(v)||'Enter your city.';
const streetV=v=>/\d/.test(v)||'Include your street number and name.';
const doc=(k,t)=>`<button type="button" class="lnk" data-act="doc" data-a="${k}">${t}</button>`;
const F={
  elig:{id:'elig',t:'check',l:'I am at least 18, a U.S. resident, and I have a U.S. home address.'},
  first:{id:'first',l:'Legal first name',auto:'given-name',ml:30,v:nameV},
  last:{id:'last',l:'Legal last name',auto:'family-name',ml:30,v:nameV},
  middle:{id:'middle',l:'Middle name (optional)',opt:1,auto:'additional-name',ml:30,v:v=>!v||nameV(v)},
  suffix:{id:'suffix',l:'Suffix (optional)',t:'select',opt:1,o:OPT([['','None'],'Jr.','Sr.','II','III','IV'])},
  dob:{id:'dob',l:'Date of birth',t:'date',auto:'bday',mn:'1900-01-01',get mx(){return yearsAgo(18)},v:v=>(v>='1900-01-01'&&v<=yearsAgo(18))||'You must be at least 18 to open an account on your own.'},
  cit:{id:'cit',l:'Citizenship status',t:'select',o:OPT([['','Select'],['us','U.S. citizen'],['pr','Permanent resident (green card)'],['other','Other non-U.S. citizen']]),hint:'Non-citizens may be asked for extra documents.'},
  email:{id:'email',l:'Email address',t:'email',auto:'email',mode:'email',v:v=>/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v)||'Enter a valid email address, like name@example.com.'},
  phone:{id:'phone',l:'Mobile phone',t:'tel',fmt:'tel',mode:'tel',auto:'tel-national',ml:14,v:v=>{const d=dig(v);return(d.length===10&&!/^[01]/.test(d))||'Enter a 10-digit U.S. mobile number.'},hint:'Used for account notices and support.'},
  street:{id:'street',l:'Home street address',auto:'address-line1',ml:60,v:streetV},
  apt:{id:'apt',l:'Apt, suite or unit (optional)',opt:1,auto:'address-line2',ml:20},
  city:{id:'city',l:'City',auto:'address-level2',ml:40,v:cityV},
  state:{id:'state',l:'State',t:'select',auto:'address-level1',o:OPT([['','State'],...STATES])},
  zip:{id:'zip',l:'ZIP code',fmt:'zip',mode:'numeric',auto:'postal-code',ml:10,v:zipV},
  mailSame:{id:'mailSame',t:'check',opt:1,l:'My mailing address is the same as my home address'},
  mStreet:{id:'mStreet',l:'Mailing street address',ml:60,if:()=>!val('mailSame'),v:streetV},
  mCity:{id:'mCity',l:'City',ml:40,if:()=>!val('mailSame'),v:cityV},
  mState:{id:'mState',l:'State',t:'select',if:()=>!val('mailSame'),o:OPT([['','State'],...STATES])},
  mZip:{id:'mZip',l:'ZIP code',fmt:'zip',mode:'numeric',ml:10,if:()=>!val('mailSame'),v:zipV},
  emp:{id:'emp',l:'Employment status',t:'select',o:OPT([['','Select'],['emp','Employed'],['self','Self-employed'],['stu','Student'],['ret','Retired'],['none','Not employed']])},
  employer:{id:'employer',l:'Employer',ml:60,if:emp2},
  occ:{id:'occ',l:'Occupation',ml:60,if:emp2},
  income:{id:'income',l:'Annual income',t:'select',o:OPT([['','Select'],'Under $25,000','$25,000 to $49,999','$50,000 to $74,999','$75,000 to $99,999','$100,000 to $149,999','$150,000 or more'])},
  idType:{id:'idType',l:'Government ID',t:'select',o:OPT([['','Select'],['dl','Driver\'s license'],['sid','State ID card'],['pp','U.S. passport']])},
  idNum:{id:'idNum',l:'ID number',ml:20,auto:'off',v:v=>/^[A-Za-z0-9-]{5,20}$/.test(v)||'Enter the number exactly as printed on your ID.'},
  idState:{id:'idState',l:'Issuing state',t:'select',if:()=>!!val('idType')&&val('idType')!=='pp',o:OPT([['','State'],...STATES])},
  idExp:{id:'idExp',l:'ID expiration date',t:'date',get mn(){return iso(addDays(T,1))},v:v=>v>iso(T)||'That ID has expired. Use a current ID.'},
  dep:{id:'dep',l:'Opening deposit (optional)',opt:1,fmt:'money',mode:'decimal',ml:8,ph:'0.00',v:v=>{if(!v)return true;const n=parseFloat(v.replace(/,/g,''));return(!isNaN(n)&&n>=0&&n<=5000)||'Enter an amount from $0 to $5,000.'},hint:'You can also add money later by transfer or mobile deposit.'},
  depTo:{id:'depTo',l:'Deposit into',t:'select',if:()=>fundOn()&&E.prod.chk&&E.prod.sav,o:OPT([['chk','Everyday Checking'],['sav','High-Yield Savings']])},
  xBank:{id:'xBank',l:'Funding bank name',ml:40,if:fundOn},
  xRout:{id:'xRout',l:'Routing number',fmt:'dig9',mode:'numeric',ml:9,if:fundOn,v:abaOk,hint:'9-digit ABA routing number'},
  xAcct:{id:'xAcct',l:'Account number',fmt:'digs',mode:'numeric',ml:17,if:fundOn,v:v=>/^\d{4,17}$/.test(v)||'Account numbers have 4 to 17 digits.'},
  xType:{id:'xType',l:'Account type',t:'select',if:fundOn,o:OPT([['','Select'],'Checking','Savings'])},
  a1:{id:'a1',t:'check',lh:`I have read and agree to the ${doc('agreement','Deposit Account Agreement')} and ${doc('fees','Fee Schedule')}.`},
  a2:{id:'a2',t:'check',lh:`I consent to get disclosures and statements electronically (${doc('esign','E-SIGN consent')}).`},
  a3:{id:'a3',t:'check',lh:`I have received the ${doc('privacy','Privacy Notice')}.`},
  mk:{id:'mk',t:'check',opt:1,l:'Send me offers and product news (optional)'},
  sig:{id:'sig',l:'Type your full legal name to sign',ml:60,auto:'off',v:v=>norm(v)===norm(E.d.first+' '+E.d.last)||'Type your name exactly as entered earlier: '+E.d.first+' '+E.d.last+'.'},
  user:{id:'user',l:'Choose a username',auto:'username',ml:20,v:v=>{
    if(!/^[A-Za-z0-9._]{6,20}$/.test(v))return 'Use 6 to 20 letters, numbers, periods or underscores.';
    return true},hint:'Letters, numbers, periods and underscores.'},
  pw:{id:'pw',l:'Create a password',t:'password',auto:'new-password',ml:64,v:v=>pwRules(v).every(r=>r[1])||'Your password needs to meet all the rules below.'},
  pw2:{id:'pw2',l:'Confirm password',t:'password',auto:'new-password',ml:64,v:v=>v===val('pw')||'The passwords don\'t match.'}
};
const LAY={
  products:[['elig']],
  about:[['first','last'],['middle','suffix'],['dob'],['cit']],
  contact:[['email'],['phone'],['street'],['apt'],['city','state','zip'],['mailSame'],['mStreet'],['mCity','mState','mZip']],
  work:[['emp'],['employer'],['occ'],['income'],['idType'],['idNum'],['idState'],['idExp']],
  fund:[['dep'],['depTo'],['xBank'],['xRout'],['xAcct'],['xType']],
  agree:[['a1'],['a2'],['a3'],['mk'],['sig']],
  creds:[['user'],['pw'],['pw2']]
};
const STEP_F={};Object.keys(LAY).forEach(k=>STEP_F[k]=LAY[k].flat());

function fieldHtml(f){
  const id='f-'+f.id,v=E.d[f.id],hide=f.if&&!f.if()?' hidden':'';
  const err=`<p class="ferr" id="e-${f.id}" role="alert"></p>`;
  if(f.t==='check')return `<div data-f="${f.id}"${hide}><label class="cb"><input type="checkbox" id="${id}" ${v?'checked':''}><span>${f.lh||esc(f.l)}</span></label>${err}</div>`;
  const common=`id="${id}" aria-describedby="e-${f.id}"${f.auto?` autocomplete="${f.auto}"`:''}${f.fmt?` data-fmt="${f.fmt}"`:''}`;
  let ctl;
  if(f.t==='select')ctl=`<select class="in" ${common}>${f.o.map(([a,b])=>`<option value="${esc(a)}" ${a===(v===undefined?'':v)?'selected':''}>${esc(b)}</option>`).join('')}</select>`;
  else if(f.t==='password')ctl=`<div class="pw"><input class="in" type="password" ${common} ${f.ml?`maxlength="${f.ml}"`:''} ${f.mode?`inputmode="${f.mode}"`:''} value="${esc(v||'')}" autocapitalize="none" spellcheck="false"><button type="button" class="eye" data-act="eye" data-a="${id}" aria-label="Show or hide">${ic('eye','sm')}</button></div>`;
  else ctl=`<input class="in" type="${f.t==='date'?'date':f.t==='email'?'email':f.t==='tel'?'tel':'text'}" ${common} ${f.ml?`maxlength="${f.ml}"`:''} ${f.mode?`inputmode="${f.mode}"`:''} ${f.mn?`min="${f.mn}"`:''} ${f.mx?`max="${f.mx}"`:''} ${f.ph?`placeholder="${f.ph}"`:''} value="${esc(v||'')}" ${f.t==='email'?'autocapitalize="none" spellcheck="false"':''}>`;
  return `<div data-f="${f.id}"${hide}><label class="f" for="${id}">${esc(f.l)}</label>${ctl}${f.hint?`<p class="fh">${f.hint}</p>`:''}${err}</div>`;
}
const rowsHtml=k=>LAY[k].map(r=>r.length>1?`<div class="fr${r.length===3?' r3':''}">${r.map(i=>fieldHtml(F[i])).join('')}</div>`:fieldHtml(F[r[0]])).join('');

function checkFields(ids){
  let first=null;
  ids.forEach(id=>{
    const f=F[id],w=$(`[data-f="${id}"]`);if(!w||w.hidden)return;
    const el=$('#f-'+id),v=val(id);let m=true;
    if(f.t==='check'){if(!f.opt&&!v)m='Check this box to continue.'}
    else if(!v){if(!f.opt)m=f.t==='select'?'Choose an option.':'This field is required.'}
    else if(f.v)m=f.v(v);
    const e=$('#e-'+id);
    if(m!==true){e.textContent=m;if(el)el.setAttribute('aria-invalid','true');if(!first)first=el}
    else{e.textContent='';if(el)el.removeAttribute('aria-invalid')}
  });
  if(first){first.scrollIntoView({block:'center',behavior:calm()?'auto':'smooth'});first.focus({preventScroll:true})}
  return !!first;
}
function saveStep(){
  (STEP_F[SN[E.step]]||[]).forEach(id=>{const el=$('#f-'+id);if(el)E.d[id]=el.type==='checkbox'?el.checked:el.value.trim()});
}
function refreshCond(){
  (STEP_F[SN[E.step]]||[]).forEach(id=>{const f=F[id];if(!f.if)return;const w=$(`[data-f="${id}"]`);if(w)w.hidden=!f.if()});
}
function rules(){
  const l=$('#rules');if(!l)return;const r=pwRules(val('pw')||'');
  $$('li',l).forEach((li,i)=>li.classList.toggle('ok',r[i][1]));
}

/* step renderers: each returns what to show */
const EMP={emp:'Employed',self:'Self-employed',stu:'Student',ret:'Retired',none:'Not employed'};
const IDT={dl:'Driver\'s license',sid:'State ID card',pp:'U.S. passport'};
const CIT={us:'U.S. citizen',pr:'Permanent resident',other:'Other non-U.S. citizen'};
const rvSec=(t,i,rows)=>`<div class="sec"><div class="sech"><span>${t}</span><button data-act="enEdit" data-a="${i}">Edit</button></div><div class="card pc"><dl class="kv" style="margin:0">${rows.filter(Boolean).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div></div>`;
const EN={};
EN.products=()=>({title:'Open an account',h:'What would you like to open?',lead:'Pick one or both. You can add more later.',btn:'Continue',
  html:`${[['chk','Everyday Checking','No monthly fee. Debit card, mobile deposit, bill pay and Harborline Send.'],['sav','High-Yield Savings','3.85% APY. No minimum balance and no monthly fee.']].map(([k,t,s])=>`<button class="prod" data-act="enProd" data-a="${k}" aria-pressed="${!!E.prod[k]}"><span class="pk">${ic('check','sm')}</span><span class="t"><b>${t}</b><small class="wrap">${s}</small></span></button>`).join('')}
  <p class="ferr" id="e-prod" role="alert"></p>${fieldHtml(F.elig)}`});
EN.about=()=>({title:'Open an account',h:'Tell us about you',lead:'Enter your name exactly as it appears on your government ID.',html:rowsHtml('about')});
EN.contact=()=>({title:'Open an account',h:'How can we reach you?',lead:'We use this for account notices and support.',html:rowsHtml('contact')});
EN.work=()=>({title:'Open an account',h:'Employment and ID',lead:'Banks must verify your identity. Have your ID handy.',html:rowsHtml('work')});
EN.fund=()=>({title:'Open an account',h:'Fund your account',lead:'Optional. Move money in from an account at another bank.',html:rowsHtml('fund')});
EN.agree=()=>({title:'Open an account',h:'Review and agree',lead:'Please read each item before you check the box.',
  html:`<div class="card pc" style="margin-top:12px;font-size:13.5px"><b style="display:block;margin-bottom:4px">Important information about opening an account</b>Federal law requires every financial institution to collect and verify information that identifies each person who opens an account. We ask for your name, address, date of birth and an ID number, and we may ask to see your ID.</div>${rowsHtml('agree')}`});
EN.review=()=>{
  const d=E.d,addr=`${esc(d.street)}${d.apt?', '+esc(d.apt):''}, ${esc(d.city)}, ${esc(d.state)} ${esc(d.zip)}`,dep=parseFloat(String(d.dep||'').replace(/,/g,''))||0;
  const dob=d.dob?fromIso(d.dob).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'';
  return{title:'Open an account',h:'Check your application',lead:'Make sure everything is right before you submit.',btn:'Submit application',html:
    rvSec('Accounts',0,[['Opening',[E.prod.chk&&'Everyday Checking',E.prod.sav&&'High-Yield Savings'].filter(Boolean).join('<br>')]])+
    rvSec('About you',1,[['Name',esc([d.first,d.middle,d.last,d.suffix].filter(Boolean).join(' '))],['Date of birth',dob],['Citizenship',CIT[d.cit]]])+
    rvSec('Contact',2,[['Email',esc(d.email)],['Mobile',esc(d.phone)],['Home address',addr],['Mailing address',d.mailSame?'Same as home':`${esc(d.mStreet)}, ${esc(d.mCity)}, ${esc(d.mState)} ${esc(d.mZip)}`]])+
    rvSec('Employment and ID',3,[['Employment',EMP[d.emp]],emp2()?['Employer',esc(d.employer)+', '+esc(d.occ)]:null,['Income',esc(d.income)],['ID',IDT[d.idType]+' ending '+esc(String(d.idNum).slice(-4))]])+
    rvSec('Funding',4,[dep>0?['Opening deposit',fm(dep)]:['Opening deposit','None'],dep>0?['From',esc(d.xBank)+' ••'+esc(String(d.xAcct).slice(-4))]:null])+
    `<p class="note">Signed electronically by ${esc(d.sig)}.</p>`};
};
const CK=['Checking your details','Verifying your identity','Opening your accounts'];
EN.result=()=>{
  const d=E.d;
  if(!E.approved)return{title:'Application',h:'Reviewing your application',lead:'This takes a few seconds.',nofoot:1,
    html:`<div class="card" style="margin-top:16px"><ul class="ck">${CK.map((t,i)=>`<li class="${E.ck[i]===2?'ok':''}">${E.ck[i]===2?ic('check','sm'):E.ck[i]===1?'<span class="spin"></span>':'<span class="pend"></span>'}<span>${t}</span></li>`).join('')}</ul></div>`,
    after:()=>{if(!E.started)runCheck()}};
  return{title:'Application',h:`You're approved, ${esc(d.first)}!`,lead:'Your new accounts are open.',btn:'Continue',
    html:`<div class="card" style="margin-top:14px">${[['chk','Everyday Checking'],['sav','High-Yield Savings']].filter(([k])=>E.prod[k]).map(([k,n])=>`<div class="item"><span class="av br">${ic(k==='chk'?'bill':'wave','sm')}</span><span class="t"><b>${n}</b><small>Account ••${E.acct[k].last4} · Routing 123456780</small></span></div>`).join('')}</div>
      ${E.prod.chk?`<div class="banner">${ic('card','sm')}<span>Your debit card ending ${E.acct.card.last4} arrives in 5 to 7 business days. You can lock it any time in the app.</span></div>`:''}
      <p class="note">Next, create your online banking login.</p>`};
};
EN.creds=()=>({title:'Online banking',h:'Create your online login',lead:'You\'ll use this to sign in to the app.',btn:'Create account',
  html:`${fieldHtml(F.user)}${fieldHtml(F.pw)}<ul class="rules" id="rules">${pwRules('').map(r=>`<li>${r[0]}</li>`).join('')}</ul>${fieldHtml(F.pw2)}<p class="ferr" id="e-creds" role="alert"></p>`,after:rules});
EN.done=()=>({title:'Welcome',h:'You\'re all set',lead:E.needsEmailConfirm?'Check your email to confirm your account.':'Your Harborline login is ready.',btn:E.needsEmailConfirm?'Go to sign in':'Go to my accounts',
  html:`<div class="okmark" style="margin:18px 0 6px">${ic('check')}</div><div class="card pc" style="margin-top:12px"><dl class="kv" style="margin:0"><div><dt>Username</dt><dd>${esc(E.d.user)}</dd></div><div><dt>Accounts</dt><dd>${[E.prod.chk&&'Checking',E.prod.sav&&'Savings'].filter(Boolean).join(' and ')}</dd></div></dl></div><p class="note">${E.needsEmailConfirm?'We sent a verification link to '+esc(E.d.email)+'. Confirm your email, then sign in with your username and password.':'Your online banking profile is ready. You can manage your accounts and preferences at any time.'}</p>`});

function renderEnroll(){
  const k=SN[E.step];let R;
  E.rendering=true;
  try{R=EN[k]();$('#enB').innerHTML=`<h2>${R.h}</h2>${R.lead?`<p class="lead">${R.lead}</p>`:''}${R.html}`}finally{E.rendering=false}
  const n=E.step<=6?E.step+1:E.step===7?7:8;
  $('#enT').textContent=R.title;
  $('#enS').textContent=k==='done'?'Complete':`Step ${n} of 8`;
  $('#enP').style.width=(k==='done'?100:n/8*100)+'%';
  $('.en-foot').hidden=!!R.nofoot;$('#enN').textContent=R.btn||'Continue';
  $('#enBk').style.visibility=[7,8,9].includes(E.step)?'hidden':'visible';
  $('#enB').scrollTop=0;
  refreshCond();
  if(R.after)R.after();
}
function showEnroll(){
  ['#intro','#login','#shell'].forEach(s=>$(s).hidden=true);
  $('#enroll').hidden=false;
  E={step:0,d:{mailSame:true,depTo:'chk'},prod:{chk:true,sav:false},timers:[],ck:[0,0,0]};
  renderEnroll();
}
function leaveEnroll(){if(E)E.timers.forEach(clearTimeout);E=null;$('#enroll').hidden=true;showLogin()}
function runCheck(){
  E.started=true;
  const go=i=>E.timers.push(setTimeout(()=>{
    if(!E||E.step!==7)return;
    E.ck[i]=2;if(i<2)E.ck[i+1]=1;else finishApprove();
    renderEnroll();if(i<2)go(i+1);
  },1000));
  go(0);
}
function finishApprove(){
  const r4=()=>String(1000+Math.floor(Math.random()*9000)),mkA=()=>{const a='8830'+String(Math.floor(100000+Math.random()*900000));return{acct:a,last4:a.slice(-4)}};
  E.acct={chk:mkA(),sav:mkA(),card:{last4:r4(),exp:String(T.getMonth()+1).padStart(2,'0')+'/'+String(T.getFullYear()+4).slice(2)}};
  E.approved=true;
}
async function completeEnrollment(){
  const d=E.d,A=E.acct,btn=$('#enN');
  const dep=parseFloat(String(d.dep||'').replace(/,/g,''))||0;
  const into=dep>0?(E.prod.chk&&E.prod.sav?d.depTo:E.prod.chk?'chk':'sav'):'';
  if(btn){btn.disabled=true;btn.textContent='Creating account…'}
  try{
    const meta={
      username:d.user.toLowerCase(),
      first_name:d.first,
      full_name:[d.first,d.middle,d.last,d.suffix].filter(Boolean).join(' '),
      phone:d.phone,
      phone_last4:dig(d.phone).slice(-4)||'0000',
      open_chk:!!E.prod.chk,
      open_sav:!!E.prod.sav,
      chk_acct:A.chk.acct,
      sav_acct:A.sav.acct,
      card_last4:A.card.last4,
      card_exp:A.card.exp,
      opening_deposit:dep,
      opening_deposit_to:into,
      opening_deposit_bank:d.xBank||'',
      address:{street:d.street,apt:d.apt||'',city:d.city,state:d.state,zip:d.zip,mailSame:!!d.mailSame,mStreet:d.mStreet||'',mCity:d.mCity||'',mState:d.mState||'',mZip:d.mZip||''},
      employment:{status:d.emp,employer:d.employer||'',occupation:d.occ||'',income:d.income},
      kyc:{dob:d.dob,citizenship:d.cit,id_type:d.idType,id_last4:String(d.idNum||'').slice(-4),id_state:d.idState||'',id_exp:d.idExp}
    };
    const {data,error}=await sb.auth.signUp({email:d.email,password:d.pw,options:{data:meta}});
    if(error)throw new Error(error.message);
    markHasAccount();
    try{localStorage.setItem('hl-user',d.user.toLowerCase())}catch(e){}
    d.pw=d.pw2='';
    if(data.session){
      E.authUser=data.user;E.needsEmailConfirm=false;
    }else{
      E.authUser=null;E.needsEmailConfirm=true;
    }
    E.step=9;renderEnroll();
  }catch(err){
    if(btn){btn.disabled=false;btn.textContent='Create account'}
    const e=$('#e-creds');if(e)e.textContent=err.message||'Unable to create your account. Please try again.';
  }
}
async function finishEnroll(){
  const first=E.d.first,needsConfirm=E.needsEmailConfirm,authUser=E.authUser;
  E.timers.forEach(clearTimeout);E=null;
  $('#enroll').hidden=true;markHasAccount();
  if(needsConfirm){showLogin();toast('Confirm your email, then sign in.');return}
  writeLastActive(Date.now());
  await enter(authUser);toast('Welcome to Harborline, '+first+'!');
}
const DOCS={
  agreement:['Deposit Account Agreement','This agreement explains how your accounts work: deposits and withdrawals, how funds become available, statements, and what happens if an account is overdrawn.'],
  fees:['Fee Schedule','Monthly service fee: $0. Harborline ATMs: $0. Other ATMs: $2.50 per withdrawal. Incoming wire: $0. Outgoing domestic wire: $25. Paper statements: $2 per month.'],
  esign:['E-SIGN consent','You agree that we can send you account documents, notices and statements electronically. You can ask for paper copies at any time, and you can withdraw this consent in the app.'],
  privacy:['Privacy Notice','This notice explains what personal information we collect, how we use it, and the choices you have about sharing it.']
};
Object.assign(ACT,{
  enroll:()=>showEnroll(),
  enProd:d=>{E.prod[d.a]=!E.prod[d.a];$$('.prod').forEach(b=>b.setAttribute('aria-pressed',!!E.prod[b.dataset.a]));const e=$('#e-prod');if(e)e.textContent=''},
  eye:(d,el)=>{const i=$('#'+d.a);i.type=i.type==='password'?'text':'password';el.innerHTML=ic(i.type==='password'?'eye':'eyeoff','sm')},
  doc:d=>{const x=DOCS[d.a];openSheet(`${sh(x[0])}<p class="hint" style="text-align:left">${x[1]}</p><p class="note">Summary of key account terms and disclosures.</p><div class="btns"><button class="btn" data-act="close">Close</button></div>`)},
  enBack:()=>{
    if(E.step===0){ACT.enExit();return}
    if([7,8,9].includes(E.step))return;
    saveStep();E.ret=false;E.step--;renderEnroll();
  },
  enEdit:d=>{saveStep();E.ret=true;E.step=+d.a;renderEnroll()},
  enExit:()=>openSheet(`${sh('Leave this application?')}<p class="hint" style="text-align:left">Your answers will be cleared.</p><div class="btns"><button class="btn ghost" data-act="close">Keep going</button><button class="btn danger" data-act="enLeave">Leave</button></div>`),
  enLeave:()=>{closeSheet();leaveEnroll()},
  enNext:async()=>{
    const k=SN[E.step];
    if(k==='done'){await finishEnroll();return}
    if(k==='result'){if(E.approved){E.step=8;renderEnroll()}return}
    if(k==='products'&&!E.prod.chk&&!E.prod.sav){$('#e-prod').textContent='Choose at least one account.';return}
    const ids=STEP_F[k]||[];
    if(ids.length&&checkFields(ids))return;
    saveStep();
    if(k==='creds'){
      const btn=$('#enN');if(btn){btn.disabled=true;btn.textContent='Checking…'}
      const {data:avail,error}=await sb.rpc('is_username_available',{p_username:E.d.user});
      if(!error&&avail===false){
        if(btn){btn.disabled=false;btn.textContent='Create account'}
        const el=$('#f-user'),e=$('#e-user');
        if(e)e.textContent='That username is taken. Try another.';
        if(el){el.setAttribute('aria-invalid','true');el.focus()}
        return;
      }
      await completeEnrollment();return;
    }
    if(k==='review'){E.step=7;E.ck=[1,0,0];E.started=false;renderEnroll();return}
    if(E.ret&&E.step<6){E.ret=false;E.step=6;renderEnroll();return}
    E.step++;renderEnroll();
  }
});
document.addEventListener('input',e=>{
  const t=e.target,f=t.dataset&&t.dataset.fmt;
  if(f){
    let v=t.value;
    if(f==='tel'){const d=dig(v).slice(0,10);v=d.length>6?`(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`:d.length>3?`(${d.slice(0,3)}) ${d.slice(3)}`:d.length?`(${d}`:''}
    else if(f==='zip'){const d=dig(v).slice(0,9);v=d.length>5?d.slice(0,5)+'-'+d.slice(5):d}
    else if(f==='money'){v=v.replace(/[^\d.]/g,'');const p=v.split('.');v=p[0]+(p.length>1?'.'+p.slice(1).join('').slice(0,2):'')}
    else if(f==='dig9')v=dig(v).slice(0,9);
    else if(f==='digs')v=dig(v).slice(0,17);
    if(v!==t.value)t.value=v;
  }
  if(E&&!$('#enroll').hidden){const m=t.id&&t.id.startsWith('f-')&&$('#e-'+t.id.slice(2));if(m){m.textContent='';t.removeAttribute('aria-invalid')}refreshCond();if(t.id==='f-pw'||t.id==='f-user')rules()}
});
document.addEventListener('change',()=>{if(E&&!$('#enroll').hidden)refreshCond()});

(async()=>{
  booting=true;
  const minSplash=new Promise(r=>setTimeout(r,calm()?250:1750));
  let session=null;
  try{
    const res=await sb.auth.getSession();
    session=res&&res.data?res.data.session:null;
  }catch(e){}
  if(session&&session.user){
    markHasAccount();
    if(isSessionExpired()){
      clearLastActive();
      const m=$('#spMsg');if(m)m.textContent='Session expired. Redirecting to sign in…';
      try{await sb.auth.signOut()}catch(e){}
      try{if(navigator.credentials&&navigator.credentials.preventSilentAccess)await navigator.credentials.preventSilentAccess()}catch(e){}
      history.replaceState(null,'',location.pathname+location.search);
      await minSplash;
      render();
      booting=false;
      await fadeSplash();
      toast('You were signed out after 5 minutes of inactivity.');
      return;
    }
    lastActive=readLastActive();
    const m=$('#spMsg');if(m)m.textContent='Loading your accounts…';
    await Promise.all([minSplash,enter(session.user,true)]);
    booting=false;
    await fadeSplash();
    checkIdle();
    return;
  }
  await minSplash;
  render();
  booting=false;
  await fadeSplash();
})();
})();
