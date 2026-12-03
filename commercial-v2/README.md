# Athlete Platform V2 — Fundação de staging

Primeiro bloco full-stack da versão comercial.

## O que já está implementado

- cadastro e login;
- papéis `ALUNO`, `PERSONAL_TRAINER`, `ADMIN_MASTER`;
- perfil do atleta;
- perfil profissional;
- formação, modalidades e credenciais;
- busca de Personal por nome/código/cidade;
- solicitação e aprovação de vínculo;
- leitura do contexto do atleta durante vínculo pendente;
- avaliação e reavaliação;
- método de composição corporal;
- histórico de avaliações;
- rotina manual;
- rotina por texto;
- gravação de áudio + endpoint de transcrição;
- plano de treino versionado;
- IA mock/OpenAI/Anthropic;
- visão do Personal sobre o aluno;
- evolução e timeline;
- Admin básico;
- exclusão de conta;
- PWA.

> Esta é a fundação executável. O editor profissional completo, timer, propagação de sessão, agendamento de reavaliação e push entram no próximo grande bloco.

---

# ETAPA 1 — Proteger o projeto atual

Abra o **PowerShell**.

```powershell
cd "C:\Users\Nicole Coimbra\Desktop\plano-alimentar-pwa"
git status
```

Antes de continuar, o ideal é o `git status` não mostrar alterações que você não quer perder.

Crie uma branch:

```powershell
git checkout -b feature/commercial-v2-foundation
```

Resultado esperado:

```text
Switched to a new branch 'feature/commercial-v2-foundation'
```

---

# ETAPA 2 — Colocar esta aplicação no repositório

Extraia este ZIP.

Copie a pasta `athlete-platform-v2` para dentro do repositório e renomeie para:

```text
commercial-v2
```

Resultado:

```text
C:\Users\Nicole Coimbra\Desktop\plano-alimentar-pwa
├── ...seus arquivos atuais...
└── commercial-v2
    ├── src
    ├── worker
    ├── migrations
    ├── docs
    ├── package.json
    └── wrangler.jsonc
```

Entre nela:

```powershell
cd "C:\Users\Nicole Coimbra\Desktop\plano-alimentar-pwa\commercial-v2"
```

Instale:

```powershell
npm install
```

---

# ETAPA 3 — Criar variáveis locais

```powershell
Copy-Item .dev.vars.example .dev.vars
notepad .dev.vars
```

Troque:

```text
BOOTSTRAP_ADMIN_SECRET=troque-por-uma-chave-grande-e-aleatoria
```

por uma senha aleatória grande que você guarde localmente.

No primeiro teste mantenha:

```text
AI_PROVIDER=mock
TRANSCRIPTION_PROVIDER=mock
```

Assim a IA não gera custo.

Nunca faça commit de `.dev.vars`.

---

# ETAPA 4 — Login Cloudflare

```powershell
npx wrangler login
```

O navegador abrirá para autorizar.

---

# ETAPA 5 — Criar D1 de staging

```powershell
npx wrangler d1 create athlete-platform-v2-staging
```

A Cloudflare retornará um `database_id`.

Abra:

```powershell
notepad wrangler.jsonc
```

Localize:

```text
00000000-0000-0000-0000-000000000000
```

e substitua pelo `database_id` real.

Não use o banco da futura produção.

---

# ETAPA 6 — Aplicar banco local

```powershell
npm run db:migrate:local
```

A migration esperada é:

```text
0001_init.sql
```

Depois rode:

```powershell
npm run dev
```

Abra o endereço mostrado pelo Vite, normalmente:

```text
http://localhost:5173
```

---

# ETAPA 7 — Teste ponta a ponta local

## Janela normal
Crie uma conta **Atleta**.

Teste:

1. Perfil.
2. Avaliação inicial.
3. Rotina.
4. Gerar plano.
5. Evolução.
6. Diretório de Personais.

## Janela anônima
Crie uma conta **Treinador**.

Preencha:

1. Foto/URL.
2. Cidade.
3. Sobre mim.
4. Modalidades.
5. Formação.
6. Credencial opcional.

Volte para o atleta:

1. busque o treinador;
2. abra o perfil;
3. solicite acompanhamento.

Volte para o treinador:

1. abra **Alunos**;
2. clique em **Revisar**;
3. confirme que consegue ver avaliação, rotina e rascunho;
4. aceite o vínculo;
5. abra o plano do aluno.

---

# ETAPA 8 — Tornar sua conta Admin Master

Primeiro crie sua conta normalmente.

Com o app local rodando:

```powershell
$body = @{ email = "SEU_EMAIL_AQUI" } | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:5173/api/admin/bootstrap" `
  -Headers @{ "x-bootstrap-secret" = "O_MESMO_SEGREDO_DO_DEV_VARS" } `
  -ContentType "application/json" `
  -Body $body
```

Resultado esperado:

```text
ok
--
True
```

Saia e entre novamente no app.

Agora sua sessão deve carregar `ADMIN_MASTER`.

---

# ETAPA 9 — Testar IA sem pagar API

Já está configurado:

```text
AI_PROVIDER=mock
```

O adapter mock gera o ciclo inteiro para testar:

- banco;
- versionamento;
- semanas;
- sessões;
- UI;
- histórico.

---

# ETAPA 10 — OpenAI real, quando quiser

No `.dev.vars`:

```text
AI_PROVIDER=openai
OPENAI_API_KEY=SUA_CHAVE
TRANSCRIPTION_PROVIDER=openai
```

Não coloque a chave em código ou Git.

O modelo é configurado em `wrangler.jsonc`:

```text
OPENAI_MODEL
OPENAI_TRANSCRIBE_MODEL
```

---

# ETAPA 11 — Anthropic real, quando quiser

No `.dev.vars`:

```text
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=SUA_CHAVE
```

A transcrição continua independente.

Exemplo:

```text
AI_PROVIDER=anthropic
TRANSCRIPTION_PROVIDER=openai
```

Claude pensa/gera o plano e OpenAI apenas transcreve o áudio.

---

# ETAPA 12 — Validar antes do staging remoto

```powershell
npm run typecheck
npm run build
```

Não avance para o deploy se houver erro.

---

# ETAPA 13 — Criar banco remoto

Depois do local aprovado:

```powershell
npm run db:migrate:remote
```

O Wrangler pedirá confirmação.

Confirme apenas que o banco exibido é:

```text
athlete-platform-v2-staging
```

---

# ETAPA 14 — Secrets no Worker remoto

Nunca salve API keys em `wrangler.jsonc`.

Para o bootstrap:

```powershell
npx wrangler secret put BOOTSTRAP_ADMIN_SECRET
```

Para OpenAI, se for usar:

```powershell
npx wrangler secret put OPENAI_API_KEY
```

Para Anthropic:

```powershell
npx wrangler secret put ANTHROPIC_API_KEY
```

---

# ETAPA 15 — Deploy staging

```powershell
npm run deploy
```

A Cloudflare retornará uma URL parecida com:

```text
https://athlete-platform-v2-staging.SEUSUBDOMINIO.workers.dev
```

Essa é a versão de teste.

**Não altere ainda o GitHub Pages atual.**

---

# ETAPA 16 — Commit

Na raiz do repositório:

```powershell
cd "C:\Users\Nicole Coimbra\Desktop\plano-alimentar-pwa"

git add commercial-v2
git status
git commit -m "feat: add commercial v2 full-stack foundation"
git push -u origin feature/commercial-v2-foundation
```

---

# Próximo grande bloco

Depois de validar esta fundação:

1. editor completo do plano pelo Personal;
2. edição por sessão/data;
3. `Aplicar nas próximas semanas`;
4. execução do treino pelo atleta;
5. timer completo;
6. carga/repetições/RPE;
7. reavaliação programada;
8. notificações in-app e push;
9. saída programada de Personal;
10. instrumentação de analytics do beta.

Não precisamos redesenhar a arquitetura para isso. O modelo atual já foi preparado para essas extensões.
