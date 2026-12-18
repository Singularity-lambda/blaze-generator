'use strict';
const BASE='https://rxlnqihqourfqfcrvctc.supabase.co';
const KEY='sb_publishable_HFp0ZhC4B1VZfxyb5pGJHQ_4r8biYPV';
const $=id=>document.getElementById(id),notice=(msg,bad=false)=>{$('notice').textContent=msg;$('notice').className=bad?'bad':'good'};
let session=null;
try{session=JSON.parse(sessionStorage.getItem('blaze-junior-session')||'null')}catch{}
function saveSession(next){session=next;try{if(next)sessionStorage.setItem('blaze-junior-session',JSON.stringify(next));else sessionStorage.removeItem('blaze-junior-session')}catch{}}
function show(id,yes){$(id).classList.toggle('hidden',!yes)}
function formatDate(value){return value?new Date(value).toLocaleString():'—'}
async function api(route,method='GET',value){
  if(!session?.access_token)throw new Error('Sign in first');
  if(session.expires_at<Date.now()+30000){const res=await fetch(`${BASE}/auth/v1/token?grant_type=refresh_token`,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({refresh_token:session.refresh_token})});if(!res.ok){saveSession(null);throw new Error('Session expired. Sign in again.')}const next=await res.json();saveSession({...next,expires_at:Date.now()+next.expires_in*1000});}
  const res=await fetch(`${BASE}/functions/v1/manual-billing/${route}`,{method,headers:{apikey:KEY,Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},...(value===undefined?{}:{body:JSON.stringify(value)})});
  const data=await res.json();if(!res.ok)throw new Error(data.error||`Request failed (${res.status})`);return data;
}
async function load(){const s=await api('status');show('auth',false);show('account',true);show('admin',!!s.isAdmin);
  $('status').textContent=s.phase==='not_started'?'Your free trial starts when you sign in to the desktop app.':s.phase==='trial'?`Free trial until ${formatDate(s.trialEndsAt)}`:s.phase==='paid'?`Paid through ${formatDate(s.paidThrough)}`:'Observer access has expired.';
  const pending=(s.paymentRequests||[]).some(x=>x.status==='pending');
  $('paid').disabled=!!(pending||s.phase!=='expired');
  $('request-status').textContent=pending?'Your payment report is waiting for admin review.':s.phase==='not_started'?'Sign in to the desktop app to begin your free trial.':s.observerAllowed?'Payment reports open after access expires.':'After transferring, press the button to request approval.';
  if(s.isAdmin)await loadAdmin();}
async function loadAdmin(){const data=await api('admin/list'),accounts=new Map(data.accounts.map(x=>[x.user_id,x])),queue=$('queue');queue.replaceChildren();const pending=data.requests.filter(x=>x.status==='pending');
  for(const item of pending){const section=document.createElement('section');section.className='request';const email=document.createElement('strong');email.textContent=accounts.get(item.user_id)?.email||item.user_id;section.append(email);
    const detail=document.createElement('p');detail.textContent=`₦25,000 · requested ${formatDate(item.created_at)} · customer reference: ${item.customer_reference||'none'}`;section.append(detail);
    const bank=document.createElement('input');bank.placeholder='Bank transaction ID from your bank record';section.append(bank);
    const approve=document.createElement('button');approve.className='primary';approve.textContent='Approve one week';approve.onclick=()=>act(async()=>{if(bank.value.trim().length<6)throw new Error('Enter the verified bank transaction ID.');await api('admin/approve','POST',{requestId:item.id,bankTransactionId:bank.value.trim()});await load();notice('Approved one week.');});section.append(approve);
    const reject=document.createElement('button');reject.textContent='Reject';reject.onclick=()=>act(async()=>{await api('admin/reject','POST',{requestId:item.id,note:'Payment not found'});await load();notice('Request removed from the active queue.');});section.append(reject);queue.append(section);}
  if(!pending.length){const p=document.createElement('p');p.textContent='No pending payment requests.';queue.append(p);}}
async function act(fn){notice('');try{await fn()}catch(e){notice(e.message||String(e),true)}}
$('sign-in').onclick=()=>act(async()=>{const res=await fetch(`${BASE}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});const data=await res.json();if(!res.ok)throw new Error(data.error_description||data.msg||'Sign in failed');saveSession({...data,expires_at:Date.now()+data.expires_in*1000});$('password').value='';await load();});
$('sign-up').onclick=()=>act(async()=>{const email=$('email').value.trim(),password=$('password').value;if(!email||password.length<8)throw new Error('Enter your email and a password of at least 8 characters.');const res=await fetch(`${BASE}/auth/v1/signup`,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({email,password})});const data=await res.json();if(!res.ok)throw new Error(data.error_description||data.msg||'Account creation failed');$('password').value='';if(data.access_token){saveSession({...data,expires_at:Date.now()+data.expires_in*1000});await load()}else notice('Account created. Check your email, confirm the address, then sign in.');});
$('paid').onclick=()=>act(async()=>{await api('request-payment','POST',{reference:$('reference').value.trim()});$('reference').value='';await load();notice('Payment report sent. Access starts after admin approval.');});
$('refresh').onclick=()=>act(load);$('admin-refresh').onclick=()=>act(loadAdmin);
$('sign-out').onclick=()=>{saveSession(null);show('auth',true);show('account',false);show('admin',false);notice('Signed out.');};
// Supabase redirects confirmed email links here. Consume the one-time URL tokens and
// remove them from browser history so they cannot be copied with the page address.
const confirmation=new URLSearchParams(location.hash.slice(1));
if(confirmation.get('access_token')&&confirmation.get('refresh_token')){
  saveSession({access_token:confirmation.get('access_token'),refresh_token:confirmation.get('refresh_token'),expires_at:Date.now()+(Number(confirmation.get('expires_in'))||3600)*1000});
  history.replaceState(null,'',location.pathname+location.search);
  act(async()=>{await load();notice('Email confirmed. Sign in to the desktop app to begin your free week.');});
}else if(confirmation.get('error_description')){
  notice(confirmation.get('error_description'),true);
  history.replaceState(null,'',location.pathname+location.search);
}
else if(session?.access_token){
  act(async()=>{try{await load()}catch(error){saveSession(null);show('auth',true);show('account',false);show('admin',false);throw error}});
}

