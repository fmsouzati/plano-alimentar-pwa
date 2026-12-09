import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";

type Filter="ACTIVE"|"SUSPENDED"|"DELETED";

export function AdminPage(){
  const {user}=useAuth();
  const [data,setData]=useState<any>(null);
  const [users,setUsers]=useState<any[]>([]);
  const [q,setQ]=useState("");
  const [filter,setFilter]=useState<Filter>("ACTIVE");
  const [message,setMessage]=useState("");
  const [loading,setLoading]=useState(false);
  const [passwordResets,setPasswordResets]=useState<any[]>([]);
  const [resetLink,setResetLink]=useState("");
  const [resetFor,setResetFor]=useState("");

  const metrics=[
    ["users","usuários ativos"],
    ["athletes","perfis de atleta"],
    ["trainers","perfis de Personal"],
    ["activeLinks","vínculos ativos"],
    ["activePlans","planos ativos"],
    ["pendingLinks","solicitações pendentes"],
    ["suspended","contas suspensas"],
    ["closed","contas encerradas"],
  ] as const;

  async function loadUsers(nextFilter=filter){
    const params=new URLSearchParams({status:nextFilter});
    if(q)params.set("q",q);
    const result=await get<any>(`/api/admin/users?${params}`);
    setUsers(result.users||[]);
  }

  async function refreshAll(nextFilter=filter){
    setLoading(true);
    try{
      const [dashboard,resets]=await Promise.all([
        get<any>("/api/dashboard"),
        get<any>("/api/admin/password-resets")
      ]);
      setData(dashboard);
      setPasswordResets(resets.requests||[]);
      await loadUsers(nextFilter);
    }finally{setLoading(false)}
  }

  useEffect(()=>{void refreshAll("ACTIVE")},[]);

  async function changeFilter(next:Filter){
    setFilter(next);
    setMessage("");
    await loadUsers(next);
  }

  async function generateResetLink(item:any){
    try{
      setMessage("");
      const result=await post<any>(`/api/admin/password-resets/${item.id}/link`,{});
      setResetLink(result.resetUrl);
      setResetFor(result.email||item.email);
      setPasswordResets(v=>v.map(x=>x.id===item.id?{...x,status:"APPROVED",expires_at:result.expiresAt}:x));
      try{await navigator.clipboard.writeText(result.resetUrl);setMessage("Link de redefinição copiado. Ele expira em 30 minutos.")}catch{setMessage("Link de redefinição gerado. Copie o endereço abaixo.")}
    }catch(err){setMessage((err as Error).message)}
  }

  async function manage(target:any,action:"SUSPEND"|"REACTIVATE"|"CLOSE"){
    const label=action==="SUSPEND"?"suspender":action==="REACTIVATE"?"reativar":"encerrar";
    if(action!=="REACTIVATE"&&!window.confirm(`Confirma ${label} a conta de ${target.first_name} ${target.last_name}?`))return;

    try{
      setMessage("");
      await post(`/api/admin/users/${target.id}/status`,{action});
      setMessage(action==="SUSPEND"?"Conta suspensa.":action==="REACTIVATE"?"Conta reativada.":"Conta encerrada e movida para o histórico.");
      await refreshAll(filter);
    }catch(err){setMessage((err as Error).message)}
  }

  return <Shell title="Administração"><div className="stack">
    <div>
      <div className="eyebrow">ADMIN MASTER</div>
      <h1>Operação da plataforma</h1>
      <p className="muted">Acompanhe contas ativas, vínculos e planos. Registros encerrados permanecem preservados para histórico e auditoria.</p>
    </div>

    <div className="metric-grid admin-metric-grid">
      {metrics.map(([key,label])=><button className="metric-card admin-metric-button" key={key} onClick={()=>{
        if(key==="suspended")void changeFilter("SUSPENDED");
        if(key==="closed")void changeFilter("DELETED");
      }}>
        <strong>{data?.adminMetrics?.[key]??"—"}</strong><span>{label}</span>
      </button>)}
    </div>

    {message&&<div className={message.includes("não pode")||message.includes("incorreta")?"error-box":"success-box"}>{message}</div>}

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">CONTAS</div><h2>Usuários</h2></div>
        <Pill>{users.length} exibidos</Pill>
      </div>

      <div className="admin-status-tabs">
        <button className={filter==="ACTIVE"?"active":""} onClick={()=>void changeFilter("ACTIVE")}>Ativos</button>
        <button className={filter==="SUSPENDED"?"active":""} onClick={()=>void changeFilter("SUSPENDED")}>Suspensos</button>
        <button className={filter==="DELETED"?"active":""} onClick={()=>void changeFilter("DELETED")}>Encerrados</button>
      </div>

      <div className="admin-search">
        <input value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void loadUsers()}} placeholder="Buscar nome ou e-mail"/>
        <Button onClick={()=>void loadUsers()} disabled={loading}>Buscar</Button>
      </div>

      {users.length?<div className="admin-user-list">{users.map(u=><div className={`admin-user-row status-${String(u.status).toLowerCase()}`} key={u.id}>
        <div className="avatar">{u.photoUrl?<img src={u.photoUrl} alt=""/>:<span>{`${u.first_name?.[0]||""}${u.last_name?.[0]||""}`}</span>}</div>
        <div className="grow">
          <div className="admin-user-name-row">
            <strong>{u.first_name} {u.last_name}</strong>
            <StatusPill status={u.status}/>
          </div>
          <small>{u.status==="DELETED"?"E-mail anonimizado para preservar histórico":u.email}</small>
          <div className="pill-row">
            {u.roles.map((r:string)=><Pill key={r} active={r==="ADMIN_MASTER"}>{roleLabel(r)}</Pill>)}
            {u.city&&<Pill>{u.city}{u.state?` • ${u.state}`:""}</Pill>}
          </div>
          {u.status==="DELETED"&&<small className="admin-history-note">Encerrada em {formatDate(u.deleted_at)}. O histórico permanece auditável, mas a conta não pode entrar no app.</small>}
        </div>

        <div className="admin-row-actions">
          {u.status!=="DELETED"&&u.roles.includes("ALUNO")&&<Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${u.id}`)}>Abrir atleta</Button>}
          {u.status==="ACTIVE"&&u.id!==user?.id&&<Button variant="secondary" onClick={()=>void manage(u,"SUSPEND")}>Suspender</Button>}
          {u.status==="SUSPENDED"&&<Button variant="secondary" onClick={()=>void manage(u,"REACTIVATE")}>Reativar</Button>}
          {u.status!=="DELETED"&&u.id!==user?.id&&<Button variant="secondary" className="danger-button" onClick={()=>void manage(u,"CLOSE")}>Encerrar</Button>}
        </div>
      </div>)}</div>:<Empty title="Nenhuma conta encontrada" text={filter==="DELETED"?"Nenhuma conta encerrada corresponde à busca.":"Tente outra busca."}/>}
    </Card>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">RECUPERAÇÃO DE ACESSO</div><h2>Solicitações de senha</h2></div>
        <Pill>{passwordResets.length} pendentes</Pill>
      </div>
      {passwordResets.length?<div className="reset-request-list">{passwordResets.map(item=><div className="reset-request-row" key={item.id}>
        <div className="grow"><strong>{item.first_name} {item.last_name}</strong><small>{item.email}</small><small>Solicitado em {formatDateTime(item.requested_at)}{item.status==="APPROVED"&&item.expires_at?` • link válido até ${formatDateTime(item.expires_at)}`:""}</small></div>
        <Button variant="secondary" onClick={()=>void generateResetLink(item)}>{item.status==="APPROVED"?"Gerar novo link":"Gerar link"}</Button>
      </div>)}</div>:<Empty title="Nenhuma recuperação pendente" text="Quando alguém usar ‘Esqueci minha senha’, a solicitação aparecerá aqui."/>}
      {resetLink&&<div className="reset-link-box"><small>Link para {resetFor}</small><input readOnly value={resetLink} onFocus={e=>e.currentTarget.select()}/><Button variant="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(resetLink);setMessage("Link de redefinição copiado.")}catch{}}}>Copiar link</Button></div>}
    </Card>

    <Card>
      <div className="eyebrow">OPERAÇÃO</div>
      <h2>Controles administrativos</h2>
      <div className="admin-operation-grid">
        <div><strong>Contas</strong><p>Suspender acesso temporariamente, reativar ou encerrar uma conta preservando histórico.</p></div>
        <div><strong>Vínculos</strong><p>O encerramento de uma conta finaliza vínculos ativos. A transição assistida de Personal entra no próximo bloco comercial.</p></div>
        <div><strong>Auditoria</strong><p>Planos, aprovações, avaliações e eventos continuam versionados mesmo quando a conta deixa de operar.</p></div>
        <div><strong>Cobrança</strong><p>Assinaturas, gateway e recorrência permanecem desacoplados até o bloco de monetização.</p></div>
      </div>
    </Card>
  </div></Shell>;
}

function StatusPill({status}:{status:string}){
  const label=status==="ACTIVE"?"Ativa":status==="SUSPENDED"?"Suspensa":"Encerrada";
  return <span className={`account-status status-${status.toLowerCase()}`}>{label}</span>;
}
function roleLabel(role:string){return {ALUNO:"Atleta",PERSONAL_TRAINER:"Personal",ADMIN_MASTER:"Admin Master"}[role]||role}
function formatDate(value?:string){
  if(!value)return "—";
  const date=value.slice(0,10).split("-");
  return date.length===3?`${date[2]}/${date[1]}/${date[0]}`:value;
}
function formatDateTime(value?:string){
  if(!value)return "—";
  const normalized=value.includes("T")?value:value.replace(" ","T")+"Z";
  const date=new Date(normalized);
  return Number.isNaN(date.getTime())?value:date.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"});
}
