const $ = (selector) => document.querySelector(selector);
const state = { messages: [], model: '', busy: false, user: null, authMode: 'login' };
const messagesEl = $('#messages');
const promptEl = $('#prompt');

function addMessage(role, content) {
  state.messages.push({ role, content });
  $('#welcome').hidden = true;
  const row = document.createElement('div');
  row.className = `message ${role}`;
  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'user' ? 'U' : 'L';
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = content;
  row.append(avatar, bubble);
  messagesEl.append(row);
  row.scrollIntoView({ behavior: 'smooth', block: 'end' });
  return bubble;
}
function setAuth(user) {
  state.user = user || null;
  $('#starBalance').textContent = user ? `⭐ ${user.stars} sao` : '⭐ —';
  $('#loginButton').hidden = !!user;
  $('#registerButton').hidden = !!user;
  $('#logoutButton').hidden = !user;
  $('#chatForm').querySelector('textarea').disabled = !user;
  $('#sendButton').disabled = !user;
  if (!user) $('#connection').textContent = 'Đăng nhập để sử dụng AI';
}
function openAuth(mode='login') {
  state.authMode = mode;
  $('#authTitle').textContent = mode === 'login' ? 'Đăng nhập Linh Tê AI' : 'Tạo tài khoản Linh Tê AI';
  $('#authSubmit').textContent = mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản';
  $('#authSwitch').textContent = mode === 'login' ? 'Chưa có tài khoản? Tạo tài khoản' : 'Đã có tài khoản? Đăng nhập';
  $('#authPassword').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('#authError').textContent = '';
  $('#authCard').hidden = false;
}
async function loadModels() {
  try {
    const response = await fetch('/api/models');
    if (!response.ok) throw new Error('Không tải được danh sách model');
    const data = await response.json();
    const select = $('#modelSelect');
    select.replaceChildren();
    for (const model of data.models || []) {
      const option = document.createElement('option');
      option.value = model.name; option.textContent = model.name; select.append(option);
    }
    state.model = data.defaultModel || data.models?.[0]?.name || '';
    select.value = state.model;
    $('#connection').textContent = 'Cloudflare Workers AI sẵn sàng';
    $('.status-dot')?.classList.add('ok');
  } catch (error) {
    $('#connection').textContent = 'Không kết nối được AI';
    addMessage('assistant', `Lỗi kết nối: ${error.message}`);
  }
}
async function refreshMe() {
  const response = await fetch('/api/auth/me');
  const data = await response.json();
  setAuth(data.user || null);
  if (data.user) {
    $('#starBalance').textContent = `⭐ ${data.user.stars} sao`;
    $('#connection').textContent = `Đã đăng nhập: ${data.user.username}`;
  }
}
$('#modelSelect').addEventListener('change', (event) => { state.model = event.target.value; });
$('#loginButton').addEventListener('click', () => openAuth('login'));
$('#registerButton').addEventListener('click', () => openAuth('register'));
$('#authClose').addEventListener('click', () => { $('#authCard').hidden = true; });
$('#authSwitch').addEventListener('click', () => openAuth(state.authMode === 'login' ? 'register' : 'login'));
$('#authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const mode = state.authMode;
  const button = $('#authSubmit');
  button.disabled = true;
  $('#authError').textContent = '';
  try {
    const response = await fetch(`/api/auth/${mode}`, {
      method: 'POST', headers: {'content-type':'application/json'},
      body: JSON.stringify({username:$('#authUsername').value,password:$('#authPassword').value})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Không thể xác thực.');
    setAuth(data.user);
    $('#starBalance').textContent = `⭐ ${data.user.stars} sao`;
    $('#connection').textContent = `Đã đăng nhập: ${data.user.username}`;
    $('#authCard').hidden = true;
    if (mode === 'register') addMessage('assistant', 'Tài khoản đã được tạo. Bạn nhận 10 sao khởi tạo. Mỗi lượt chat hiện tiêu hao 1 sao. Mã giới thiệu của bạn: ' + data.user.referralCode);
  } catch (error) { $('#authError').textContent = error.message; }
  finally { button.disabled = false; }
});
$('#logoutButton').addEventListener('click', async () => {
  await fetch('/api/auth/logout',{method:'POST'});
  setAuth(null); state.messages=[]; messagesEl.replaceChildren(); $('#welcome').hidden=false;
});
$('#chatForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const content = promptEl.value.trim();
  if (!content || state.busy || !state.user) return;
  addMessage('user', content);
  promptEl.value = '';
  const assistantBubble = addMessage('assistant', 'Đang suy nghĩ…');
  state.busy = true; $('#sendButton').disabled = true;
  try {
    const response = await fetch('/api/chat', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:state.model,messages:state.messages})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Không thể gửi yêu cầu.');
    assistantBubble.textContent = data.message?.content || '(Model không trả về nội dung.)';
    state.messages[state.messages.length-1].content = assistantBubble.textContent;
    if (typeof data.stars === 'number') {
      state.user.stars = data.stars;
      $('#starBalance').textContent = `⭐ ${data.stars} sao`;
    }
  } catch (error) { assistantBubble.textContent = `Lỗi: ${error.message}`; }
  finally { state.busy=false; $('#sendButton').disabled=!state.user; }
});
$('#newChat').addEventListener('click', () => {
  state.messages=[]; messagesEl.replaceChildren(); $('#welcome').hidden=false;
  $('#prompt').focus(); $('.sidebar').classList.remove('open');
});
function showFilePanel(show=true) { $('#filePanel').hidden=!show; }
$('#openFiles').addEventListener('click',()=>showFilePanel(true));
$('#closeFiles').addEventListener('click',()=>showFilePanel(false));
$('#inspectZip').addEventListener('click',()=>addMessage('assistant','Tính năng phân tích ZIP sẽ được bật trong bản cập nhật tiếp theo.'));
$('#suggestions')?.addEventListener('click',(event)=>{
  const button=event.target.closest('[data-prompt]');
  if(button){promptEl.value=button.dataset.prompt;promptEl.focus();}
});
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{
  promptEl.value=button.dataset.prompt;promptEl.focus();
}));
$('#menuButton').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
loadModels(); refreshMe().catch(()=>setAuth(null));
