const $ = (selector) => document.querySelector(selector);
const state = { messages: [], model: '', busy: false };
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

async function loadModels() {
  const connection = $('#connection');
  const select = $('#modelSelect');
  try {
    const response = await fetch('/api/models');
    if (!response.ok) throw new Error('Ollama chưa kết nối');
    const data = await response.json();
    select.replaceChildren();
    for (const model of data.models) {
      const option = document.createElement('option');
      option.value = model.name;
      option.textContent = model.name;
      select.append(option);
    }
    state.model = data.models[0]?.name || data.defaultModel;
    if (state.model) select.value = state.model;
    connection.textContent = data.models.length ? 'Ollama đang hoạt động' : 'Ollama chưa có model';
    $('.status-dot')?.classList.toggle('ok', data.models.length > 0);
  } catch {
    select.innerHTML = '<option value="">Không kết nối được</option>';
    connection.textContent = 'Không kết nối được Ollama';
  }
}

$('#modelSelect').addEventListener('change', (event) => { state.model = event.target.value; });

$('#chatForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const content = promptEl.value.trim();
  if (!content || state.busy) return;
  addMessage('user', content);
  promptEl.value = '';
  const assistantBubble = addMessage('assistant', 'Đang suy nghĩ…');
  state.busy = true;
  $('#sendButton').disabled = true;
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: state.model, messages: state.messages })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Không thể gửi yêu cầu.');
    assistantBubble.textContent = data.message?.content || '(Model không trả về nội dung.)';
    state.messages[state.messages.length - 1].content = assistantBubble.textContent;
  } catch (error) {
    assistantBubble.textContent = `Lỗi: ${error.message}`;
  } finally {
    state.busy = false;
    $('#sendButton').disabled = false;
  }
});

$('#newChat').addEventListener('click', () => {
  state.messages = [];
  messagesEl.replaceChildren();
  $('#welcome').hidden = false;
  $('#prompt').focus();
  $('.sidebar').classList.remove('open');
});

function showFilePanel(show = true) { $('#filePanel').hidden = !show; }
$('#openFiles').addEventListener('click', () => showFilePanel(true));
$('#closeFiles').addEventListener('click', () => showFilePanel(false));
$('#inspectZip').addEventListener('click', async () => {
  const file = $('#zipInput').files[0];
  if (!file) return alert('Chọn một file ZIP trước.');
  const form = new FormData();
  form.append('archive', file);
  const button = $('#inspectZip');
  button.disabled = true;
  button.textContent = 'Đang kiểm tra…';
  try {
    const response = await fetch('/api/files/inspect', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Không thể kiểm tra ZIP.');
    const report = data.entries.map((entry) => `${entry.directory ? '[DIR]' : '[FILE]'} ${entry.name} — ${entry.size} bytes`).join('\n');
    addMessage('assistant', `Đã kiểm tra ${data.filename}: ${data.count} mục.\n\n${report}\n\n${data.note}`);
  } catch (error) { addMessage('assistant', `Lỗi kiểm tra ZIP: ${error.message}`); }
  finally { button.disabled = false; button.textContent = 'Kiểm tra ZIP'; }
});
$('#suggestions')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-prompt]');
  if (button) { promptEl.value = button.dataset.prompt; promptEl.focus(); }
});
document.querySelectorAll('[data-prompt]').forEach((button) => button.addEventListener('click', () => {
  promptEl.value = button.dataset.prompt;
  promptEl.focus();
}));
$('#menuButton').addEventListener('click', () => $('.sidebar').classList.toggle('open'));
loadModels();
