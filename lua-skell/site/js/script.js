"use strict";
(async function(){
const roleLink=document.getElementById('accountLink'), adminLink=document.getElementById('adminLink');
let session={role:'guest'};
try {const response=await fetch('/api/session',{credentials:'same-origin'});if(response.ok)session=await response.json();} catch {}
if(session.role==='admin'||session.role==='reader'){
 roleLink.textContent='Sair';roleLink.href=session.signOut||'/signout-with-chatgpt?return_to=%2F';
 adminLink.hidden=session.role!=='admin';
}
let additions=[];
try{const response=await fetch('/api/stories',{credentials:'same-origin'});if(!response.ok)throw Error();const data=await response.json();additions=Array.isArray(data.stories)?data.stories:[];}catch{
 console.warn('Não foi possível carregar histórias adicionais.');
}
for(const story of additions){
 if(story.kind==='chapter'){
  window.LUA_BOOK.push({title:story.title,blocks:story.content.split(/\n\s*\n/).map(t=>t.trim()).filter(Boolean)});
  window.LUA_TIMELINE.push({period:new Date(story.published_at).toLocaleDateString('pt-BR'),title:story.title,description:story.summary||story.subtitle||'Nova história publicada.'});
 }else if(story.kind==='fragment'){
  window.LUA_FRAGMENTS.push({id:'novo-'+story.id,title:story.title,subtitle:story.subtitle,category:story.category,symbol:'✦',color:'#31466b',description:story.summary||story.subtitle||'Um novo fragmento da história da Lua.',chapters:[],text:story.content});
 }
}
document.getElementById('heroCount').textContent=window.LUA_BOOK.length+' capítulos';
document.getElementById('libraryCount').textContent=window.LUA_BOOK.length+' capítulos';

const $=id=>document.getElementById(id);
const fragments=window.LUA_FRAGMENTS, book=window.LUA_BOOK, timeline=window.LUA_TIMELINE;
const categories=["Todos","Família","Amizade","Amor","Trabalho",...(fragments.some(f=>f.category==="Outros")?["Outros"]:[])];
const storage={
  get(key,fallback){try {return JSON.parse(localStorage.getItem("lua-rp:"+key))??fallback;}catch{return fallback;}},
  set(key,value){try {localStorage.setItem("lua-rp:"+key,JSON.stringify(value));return true;}catch{return false;}}
};
let activeFilter="Todos", currentChapter=1, textSize=Number(storage.get("textSize",1.125)), toastTimer;
let suggestions=storage.get("suggestions",[]);if(!Array.isArray(suggestions))suggestions=[];
let reading=storage.get("reading",{});if(!reading||typeof reading!=="object")reading={};
let readSet=new Set(Array.isArray(reading.visited)?reading.visited.filter(n=>Number.isInteger(n)&&n>0&&n<=book.length):[]);
let lastChapter=Number.isInteger(reading.last)&&reading.last>0&&reading.last<=book.length?reading.last:0;
let savedChapter=Number.isInteger(reading.saved)&&reading.saved>0&&reading.saved<=book.length?reading.saved:0;
function el(tag,cls,content){const node=document.createElement(tag);if(cls)node.className=cls;if(content!==undefined)node.textContent=content;return node;}
function link(href,cls,title){const a=el("a",cls,title);a.href=href;return a;}
function toast(message){$("toast").textContent=message;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,2800);}
function size(n){textSize=Math.min(1.45,Math.max(.95,n||1.125));document.documentElement.style.setProperty("--reading",textSize+"rem");storage.set("textSize",textSize);}
size(textSize);
function banner(f){const d=el("div","fragment-banner");d.style.setProperty("--banner",f.color);const i=el("span","fragment-symbol",f.symbol);i.setAttribute("aria-hidden","true");d.append(i);return d;}
function card(f){const a=link("#historia-"+f.id,"fragment-card");a.append(banner(f));const c=el("div","fragment-card-content");c.append(el("div","category",f.category),el("h3","",f.title),el("p","",f.description),el("span","card-meta","Ler fragmento"));a.append(c);return a;}
function renderCards(){const container=$("allCards");container.replaceChildren();fragments.filter(f=>activeFilter==="Todos"||f.category===activeFilter).forEach(f=>container.append(card(f)));Array.from($("filterRow").children).forEach(b=>{let on=b.textContent===activeFilter;b.classList.toggle("active",on);b.setAttribute("aria-pressed",on);});}
categories.forEach(t=>{const b=el("button","filter",t);b.type="button";b.addEventListener("click",()=>{activeFilter=t;renderCards();});$("filterRow").append(b);});
const featured=fragments.filter(f=>f.id.startsWith('novo-')).slice(-3).reverse();const classics=["luiza","skells","samara","filhos","linn","aurora"].map(id=>fragments.find(f=>f.id===id));[...featured,...classics].slice(0,6).forEach(f=>$("featuredCards").append(card(f)));
renderCards();
const heroes=[
 {title:"Entre sobreviver<br>e <em>viver.</em>",description:"Da menina da Bolívia à mulher que construiu sua própria família. Uma história sobre amor, escolhas, recomeços e pertencimento.",href:"#fragmentos",label:"Conhecer a história"},
 {title:"A família que<br><em>escolheu ficar.</em>",description:"Os Skells, Luiza e os laços que mostraram a Lua que pertencer também pode ser uma escolha.",href:"#historia-skells",label:"Conhecer os Skells"},
 {title:"O mais improvável<br>dos <em>amores.</em>",description:"Aurora, os filhos e a história de duas mulheres que aprenderam a enxergar uma à outra de verdade.",href:"#historia-aurora",label:"Conhecer Luora"}
];
let heroIndex=0;
heroes.forEach((h,i)=>{const b=el("button","",undefined);b.type="button";b.setAttribute("aria-label","Destaque "+(i+1));b.addEventListener("click",()=>showHero(i));$("heroDots").append(b);});
function showHero(n){heroIndex=(n+heroes.length)%heroes.length;const h=heroes[heroIndex];$("heroTitle").innerHTML=h.title;$("heroDescription").textContent=h.description;$("heroLink").textContent=h.label;$("heroLink").href=h.href;Array.from($("heroDots").children).forEach((b,i)=>{b.classList.toggle("on",i===heroIndex);b.setAttribute("aria-pressed",i===heroIndex);});}
$("heroPrev").onclick=()=>showHero(heroIndex-1);$("heroNext").onclick=()=>showHero(heroIndex+1);showHero(0);
timeline.forEach((t,i)=>{if(i===16)appendRecovery();const d=el("article","timeline-item");d.append(el("time","",t.period),el("h3","",t.title),el("p","",t.description),link("#capitulo-"+(i+1),"text-link","Ler capítulo "+(i+1)));$("timeline").append(d);});
function appendRecovery(){const now=el("article","timeline-item");now.append(el("time","","Após o acidente"),el("h3","","Acordar e recomeçar"),el("p","","Lua acorda do coma. Liam e Victor seguem estáveis nas incubadoras, e a família se organiza para a volta à cidade."));$("timeline").append(now);}if(timeline.length===16)appendRecovery();
window.LUA_ABOUT.forEach(t=>$("aboutText").append(el("p","",t)));
function saveReading(){return storage.set("reading",{visited:[...readSet],last:lastChapter,saved:savedChapter});}
function normalize(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function renderChapters(){const query=normalize($("chapterSearch").value.trim()),container=$("chapterList");container.replaceChildren();book.forEach((c,i)=>{if(query&&!normalize(c.title+" "+c.blocks.join(" ")).includes(query))return;const a=link("#capitulo-"+(i+1),"chapter-link");a.append(el("span","chapter-no",String(i+1).padStart(2,"0")),el("span","chapter-name",c.title));if(savedChapter===i+1)a.append(el("span","read-mark","Salvo"));else if(readSet.has(i+1))a.append(el("span","read-mark","Visitado"));container.append(a);});if(!container.children.length)container.append(el("p","","Nenhum capítulo encontrado. Tente outra palavra."));const n=savedChapter||lastChapter||1;$("continueReading").href="#capitulo-"+n;$("continueReading").textContent=savedChapter||lastChapter?"Continuar no capítulo "+n:"Começar a leitura";$("progressText").textContent=readSet.size?readSet.size+" de "+book.length+" capítulos visitados.":"Seu progresso de leitura será salvo neste navegador.";}
$("chapterSearch").addEventListener("input",renderChapters);
function fragmentPage(id){const n=fragments.findIndex(f=>f.id===id);if(n<0)return false;const f=fragments[n],a=$("fragmentArticle");a.replaceChildren(banner(f),el("p","overline",f.category+" · Na visão da Lua"),el("h1","",f.title),el("p","byline",f.subtitle));f.text.trim().split(/\n\s*\n/).filter(Boolean).forEach(t=>a.append(el("p","",t)));const refs=el("div","reading-nav");f.chapters.forEach(ch=>refs.append(link("#capitulo-"+ch,"text-link","Capítulo "+ch+" do livro")));if(f.chapters.length)a.append(refs);const nav=$("fragmentNav");nav.replaceChildren();if(n>0)nav.append(link("#historia-"+fragments[n-1].id,"button secondary","Fragmento anterior"));if(n<fragments.length-1)nav.append(link("#historia-"+fragments[n+1].id,"button primary","Próximo fragmento"));return true;}
function chapterPage(number){if(!Number.isInteger(number)||number<1||number>book.length)return false;currentChapter=number;lastChapter=number;readSet.add(number);saveReading();const c=book[number-1],a=$("chapterArticle");a.replaceChildren(el("p","overline","CAPÍTULO "+String(number).padStart(2,"0")),el("h1","",c.title),el("p","byline","Lua Nogueira · A história de Lua Skell"));c.blocks.forEach(b=>{if(b.startsWith("## "))a.append(el("h2","",b.slice(3)));else a.append(el("p",b.startsWith("— ")?"dialogue":"",b));});const nav=$("chapterNav");nav.replaceChildren();if(number>1)nav.append(link("#capitulo-"+(number-1),"button secondary","Capítulo anterior"));if(number<book.length)nav.append(link("#capitulo-"+(number+1),"button primary","Próximo capítulo"));else nav.append(link("#livro","button primary","Voltar ao sumário"));$("bookmark").textContent=savedChapter===number?"Leitura salva":"Salvar leitura";return true;}
$("smaller").onclick=()=>size(textSize-.075);$("larger").onclick=()=>size(textSize+.075);
$("bookmark").onclick=()=>{savedChapter=currentChapter;lastChapter=currentChapter;const ok=saveReading();$("bookmark").textContent=ok?"Leitura salva":"Salvar leitura";toast(ok?"Leitura salva neste navegador.":"Não foi possível salvar neste navegador.");};
function renderSuggestions(){const c=$("suggestionList");c.replaceChildren();$("exportSuggestions").disabled=!suggestions.length;if(!suggestions.length){c.append(el("p","small","Nenhuma ideia salva ainda."));return;}suggestions.forEach((item,i)=>{const d=el("article","saved-idea"),actions=el("div","idea-actions");d.append(el("h3","",item.name||"Anônimo"),el("div","small",new Date(item.date).toLocaleDateString("pt-BR")),el("p","",item.text));const b=el("button","button secondary compact","Copiar ideia");b.type="button";b.onclick=async()=>{try{await navigator.clipboard.writeText(item.text);toast("Ideia copiada.");}catch{toast("Não foi possível copiar. Selecione o texto para copiar.");}};const del=el("button","button secondary compact","Excluir");del.type="button";del.onclick=()=>{if(!confirm("Excluir esta sugestão?"))return;suggestions.splice(i,1);storage.set("suggestions",suggestions);renderSuggestions();};actions.append(b,del);d.append(actions);c.append(d);});}
$("suggestionForm").onsubmit=e=>{e.preventDefault();const t=$("suggestionText").value.trim(),n=$("suggestionName").value.trim();if(!t){$("suggestionMessage").textContent="Escreva uma ideia antes de salvar.";return;}suggestions.unshift({name:n,text:t,date:new Date().toISOString()});if(!storage.set("suggestions",suggestions)){$("suggestionMessage").textContent="Seu navegador não permitiu salvar. Você ainda pode baixar a ideia."; }else{$("suggestionMessage").textContent="Sua ideia foi salva neste navegador.";}$("suggestionText").value="";renderSuggestions();};
$("exportSuggestions").onclick=()=>{if(!suggestions.length)return;const content=suggestions.map(s=>(s.name||"Anônimo")+" — "+new Date(s.date).toLocaleDateString("pt-BR")+"\n"+s.text).join("\n\n---\n\n"),url=URL.createObjectURL(new Blob([content],{type:"text/plain;charset=utf-8"}));const a=link(url,"","");a.download="sugestoes-de-rp.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);};renderSuggestions();
function navOpen(open){$("nav").classList.toggle("open",open);$("menuButton").setAttribute("aria-expanded",open);}
$("menuButton").onclick=()=>navOpen(!$("nav").classList.contains("open"));
function route(){const hash=location.hash.slice(1)||"home";let page=hash,nav=hash;
 if(hash.startsWith("historia-")){page=fragmentPage(hash.slice(9))?"fragmento":"fragmentos";nav="fragmentos";}
 else if(hash.startsWith("capitulo-")){page=chapterPage(Number(hash.slice(9)))?"capitulo":"livro";nav="livro";}
 else if(!["home","fragmentos","cronologia","livro","sobre","sugestoes"].includes(hash)){page=nav="home";}
 if(page==="livro")renderChapters();
 document.querySelectorAll(".view").forEach(v=>v.hidden=v.id!=="v-"+page);
 document.querySelectorAll("[data-nav]").forEach(a=>{const on=a.dataset.nav===nav;a.classList.toggle("active",on);if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 navOpen(false);const current=$("v-"+page);const h=current.querySelector("h1");document.title=(page==="home"?"Lua RP — A história de Lua Skell":(h?.textContent||"Lua RP")+" | Lua RP");window.scrollTo(0,0);
}
window.addEventListener("hashchange",route);route();

})();
