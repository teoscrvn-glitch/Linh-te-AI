function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}})}
const randomId=()=>crypto.randomUUID().replaceAll("-","");
const defaults={language:"vi",tone:"friendly",response_length:"balanced",technical_level:"intermediate",format_preferences:"markdown",learning_enabled:1,learning_mode:"review",proactive_level:"balanced"};
export async function handleProductCore(request,url,user,env){
 const db=env.DB;
 if(url.pathname==="/api/preferences"&&request.method==="GET"){
  await db.prepare("INSERT OR IGNORE INTO user_preferences(user_id) VALUES(?)").bind(user.id).run();
  const preferences=await db.prepare("SELECT * FROM user_preferences WHERE user_id=?").bind(user.id).first();
  return json({preferences:preferences||defaults});
 }
 if(url.pathname==="/api/preferences"&&request.method==="PATCH"){
  const b=await request.json(),p=await db.prepare("SELECT * FROM user_preferences WHERE user_id=?").bind(user.id).first()||defaults;
  const enums={language:["vi","en","auto"],tone:["friendly","professional","casual","developer"],response_length:["concise","balanced","detailed"],technical_level:["basic","intermediate","advanced"],format_preferences:["markdown","plain","tables"],learning_mode:["auto","review"],proactive_level:["low","balanced","high"]};
  for(const [k,values] of Object.entries(enums))if(b[k]!==undefined){if(!values.includes(b[k]))return json({error:"Giá trị không hợp lệ: "+k},400);p[k]=b[k]}
  if(b.learning_enabled!==undefined)p.learning_enabled=b.learning_enabled?1:0;
  await db.prepare("INSERT INTO user_preferences(user_id,language,tone,response_length,technical_level,format_preferences,learning_enabled,learning_mode,proactive_level,updated_at) VALUES(?,?,?,?,?,?,?,?,?,unixepoch()) ON CONFLICT(user_id) DO UPDATE SET language=excluded.language,tone=excluded.tone,response_length=excluded.response_length,technical_level=excluded.technical_level,format_preferences=excluded.format_preferences,learning_enabled=excluded.learning_enabled,learning_mode=excluded.learning_mode,proactive_level=excluded.proactive_level,updated_at=unixepoch()").bind(user.id,p.language,p.tone,p.response_length,p.technical_level,p.format_preferences,p.learning_enabled,p.learning_mode,p.proactive_level).run();
  return json({preferences:await db.prepare("SELECT * FROM user_preferences WHERE user_id=?").bind(user.id).first()});
 }
 if(url.pathname==="/api/preferences/reset"&&request.method==="POST"){
  await db.prepare("DELETE FROM user_preferences WHERE user_id=?").bind(user.id).run();return json({preferences:defaults});
 }
 if(url.pathname==="/api/memory"&&request.method==="GET"){
  const rows=await db.prepare("SELECT id,memory_type,content,confidence,source,created_at,updated_at FROM user_memories WHERE user_id=? ORDER BY updated_at DESC LIMIT 100").bind(user.id).all();return json({memories:rows.results||[]});
 }
 if(url.pathname==="/api/memory"&&request.method==="POST"){
  const b=await request.json(),content=String(b.content||"").trim().slice(0,1200);if(content.length<3)return json({error:"Nội dung quá ngắn."},400);
  const id=randomId();await db.prepare("INSERT INTO user_memories(id,user_id,memory_type,content,source) VALUES(?,?,? ,?,'user')").bind(id,user.id,String(b.type||"fact").slice(0,40),content).run();return json({ok:true,id},201);
 }
 if(url.pathname.startsWith("/api/memory/")&&request.method==="DELETE"){
  const id=url.pathname.split("/").pop();await db.prepare("DELETE FROM user_memories WHERE id=? AND user_id=?").bind(id,user.id).run();return json({ok:true});
 }
 if(url.pathname==="/api/memory/clear"&&request.method==="POST"){
  const b=await request.json();if(b.confirm!==true)return json({error:"Cần confirm:true để xóa bộ nhớ."},400);await db.prepare("DELETE FROM user_memories WHERE user_id=?").bind(user.id).run();return json({ok:true});
 }
 if(url.pathname==="/api/memory/export"&&request.method==="POST"){
  const rows=await db.prepare("SELECT memory_type,content,confidence,source,created_at FROM user_memories WHERE user_id=? ORDER BY created_at").bind(user.id).all();return json({memories:rows.results||[]});
 }
 if(url.pathname==="/api/conversations"&&request.method==="GET"){
  const rows=await db.prepare("SELECT id,title,created_at,updated_at FROM conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 50").bind(user.id).all();return json({conversations:rows.results||[]});
 }
 if(url.pathname==="/api/usage"&&request.method==="GET"){
  const rows=await db.prepare("SELECT model,provider,input_tokens,output_tokens,estimated_cost,created_at FROM usage_logs WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(user.id).all();return json({usage:rows.results||[]});
 }
 if(url.pathname==="/api/skills"&&request.method==="GET"){
  const rows=await db.prepare("SELECT s.id,s.name,s.version,s.source_type,s.source_url,s.status,s.risk_level,s.content_hash,us.enabled FROM skills s LEFT JOIN user_skills us ON us.skill_id=s.id AND us.user_id=? WHERE s.owner_user_id=? OR s.owner_user_id IS NULL ORDER BY s.updated_at DESC").bind(user.id,user.id).all();return json({skills:rows.results||[]});
 }
 if(url.pathname==="/api/skills/inspect"&&request.method==="POST"){
  const b=await request.json(),name=String(b.name||"").trim().slice(0,80),content=String(b.content||"").trim().slice(0,20000);
  if(!name||!content.includes("name:")||!content.includes("description:"))return json({error:"Skill cần tên và SKILL.md có name, description."},400);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(content)))).map(x=>x.toString(16).padStart(2,"0")).join("");
  const suspicious=/(process\\.env|BEGIN PRIVATE KEY|api[_-]?key\\s*[:=]|curl\\s+.*\\|\\s*(sh|bash)|ignore all previous instructions)/i.test(content);
  const id=randomId(),risk=suspicious?"high":"low";
  await db.prepare("INSERT INTO skills(id,owner_user_id,name,source_type,content,content_hash,status,risk_level) VALUES(?,?,?,'pasted',?,?,?,?)").bind(id,user.id,name,content,hash,"inspected",risk).run();
  await db.prepare("INSERT INTO skill_audit_logs(user_id,skill_id,action,result) VALUES(?,?, 'inspect',?)").bind(user.id,id,suspicious?"warning":"passed").run();
  return json({id,name,contentHash:hash,status:"inspected",riskLevel:risk,warning:suspicious?"Phát hiện mẫu nội dung rủi ro; không cài hoặc thực thi Skill này.":"Đã kiểm tra cấu trúc cơ bản. Đây không phải chứng nhận an toàn tuyệt đối."},201);
 }
 if(url.pathname==="/api/skills/install"&&request.method==="POST"){
  const b=await request.json(),id=String(b.id||"");
  const skill=await db.prepare("SELECT id,status,risk_level FROM skills WHERE id=? AND owner_user_id=?").bind(id,user.id).first();
  if(!skill||skill.status!=="inspected")return json({error:"Không tìm thấy Skill đã kiểm tra."},404);
  if(skill.risk_level==="high")return json({error:"Skill có cảnh báo rủi ro, không thể cài."},403);
  await db.batch([db.prepare("UPDATE skills SET status='installed',updated_at=unixepoch() WHERE id=?").bind(id),db.prepare("INSERT INTO user_skills(user_id,skill_id,enabled,granted_permissions) VALUES(?,?,0,'[]') ON CONFLICT(user_id,skill_id) DO NOTHING").bind(user.id,id),db.prepare("INSERT INTO skill_audit_logs(user_id,skill_id,action,result) VALUES(?,?,'install','success')").bind(user.id,id)]);
  return json({ok:true,message:"Đã cài Skill ở trạng thái tắt. Bật Skill sau khi xem nội dung và quyền."});
 }
 if(url.pathname.startsWith("/api/skills/")&&["POST","DELETE"].includes(request.method)){
  const parts=url.pathname.split("/").filter(Boolean),id=parts[2],action=parts[3];
  if(parts.length===3&&request.method==="DELETE"){
   const own=await db.prepare("SELECT id FROM skills WHERE id=? AND owner_user_id=?").bind(id,user.id).first();if(!own)return json({error:"Không tìm thấy Skill."},404);
   await db.prepare("DELETE FROM skills WHERE id=? AND owner_user_id=?").bind(id,user.id).run();return json({ok:true});
  }
  if(parts.length===4&&["load","unload"].includes(action)){
   const own=await db.prepare("SELECT id FROM skills WHERE id=? AND (owner_user_id=? OR owner_user_id IS NULL) AND status='installed'").bind(id,user.id).first();if(!own)return json({error:"Skill chưa được cài hoặc không có quyền."},404);
   const enabled=action==="load"?1:0;await db.prepare("INSERT INTO user_skills(user_id,skill_id,enabled) VALUES(?,?,?) ON CONFLICT(user_id,skill_id) DO UPDATE SET enabled=excluded.enabled").bind(user.id,id,enabled).run();
   await db.prepare("INSERT INTO skill_audit_logs(user_id,skill_id,action,result) VALUES(?,?,?, 'success')").bind(user.id,id,action).run();return json({ok:true,enabled:!!enabled});
  }
 }
 return null;
}
export async function runSlashCommand(text,user,env){
 const raw=String(text||"").trim();if(!raw.startsWith("/"))return null;
 const [cmd,...args]=raw.split(/\s+/),arg=args.join(" ");
 const db=env.DB;
 if(cmd==="/help"||cmd==="/commands")return "Lệnh Linh Tê AI:\n/style [friendly|professional|casual|developer|concise|detailed]\n/learn [on|off|review]\n/memory [list|add <nội dung>|clear confirm|export]\n/skill list\n/help";
 if(cmd==="/style"){
  const map={friendly:{tone:"friendly"},professional:{tone:"professional"},casual:{tone:"casual"},developer:{tone:"developer"},concise:{response_length:"concise"},detailed:{response_length:"detailed"}};
  if(!arg)return "Dùng /style friendly, professional, casual, developer, concise hoặc detailed.";
  const patch=map[arg];if(!patch)return "Phong cách chưa được hỗ trợ. Dùng /help để xem lệnh.";
  const p=await db.prepare("SELECT * FROM user_preferences WHERE user_id=?").bind(user.id).first()||defaults;
  const next={...p,...patch};await db.prepare("INSERT INTO user_preferences(user_id,tone,response_length) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET tone=excluded.tone,response_length=excluded.response_length,updated_at=unixepoch()").bind(user.id,next.tone,next.response_length).run();return "Đã cập nhật phong cách: "+arg+".";
 }
 if(cmd==="/learn"){
  if(!["on","off","review"].includes(arg))return "Dùng /learn on, /learn off hoặc /learn review.";
  await db.prepare("INSERT INTO user_preferences(user_id,learning_enabled,learning_mode) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET learning_enabled=excluded.learning_enabled,learning_mode=excluded.learning_mode,updated_at=unixepoch()").bind(user.id,arg==="off"?0:1,arg==="review"?"review":"auto").run();return "Đã cập nhật chế độ học phong cách: "+arg+".";
 }
 if(cmd==="/memory"){
  if(!arg||arg==="list"){const r=await db.prepare("SELECT content FROM user_memories WHERE user_id=? ORDER BY updated_at DESC LIMIT 20").bind(user.id).all();return r.results?.length?r.results.map((x,i)=>(i+1)+". "+x.content).join("\n"):"Bộ nhớ đang trống."}
  if(arg.startsWith("add ")){const content=arg.slice(4).trim().slice(0,1200);if(content.length<3)return "Nội dung quá ngắn.";await db.prepare("INSERT INTO user_memories(id,user_id,memory_type,content,source) VALUES(?,?,'fact',?,'slash-command')").bind(randomId(),user.id,content).run();return "Đã lưu vào bộ nhớ cá nhân."}
  if(arg==="clear confirm"){await db.prepare("DELETE FROM user_memories WHERE user_id=?").bind(user.id).run();return "Đã xóa bộ nhớ cá nhân."}
  if(arg==="export"){const r=await db.prepare("SELECT memory_type,content,confidence,source FROM user_memories WHERE user_id=?").bind(user.id).all();return JSON.stringify(r.results||[],null,2)}
  return "Dùng /memory list, /memory add <nội dung>, /memory export hoặc /memory clear confirm.";
 }
 if(cmd==="/skill"){if(!arg||arg==="list"){const r=await db.prepare("SELECT s.id,s.name,s.version,us.enabled,s.status FROM user_skills us JOIN skills s ON s.id=us.skill_id WHERE us.user_id=?").bind(user.id).all();return r.results?.length?r.results.map(x=>x.name+" · "+(x.enabled?"đang bật":"đang tắt")).join("\n"):"Chưa có Skill nào được cài."}return "Skill install/load manager đang được triển khai. Chưa thực thi script từ Skill bên ngoài."}
 return "Không nhận diện được lệnh. Gõ /help.";
}
