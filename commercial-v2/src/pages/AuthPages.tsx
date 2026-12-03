import { useState } from "react";
import type { FormEvent } from "react";
import { Button, Card, Field } from "../components";
import { post } from "../lib/api";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";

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

  return <div className="auth-page">
    <div className="auth-brand">ATLETA</div>
    <Card className="auth-card">
      <div className="eyebrow">BEM-VINDO</div>
      <h1>Entre na sua conta</h1>
      <p className="muted">Treino, evolução e acompanhamento em uma única linha do tempo.</p>
      <form className="stack" onSubmit={submit}>
        <Field label="E-mail"><input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="voce@email.com" required /></Field>
        <Field label="Senha"><input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="Sua senha" required /></Field>
        {message && <div className="error-box">{message}</div>}
        <Button type="submit">Entrar</Button>
      </form>
      <button className="auth-link" onClick={()=>navigate("/register")}>Ainda não tenho conta</button>
    </Card>
  </div>;
}

export function RegisterPage() {
  const { refresh } = useAuth();
  const [role, setRole] = useState<"ALUNO"|"PERSONAL_TRAINER">("ALUNO");
  const [form, setForm] = useState({
    firstName:"", lastName:"", email:"", password:"", birthDate:"", city:"", state:"MG"
  });
  const [message, setMessage] = useState("");
  const update=(key:string,value:string)=>setForm(v=>({...v,[key]:value}));

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      setMessage("");
      await post("/api/auth/register", { ...form, role });
      await refresh();
      navigate(role==="ALUNO" ? "/app" : "/app/profile");
    } catch (err) { setMessage((err as Error).message); }
  }

  return <div className="auth-page">
    <div className="auth-brand">ATLETA</div>
    <Card className="auth-card wide">
      <div className="eyebrow">CRIAR CONTA</div>
      <h1>Como você vai usar o app?</h1>
      <div className="choice-grid two">
        <button type="button" className={`choice ${role==="ALUNO"?"selected":""}`} onClick={()=>setRole("ALUNO")}>
          <strong>Sou atleta/aluno</strong><small>Treino por conta própria ou com Personal.</small>
        </button>
        <button type="button" className={`choice ${role==="PERSONAL_TRAINER"?"selected":""}`} onClick={()=>setRole("PERSONAL_TRAINER")}>
          <strong>Sou treinador</strong><small>Quero testar o acompanhamento de alunos.</small>
        </button>
      </div>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Nome"><input value={form.firstName} onChange={e=>update("firstName",e.target.value)} required /></Field>
          <Field label="Sobrenome"><input value={form.lastName} onChange={e=>update("lastName",e.target.value)} required /></Field>
        </div>
        <Field label="E-mail"><input value={form.email} onChange={e=>update("email",e.target.value)} type="email" required /></Field>
        <Field label="Senha"><input value={form.password} onChange={e=>update("password",e.target.value)} type="password" placeholder="Mínimo de 8 caracteres" required /></Field>
        <div className="form-grid">
          <Field label="Data de nascimento"><input value={form.birthDate} onChange={e=>update("birthDate",e.target.value)} type="date" /></Field>
          <Field label="Cidade"><input value={form.city} onChange={e=>update("city",e.target.value)} placeholder="Belo Horizonte" /></Field>
        </div>
        <Field label="UF"><input value={form.state} onChange={e=>update("state",e.target.value.toUpperCase().slice(0,2))} maxLength={2} /></Field>
        {message && <div className="error-box">{message}</div>}
        <Button type="submit">Criar conta</Button>
      </form>
      <button className="auth-link" onClick={()=>navigate("/login")}>Já tenho conta</button>
    </Card>
  </div>;
}
