import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button, Card, Field, Pill, Shell } from "../components";
import { get, post, put } from "../lib/api";
import { useAppMode } from "../lib/app-mode";
import { useAuth } from "../lib/auth";
import { navigate } from "../lib/router";
import { PASSWORD_HINT, passwordProblem } from "../lib/password";
import { PrivacyCard } from "./PrivacyPages";

const MODALITIES=["Musculação","Corrida","HYROX","Futebol","Vôlei","Natação","Ciclismo","Triatlo","Funcional","Calistenia","Lutas","Pilates"];

export function ProfilePage(){
  const {user,refresh,logout}=useAuth();
  const [data,setData]=useState<any>(null);
  const [message,setMessage]=useState("");
  const [deletePassword,setDeletePassword]=useState("");
  const [currentPassword,setCurrentPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [editingTrainer,setEditingTrainer]=useState(false);
  const [draftModalities,setDraftModalities]=useState<string[]>([]);
  const [passwordOpen,setPasswordOpen]=useState(false);
  const [deleteOpen,setDeleteOpen]=useState(false);
  const [securityBusy,setSecurityBusy]=useState(false);
  const [trainerBusy,setTrainerBusy]=useState(false);
  const [errorMessage,setErrorMessage]=useState("");
  const hasTrainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const hasAthlete=!!user?.roles.includes("ALUNO");
  const {mode}=useAppMode(hasTrainer,hasAthlete);
  const trainer=hasTrainer&&(!hasAthlete||mode==="trainer");
  const title="";

  function notify(value:string){
    setMessage(value);
    window.setTimeout(()=>setMessage(current=>current===value?"":current),2600);
  }

  useEffect(()=>{get("/api/profile").then(setData)},[]);
  if(!data)return <Shell title={title}><div className="skeleton tall"/></Shell>;

  const admin=!!user?.roles.includes("ADMIN_MASTER");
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
    setTrainerBusy(true);setErrorMessage("");
    try{
      await put("/api/profile/trainer",{...Object.fromEntries(f.entries()),modalities:draftModalities});
      setData(await get("/api/profile"));
      await refresh();
      setEditingTrainer(false);
      notify("Perfil profissional salvo.");
    }catch(err){setErrorMessage((err as Error).message)}finally{setTrainerBusy(false)}
  }

  async function saveBio(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); if(trainerBusy)return;
    const bio=String(new FormData(e.currentTarget).get("bio")||"");
    setTrainerBusy(true);setErrorMessage("");
    try{await put(`/api/profile/${trainer?"trainer":"athlete"}/bio`,{bio});setData(await get("/api/profile"));notify("Apresentação salva.");}
    catch(err){setErrorMessage((err as Error).message)}finally{setTrainerBusy(false)}
  }

  async function saveAthletePhoto(photoUrl:string){
    await put("/api/profile/athlete/photo",{photoUrl});
    setData(await get("/api/profile"));
    await refresh();
    notify("Foto de perfil atualizada.");
  }

  async function saveTrainerPhoto(photoUrl:string){
    await put("/api/profile/trainer/photo",{photoUrl});
    setData(await get("/api/profile"));
    await refresh();
    notify("Foto de perfil atualizada.");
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
    if(securityBusy)return;
    setErrorMessage("");
    if(!currentPassword){setErrorMessage("Informe a senha atual.");return}
    const weak=passwordProblem(newPassword);if(weak){setErrorMessage(weak);return}
    if(newPassword!==confirmPassword){setErrorMessage("A confirmação da nova senha não confere.");return}
    setSecurityBusy(true);
    try{
      await post("/api/account/password",{currentPassword,newPassword});
      setMessage("Senha alterada. Entre novamente com a nova senha.");
      setCurrentPassword("");setNewPassword("");setConfirmPassword("");
      window.setTimeout(()=>{window.location.replace("/login")},800);
    }catch(err){setErrorMessage((err as Error).message);setSecurityBusy(false)}
  }

  async function logoutAllDevices(){
    if(securityBusy)return;
    if(!window.confirm("Sair da conta em todos os aparelhos, inclusive neste?"))return;
    setSecurityBusy(true);
    try{
      await post("/api/auth/logout-all");
      window.location.replace("/login");
    }catch(err){setErrorMessage((err as Error).message);setSecurityBusy(false)}
  }

  async function deleteAccount(){
    if(securityBusy)return;
    setErrorMessage("");
    if(!deletePassword){setErrorMessage("Digite sua senha para confirmar a exclusão.");return}
    if(!window.confirm("Excluir sua conta de vez? Seus dados (avaliações, rotina, treinos, mensagens e foto) serão apagados e não dá para desfazer."))return;
    setSecurityBusy(true);
    try{
      await post("/api/account/delete",{password:deletePassword});
      window.location.replace("/login");
    }catch(err){setErrorMessage((err as Error).message);setSecurityBusy(false)}
  }

  function toggleModality(value:string){
    setDraftModalities(cur=>cur.includes(value)?cur.filter(x=>x!==value):[...cur,value]);
  }
  async function addCredential(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); const f=new FormData(e.currentTarget);
    await post("/api/credentials",Object.fromEntries(f.entries()));
    setData(await get("/api/profile")); notify("Credencial adicionada."); e.currentTarget.reset();
  }

  const trainerName=data.trainer?.display_name||`${user?.firstName||""} ${user?.lastName||""}`.trim();
  return <Shell title={title}><div className="stack">
    {trainer?<Card className="own-trainer-hero">
      <PhotoPicker defaultUrl={data.trainer?.photo_url||user?.photoUrl||""} heroName={trainerName} onSave={saveTrainerPhoto}/>
      
    </Card>:athlete?<Card className="own-trainer-hero">
      <PhotoPicker defaultUrl={data.athlete?.photo_url||user?.photoUrl||""} heroName={`${user?.firstName||""} ${user?.lastName||""}`.trim()} onSave={saveAthletePhoto}/>
      <form className="profile-bio-form" onSubmit={saveBio}><Field label="Conte um pouco sobre você ao seu Personal Trainer"><textarea name="bio" maxLength={2000} defaultValue={data.athlete?.bio||""} placeholder=""/></Field><Button type="submit" disabled={trainerBusy}>Salvar apresentação</Button></form>
    </Card>:<Card>
      <div className="section-title"><div><div className="eyebrow">SUA CONTA</div><h1>{user?.firstName} {user?.lastName}</h1></div><Pill>{user?.roles.join(" • ")}</Pill></div>
      <p className="muted">Mantenha sua foto, cidade e informações atuais. Elas ajudam no acompanhamento e na busca de profissionais.</p>
    </Card>}
    {errorMessage&&<div className="error-box profile-feedback" role="alert">{errorMessage}</div>}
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
        <Button type="submit">Salvar perfil</Button>
      </form>
    </Card>}

    {trainer&&<><Card className="own-trainer-vitrine"><div className="eyebrow">PERFIL PROFISSIONAL</div><h2>Sua vitrine na plataforma</h2>
      {!editingTrainer&&<div className="stack">
        <form className="profile-bio-form" onSubmit={saveBio}><Field label={`Sobre ${trainerName}`}><textarea name="bio" maxLength={2000} defaultValue={data.trainer?.bio||""} placeholder="Apresente sua experiência e forma de trabalhar."/></Field><Button type="submit" disabled={trainerBusy}>Salvar apresentação</Button></form>
        <div className="eyebrow">EXPERIÊNCIA PROFISSIONAL</div>
        <div className="trainer-profile-facts">
          {[
            ["Experiência",data.trainer?.years_experience?`${data.trainer.years_experience} anos`:"Não informada"],
            ["Atendimento",data.trainer?.service_mode],
            ["Região",[data.trainer?.city,data.trainer?.state,data.trainer?.service_region].filter(Boolean).join(" • ")],
            ["Formação",data.trainer?.degree_course||data.trainer?.education_level],
            ["Instituição",data.trainer?.degree_institution],
            ["Código",data.trainer?.public_code]
          ].map(([label,value])=><div className="trainer-profile-fact" key={label}><span>{label}</span><strong>{value||"Não informado"}</strong></div>)}
        </div>
        {data.trainer?.postgraduate&&<div><div className="eyebrow">FORMAÇÃO COMPLEMENTAR</div><p className="own-trainer-bio">{data.trainer.postgraduate}</p></div>}
        <div className="eyebrow">MODALIDADES</div>
        {data.modalities?.length>0?<div className="pill-row">{data.modalities.map((m:string)=><Pill key={m}>{m}</Pill>)}</div>:<span className="muted">Não informadas</span>}
        <Button type="button" variant="secondary" onClick={()=>{setErrorMessage("");setDraftModalities(data.modalities||[]);setEditingTrainer(true)}}>Editar perfil profissional</Button>
      </div>}
      {editingTrainer&&<form className="stack" onSubmit={saveTrainer}>
        <Field label="Nome de exibição"><input name="displayName" defaultValue={data.trainer?.display_name||`${user?.firstName} ${user?.lastName}`}/></Field>
        <div className="form-grid"><Field label="Cidade"><input name="city" defaultValue={data.trainer?.city||""}/></Field><Field label="UF"><input name="state" defaultValue={data.trainer?.state||""} maxLength={2}/></Field></div>
        <Field label="Conte um pouco sobre você"><textarea name="bio" maxLength={2000} defaultValue={data.trainer?.bio||""} placeholder="Experiência, forma de trabalhar e público com quem costuma atuar."/></Field>
        <div className="form-grid">
          <Field label="Tempo de experiência"><input name="yearsExperience" type="number" defaultValue={data.trainer?.years_experience||""}/></Field>
          <Field label="Atendimento"><select name="serviceMode" defaultValue={data.trainer?.service_mode||""}><option value="">Selecione</option><option>Presencial</option><option>Online</option><option>Híbrido</option></select></Field>
        </div>
        <Field label="Região de atendimento"><input name="serviceRegion" defaultValue={data.trainer?.service_region||""}/></Field>
        <div><span className="field-label">Modalidades com familiaridade</span><div className="chip-list">{MODALITIES.map(m=><button type="button" key={m} className={`chip-button ${draftModalities.includes(m)?"active":""}`} onClick={()=>toggleModality(m)}>{m}</button>)}</div></div>
        <div className="form-grid">
          <Field label="Escolaridade"><input name="educationLevel" defaultValue={data.trainer?.education_level||""} placeholder="Ex.: superior completo"/></Field>
          <Field label="Situação da graduação"><select name="degreeStatus" defaultValue={data.trainer?.degree_status||""}><option value="">Selecione</option><option value="concluido">Concluído</option><option value="cursando">Cursando</option><option value="nao_se_aplica">Não se aplica</option></select></Field>
        </div>
        <Field label="Curso de graduação"><input name="degreeCourse" defaultValue={data.trainer?.degree_course||""}/></Field>
        <Field label="Instituição"><input name="degreeInstitution" defaultValue={data.trainer?.degree_institution||""}/></Field>
        <Field label="Pós-graduação / formação complementar"><textarea name="postgraduate" defaultValue={data.trainer?.postgraduate||""}/></Field>
        <Button type="submit" disabled={trainerBusy}>{trainerBusy?"Salvando…":"Salvar perfil profissional"}</Button>
        <Button type="button" variant="secondary" disabled={trainerBusy} onClick={()=>{setEditingTrainer(false);setErrorMessage("");setDraftModalities([])}}>Cancelar edição</Button>
      </form>}
    </Card>

    <Card><div className="eyebrow">CREDENCIAIS</div><h2>Registros e certificações</h2>
      <div className="stack compact">{data.credentials?.map((c:any)=><div className="credential" key={c.id}><div><strong>{c.credential_type}</strong><small>{c.credential_number||"Sem número"} • {c.state_or_region||"Sem UF"}</small></div><Pill active={c.verification_status==="VERIFIED"}>{credentialLabel(c.verification_status)}</Pill></div>)}</div>
      <form className="stack top-space" onSubmit={addCredential}>
        <div className="form-grid"><Field label="Tipo"><select name="credentialType"><option>CREF</option><option>Certificação HYROX</option><option>Curso/Certificação</option></select></Field><Field label="Número"><input name="credentialNumber"/></Field></div>
        <div className="form-grid"><Field label="Emissor"><input name="issuer"/></Field><Field label="UF/Região"><input name="stateOrRegion"/></Field></div>
        <Button type="submit">Adicionar credencial</Button>
      </form>
    </Card></>}

    <Card className="logout-card">
      <Button type="button" variant="secondary" className="logout-button" onClick={async()=>{await logout();window.history.replaceState({},"","/login");navigate("/login")}}>↪ Sair da conta</Button>
    </Card>

    <Card className="account-action-card">
      <div className="eyebrow">SEGURANÇA</div>
      {!admin&&!passwordOpen?<div className="stack compact"><Button type="button" variant="secondary" onClick={()=>{setErrorMessage("");setPasswordOpen(true)}}>Atualizar senha</Button><Button type="button" variant="secondary" disabled={securityBusy} onClick={()=>void logoutAllDevices()}>Sair de todos os aparelhos</Button><small className="muted">Use se perdeu o celular ou entrou em um aparelho de outra pessoa. Por segurança, a sessão também termina sozinha depois de 14 dias sem usar o app.</small></div>:<>
      <h2>Alterar senha</h2>
      <p className="muted">Ao trocar a senha, todas as sessões abertas são encerradas e você entra novamente.</p>
      <form className="stack" onSubmit={e=>{e.preventDefault();void changePassword()}}>
        <Field label="Senha atual"><input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} autoComplete="current-password" required/></Field>
        <div className="form-grid">
          <Field label="Nova senha"><input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} autoComplete="new-password" placeholder={PASSWORD_HINT}/></Field>
          <Field label="Confirmar nova senha"><input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password"/></Field>
        </div>
        <Button type="submit" disabled={securityBusy}>{securityBusy?"Atualizando…":"Confirmar atualização"}</Button>
        {!admin&&<Button type="button" variant="secondary" disabled={securityBusy} onClick={()=>{setPasswordOpen(false);setCurrentPassword("");setNewPassword("");setConfirmPassword("");setErrorMessage("")}}>Cancelar</Button>}
      </form></>}
    </Card>

    <PrivacyCard isAthlete={!!user?.roles.includes("ALUNO")}/>

    {!admin&&<Card className="danger-card account-action-card">
      <div className="eyebrow">CONTA E PRIVACIDADE</div>
      {!deleteOpen?<Button type="button" variant="secondary" className="own-trainer-delete" onClick={()=>{setErrorMessage("");setDeleteOpen(true)}}>Excluir conta</Button>:<>
      <h2>Excluir minha conta</h2>
      <p className="muted">Apaga de vez sua conta e seus dados: avaliações, rotina, treinos, mensagens e foto. Não dá para desfazer. Se quiser guardar uma cópia, use antes <strong>Baixar meus dados</strong>.</p>
      <form className="stack" onSubmit={e=>{e.preventDefault();void deleteAccount()}}>
        <Field label="Confirme sua senha"><input type="password" value={deletePassword} onChange={e=>setDeletePassword(e.target.value)} placeholder="Sua senha" autoComplete="current-password" required/></Field>
        <div className="danger-action"><Button type="submit" variant="secondary" disabled={securityBusy}>Confirmar exclusão</Button></div>
        {!admin&&<Button type="button" variant="secondary" disabled={securityBusy} onClick={()=>{setDeleteOpen(false);setDeletePassword("");setErrorMessage("")}}>Cancelar</Button>}
      </form></>}
    </Card>}

    {admin&&<Card className="admin-protection-card">
      <div className="eyebrow">PROTEÇÃO ADMINISTRATIVA</div>
      <h2>Encerramento da conta</h2>
      <p className="muted">A conta Admin Master não pode ser encerrada por esta tela. Isso evita a perda acidental do acesso administrativo.</p>
    </Card>}
  </div></Shell>;
}

function PhotoPicker({defaultUrl,heroName,onSave}:{defaultUrl:string;heroName?:string;onSave?:(photoUrl:string)=>Promise<void>}){
  const [value,setValue]=useState(defaultUrl);
  const [photoMenu,setPhotoMenu]=useState(false);
  const [photoView,setPhotoView]=useState(false);
  const fileInput=useRef<HTMLInputElement>(null);
  const shownValue=onSave?defaultUrl:value;
  const [processing,setProcessing]=useState(false);
  const [source,setSource]=useState("");
  const [zoom,setZoom]=useState(1);
  const [x,setX]=useState(0);
  const [y,setY]=useState(0);
  const [photoError,setPhotoError]=useState("");

  async function pick(file?:File){
    if(!file)return;
    setProcessing(true);setPhotoError("");
    try{
      const dataUrl=await fileToDataUrl(file);
      setSource(dataUrl);
      setZoom(1);
      setX(0);
      setY(0);
    }catch(err){setPhotoError((err as Error).message||"Não foi possível abrir a foto.")}finally{
      setProcessing(false);
    }
  }

  async function applyCrop(){
    if(!source)return;
    setProcessing(true);setPhotoError("");
    try{
      const dataUrl=await cropProfilePhoto(source,zoom,x,y,320);
      if(onSave)await onSave(dataUrl);
      setValue(dataUrl);
      setSource("");
    }catch(err){setPhotoError((err as Error).message||"Não foi possível atualizar a foto.")}finally{
      setProcessing(false);
    }
  }

  return <div className={`photo-picker ${heroName?"own-trainer-photo":""}`}>
    {!heroName&&<span className="field-label">Foto de perfil</span>}
    <div className="photo-picker-row">
      {heroName?<>
        <button type="button" className="avatar profile-photo trainer-profile-avatar own-photo-button" aria-label="Opções da foto de perfil" onClick={()=>setPhotoMenu(true)}>{shownValue?<img src={shownValue} alt="Foto de perfil"/>:heroName.split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase()}</button>
        <h1>{heroName}</h1>
        <input ref={fileInput} type="file" accept="image/*" hidden disabled={processing} onChange={e=>{void pick(e.target.files?.[0]);e.target.value=""}}/>
      </>:<>
        <div className="avatar profile-photo">{shownValue?<img src={shownValue} alt="Foto de perfil"/>:"👤"}</div>
        <div className="grow"><label className="file-button">{processing?"Processando…":"Escolher foto"}<input type="file" accept="image/*" disabled={processing} onChange={e=>{void pick(e.target.files?.[0]);e.target.value=""}}/></label></div>
      </>}
    </div>
    {!onSave&&<input type="hidden" name="photoUrl" value={value}/>}
    {photoError&&!source&&<div className="error-box" role="alert">{photoError}</div>}

    {photoMenu&&<div className="photo-editor-backdrop" onClick={()=>setPhotoMenu(false)}><div className="photo-editor-card" role="dialog" aria-modal="true" aria-label="Opções da foto" onClick={e=>e.stopPropagation()}><div className="section-title"><h2>Foto de perfil</h2><button type="button" className="close" aria-label="Fechar" onClick={()=>setPhotoMenu(false)}>×</button></div><div className="stack"><Button type="button" variant="secondary" disabled={!shownValue} onClick={()=>{setPhotoMenu(false);setPhotoView(true)}}>Visualizar</Button><Button type="button" disabled={processing} onClick={()=>{setPhotoMenu(false);fileInput.current?.click()}}>Editar foto</Button>{onSave&&<Button type="button" variant="secondary" disabled={processing||!shownValue} onClick={async()=>{if(!window.confirm("Remover a foto de perfil?"))return;setProcessing(true);setPhotoError("");try{await onSave("");setValue("");setPhotoMenu(false)}catch(err){setPhotoError((err as Error).message);setPhotoMenu(false)}finally{setProcessing(false)}}}>Remover foto</Button>}</div></div></div>}
    {photoView&&shownValue&&<div className="photo-editor-backdrop" onClick={()=>setPhotoView(false)}><div className="photo-editor-card own-photo-view" role="dialog" aria-modal="true" aria-label="Foto de perfil ampliada" onClick={e=>e.stopPropagation()}><button type="button" className="close" aria-label="Fechar foto" onClick={()=>setPhotoView(false)}>×</button><img src={shownValue} alt="Foto de perfil ampliada"/></div></div>}
    {source&&<div className="photo-editor-backdrop">
      <div className="photo-editor-card">
        <div className="section-title"><div><div className="eyebrow">AJUSTAR FOTO</div><h2>Enquadre sua foto de perfil</h2></div><button type="button" className="close" disabled={processing} onClick={()=>setSource("")}>×</button></div>
        <div className="photo-crop-preview">
          <img src={source} alt="" style={{transform:`translate(${x}px, ${y}px) scale(${zoom})`}}/>
        </div>
        <label className="crop-control"><span>Aproximação</span><input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label>
        <label className="crop-control"><span>Horizontal</span><input type="range" min="-80" max="80" step="1" value={x} onChange={e=>setX(Number(e.target.value))}/></label>
        <label className="crop-control"><span>Vertical</span><input type="range" min="-80" max="80" step="1" value={y} onChange={e=>setY(Number(e.target.value))}/></label>
        {photoError&&<div className="error-box" role="alert">{photoError}</div>}
        <div className="actions"><Button type="button" variant="secondary" disabled={processing} onClick={()=>setSource("")}>Cancelar</Button><Button type="button" disabled={processing} onClick={applyCrop}>{processing?"Salvando…":onSave?"Salvar esta foto":"Usar esta foto"}</Button></div>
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
