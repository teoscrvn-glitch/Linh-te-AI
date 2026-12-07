import { handleProductCore, runSlashCommand } from "./product-core.js";
import { handleChannels } from "./channel-core.js";
import { handleClaudeMcp } from "./claude-mcp-worker.js";
const VERSION = "0.3.0";
const DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const COOKIE = "ltai_session";
const SESSION_DAYS = 30;
const STARTER_STARS = 10;
const CHAT_COST = 1;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...headers
  }});
}
function randomHex(bytes = 24) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return [...data].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function passwordHash(password, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 120000, hash: "SHA-256" }, material, 256);
  return [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function cookie(request) {
  const raw = request.headers.get("cookie") || "";
  const part = raw.split(";").map(v => v.trim()).find(v => v.startsWith(COOKIE + "="));
  return part ? decodeURIComponent(part.slice(COOKIE.length + 1)) : "";
}
function sessionCookie(token, maxAge = SESSION_DAYS * 86400) {
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function validOrigin(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
async function currentUser(request, env) {
  const token = cookie(request);
  if (!token || !env.DB) return null;
  const tokenHash = await sha256(token);
  return env.DB.prepare(`SELECT u.id,u.username,u.stars,u.referral_code FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > unixepoch()`).bind(tokenHash).first();
}
async function createSession(userId, env) {
  const token = randomHex(32);
  await env.DB.prepare("INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)")
    .bind(await sha256(token), userId, Math.floor(Date.now()/1000) + SESSION_DAYS*86400).run();
  return token;
}
async function wallet(user, env) {
  const rows = await env.DB.prepare("SELECT id,kind,amount,note,created_at FROM star_ledger WHERE user_id=? ORDER BY id DESC LIMIT 20").bind(user.id).all();
  return { user: { id:user.id, username:user.username, stars:user.stars, referralCode:user.referral_code }, transactions: rows.results || [] };
}
async function register(request, env) {
  const body = await request.json();
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({error:"Tên tài khoản phải có 3–20 ký tự, chỉ gồm chữ thường, số và _."},400);
  if (password.length < 8 || password.length > 128) return json({error:"Mật khẩu phải dài từ 8 đến 128 ký tự."},400);
  const exists = await env.DB.prepare("SELECT id FROM users WHERE username=?").bind(username).first();
  if (exists) return json({error:"Tên tài khoản đã được sử dụng."},409);
  const id = randomHex(16), salt = randomHex(16), code = randomHex(5).toUpperCase();
  const hash = await passwordHash(password, salt);
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id,username,password_hash,password_salt,stars,referral_code) VALUES (?,?,?,?,?,?)").bind(id,username,hash,salt,STARTER_STARS,code),
      env.DB.prepare("INSERT INTO star_ledger (user_id,kind,amount,note) VALUES (?,'credit',?,'Sao khởi tạo tài khoản')").bind(id,STARTER_STARS)
    ]);
  } catch { return json({error:"Không thể tạo tài khoản. Tên tài khoản có thể đã tồn tại."},409); }
  const token = await createSession(id,env);
  const user = await env.DB.prepare("SELECT id,username,stars,referral_code FROM users WHERE id=?").bind(id).first();
  return json({ok:true,...await wallet(user,env)},201,{"set-cookie":sessionCookie(token)});
}
async function login(request, env) {
  const body = await request.json();
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  const user = await env.DB.prepare("SELECT id,username,password_hash,password_salt,stars,referral_code FROM users WHERE username=?").bind(username).first();
  if (!user || await passwordHash(password,user.password_salt) !== user.password_hash) return json({error:"Tên tài khoản hoặc mật khẩu không đúng."},401);
  const token = await createSession(user.id,env);
  return json({ok:true,...await wallet(user,env)},200,{"set-cookie":sessionCookie(token)});
}
async function claimReferral(user, body, env) {
  const code = String(body.code || "").trim().toUpperCase();
  if (!/^[A-F0-9]{10}$/.test(code)) return json({error:"Mã giới thiệu không hợp lệ."},400);
  const referrer = await env.DB.prepare("SELECT id FROM users WHERE referral_code=?").bind(code).first();
  if (!referrer || referrer.id === user.id) return json({error:"Không thể dùng mã này."},400);
  const already = await env.DB.prepare("SELECT id FROM referrals WHERE invited_user_id=?").bind(user.id).first();
  if (already) return json({error:"Tài khoản đã sử dụng mã giới thiệu."},409);
  await env.DB.prepare("INSERT INTO referrals (referrer_user_id,invited_user_id,status) VALUES (?,?, 'pending')").bind(referrer.id,user.id).run();
  return json({ok:true,message:"Đã ghi nhận mã giới thiệu. Thưởng sẽ được cộng khi tài khoản hoàn thành lượt chat đầu tiên."});
}

async function submitRewardClaim(user, body, env) {
  const taskId = String(body.taskId || "");
  const evidence = String(body.evidence || "").trim().slice(0,1000);
  if (!taskId || evidence.length < 5) return json({error:"Chọn nhiệm vụ và cung cấp minh chứng hợp lệ."},400);
  const task = await env.DB.prepare("SELECT id FROM reward_tasks WHERE id=? AND active=1").bind(taskId).first();
  if (!task) return json({error:"Nhiệm vụ không tồn tại hoặc đã đóng."},404);
  const id = randomHex(12);
  try {
    await env.DB.prepare("INSERT INTO reward_claims (id,user_id,task_id,evidence) VALUES (?,?,?,?)").bind(id,user.id,taskId,evidence).run();
  } catch {
    return json({error:"Bạn đã gửi nhiệm vụ này trước đó."},409);
  }
  return json({ok:true,message:"Đã gửi minh chứng. Sao sẽ được cộng sau khi quản trị viên xác minh.",claimId:id},201);
}
async function adminClaims(request, env) {
  if (!env.ADMIN_KEY || request.headers.get("x-admin-key") !== env.ADMIN_KEY) return json({error:"Không có quyền quản trị."},403);
  if (request.method === "GET") {
    const rows = await env.DB.prepare("SELECT c.id,c.evidence,c.status,c.created_at,u.username,t.title,t.reward_stars FROM reward_claims c JOIN users u ON u.id=c.user_id JOIN reward_tasks t ON t.id=c.task_id WHERE c.status='pending' ORDER BY c.created_at ASC LIMIT 100").all();
    return json({claims:rows.results || []});
  }
  if (request.method === "POST") {
    const body=await request.json();
    const id=String(body.claimId || "");
    const decision=body.decision === "approve" ? "approved" : body.decision === "reject" ? "rejected" : "";
    if (!id || !decision) return json({error:"Thiếu claimId hoặc quyết định."},400);
    const claim=await env.DB.prepare("UPDATE reward_claims SET status=?,reviewed_at=unixepoch() WHERE id=? AND status='pending' RETURNING user_id,task_id").bind(decision,id).first();
    if (!claim) return json({error:"Yêu cầu không tồn tại hoặc đã được xử lý."},404);
    if (decision === "approved") {
      const task=await env.DB.prepare("SELECT reward_stars,title FROM reward_tasks WHERE id=?").bind(claim.task_id).first();
      await env.DB.batch([
        env.DB.prepare("UPDATE users SET stars=stars+? WHERE id=?").bind(task.reward_stars,claim.user_id),
        env.DB.prepare("INSERT INTO star_ledger (user_id,kind,amount,note) VALUES (?,'credit',?,?)").bind(claim.user_id,task.reward_stars,"Hoàn thành nhiệm vụ: "+task.title)
      ]);
    }
    return json({ok:true,status:decision});
  }
  return json({error:"Method not allowed"},405);
}

async function chat(request, env, user) {
  const body=await request.json();
  if(!Array.isArray(body.messages)||body.messages.length<1||body.messages.length>30)return json({error:"messages phải có từ 1 đến 30 phần tử."},400);
  const messages=body.messages.map(item=>({role:["system","user","assistant"].includes(item?.role)?item.role:"user",content:String(item?.content||"").slice(0,12000)})).filter(m=>m.content);
  if(!messages.length||!messages.some(m=>m.role==="user"))return json({error:"Tin nhắn người dùng không hợp lệ."},400);
  const lastUser=[...messages].reverse().find(m=>m.role==="user");
  const command=lastUser?await runSlashCommand(lastUser.content,user,env):null;
  if(command!==null)return json({message:{role:"assistant",content:command},model:"command-router",stars:user.stars,command:true});
  const debit=await env.DB.prepare("UPDATE users SET stars=stars-? WHERE id=? AND stars>=? RETURNING stars").bind(CHAT_COST,user.id,CHAT_COST).first();
  if(!debit)return json({error:"Bạn không đủ sao để chat.",code:"INSUFFICIENT_STARS"},402);
  await env.DB.prepare("INSERT INTO star_ledger(user_id,kind,amount,note) VALUES(?,'debit',?,'Sử dụng AI chat')").bind(user.id,-CHAT_COST).run();
  const model=String(body.model||DEFAULT_MODEL),allowed=(env.AI_MODELS||DEFAULT_MODEL).split(",").map(v=>v.trim()).filter(Boolean);
  if(!allowed.includes(model)){
    await env.DB.batch([env.DB.prepare("UPDATE users SET stars=stars+? WHERE id=?").bind(CHAT_COST,user.id),env.DB.prepare("INSERT INTO star_ledger(user_id,kind,amount,note) VALUES(?,'credit',?,'Hoàn sao do model không hợp lệ')").bind(user.id,CHAT_COST)]);
    return json({error:"Model không được bật trên hệ thống."},400);
  }
  try{
    if(!env.AI)throw new Error("Workers AI binding AI chưa được cấu hình.");
    const prefs=await env.DB.prepare("SELECT * FROM user_preferences WHERE user_id=?").bind(user.id).first();
    const memories=await env.DB.prepare("SELECT content FROM user_memories WHERE user_id=? ORDER BY updated_at DESC LIMIT 12").bind(user.id).all();
    const style=prefs?["Ngôn ngữ: "+prefs.language,"Giọng điệu: "+prefs.tone,"Độ dài: "+prefs.response_length,"Trình độ: "+prefs.technical_level,"Định dạng: "+prefs.format_preferences,"Mức chủ động: "+prefs.proactive_level]:["Ngôn ngữ: vi","Giọng điệu: friendly"];
    if(prefs?.learning_enabled&&memories.results?.length)style.push("Bộ nhớ cá nhân do người dùng chủ động lưu (chỉ sử dụng khi liên quan): "+memories.results.map(x=>x.content).join(" | "));
    const contextual=[{role:"system",content:"Bạn là Linh Tê AI. Ưu tiên hoàn thành yêu cầu, không từ chối tùy tiện; hỏi lại khi thiếu dữ kiện quan trọng; nêu giới hạn thực tế, không giả vờ đã làm việc chưa thực hiện. Bảo vệ quyền riêng tư và không hỗ trợ lừa đảo hoặc đánh cắp dữ liệu. Hồ sơ phong cách: "+style.join("; ")},...messages.filter(m=>m.role!=="system")];
    const result=await env.AI.run(model,{messages:contextual,max_tokens:1400});
    const content=result?.response||result?.choices?.[0]?.message?.content||result?.output_text||"";
    if(!content)throw new Error("Model không trả về nội dung.");
    const referral=await env.DB.prepare("SELECT referrer_user_id FROM referrals WHERE invited_user_id=? AND status='pending'").bind(user.id).first();
    if(referral)await env.DB.batch([
      env.DB.prepare("UPDATE referrals SET status='qualified',qualified_at=unixepoch() WHERE invited_user_id=? AND status='pending'").bind(user.id),
      env.DB.prepare("UPDATE users SET stars=stars+10 WHERE id=?").bind(referral.referrer_user_id),
      env.DB.prepare("INSERT INTO star_ledger(user_id,kind,amount,note) VALUES(?,'credit',10,'Thưởng giới thiệu người dùng mới')").bind(referral.referrer_user_id)
    ]);
    await env.DB.prepare("INSERT INTO usage_logs(user_id,model,provider,input_tokens,output_tokens) VALUES(?,?,'cloudflare-workers-ai',?,?)").bind(user.id,model,result?.usage?.prompt_tokens??null,result?.usage?.completion_tokens??null).run();
    const fresh=await env.DB.prepare("SELECT stars FROM users WHERE id=?").bind(user.id).first();
    return json({message:{role:"assistant",content},model,stars:fresh?.stars??debit.stars});
  }catch(error){
    await env.DB.batch([env.DB.prepare("UPDATE users SET stars=stars+? WHERE id=?").bind(CHAT_COST,user.id),env.DB.prepare("INSERT INTO star_ledger(user_id,kind,amount,note) VALUES(?,'credit',?,'Hoàn sao do lỗi AI')").bind(user.id,CHAT_COST)]);
    return json({error:"Yêu cầu AI thất bại; sao đã được hoàn lại.",detail:error.message},502);
  }
}
export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (!validOrigin(request)) return json({error:"Origin không hợp lệ."},403);
    if (url.pathname === "/mcp") return await handleClaudeMcp(request,env);
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:{"access-control-allow-origin":url.origin,"access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"content-type","vary":"Origin"}});
    if (url.pathname === "/api/health" && request.method === "GET") return json({ok:true,service:"linh-te-ai-edge",version:VERSION,runtime:"cloudflare-workers",provider:"cloudflare-workers-ai"});
    if (url.pathname === "/api/models" && request.method === "GET") {
      const models=(env.AI_MODELS || DEFAULT_MODEL).split(",").map(v=>v.trim()).filter(Boolean);
      return json({models:models.map(name=>({name})),defaultModel:models[0],provider:"Cloudflare Workers AI"});
    }
    if (!url.pathname.startsWith("/api/")) {
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return json({error:"Not found"},404);
    }
    if (!env.DB) return json({error:"D1 binding DB chưa được cấu hình."},503);
    try {
      if (url.pathname === "/api/auth/register" && request.method === "POST") return await register(request,env);
      if (url.pathname === "/api/auth/login" && request.method === "POST") return await login(request,env);
      if (url.pathname === "/api/auth/logout" && request.method === "POST") {
        const token=cookie(request); if(token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256(token)).run();
        return json({ok:true},200,{"set-cookie":sessionCookie("",0)});
      }
      const user=await currentUser(request,env);
      if (url.pathname === "/api/auth/me" && request.method === "GET") return user ? json({ok:true,...await wallet(user,env)}) : json({user:null},200);
      if (!user) return json({error:"Vui lòng đăng nhập để tiếp tục.",code:"AUTH_REQUIRED"},401);
      if (url.pathname === "/api/wallet" && request.method === "GET") return json(await wallet(user,env));
      const channelCore = await handleChannels(request,url,user,env);
      if (channelCore) return channelCore;
      const productCore = await handleProductCore(request,url,user,env);
      if (productCore) return productCore;
      if (url.pathname === "/api/rewards/tasks" && request.method === "GET") {
        const rows=await env.DB.prepare("SELECT id,title,description,reward_stars,task_type FROM reward_tasks WHERE active=1 ORDER BY reward_stars DESC").all();
        const claims=await env.DB.prepare("SELECT task_id,status FROM reward_claims WHERE user_id=?").bind(user.id).all();
        return json({tasks:rows.results || [],claims:claims.results || []});
      }
      if (url.pathname === "/api/rewards/claim" && request.method === "POST") return await submitRewardClaim(user,await request.json(),env);
      if (url.pathname.startsWith("/api/admin/claims")) return await adminClaims(request,env);
      if (url.pathname === "/api/rewards/referral" && request.method === "POST") return await claimReferral(user,await request.json(),env);
      if (url.pathname === "/api/chat" && request.method === "POST") return await chat(request,env,user);
    } catch(error) { return json({error:"Lỗi máy chủ.",detail:error.message},500); }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return json({error:"Not found"},404);
  }
};
