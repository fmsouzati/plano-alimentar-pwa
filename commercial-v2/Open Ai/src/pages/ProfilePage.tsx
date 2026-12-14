import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button, Card, Field, Pill, Shell } from "../components";
import { get, post, put } from "../lib/api";
import { useAuth } from "../lib/auth";

const MODALITIES=["Musculação","Corrida","HYROX","Futebol","Vôlei","Natação","Ciclismo","Triatlo","Funcional","Calistenia","Lutas","Pilates"];

export function ProfilePage(){
  const {user,logout,refresh}=useAuth();
  const [data,setData]=useState<any>(null);
  const [message,setMessage]=useState("");
  const [deletePassword,setDeletePassword]=useState("");
  const [currentPassword,setCurrentPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");

  function notify(value:string){
    setMessage(value);
    window.setTimeout(()=>setMessage(current=>current===value?"":current),2600);
  }

  useEffect(()=>{get("/api/profile").then(setData)},[]);
  if(!data)return <Shell title="Perfil"><div className="skeleton tall"/></Shell>;

  const admin=!!user?.roles.includes("ADMIN_MASTER");
  const trainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const athlete=!!user?.roles.includes("ALUNO") && !trainer && !admin;

  async function saveAthlete(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); const f=new FormData(e.currentTarget);
    await put("/api/profile/athlete",Object.fromEntries(f.entries()));
    setData(await get("/api/profile"));
    await refresh();
    notify("Perfil do atleta salvo.");
  }
  async function saveTrainer(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); const f=new FormData(e.currentTarget);
    await put("/api/profile/trainer",{...Object.fromEntries(f.entries()),modalities:data.modalities||[]});
    setData(await get("/api/profile"));
    await refresh();
    notify("Perfil profissional salvo.");
  }

  async function saveAccount(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    await put("/api/profile/account",Object.fromEntries(f.entries()));
    setData(await get("/api/profile"));
    await refresh();
    notify("Perfil administrativo salvo.");
  }

  async function changePassword(){
    if(newPassword.length<10){setMessage("A nova senha deve ter pelo menos 10 caracteres.");return}
    if(newPassword!==confirmPassword){setMessage("A confirmação da nova senha não confere.");return}
    try{
      await post("/api/account/password",{currentPassword,newPassword});
      setMessage("Senha alterada. Entre novamente com a nova senha.");
      window.setTimeout(async()=>{
        await logout();
        window.history.replaceState({},"","/login");
        window.location.reload();
      },800);
    }catch(err){setMessage((err as Error).message)}
  }

  async function deleteAccount(){
    if(!deletePassword){setMessage("Digite sua senha para confirmar a exclusão.");return}
    if(!window.confirm("Excluir sua conta? Essa ação encerra suas sessões e inicia o fluxo de exclusão dos dados."))return;
    try{
      await post("/api/account/delete",{password:deletePassword});
      await logout();
      window.history.replaceState({},"","/login");
      window.location.reload();
    }catch(err){setMessage((err as Error).message)}
  }

  function toggleModality(value:string){
    setData((cur:any)=>({...cur,modalities:cur.modalities.includes(value)?cur.modalities.filter((x:string)=>x!==value):[...cur.modalities,value]}));
  }
  async function addCredential(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); const f=new FormData(e.currentTarget);
    await post("/api/credentials",Object.fromEntries(f.entries()));
    setData(await get("/api/profile")); notify("Credencial adicionada."); e.currentTarget.reset();
  }

  return <Shell title="Perfil"><div className="stack">
    <Card>
      <div className="section-title"><div><div className="eyebrow">SUA CONTA</div><h1>{user?.firstName} {user?.lastName}</h1></div><Pill>{user?.roles.join(" • ")}</Pill></div>
      <p className="muted">Mantenha sua foto, cidade e informações atuais. Elas ajudam no acompanhamento e na busca de profissionais.</p>
    </Card>
    {message&&<div className={`profile-feedback ${message.includes("incorreta")||message.includes("não confere")||message.includes("pelo menos")?"error-box":"success-box"}`}>{message}</div>}

    {admin&&<Card>
      <div className="eyebrow">PERFIL ADMINISTRATIVO</div>
      <h2>Sua conta de administração</h2>
      <p className="muted">Este perfil é separado das contas de atleta e Personal. A foto aparece apenas na sua sessão administrativa.</p>
      <form className="stack" onSubmit={saveAccount}>
        <div className="form-grid">
          <Field label="Nome"><input name="firstName" defaultValue={user?.firstName||""}/></Field>
          <Field label="Sobrenome"><input name="lastName" defaultValue={user?.lastName||""}/></Field>
        </div>
        <Field label="E-mail"><input value={user?.email||""} readOnly/></Field>
        <PhotoPicker defaultUrl={user?.photoUrl||""}/>
        <Button type="submit">Salvar perfil administrativo</Button>
      </form>
    </Card>}

    {athlete&&<Card><div className="eyebrow">PERFIL DO ATLETA</div><h2>Informações pessoais</h2>
      <form className="stack" onSubmit={saveAthlete}>
        <Field label="Nome de exibição"><input name="displayName" defaultValue={data.athlete?.display_name||`${user?.firstName} ${user?.lastName}`}/></Field>
        <div className="form-grid"><Field label="Cidade"><input name="city" defaultValue={data.athlete?.city||""}/></Field><Field label="UF"><input name="state" defaultValue={data.athlete?.state||""} maxLength={2}/></Field></div>
        <PhotoPicker defaultUrl={data.athlete?.photo_url||""}/>
        <Field label="Sobre você"><textarea name="bio" defaultValue={data.athlete?.bio||""} placeholder="Conte algo que ajude no seu acompanhamento."/></Field>
        <Button type="submit">Salvar perfil</Button>
      </form>
    </Card>}

    {trainer&&<><Card><div className="eyebrow">PERFIL PROFISSIONAL</div><h2>Sua vitrine na plataforma</h2>
      <form className="stack" onSubmit={saveTrainer}>
        <Field label="Nome de exibição"><input name="displayName" defaultValue={data.trainer?.display_name||`${user?.firstName} ${user?.lastName}`}/></Field>
        <div className="form-grid"><Field label="Cidade"><input name="city" defaultValue={data.trainer?.city||""}/></Field><Field label="UF"><input name="state" defaultValue={data.trainer?.state||""} maxLength={2}/></Field></div>
        <PhotoPicker defaultUrl={data.trainer?.photo_url||""}/>
        <Field label="Conte um pouco sobre você"><textarea name="bio" defaultValue={data.trainer?.bio||""} placeholder="Experiência, forma de trabalhar e público com quem costuma atuar."/></Field>
        <div className="form-grid">
          <Field label="Tempo de experiência"><input name="yearsExperience" type="number" defaultValue={data.trainer?.years_experience||""}/></Field>
          <Field label="Atendimento"><select name="serviceMode" defaultValue={data.trainer?.service_mode||""}><option value="">Selecione</option><option>Presencial</option><option>Online</option><option>Híbrido</option></select></Field>
        </div>
        <Field label="Região de atendimento"><input name="serviceRegion" defaultValue={data.trainer?.service_region||""}/></Field>
        <div><span className="field-label">Modalidades com familiaridade</span><div className="chip-list">{MODALITIES.map(m=><button type="button" key={m} className={`chip-button ${data.modalities.includes(m)?"active":""}`} onClick={()=>toggleModality(m)}>{m}</button>)}</div></div>
        <div className="form-grid">
          <Field label="Escolaridade"><input name="educationLevel" defaultValue={data.trainer?.education_level||""} placeholder="Ex.: superior completo"/></Field>
          <Field label="Situação da graduação"><select name="degreeStatus" defaultValue={data.trainer?.degree_status||""}><option value="">Selecione</option><option value="concluido">Concluído</option><option value="cursando">Cursando</option><option value="nao_se_aplica">Não se aplica</option></select></Field>
        </div>
        <Field label="Curso de graduação"><input name="degreeCourse" defaultValue={data.trainer?.degree_course||""}/></Field>
        <Field label="Instituição"><input name="degreeInstitution" defaultValue={data.trainer?.degree_institution||""}/></Field>
        <Field label="Pós-graduação / formação complementar"><textarea name="postgraduate" defaultValue={data.trainer?.postgraduate||""}/></Field>
        <Button type="submit">Salvar perfil profissional</Button>
      </form>
    </Card>

    <Card><div className="eyebrow">CREDENCIAIS</div><h2>Registros e certificações</h2>
      <div className="stack compact">{data.credentials?.map((c:any)=><div className="credential" key={c.id}><div><strong>{c.credential_type}</strong><small>{c.credential_number||"Sem número"} • {c.state_or_region||"Sem UF"}</small></div><Pill active={c.verification_status==="VERIFIED"}>{credentialLabel(c.verification_status)}</Pill></div>)}</div>
      <form className="stack top-space" onSubmit={addCredential}>
        <div className="form-grid"><Field label="Tipo"><select name="credentialType"><option>CREF</option><option>Certificação HYROX</option><option>Curso/Certificação</option></select></Field><Field label="Número"><input name="credentialNumber"/></Field></div>
        <div className="form-grid"><Field label="Emissor"><input name="issuer"/></Field><Field label="UF/Região"><input name="stateOrRegion"/></Field></div>
        <Button type="submit">Adicionar credencial</Button>
      </form>
    </Card></>}

    <Card className="profile-session-card">
      <div>
        <div className="eyebrow">SESSÃO</div>
        <h2>Sair desta conta</h2>
      </div>
      <Button type="button" variant="secondary" onClick={async()=>{
        await logout();
        window.history.replaceState({},"","/login");
        window.location.href="/login";
      }}>Sair</Button>
    </Card>

    <Card>
      <div className="eyebrow">SEGURANÇA</div>
      <h2>Alterar senha</h2>
      <p className="muted">Ao trocar a senha, todas as sessões abertas são encerradas e você entra novamente.</p>
      <div className="stack">
        <Field label="Senha atual"><input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} autoComplete="current-password"/></Field>
        <div className="form-grid">
          <Field label="Nova senha"><input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} autoComplete="new-password"/></Field>
          <Field label="Confirmar nova senha"><input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password"/></Field>
        </div>
        <Button type="button" onClick={changePassword}>Atualizar senha</Button>
      </div>
    </Card>

    {!admin&&<Card className="danger-card">
      <div className="eyebrow">CONTA E PRIVACIDADE</div>
      <h2>Excluir minha conta</h2>
      <p className="muted">Use apenas se quiser encerrar sua conta. No futuro, cobranças recorrentes ativas também serão canceladas por este fluxo.</p>
      <div className="form-grid">
        <Field label="Confirme sua senha"><input type="password" value={deletePassword} onChange={e=>setDeletePassword(e.target.value)} placeholder="Sua senha"/></Field>
        <div className="danger-action"><Button type="button" variant="secondary" onClick={deleteAccount}>Excluir minha conta</Button></div>
      </div>
    </Card>}

    {admin&&<Card className="admin-protection-card">
      <div className="eyebrow">PROTEÇÃO ADMINISTRATIVA</div>
      <h2>Encerramento da conta</h2>
      <p className="muted">A conta Admin Master não pode ser encerrada por esta tela. Isso evita a perda acidental do acesso administrativo.</p>
    </Card>}
  </div></Shell>;
}

function PhotoPicker({defaultUrl}:{defaultUrl:string}){
  const [value,setValue]=useState(defaultUrl);
  const [processing,setProcessing]=useState(false);
  const [source,setSource]=useState("");
  const [zoom,setZoom]=useState(1);
  const [x,setX]=useState(0);
  const [y,setY]=useState(0);

  async function pick(file?:File){
    if(!file)return;
    setProcessing(true);
    try{
      const dataUrl=await fileToDataUrl(file);
      setSource(dataUrl);
      setZoom(1);
      setX(0);
      setY(0);
    }finally{
      setProcessing(false);
    }
  }

  async function applyCrop(){
    if(!source)return;
    setProcessing(true);
    try{
      const dataUrl=await cropProfilePhoto(source,zoom,x,y,320);
      setValue(dataUrl);
      setSource("");
    }finally{
      setProcessing(false);
    }
  }

  return <div className="photo-picker">
    <span className="field-label">Foto de perfil</span>
    <div className="photo-picker-row">
      <div className="avatar profile-photo">{value?<img src={value} alt="Prévia da foto de perfil"/>:"👤"}</div>
      <div className="grow">
        <label className="file-button">
          {processing?"Processando…":value?"Trocar / ajustar foto":"Escolher foto"}
          <input type="file" accept="image/*" onChange={e=>void pick(e.target.files?.[0])}/>
        </label>
        <small>Você pode enquadrar e aproximar a foto antes de salvar o perfil.</small>
      </div>
    </div>
    <input type="hidden" name="photoUrl" value={value}/>

    {source&&<div className="photo-editor-backdrop">
      <div className="photo-editor-card">
        <div className="section-title"><div><div className="eyebrow">AJUSTAR FOTO</div><h2>Enquadre sua foto de perfil</h2></div><button type="button" className="close" onClick={()=>setSource("")}>×</button></div>
        <div className="photo-crop-preview">
          <img src={source} alt="" style={{transform:`translate(${x}px, ${y}px) scale(${zoom})`}}/>
        </div>
        <label className="crop-control"><span>Aproximação</span><input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label>
        <label className="crop-control"><span>Horizontal</span><input type="range" min="-80" max="80" step="1" value={x} onChange={e=>setX(Number(e.target.value))}/></label>
        <label className="crop-control"><span>Vertical</span><input type="range" min="-80" max="80" step="1" value={y} onChange={e=>setY(Number(e.target.value))}/></label>
        <div className="actions"><Button type="button" variant="secondary" onClick={()=>setSource("")}>Cancelar</Button><Button type="button" onClick={applyCrop}>Usar esta foto</Button></div>
      </div>
    </div>}
  </div>;
}

function fileToDataUrl(file:File):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(reader.error);
    reader.onload=()=>resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function cropProfilePhoto(source:string,zoom:number,offsetX:number,offsetY:number,size:number):Promise<string>{
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onerror=()=>reject(new Error("Não foi possível ler a imagem."));
    img.onload=()=>{
      const canvas=document.createElement("canvas");
      canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext("2d");
      if(!ctx)return reject(new Error("Canvas indisponível."));

      const base=Math.max(size/img.width,size/img.height);
      const scale=base*zoom;
      const drawW=img.width*scale;
      const drawH=img.height*scale;
      const maxPreviewOffset=80;
      const cropOffsetX=(offsetX/maxPreviewOffset)*(Math.max(0,drawW-size)/2);
      const cropOffsetY=(offsetY/maxPreviewOffset)*(Math.max(0,drawH-size)/2);
      const dx=(size-drawW)/2+cropOffsetX;
      const dy=(size-drawH)/2+cropOffsetY;

      ctx.fillStyle="#ffffff";
      ctx.fillRect(0,0,size,size);
      ctx.drawImage(img,dx,dy,drawW,drawH);
      resolve(canvas.toDataURL("image/jpeg",.86));
    };
    img.src=source;
  });
}

function credentialLabel(status:string){
  const labels:Record<string,string>={NOT_PROVIDED:"Não informada",PROVIDED:"Informada",PENDING_VERIFICATION:"Aguardando verificação",VERIFIED:"Verificada",REJECTED:"Não validada",EXPIRED:"Expirada"};
  return labels[status]||status;
}
