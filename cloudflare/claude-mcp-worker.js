const PROTOCOL_VERSION="2025-03-26";
const SERVER={name:"linh-te-ai-cloud-mcp",version:"1.0.0"};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const rpc=(id,result)=>json({jsonrpc:"2.0",id,result});
const fail=(id,code,message)=>json({jsonrpc:"2.0",id,error:{code,message}});
const textResult=value=>({content:[{type:"text",text:typeof value==="string"?value:JSON.stringify(value,null,2)}]});
function safeEqual(a,b){if(!a||!b||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
const tools=[
 {name:"linh_te_ai_health",description:"Check Linh Te AI Cloudflare Worker and Workers AI binding availability.",inputSchema:{type:"object",properties:{},additionalProperties:false}},
 {name:"linh_te_ai_models",description:"List the models configured for Linh Te AI Workers AI.",inputSchema:{type:"object",properties:{},additionalProperties:false}},
 {name:"linh_te_ai_chat",description:"Send a prompt to Linh Te AI using Cloudflare Workers AI. Use for drafting, analysis, coding and Vietnamese customer-support response suggestions. Does not access a user's private account or send messages to social platforms.",inputSchema:{type:"object",properties:{prompt:{type:"string",minLength:1,maxLength:12000},system:{type:"string",maxLength:4000},model:{type:"string",maxLength:160}},required:["prompt"],additionalProperties:false}}
];
async function invoke(name,args,env){
 if(name==="linh_te_ai_health")return textResult({ok:true,service:SERVER.name,version:SERVER.version,workersAI:!!env.AI});
 if(name==="linh_te_ai_models"){const models=(env.AI_MODELS||"@cf/meta/llama-3.3-70b-instruct-fp8-fast").split(",").map(x=>x.trim()).filter(Boolean);return textResult({provider:"Cloudflare Workers AI",models});}
 if(name==="linh_te_ai_chat"){
  if(!env.AI)throw Error("Workers AI binding AI is not configured.");
  const models=(env.AI_MODELS||"@cf/meta/llama-3.3-70b-instruct-fp8-fast").split(",").map(x=>x.trim()).filter(Boolean);
  const model=String(args.model||models[0]);if(!models.includes(model))throw Error("Model is not enabled.");
  const messages=[];if(args.system)messages.push({role:"system",content:String(args.system).slice(0,4000)});
  messages.push({role:"user",content:String(args.prompt).slice(0,12000)});
  const out=await env.AI.run(model,{messages,max_tokens:1400});
  const answer=out?.response||out?.choices?.[0]?.message?.content||out?.output_text||"";
  if(!answer)throw Error("Workers AI returned no text.");
  return textResult({model,answer});
 }
 throw Error("Unknown tool.");
}
export async function handleClaudeMcp(request,env){
 const url=new URL(request.url);
 if(request.method==="GET"&&url.pathname==="/health")return json({ok:true,service:SERVER.name,version:SERVER.version});
 if(url.pathname!=="/mcp"||request.method!=="POST")return json({error:"POST /mcp required"},404);
 const expected=env.MCP_ACCESS_TOKEN||"";
 const supplied=(request.headers.get("authorization")||"").replace(/^Bearer\\s+/i,"");
 if(!safeEqual(supplied,expected))return json({error:"Unauthorized"},401,{"www-authenticate":"Bearer"});
 let body;try{body=await request.json()}catch{return fail(null,-32700,"Parse error")}
 if(body?.jsonrpc!=="2.0"||typeof body.method!=="string")return fail(body?.id??null,-32600,"Invalid Request");
 if(body.method==="notifications/initialized"||body.method.startsWith("notifications/"))return new Response(null,{status:202});
 const id=body.id??null;
 if(body.method==="initialize")return rpc(id,{protocolVersion:PROTOCOL_VERSION,capabilities:{tools:{listChanged:false}},serverInfo:SERVER,instructions:"Use Linh Te AI tools for cloud AI text generation. These tools do not send messages to customer platforms or access private customer data."});
 if(body.method==="ping")return rpc(id,{});
 if(body.method==="tools/list")return rpc(id,{tools});
 if(body.method==="tools/call"){try{return rpc(id,await invoke(body.params?.name,body.params?.arguments||{},env))}catch(e){return rpc(id,{isError:true,content:[{type:"text",text:e.message||"Tool failed"}]})}}
 return fail(id,-32601,"Method not found");
}};

export default {fetch:handleClaudeMcp};
