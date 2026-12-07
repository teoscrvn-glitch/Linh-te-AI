const $ = s => document.querySelector(s);
const state={messages:[],model:'',busy:false,user:null,authMode:'login'};
const messagesEl=$('#messages'),promptEl=$('#prompt');
function addMessage(role,content){
 state.messages.push({role,content});$('#welcome').hidden=true;
 const row=document.createElement('article');row.className='message '+role;
 const avatar=document.createElement('div');avatar.className='avatar';avatar.textContent=role==='user'?'Y':'L';
 const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=content;
 row.append(avatar,bubble);messagesEl.append(row);row.scrollIntoView({behavior:'smooth',block:'end'});return bubble;
}
function setAuth(user){
 state.user=user||null;const logged=!!user;
 $('#starBalance').textContent=logged?'✧ '+user.stars+' sao':'✧ —';
 $('#rewardBalance').textContent=logged?user.stars+' sao':'—';
 $('#loginButton').hidden=logged;$('#registerButton').hidden=logged;$('#logoutButton').hidden=!logged;
 $('#sideUsername').textContent=logged?user.username:'Khách';$('#sidePlan').textContent=logged?'Tài khoản Linh Tê AI':'Đăng nhập để đồng bộ';
 $('#prompt').disabled=!logged;$('#sendButton').disabled=!logged;
 $('#composerHint').textContent=logged?'1 sao / lượt chat · Sao được hoàn nếu AI gặp lỗi':'Đăng nhập để bắt đầu trò chuyện';
}
function openAuth(mode='login'){
 state.authMode=mode;$('#authTitle').textContent=mode==='login'?'Chào mừng trở lại':'Tạo tài khoản mới';
 $('.modal-subtitle').textContent=mode==='login'?'Đăng nhập để tiếp tục sử dụng Linh Tê AI.':'Tạo tài khoản để nhận 10 sao khởi tạo.';
 $('#authSubmit').textContent=mode==='login'?'Đăng nhập':'Tạo tài khoản';
 $('#authSwitch').textContent=mode==='login'?'Chưa có tài khoản? Tạo tài khoản':'Đã có tài khoản? Đăng nhập';
 $('#authPassword').autocomplete=mode==='login'?'current-password':'new-password';$('#authError').textContent='';$('#authCard').hidden=false;
}
async function loadModels(){
 try{const r=await fetch('/api/models');if(!r.ok)throw Error('Không tải được model');const d=await r.json();const sel=$('#modelSelect');sel.replaceChildren();
 for(const m of d.models||[]){const o=document.createElement('option');o.value=m.name;o.textContent=m.name;sel.append(o)}
 state.model=d.defaultModel||d.models?.[0]?.name||'';sel.value=state.model;$('#connection').textContent='Cloudflare AI sẵn sàng';$('.status-dot').classList.add('ok');
 }catch(e){$('#connection').textContent='AI chưa sẵn sàng';}
}
async function refreshMe(){
 const r=await fetch('/api/auth/me');const d=await r.json();setAuth(d.user||null);
 if(d.user){$('#connection').textContent='Đã đăng nhập: '+d.user.username;$('#referralCode').textContent=d.user.referralCode||'—';}
}
async function loadRewards(){
 if(!state.user){openAuth('login');return}
 $('#rewardLayer').hidden=false;$('#rewardList').innerHTML='<p class="muted">Đang tải nhiệm vụ…</p>';
 try{const r=await fetch('/api/rewards/tasks');const d=await r.json();if(!r.ok)throw Error(d.error);
 const claims=new Map((d.claims||[]).map(x=>[x.task_id,x.status]));
 $('#rewardList').replaceChildren();
 for(const task of d.tasks||[]){const status=claims.get(task.id);const card=document.createElement('div');card.className='reward-item';
 const info=document.createElement('div');info.className='reward-info';const title=document.createElement('strong');title.textContent=task.title;const desc=document.createElement('p');desc.textContent=task.description;info.append(title,desc);
 const action=document.createElement('div');action.className='reward-action';const amount=document.createElement('b');amount.textContent='+'+task.reward_stars+' sao';const btn=document.createElement('button');btn.className='account-button';btn.textContent=status==='approved'?'Đã nhận':status==='pending'?'Đang chờ':status==='rejected'?'Đã từ chối':'Gửi minh chứng';btn.disabled=!!status;
 if(!status)btn.addEventListener('click',()=>{ $('#claimTaskId').value=task.id;$('#claimEvidence').value='';$('#claimMessage').textContent='';$('#claimForm').hidden=false;$('#claimEvidence').focus();});
 action.append(amount,btn);card.append(info,action);$('#rewardList').append(card);
 }
 }catch(e){$('#rewardList').textContent='Không tải được nhiệm vụ: '+e.message}
}
$('#modelSelect').addEventListener('change',e=>state.model=e.target.value);
$('#loginButton').addEventListener('click',()=>openAuth('login'));$('#registerButton').addEventListener('click',()=>openAuth('register'));
$('#authClose').addEventListener('click',()=>$('#authCard').hidden=true);
$('#authSwitch').addEventListener('click',()=>openAuth(state.authMode==='login'?'register':'login'));
$('#authForm').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('#authSubmit');b.disabled=true;
 try{const r=await fetch('/api/auth/'+state.authMode,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:$('#authUsername').value,password:$('#authPassword').value})});const d=await r.json();if(!r.ok)throw Error(d.error);
 setAuth(d.user);$('#referralCode').textContent=d.user.referralCode||'—';$('#authCard').hidden=true;
 if(state.authMode==='register')addMessage('assistant','Tài khoản đã tạo. Bạn nhận 10 sao khởi tạo. Mã giới thiệu: '+d.user.referralCode);
 }catch(err){$('#authError').textContent=err.message}finally{b.disabled=false}
});
$('#logoutButton').addEventListener('click',async()=>{await fetch('/api/auth/logout',{method:'POST'});setAuth(null);state.messages=[];messagesEl.replaceChildren();$('#welcome').hidden=false});
$('#chatForm').addEventListener('submit',async e=>{
 e.preventDefault();const content=promptEl.value.trim();if(!content||state.busy||!state.user)return;
 addMessage('user',content);promptEl.value='';const bubble=addMessage('assistant','Đang suy nghĩ…');state.busy=true;$('#sendButton').disabled=true;
 try{const r=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:state.model,messages:state.messages})});const d=await r.json();if(!r.ok)throw Error(d.error||'Không thể gửi yêu cầu.');
 bubble.textContent=d.message?.content||'(Model không trả về nội dung.)';state.messages[state.messages.length-1].content=bubble.textContent;
 if(typeof d.stars==='number'){state.user.stars=d.stars;setAuth(state.user)}
 }catch(err){bubble.textContent='Lỗi: '+err.message}finally{state.busy=false;$('#sendButton').disabled=!state.user}
});
$('#newChat').addEventListener('click',()=>{state.messages=[];messagesEl.replaceChildren();$('#welcome').hidden=false;promptEl.focus();$('#sidebar').classList.remove('open')});
$('#rewardsNav').addEventListener('click',loadRewards);$('#closeRewards').addEventListener('click',()=>$('#rewardLayer').hidden=true);
$('#chatNav').addEventListener('click',()=>{$('#rewardLayer').hidden=true;$('#sidebar').classList.remove('open')});
$('#claimForm').addEventListener('submit',async e=>{
 e.preventDefault();const b=e.submitter;b.disabled=true;
 try{const r=await fetch('/api/rewards/claim',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({taskId:$('#claimTaskId').value,evidence:$('#claimEvidence').value})});const d=await r.json();if(!r.ok)throw Error(d.error);$('#claimMessage').textContent=d.message;$('#claimForm').hidden=true;loadRewards();}
 catch(err){$('#claimMessage').textContent=err.message}finally{b.disabled=false}
});
$('#copyReferral').addEventListener('click',async()=>{const code=$('#referralCode').textContent;if(code&&code!=='—'){await navigator.clipboard.writeText(code);$('#copyReferral').textContent='Đã sao chép';}});
$('#openFiles').addEventListener('click',()=>{$('#filePanel').hidden=false;$('#sidebar').classList.remove('open')});$('#closeFiles').addEventListener('click',()=>$('#filePanel').hidden=true);
$('#menuButton').addEventListener('click',()=>$('#sidebar').classList.add('open'));$('#closeMenu').addEventListener('click',()=>$('#sidebar').classList.remove('open'));
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{promptEl.value=b.dataset.prompt;promptEl.focus()}));
loadModels();refreshMe().catch(()=>setAuth(null));

async function openSettings(){
 if(!state.user){openAuth('login');return}
 $('#settingsLayer').hidden=false;$('#settingsStatus').textContent='Đang tải cài đặt…';
 try{
  const [pr,mr]=await Promise.all([fetch('/api/preferences'),fetch('/api/memory')]);
  const pd=await pr.json(),md=await mr.json();if(!pr.ok)throw Error(pd.error||'Không tải được cài đặt');
  const p=pd.preferences||{};$('#prefTone').value=p.tone||'friendly';$('#prefLength').value=p.response_length||'balanced';$('#prefLevel').value=p.technical_level||'intermediate';$('#prefLanguage').value=p.language||'vi';$('#learnEnabled').checked=!!p.learning_enabled;
  renderMemories(md.memories||[]);$('#settingsStatus').textContent='';
 }catch(e){$('#settingsStatus').textContent=e.message}
}
function renderMemories(items){
 const root=$('#memoryList');root.replaceChildren();
 if(!items.length){const p=document.createElement('p');p.className='muted';p.textContent='Chưa có bộ nhớ cá nhân.';root.append(p);return}
 for(const item of items){const row=document.createElement('div');row.className='memory-row';const text=document.createElement('span');text.textContent=item.content;const del=document.createElement('button');del.textContent='Xóa';del.addEventListener('click',async()=>{const r=await fetch('/api/memory/'+encodeURIComponent(item.id),{method:'DELETE'});if(r.ok)openSettings()});row.append(text,del);root.append(row)}
}
$('#settingsNav').addEventListener('click',openSettings);
$('#closeSettings').addEventListener('click',()=>$('#settingsLayer').hidden=true);
$('#savePreferences').addEventListener('click',async()=>{
 const b=$('#savePreferences');b.disabled=true;$('#settingsStatus').textContent='Đang lưu…';
 try{const r=await fetch('/api/preferences',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({tone:$('#prefTone').value,response_length:$('#prefLength').value,technical_level:$('#prefLevel').value,language:$('#prefLanguage').value,learning_enabled:$('#learnEnabled').checked})});const d=await r.json();if(!r.ok)throw Error(d.error);$('#settingsStatus').textContent='Đã lưu cài đặt.'}
 catch(e){$('#settingsStatus').textContent=e.message}finally{b.disabled=false}
});
$('#saveMemory').addEventListener('click',async()=>{
 const content=$('#memoryInput').value.trim();if(!content)return;const b=$('#saveMemory');b.disabled=true;
 try{const r=await fetch('/api/memory',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({content})});const d=await r.json();if(!r.ok)throw Error(d.error);$('#memoryInput').value='';const m=await fetch('/api/memory').then(x=>x.json());renderMemories(m.memories||[]);$('#settingsStatus').textContent='Đã lưu bộ nhớ.'}
 catch(e){$('#settingsStatus').textContent=e.message}finally{b.disabled=false}
});

$('#useReferralForm').addEventListener('submit',async e=>{
 e.preventDefault();const code=$('#useReferralCode').value.trim().toUpperCase();const b=e.submitter;b.disabled=true;$('#referralStatus').textContent='Đang xác minh…';
 try{const r=await fetch('/api/rewards/referral',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code})});const d=await r.json();if(!r.ok)throw Error(d.error);$('#referralStatus').textContent=d.message;$('#useReferralCode').value=''}
 catch(err){$('#referralStatus').textContent=err.message}finally{b.disabled=false}
});
