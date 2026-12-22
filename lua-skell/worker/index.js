// The build injects ASSETS from the website files. All write routes authorize
// the authenticated Sites identity; client-side checks are presentation only.
const CATEGORIES = ['Família','Amizade','Amor','Trabalho','Outros'];
const PUBLIC_ABOUT = ['Sou Sophia, criadora da Lua Skell. Comecei a fazer roleplay por influência de uma amiga e me apaixonei pela possibilidade de construir histórias com outras pessoas.','Lua é uma personagem que reflete meu carinho pela escrita, pelos estudos e por histórias de família, liderança e recomeços. Quero que ela continue conquistando seu próprio espaço sem perder sua essência.','Este projeto reúne os momentos mais importantes da sua trajetória, seus fragmentos em primeira pessoa e o livro completo.'];
const security = {'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'SAMEORIGIN'};
const safeHeaders = (extra={})=>({...security,...extra});
export function identity(request,env){
  const id=request.headers.get('oai-authenticated-user-id')?.trim();
  const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const owner=String(env.LUA_ADMIN_EMAIL||'').trim().toLowerCase();
  if(!id||!email)return {role:'guest'};
  return {role: owner && email===owner?'admin':'reader',id};
}
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:safeHeaders({'content-type':'application/json; charset=utf-8','cache-control':'no-store'})});}
function redirect(path){return new Response(null,{status:302,headers:safeHeaders({location:path,'cache-control':'no-store'})});}
function signIn(returnTo='/'){return '/signin-with-chatgpt?return_to='+encodeURIComponent(returnTo);}
function asset(path,cache=false){const entry=ASSETS[path];if(!entry)return new Response('Não encontrado.',{status:404,headers:safeHeaders()});const bytes=Uint8Array.from(atob(entry[1]),c=>c.charCodeAt(0));return new Response(bytes,{headers:safeHeaders({'content-type':entry[0],'cache-control':cache?'public, max-age=3600':'private, no-store'})});}
function notice(title,description,action,href,status=200){return new Response('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | Lua RP</title><link rel="stylesheet" href="/css/style.css"></head><body><div class="top"><div class="top-inner"><a class="brand" href="/"><span class="moon-logo">☾</span>lua<span class="brand-dot">.</span></a></div></div><main class="wrap content-section" style="min-height:70vh;max-width:670px"><p class="overline">LUA RP</p><h1>'+title+'</h1><p class="lead">'+description+'</p><a class="button primary" href="'+href+'" target="_top">'+action+'</a></main></body></html>',{status,headers:safeHeaders({'content-type':'text/html; charset=utf-8','cache-control':'no-store'})});}
const publicColumns='id, kind, title, subtitle, category, summary, content, published_at';
const allColumns=publicColumns+', status, created_at, updated_at';
function normalize(body){
  if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Dados inválidos.');
  const take=(key,max,required=false)=>{if(typeof body[key]!=='string')throw Error('Campo inválido: '+key);const v=body[key].trim();if(v.length>max||(required&&!v))throw Error('Revise o campo '+key+'.');return v;};
  const kind=body.kind;if(!['chapter','fragment'].includes(kind))throw Error('Escolha um tipo de história.');
  const status=body.status;if(!['draft','published'].includes(status))throw Error('Estado inválido.');
  const category=body.category;if(!CATEGORIES.includes(category))throw Error('Categoria inválida.');
  const title=take('title',180,true),subtitle=take('subtitle',180),summary=take('summary',600),content=take('content',150000,true);
  return {kind,status,category,title,subtitle,summary,content};
}
async function parseBody(request){if(!request.headers.get('content-type')?.includes('application/json'))throw Error('Envie JSON.');const text=await request.text();if(text.length>800000)throw Error('Texto muito longo.');return normalize(JSON.parse(text));}
function ownsOrigin(request,url){const origin=request.headers.get('origin');return !origin||origin===url.origin;}
async function api(request,env,user,url){
  const path=url.pathname, method=request.method;
  if(path==='/api/session'&&method==='GET')return json({role:user.role,signIn:signIn('/'),signOut:'/signout-with-chatgpt?return_to=%2F'});
  if(path==='/api/stories'&&method==='GET'){
    if(env.LUA_REQUIRE_READER_LOGIN==='true'&&user.role==='guest')return json({error:'Faça login para ler.'},401);
    const {results}=await env.DB.prepare('SELECT '+publicColumns+' FROM stories WHERE status = ? ORDER BY published_at ASC, created_at ASC').bind('published').all();
    return json({stories:results});
  }
  if(!path.startsWith('/api/admin/'))return json({error:'Não encontrado.'},404);
  if(user.role!=='admin')return json({error:'Apenas a administradora pode realizar esta operação.'},user.role==='guest'?401:403);
  if(method!=='GET'&&!ownsOrigin(request,url))return json({error:'Origem inválida.'},403);
  if(path==='/api/admin/stories'&&method==='GET'){
    const {results}=await env.DB.prepare('SELECT '+allColumns+' FROM stories ORDER BY updated_at DESC').all();return json({stories:results});
  }
  if(path==='/api/admin/stories'&&method==='POST'){
    let b;try{b=await parseBody(request);}catch(e){return json({error:e.message||'Dados inválidos.'},400);}
    const id=crypto.randomUUID(),now=new Date().toISOString();
    await env.DB.prepare('INSERT INTO stories (id,kind,title,subtitle,category,summary,content,status,created_at,updated_at,published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,b.kind,b.title,b.subtitle,b.category,b.summary,b.content,b.status,now,now,b.status==='published'?now:null).run();
    return json({id,status:b.status},201);
  }
  const match=path.match(/^\/api\/admin\/stories\/([a-f0-9-]{36})$/);
  if(match&&method==='PUT'){
    let b;try{b=await parseBody(request);}catch(e){return json({error:e.message||'Dados inválidos.'},400);}
    const existing=await env.DB.prepare('SELECT id,published_at FROM stories WHERE id = ?').bind(match[1]).first();
    if(!existing)return json({error:'História não encontrada.'},404);
    const now=new Date().toISOString();
    await env.DB.prepare('UPDATE stories SET kind=?,title=?,subtitle=?,category=?,summary=?,content=?,status=?,updated_at=?,published_at=? WHERE id=?').bind(b.kind,b.title,b.subtitle,b.category,b.summary,b.content,b.status,now,b.status==='published'?(existing.published_at||now):existing.published_at,match[1]).run();
    return json({id:match[1],status:b.status});
  }
  return json({error:'Método ou rota não disponíveis.'},405);
}
export default {async fetch(request,env){
  const url=new URL(request.url),path=url.pathname,user=identity(request,env);
  try{
    if(path.startsWith('/api/'))return await api(request,env,user,url);
    if(!['GET','HEAD'].includes(request.method))return json({error:'Método inválido.'},405);
    if(path==='/admin'||path==='/admin/'){
      if(user.role==='guest')return redirect(signIn('/admin'));
      if(user.role!=='admin')return notice('Acesso restrito','Esta área é exclusiva da administradora. Sua conta de leitor pode acessar todas as histórias publicadas.','Voltar ao site','/',403);
      return asset('/admin.html');
    }
    if(path==='/admin.html'||path==='/js/admin.js'){
      if(user.role!=='admin')return new Response('Acesso restrito.',{status:user.role==='guest'?401:403,headers:safeHeaders({'cache-control':'no-store'})});
      return asset(path);
    }
    // When login is required, neither the HTML nor any story asset is public.
    const nonStoryAsset=path.startsWith('/css/')||path.startsWith('/fonts/')||path.startsWith('/imagens/');
    if(env.LUA_REQUIRE_READER_LOGIN==='true'&&user.role==='guest'&&!nonStoryAsset){
      if(path==='/'||path==='/index.html')return notice('Bem-vindo à história da Lua','Entre com sua conta do ChatGPT para explorar os capítulos e os fragmentos da personagem.','Entrar para ler',signIn('/'));
      return new Response('Faça login para ler.',{status:401,headers:safeHeaders({'cache-control':'no-store'})});
    }
    if(path==='/js/sobre.js'&&env.LUA_PUBLIC_ABOUT!=='true'&&user.role!=='admin')
      return new Response('window.LUA_ABOUT = '+JSON.stringify(PUBLIC_ABOUT)+';',{headers:safeHeaders({'content-type':'text/javascript; charset=utf-8','cache-control':'private, no-store'})});
    return asset(path==='/'?'/index.html':path,nonStoryAsset);
  }catch(e){console.error('Lua RP request failed',e?.message||'unknown');return json({error:'Não foi possível carregar os dados agora. Tente novamente.'},500);}
}};
