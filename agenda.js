(function(){
'use strict';
if(!window.TSL||!document.getElementById('bk'))return;
var PHONE=window.TSL.PHONE,esc=window.TSL.esc,clean=window.TSL.clean;
/* =====================================================================
   AGENDA — configuração (editar aqui)
   - diasServico: dias da semana com atendimento (0=dom ... 6=sáb)
   - ocupados: "AAAA-MM-DD": ["manha","tarde","dia","almoco","jantar","noite"] ou ["*"] (dia todo)
   - bloqueados: datas sem atendimento nenhum
   - disponibilidadeUrl: endpoint (ex.: n8n lendo o Google Agenda) que devolve
     {"ocupados":{...},"bloqueados":[...]} — fica ativo quando o site estiver hospedado
   - webhook: endpoint que recebe cada agendamento (ex.: n8n -> cria evento no Google
     Agenda + envia WhatsApp para a Vera automaticamente)
   ===================================================================== */
const AGENDA={
  diasServico:[1,2,3,4,5,6],
  diasEvento:[0,1,2,3,4,5,6],
  antecedenciaDias:1,
  janelaDias:90,
  ocupados:Object.create(null),
  bloqueados:["2026-12-25","2027-01-01"],
  disponibilidadeUrl:"",
  webhook:""
};
/* SEGURANÇA: nunca coloque senha, token ou chave neste arquivo; tudo aqui é público.
   O webhook deve ser HTTPS e validar/limitar as requisições do lado do servidor. */
const SERVICOS=[
  {id:"limpeza",nome:"Diária de limpeza",sub:"Casa ou apartamento",tipo:"limpeza"},
  {id:"pesada",nome:"Limpeza pós-obra",sub:"Grossa ou grossa + fina",tipo:"limpeza"},
  {id:"mudanca",nome:"Mudança completa",sub:"Embalar, transportar, montar",tipo:"mudanca"},
  {id:"comercial",nome:"Escritório / comércio",sub:"Ou casa de temporada",tipo:"limpeza"},
  {id:"marmitas",nome:"Marmitas congeladas",sub:"Para 15 ou 30 dias",tipo:"entrega"},
  {id:"cozinha",nome:"Cozinha no dia",sub:"Almoço ou jantar",tipo:"cozinha"},
  {id:"evento",nome:"Evento / ceia",sub:"Até 100 convidados",tipo:"evento"},
  {id:"pet",nome:"Cuidado com pets",sub:"Passeio ou hospedagem",tipo:"pet"}
]; SERVICOS.forEach(Object.freeze); Object.freeze(SERVICOS);
const PERIODOS={
  limpeza:[{id:"manha",n:"Manhã",h:"a partir das 8h"},{id:"tarde",n:"Tarde",h:"a partir das 13h"},{id:"dia",n:"Dia inteiro",h:"8h às 17h"}],
  cozinha:[{id:"almoco",n:"Almoço",h:"preparo pela manhã"},{id:"jantar",n:"Jantar",h:"preparo à tarde"}],
  mudanca:[{id:"dia",n:"Dia inteiro",h:"a partir das 7h"}],
  entrega:[{id:"manha",n:"Entrega manhã",h:"das 9h às 12h"},{id:"tarde",n:"Entrega tarde",h:"das 13h às 18h"}],
  pet:[{id:"manha",n:"Manhã",h:"passeio e cuidados"},{id:"tarde",n:"Tarde",h:"passeio e cuidados"},{id:"hosp",n:"Hospedagem",h:"início da estadia"}],
  evento:[{id:"manha",n:"Manhã",h:"evento até 13h"},{id:"tarde",n:"Tarde",h:"evento das 13h às 18h"},{id:"noite",n:"Noite",h:"evento a partir das 18h"}]
};
Object.keys(PERIODOS).forEach(k=>{PERIODOS[k].forEach(Object.freeze);Object.freeze(PERIODOS[k])});Object.freeze(PERIODOS);
(function(){
  const $=id=>document.getElementById(id);
  const st={svc:null,date:null,slot:null,view:null};
  const hoje=new Date();hoje.setHours(0,0,0,0);
  const min=new Date(hoje);min.setDate(min.getDate()+AGENDA.antecedenciaDias);
  const max=new Date(hoje);max.setDate(max.getDate()+AGENDA.janelaDias);
  st.view=new Date(min.getFullYear(),min.getMonth(),1);
  const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const fmt=d=>d.toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"});
  const tipo=()=>st.svc?SERVICOS.find(s=>s.id===st.svc).tipo:"limpeza";
  const ocup=d=>AGENDA.ocupados[iso(d)]||[];
  function livres(d){
    const k=iso(d);
    if(d<min||d>max||AGENDA.bloqueados.includes(k))return[];
    const t=tipo(),dias=t==="evento"?AGENDA.diasEvento:AGENDA.diasServico;
    if(!dias.includes(d.getDay()))return[];
    const o=ocup(d);if(o.includes("*"))return[];
    return PERIODOS[t].filter(p=>{
      if(o.includes(p.id))return false;
      if(p.id==="dia"&&(o.includes("manha")||o.includes("tarde")))return false;
      if((p.id==="manha"||p.id==="tarde")&&o.includes("dia"))return false;
      return true;
    });
  }
  function step(n){document.querySelectorAll("#bk .stepper span").forEach((s,i)=>s.classList.toggle("on",i<n))}
  function renderSvc(){
    $("bk-svc").innerHTML=SERVICOS.map(s=>`<button type="button" data-id="${esc(s.id)}" aria-pressed="${st.svc===s.id}">${esc(s.nome)}<small>${esc(s.sub)}</small></button>`).join("");
  }
  function renderCal(){
    const v=st.view,y=v.getFullYear(),m=v.getMonth();
    $("bk-month").textContent=v.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
    $("bk-prev").disabled=new Date(y,m,1)<=new Date(min.getFullYear(),min.getMonth(),1);
    $("bk-next").disabled=new Date(y,m+1,1)>max;
    let h=["D","S","T","Q","Q","S","S"].map(d=>`<span class="dw">${d}</span>`).join("");
    const first=new Date(y,m,1).getDay(),n=new Date(y,m+1,0).getDate();
    for(let i=0;i<first;i++)h+="<span></span>";
    for(let d=1;d<=n;d++){
      const dt=new Date(y,m,d),L=livres(dt),k=iso(dt);
      const few=L.length===1&&PERIODOS[tipo()].length>1;
      h+=`<button type="button" data-d="${k}" class="${few?"few ":""}${st.date===k?"sel":""}" ${L.length?"":"disabled"} aria-label="${esc(fmt(dt))}${L.length?"":" indisponível"}">${d}</button>`;
    }
    $("bk-cal").innerHTML=h;
  }
  function renderSlots(){
    if(!st.date){$("bk-slots-wrap").classList.add("hidden");return}
    const d=new Date(st.date+"T00:00:00"),L=livres(d);
    $("bk-slots-wrap").classList.remove("hidden");
    $("bk-slots-title").textContent="3. Período — "+fmt(d);
    $("bk-slots").innerHTML=PERIODOS[tipo()].map(p=>{
      const ok=L.some(x=>x.id===p.id);
      return `<button type="button" data-p="${esc(p.id)}" aria-pressed="${st.slot===p.id}" ${ok?"":"disabled"}>${esc(p.n)}<small>${esc(ok?p.h:"ocupado")}</small></button>`;
    }).join("");
  }
  function all(){renderSvc();renderCal();renderSlots();step(st.svc?(st.date?(st.slot?2:1):1):1)}
  $("bk-svc").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(!SERVICOS.some(x=>x.id===b.dataset.id))return;st.svc=b.dataset.id;
    if(st.date&&!livres(new Date(st.date+"T00:00:00")).length)st.date=null;st.slot=null;$("bk-err1").textContent="";all()});
  $("bk-cal").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;
    if(!st.svc){$("bk-err1").textContent="Escolha primeiro o serviço.";return}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(b.dataset.d||""))return;st.date=b.dataset.d;st.slot=null;$("bk-err1").textContent="";all();
    $("bk-slots-wrap").scrollIntoView({behavior:"smooth",block:"nearest"})});
  $("bk-slots").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;if(!PERIODOS[tipo()].some(x=>x.id===b.dataset.p))return;st.slot=b.dataset.p;$("bk-err1").textContent="";all()});
  $("bk-prev").onclick=()=>{st.view=new Date(st.view.getFullYear(),st.view.getMonth()-1,1);renderCal()};
  $("bk-next").onclick=()=>{st.view=new Date(st.view.getFullYear(),st.view.getMonth()+1,1);renderCal()};
  const svcObj=()=>SERVICOS.find(s=>s.id===st.svc);
  const perObj=()=>PERIODOS[tipo()].find(p=>p.id===st.slot);
  $("bk-go2").onclick=()=>{
    if(!st.svc)return $("bk-err1").textContent="Escolha o serviço.";
    if(!st.date)return $("bk-err1").textContent="Escolha um dia livre no calendário.";
    if(!st.slot)return $("bk-err1").textContent="Escolha o período.";
    const d=new Date(st.date+"T00:00:00");
    $("bk-sum").innerHTML=`<b>${esc(svcObj().nome)}</b> · ${esc(fmt(d))} · ${esc(perObj().n)} (${esc(perObj().h)})`;
    $("bk-conv").classList.toggle("hidden",tipo()!=="evento");
    $("bk-s1").classList.add("hidden");$("bk-s2").classList.remove("hidden");step(2);
    $("bk").scrollIntoView({behavior:"smooth",block:"start"});
  };
  $("bk-back").onclick=e=>{e.preventDefault();$("bk-s2").classList.add("hidden");$("bk-s1").classList.remove("hidden");step(1)};
  // proteção contra robôs e abuso: campo-isca, tempo mínimo de preenchimento, intervalo entre envios
  let formShownAt=0;
  new MutationObserver(()=>{if(!$("bk-s2").classList.contains("hidden"))formShownAt=Date.now()}).observe($("bk-s2"),{attributes:true,attributeFilter:["class"]});
  const LIMITE={nome:80,fone:20,endereco:140,bairro:60,cidade:60,convidados:4,obs:500};
  function podeEnviar(){
    try{const t=+sessionStorage.getItem("tsl_ult")||0,n=+sessionStorage.getItem("tsl_n")||0;
      if(Date.now()-t<45000)return "Você acabou de enviar uma solicitação. Aguarde alguns segundos antes de enviar outra.";
      if(n>=5)return "Limite de solicitações desta visita atingido. Fale com a Vera direto pelo WhatsApp.";}catch(_){}
    return "";}
  function registrarEnvio(){try{sessionStorage.setItem("tsl_ult",String(Date.now()));sessionStorage.setItem("tsl_n",String((+sessionStorage.getItem("tsl_n")||0)+1))}catch(_){}}
  $("bk-s2").addEventListener("submit",async e=>{
    e.preventDefault();
    const f=new FormData(e.target),v=k=>clean(f.get(k),LIMITE[k]||100);
    if(clean(f.get("empresa_site"),50))return; // campo-isca: só robôs preenchem
    if(Date.now()-formShownAt<3000)return $("bk-err2").textContent="Confira os dados antes de enviar.";
    const bloqueio=podeEnviar(); if(bloqueio)return $("bk-err2").textContent=bloqueio;
    const faltando=["nome","fone","endereco","bairro","cidade"].filter(k=>!v(k));
    if(faltando.length)return $("bk-err2").textContent="Preencha nome, WhatsApp e endereço completo.";
    const dig=v("fone").replace(/\D/g,"");
    if(dig.length<10||dig.length>13)return $("bk-err2").textContent="Confira o número de WhatsApp com DDD.";
    if(v("convidados")&&!/^\d{1,3}$/.test(v("convidados")))return $("bk-err2").textContent="Informe o número de convidados só com números.";
    if(/guaruj/i.test(v("cidade")))return $("bk-err2").textContent="No momento não atendemos Guarujá. Fale com a Vera pelo WhatsApp para ver uma alternativa.";
    $("bk-err2").textContent="";
    const d=new Date(st.date+"T00:00:00"),P=perObj();
    const msg=["*NOVO AGENDAMENTO PELO SITE* 🗓️","",
      "*Serviço:* "+svcObj().nome+" ("+svcObj().sub+")",
      "*Data:* "+fmt(d),
      "*Período:* "+P.n+" ("+P.h+")",
      tipo()==="evento"&&v("convidados")?"*Convidados:* "+v("convidados"):null,"",
      "*Local:* "+v("endereco")+" — "+v("bairro")+", "+v("cidade"),"",
      "*Cliente:* "+v("nome"),
      "*WhatsApp:* "+v("fone"),
      v("obs")?"*Detalhes:* "+v("obs"):null,"",
      "Aguardo a confirmação do horário e do valor. Obrigado(a)!"].filter(x=>x!==null).join("\n");
    const url=window.TSL.waLink(msg); registrarEnvio();
    if(/^https:\/\/[^\s]+$/.test(AGENDA.webhook)){
      try{await fetch(AGENDA.webhook,{method:"POST",mode:"cors",credentials:"omit",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({servico:svcObj().nome,data:st.date,periodo:P.id,periodoNome:P.n,nome:v("nome"),fone:v("fone"),endereco:v("endereco"),bairro:v("bairro"),cidade:v("cidade"),convidados:v("convidados"),obs:v("obs")})})}catch(_){}
    }
    
    $("bk-resend").href=url;
    $("bk-s2").classList.add("hidden");$("bk-s3").classList.remove("hidden");step(3);
    window.open(url,"_blank","noopener,noreferrer");
  });
  $("bk-new").onclick=e=>{e.preventDefault();st.date=st.slot=null;$("bk-s3").classList.add("hidden");$("bk-s1").classList.remove("hidden");$("bk-s2").reset();all()};
  // links "Agendar ..." pré-selecionam o serviço
  document.querySelectorAll("a[data-svc]").forEach(a=>a.addEventListener("click",()=>{st.svc=a.dataset.svc;st.date=st.slot=null;
    $("bk-s2").classList.add("hidden");$("bk-s3").classList.add("hidden");$("bk-s1").classList.remove("hidden");all()}));
  // disponibilidade ao vivo (quando hospedado com integração)
  if(/^https:\/\/[^\s]+$/.test(AGENDA.disponibilidadeUrl)){
    const DATA=/^\d{4}-\d{2}-\d{2}$/,PER=/^(\*|manha|tarde|dia|almoco|jantar|noite|hosp)$/;
    fetch(AGENDA.disponibilidadeUrl,{credentials:"omit",referrerPolicy:"no-referrer"}).then(r=>r.ok?r.json():null).then(j=>{
      if(!j||typeof j!=="object")return;
      const oc=j.ocupados&&typeof j.ocupados==="object"?j.ocupados:{};
      Object.keys(oc).slice(0,400).forEach(k=>{if(DATA.test(k)&&Array.isArray(oc[k]))AGENDA.ocupados[k]=oc[k].filter(x=>typeof x==="string"&&PER.test(x)).slice(0,6)});
      (Array.isArray(j.bloqueados)?j.bloqueados:[]).slice(0,400).forEach(x=>{if(typeof x==="string"&&DATA.test(x))AGENDA.bloqueados.push(x)});
      all();
    }).catch(()=>{});
  }

  function fromHash(){const m=location.hash.match(/^#agendar-([a-z]+)/);
    if(m&&SERVICOS.some(x=>x.id===m[1])){st.svc=m[1];st.date=st.slot=null;
      $("bk-s2").classList.add("hidden");$("bk-s3").classList.add("hidden");$("bk-s1").classList.remove("hidden");all();
      setTimeout(()=>document.getElementById("agendar").scrollIntoView({behavior:"smooth"}),80)}}
  addEventListener("hashchange",fromHash);
  all();fromHash();
})();


})();
