import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Button, Card, Field } from "../components";
import { post } from "../lib/api";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";
import { promptInstallApp } from "../lib/pwa-install";
import { PASSWORD_HINT, passwordProblem } from "../lib/password";
import { HEALTH_NOTICE } from "../lib/legal";
import { LegalLinks } from "./PrivacyPages";

function EyeIcon({open}:{open:boolean}){
  return open
    ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 4.3A10.5 10.5 0 0112 4c5 0 8.5 4.2 9.5 6-.5.9-1.7 2.5-3.4 3.8M6.2 6.2C4.3 7.4 3 9.1 2.5 10c1 1.8 4.5 6 9.5 6 1 0 2-.2 2.9-.5"/></svg>
    : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6S18 18 12 18 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.5"/></svg>;
}

function PasswordInput({value,onChange,placeholder,autoComplete="current-password",required=true,show:controlledShow,onToggle}:{value:string;onChange:(value:string)=>void;placeholder?:string;autoComplete?:string;required?:boolean;show?:boolean;onToggle?:()=>void}){
  const [ownShow,setOwnShow]=useState(false);
  const show=controlledShow??ownShow;
  const toggle=onToggle??(()=>setOwnShow(v=>!v));
  return <div className="password-control">
    <input value={value} onChange={e=>onChange(e.target.value)} type={show?"text":"password"} placeholder={placeholder} autoComplete={autoComplete} required={required} autoCapitalize="none" autoCorrect="off" spellCheck={false}/>
    <button type="button" className={`password-toggle ${show?"is-visible":""}`} onClick={toggle} aria-pressed={show} aria-label={show?"Ocultar senha":"Mostrar senha"} title={show?"Ocultar senha":"Mostrar senha"}>
      <EyeIcon open={show}/><span>{show?"Ocultar":"Mostrar"}</span>
    </button>
  </div>;
}

function AuthLayout({children,className=""}:{children:ReactNode;className?:string}){
  return <div className="auth-page login-page">
    <div className="auth-stage">
      <div className="auth-brand-block">
        <img className="login-mark" src="/icon.svg" alt=""/><div className="auth-brand">Duke Personal</div>
      </div>
      <Card className={`auth-card login-card ${className}`}>{children}</Card>
    </div>
  </div>;
}

async function shareApp(setMessage:(value:string)=>void){
  const payload={
    title:"Duke Personal",
    text:"Duke Personal • Treino, evolução e acompanhamento esportivo em um só lugar.",
    url:window.location.origin
  };
  try{
    if(navigator.share){await navigator.share(payload);return}
    await navigator.clipboard.writeText(`${payload.title}\n${payload.text}\n${payload.url}`);
    setMessage("Link do Duke Personal copiado para compartilhar.");
  }catch(err){
    if((err as Error).name!=="AbortError")setMessage("Não foi possível abrir o compartilhamento neste dispositivo.");
  }
}

function authMessageClass(message:string){
  return /copiado|instala|Safari|tela de início|tela inicial|já está instalado/i.test(message)
    ? "success-box"
    : "error-box";
}

function AuthFooter({setMessage}:{setMessage:(value:string)=>void}){
  async function install(){
    setMessage(await promptInstallApp());
  }
  return <div className="auth-footer-actions">
    <button type="button" className="auth-link compact" onClick={()=>void install()}>Instalar app</button>
    <button type="button" className="auth-link compact" onClick={()=>void shareApp(setMessage)}>Compartilhar app</button>
  </div>;
}

export function LoginPage() {
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      setMessage("");
      await post("/api/auth/login", { email, password });
      await refresh();
      navigate("/app");
    } catch (err) { setMessage((err as Error).message); }
  }

  return <AuthLayout>
        <div className="login-intro">
          <div className="eyebrow">BEM-VINDO</div>
          <h1>Entre na sua conta</h1>
          <p className="muted">Acesse seu treino, alimentação e evolução.</p>
        </div>

        <form className="stack login-form" onSubmit={submit}>
          <Field label="E-mail"><input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="voce@email.com" autoComplete="email" required /></Field>
          <Field label="Senha"><PasswordInput value={password} onChange={setPassword} placeholder="Sua senha"/></Field>
          <div className="login-support-row">
            
            <button type="button" className="auth-link inline" onClick={()=>navigate("/forgot-password")}>Esqueci minha senha</button>
          </div>
          {message && <div className={authMessageClass(message)}>{message}</div>}
          <Button type="submit" className="login-submit">Entrar</Button>
        </form>

        <div className="login-account-actions">
          <span>Ainda não tem conta?</span>
          <button className="auth-link compact" onClick={()=>navigate("/register")}>Criar conta</button>
        </div>

        <AuthFooter setMessage={setMessage}/>
        <div className="auth-legal-footer"><LegalLinks/></div>
  </AuthLayout>;
}

function maskPhone(value:string){
  const d=value.replace(/\D/g,"").slice(0,11);
  if(d.length<=2)return d.length?`(${d}`:"";
  if(d.length<=6)return `(${d.slice(0,2)}) ${d.slice(2)}`;
  if(d.length<=10)return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
}

function maskBirthDate(value:string){
  const digits=value.replace(/\D/g,"").slice(0,8);
  if(digits.length<=2)return digits;
  if(digits.length<=4)return `${digits.slice(0,2)}/${digits.slice(2)}`;
  return `${digits.slice(0,2)}/${digits.slice(2,4)}/${digits.slice(4)}`;
}

function birthDateToIso(value:string){
  if(!value.trim())return "";
  const match=value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!match)return null;
  const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);
  const date=new Date(Date.UTC(year,month-1,day));
  if(
    date.getUTCFullYear()!==year||
    date.getUTCMonth()!==month-1||
    date.getUTCDate()!==day||
    year<1900||
    date.getTime()>Date.now()
  )return null;
  return `${String(year).padStart(4,"0")}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
}

export function RegisterPage() {
  const { refresh } = useAuth();
  const [role, setRole] = useState<"ALUNO"|"PERSONAL_TRAINER"|null>(null);
  const [form, setForm] = useState({
    firstName:"", lastName:"", email:"", phone:"", birthDate:"", city:"", state:"", password:"", confirmPassword:""
  });
  const [message, setMessage] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acceptLegal, setAcceptLegal] = useState(false);
  const update=(key:string,value:string)=>setForm(v=>({...v,[key]:value}));
  const phoneDigits=form.phone.replace(/\D/g,"");
  const passwordsTyped=form.password.length>0&&form.confirmPassword.length>0;
  const passwordsMatch=form.password===form.confirmPassword;

  function chooseRole(next:"ALUNO"|"PERSONAL_TRAINER"){
    setRole(next);
    setMessage("");
    requestAnimationFrame(()=>{
      document.getElementById("registration-form")?.scrollIntoView({behavior:"smooth",block:"start"});
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if(!role){setMessage("Escolha como você vai usar o app.");return}
    const normalizedBirthDate=birthDateToIso(form.birthDate);
    if(normalizedBirthDate===null){setMessage("Informe a data de nascimento no formato DD/MM/AAAA.");return}
    if(phoneDigits.length<10){setMessage("Informe o telefone com DDD. Ex.: (31) 99999-9999.");return}
    const weak=passwordProblem(form.password);if(weak){setMessage(weak);return}
    if(!passwordsMatch){setMessage("As duas senhas não estão iguais. Digite novamente.");return}
    if(!acceptLegal){setMessage("Para criar a conta, leia e aceite os Termos de Uso e a Política de Privacidade.");return}
    if(busy)return;
    setBusy(true);
    try {
      setMessage("");
      const {confirmPassword:_confirm,...data}=form;
      await post("/api/auth/register", { ...data, phone: phoneDigits, birthDate: normalizedBirthDate, role, acceptLegal });
      await refresh();
      navigate("/app");
    } catch (err) { setMessage((err as Error).message); } finally { setBusy(false); }
  }

  return <AuthLayout className="register-card">
      <button type="button" className="auth-back-button" onClick={()=>navigate("/login")}>‹ Voltar para o login</button>
      <div className="eyebrow">CRIAR CONTA</div>
      <h1>{role?"Complete seu cadastro":"Como você vai usar o app?"}</h1>
      {!role&&<p className="muted">Primeiro escolha seu perfil. Depois mostramos apenas os campos necessários para criar a conta.</p>}

      <div className={`choice-grid two ${role?"registration-role-selected":""}`}>
        <button type="button" className={`choice ${role==="ALUNO"?"selected":""}`} onClick={()=>chooseRole("ALUNO")}>
          <strong>Sou atleta/aluno</strong><small>Quero treinar com acompanhamento do meu Personal.</small>
        </button>
        <button type="button" className={`choice ${role==="PERSONAL_TRAINER"?"selected":""}`} onClick={()=>chooseRole("PERSONAL_TRAINER")}>
          <strong>Sou treinador</strong><small>Quero realizar o acompanhamento dos meus alunos.</small>
        </button>
      </div>

      {role&&<form id="registration-form" className="stack registration-form" onSubmit={submit}>
        <div className="registration-role-summary">
          <span>{role==="ALUNO"?"Conta de atleta/aluno":"Conta de treinador"}</span>
          <button type="button" onClick={()=>setRole(null)}>Alterar perfil</button>
        </div>
        <div className="form-grid">
          <Field label="Nome"><input value={form.firstName} onChange={e=>update("firstName",e.target.value)} required /></Field>
          <Field label="Sobrenome"><input value={form.lastName} onChange={e=>update("lastName",e.target.value)} required /></Field>
        </div>
        <Field label="E-mail"><input value={form.email} onChange={e=>update("email",e.target.value)} type="email" autoComplete="email" required /></Field>
        <Field label="Telefone (com DDD)"><input value={form.phone} onChange={e=>update("phone",maskPhone(e.target.value))} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(31) 99999-9999" maxLength={15} required /></Field>
        <div className="form-grid">
          <Field label="Data de nascimento"><input value={form.birthDate} onChange={e=>update("birthDate",maskBirthDate(e.target.value))} type="text" inputMode="numeric" autoComplete="bday" maxLength={10} placeholder="DD/MM/AAAA" /></Field>
          <Field label="Cidade"><input value={form.city} onChange={e=>update("city",e.target.value)} placeholder="Sua cidade" autoComplete="address-level2" /></Field>
        </div>
        <Field label="UF"><input value={form.state} onChange={e=>update("state",e.target.value.toUpperCase().replace(/[^A-Z]/g,"").slice(0,2))} maxLength={2} placeholder="UF" autoComplete="address-level1" /></Field>
        <div className="register-password-block">
          <Field label="Crie sua senha"><PasswordInput value={form.password} onChange={v=>update("password",v)} placeholder={PASSWORD_HINT} autoComplete="new-password" show={showPasswords} onToggle={()=>setShowPasswords(v=>!v)}/></Field>
          <Field label="Confirme a senha"><PasswordInput value={form.confirmPassword} onChange={v=>update("confirmPassword",v)} placeholder="Digite a mesma senha" autoComplete="new-password" show={showPasswords} onToggle={()=>setShowPasswords(v=>!v)}/></Field>
          {passwordsTyped&&<div className={`password-match ${passwordsMatch?"ok":"bad"}`} role="status">{passwordsMatch?"✓ As senhas são iguais":"As senhas ainda não são iguais"}</div>}
        </div>
        <p className="health-notice">{HEALTH_NOTICE}</p>
        <label className="consent-check">
          <input type="checkbox" checked={acceptLegal} onChange={e=>setAcceptLegal(e.target.checked)}/>
          <span>Li e aceito os <LegalLinks/>.</span>
        </label>
        {message && <div className={authMessageClass(message)}>{message}</div>}
        <Button type="submit" className="register-submit" disabled={busy}>{busy?"Criando conta…":"Criar conta"}</Button>
      </form>}

      {!role&&message&&<div className={authMessageClass(message)}>{message}</div>}
  </AuthLayout>;
}

export function ForgotPasswordPage(){
  const [email,setEmail]=useState("");
  const [message,setMessage]=useState("");
  const [sent,setSent]=useState(false);

  async function submit(e:FormEvent){
    e.preventDefault();
    try{
      setMessage("");
      const result=await post<any>("/api/auth/password-reset/request",{email});
      setSent(true);
      setMessage(result.message||"Solicitação registrada.");
    }catch(err){setMessage((err as Error).message)}
  }

  return <AuthLayout className="forgot-card">
      <button type="button" className="auth-back-button" onClick={()=>navigate("/login")}>‹ Voltar para o login</button>
      <div className="login-intro">
      <div className="eyebrow">RECUPERAR ACESSO</div>
      <h1>Esqueceu sua senha?</h1>
      <p className="muted">Informe o e-mail da sua conta. Nossa equipe confirma a solicitação e envia um link seguro, de uso único, para você criar uma nova senha.</p>
      </div>
      <form className="stack login-form" onSubmit={submit}>
        <Field label="E-mail"><input value={email} onChange={e=>setEmail(e.target.value)} type="email" autoComplete="email" placeholder="voce@email.com" required/></Field>
        {message&&<div className={sent?"success-box":"error-box"}>{message}</div>}
        {!sent&&<Button type="submit" className="login-submit">Solicitar recuperação</Button>}
      </form>
      {sent&&<Button className="login-submit top-space" onClick={()=>navigate("/login")}>Voltar para o login</Button>}
  </AuthLayout>;
}

export function ResetPasswordPage(){
  const token=new URLSearchParams(window.location.search).get("token")||"";
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [message,setMessage]=useState("");
  const [done,setDone]=useState(false);

  async function submit(e:FormEvent){
    e.preventDefault();
    const weak=passwordProblem(password);if(weak){setMessage(weak);return}
    if(password!==confirm){setMessage("A confirmação da senha não confere.");return}
    try{
      setMessage("");
      await post("/api/auth/password-reset/confirm",{token,newPassword:password});
      setDone(true);
      setMessage("Senha redefinida. Agora você já pode entrar com a nova senha.");
    }catch(err){setMessage((err as Error).message)}
  }

  return <AuthLayout className="reset-card">
      <div className="eyebrow">NOVA SENHA</div>
      <h1>Redefina sua senha</h1>
      {!token?<div className="error-box">Este link de recuperação não contém um token válido.</div>:<form className="stack login-form" onSubmit={submit}>
        <Field label="Nova senha"><PasswordInput value={password} onChange={setPassword} placeholder={PASSWORD_HINT} autoComplete="new-password"/></Field>
        <Field label="Confirmar nova senha"><PasswordInput value={confirm} onChange={setConfirm} placeholder="Repita a nova senha" autoComplete="new-password"/></Field>
        {message&&<div className={done?"success-box":"error-box"}>{message}</div>}
        {!done&&<Button type="submit">Salvar nova senha</Button>}
      </form>}
      <button className="auth-link" onClick={()=>navigate("/login")}>{done?"Entrar na conta":"Voltar para o login"}</button>
  </AuthLayout>;
}
