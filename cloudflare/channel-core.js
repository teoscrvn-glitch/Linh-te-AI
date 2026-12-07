const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const id=()=>crypto.randomUUID().replaceAll("-","");
const platforms=["telegram","messenger","zalo","discord","tiktok"];
export async function handleChannels(request,url,user,env){
 const db=env.DB;
 if(url.pathname==="/api/channels"&&request.method==="GET"){
  const rows=await db.prepare("SELECT platform,display_name,external_account_id,connection_status,last_event_at FROM channel_accounts WHERE owner_user_id=? ORDER BY platform").bind(user.id).all();
  const by=new Map((rows.results||[]).map(x=>[x.platform,x]));
  return json({channels:platforms.map(platform=>by.get(platform)||{platform,display_name:platform,connection_status:"not_connected"})});
 }
 if(url.pathname==="/api/channels"&&request.method==="POST"){
  const b=await request.json(),platform=String(b.platform||"");
  if(!platforms.includes(platform))return json({error:"Nền tảng không hợp lệ."},400);
  const name=String(b.displayName||platform).trim().slice(0,100);
  const externalId=String(b.externalAccountId||"").trim().slice(0,200)||null;
  const existing=await db.prepare("SELECT id FROM channel_accounts WHERE owner_user_id=? AND platform=? AND ifnull(external_account_id,'')=ifnull(?,'')").bind(user.id,platform,externalId).first();
  if(existing)return json({error:"Kênh này đã được thêm."},409);
  const channelId=id();
  await db.prepare("INSERT INTO channel_accounts(id,owner_user_id,platform,display_name,external_account_id,connection_status) VALUES(?,?,?,?,?,'pending')").bind(channelId,user.id,platform,name,externalId).run();
  return json({ok:true,id:channelId,status:"pending",message:"Đã tạo cấu hình kênh. Cần OAuth/token và webhook chính thức trước khi có thể nhận/gửi tin."},201);
 }
 if(url.pathname==="/api/support/conversations"&&request.method==="GET"){
  const rows=await db.prepare("SELECT c.id,c.platform,c.external_conversation_id,c.external_customer_id,c.customer_display_name,c.status,c.intent,c.priority,c.last_message_at,a.display_name AS channel_name FROM channel_conversations c JOIN channel_accounts a ON a.id=c.channel_account_id WHERE a.owner_user_id=? ORDER BY c.last_message_at DESC LIMIT 100").bind(user.id).all();
  return json({conversations:rows.results||[]});
 }
 if(url.pathname.startsWith("/api/support/conversations/")&&request.method==="GET"){
  const cid=url.pathname.split("/").pop();
  const conv=await db.prepare("SELECT c.* FROM channel_conversations c JOIN channel_accounts a ON a.id=c.channel_account_id WHERE c.id=? AND a.owner_user_id=?").bind(cid,user.id).first();
  if(!conv)return json({error:"Không tìm thấy hội thoại."},404);
  const rows=await db.prepare("SELECT id,direction,sender_type,content_type,content,delivery_status,created_at FROM channel_messages WHERE conversation_id=? ORDER BY created_at LIMIT 300").bind(cid).all();
  return json({conversation:conv,messages:rows.results||[]});
 }
 if(url.pathname.startsWith("/api/support/conversations/")&&url.pathname.endsWith("/handoff")&&request.method==="POST"){
  const cid=url.pathname.split("/")[4],b=await request.json(),reason=String(b.reason||"Khách cần nhân viên hỗ trợ").slice(0,500);
  const conv=await db.prepare("SELECT c.id FROM channel_conversations c JOIN channel_accounts a ON a.id=c.channel_account_id WHERE c.id=? AND a.owner_user_id=?").bind(cid,user.id).first();
  if(!conv)return json({error:"Không tìm thấy hội thoại."},404);
  await db.batch([db.prepare("UPDATE channel_conversations SET status='human_active',updated_at=unixepoch() WHERE id=?").bind(cid),db.prepare("INSERT INTO channel_handoffs(id,conversation_id,reason,status) VALUES(?,?,?,'open')").bind(id(),cid,reason)]);
  return json({ok:true,status:"human_active"});
 }
 if(url.pathname.startsWith("/api/support/conversations/")&&url.pathname.endsWith("/resume")&&request.method==="POST"){
  const cid=url.pathname.split("/")[4];
  const conv=await db.prepare("SELECT c.id FROM channel_conversations c JOIN channel_accounts a ON a.id=c.channel_account_id WHERE c.id=? AND a.owner_user_id=?").bind(cid,user.id).first();
  if(!conv)return json({error:"Không tìm thấy hội thoại."},404);
  await db.prepare("UPDATE channel_conversations SET status='ai_active',updated_at=unixepoch() WHERE id=?").bind(cid).run();
  return json({ok:true,status:"ai_active"});
 }
 if(url.pathname==="/api/support/knowledge"&&request.method==="GET"){
  const rows=await db.prepare("SELECT id,title,content,source_url,active,updated_at FROM channel_knowledge WHERE owner_user_id=? ORDER BY updated_at DESC").bind(user.id).all();return json({articles:rows.results||[]});
 }
 if(url.pathname==="/api/support/knowledge"&&request.method==="POST"){
  const b=await request.json(),title=String(b.title||"").trim().slice(0,160),content=String(b.content||"").trim().slice(0,12000);
  if(!title||!content)return json({error:"Cần tiêu đề và nội dung."},400);
  const aid=id();await db.prepare("INSERT INTO channel_knowledge(id,owner_user_id,title,content,source_url) VALUES(?,?,?,?,?)").bind(aid,user.id,title,content,String(b.sourceUrl||"").slice(0,500)||null).run();return json({ok:true,id:aid},201);
 }
 if(url.pathname.startsWith("/api/support/knowledge/")&&request.method==="DELETE"){
  const aid=url.pathname.split("/").pop();await db.prepare("DELETE FROM channel_knowledge WHERE id=? AND owner_user_id=?").bind(aid,user.id).run();return json({ok:true});
 }
 return null;
}
