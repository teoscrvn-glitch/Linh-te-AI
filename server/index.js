import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import AdmZip from 'adm-zip';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const ollamaBase = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const defaultModel = process.env.OLLAMA_MODEL || 'qwen2.5-coder:7b';
const maxUploadMb = Math.max(1, Number(process.env.MAX_UPLOAD_MB || 25));
const uploadDir = path.join(ROOT, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

app.disable('x-powered-by');
app.use(cors({ origin: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(ROOT, 'web')));

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: maxUploadMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = file.originalname.toLowerCase().endsWith('.zip');
    cb(allowed ? null : new Error('Only .zip files are accepted.'), allowed);
  }
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'linh-te-ai', version: '0.1.0' }));

app.get('/api/models', async (_req, res) => {
  try {
    const response = await fetch(`${ollamaBase}/api/tags`, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
    const data = await response.json();
    res.json({ models: data.models || [], defaultModel });
  } catch (error) {
    res.status(503).json({ error: 'Cannot reach Ollama. Check OLLAMA_BASE_URL and server status.', detail: error.message });
  }
});

app.post('/api/chat', async (req, res) => {
  const { messages, model } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 50) {
    return res.status(400).json({ error: 'messages must be a non-empty array with at most 50 items.' });
  }
  const safeMessages = messages.map((item) => ({
    role: ['system', 'user', 'assistant'].includes(item?.role) ? item.role : 'user',
    content: String(item?.content || '').slice(0, 20000)
  }));
  try {
    const response = await fetch(`${ollamaBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: String(model || defaultModel), messages: safeMessages, stream: false }),
      signal: AbortSignal.timeout(180000)
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error || 'Ollama request failed.' });
    res.json({ message: data.message, model: model || defaultModel, done: data.done });
  } catch (error) {
    res.status(502).json({ error: 'AI request failed. Check the model name and Ollama server.', detail: error.message });
  }
});

app.post('/api/files/inspect', upload.single('archive'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Upload a ZIP file in the archive field.' });
  try {
    const zip = new AdmZip(req.file.path);
    const entries = zip.getEntries();
    const maxEntries = 5000;
    if (entries.length > maxEntries) throw new Error(`Archive contains too many entries (max ${maxEntries}).`);
    const files = entries.map((entry) => {
      const name = entry.entryName.replace(/\\\\/g, '/');
      const unsafe = name.startsWith('/') || name.split('/').some((part) => part === '..');
      return { name, directory: entry.isDirectory, size: entry.header?.size || 0, unsafe };
    });
    if (files.some((file) => file.unsafe)) throw new Error('Archive contains an unsafe path. No files were extracted.');
    res.json({ filename: req.file.originalname, entries: files, count: files.length, note: 'Inspection only: this version does not extract or execute uploaded files.' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  } finally {
    fs.rmSync(req.file.path, { force: true });
  }
});

app.use((error, _req, res, _next) => {
  const status = error instanceof multer.MulterError ? 400 : 500;
  res.status(status).json({ error: error.message || 'Unexpected server error.' });
});

app.listen(port, host, () => {
  console.log(`Linh Tê AI listening on http://${host}:${port}`);
});
