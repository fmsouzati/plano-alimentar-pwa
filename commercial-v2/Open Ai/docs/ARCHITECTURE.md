# Arquitetura

## Topologia

```text
PWA React/Vite
    │
    ├── assets
    │
    └── /api/*
          ↓
   Cloudflare Worker
      ├── autenticação
      ├── autorização
      ├── domínio
      ├── D1
      ├── AIProvider
      └── TranscriptionProvider
```

## Decisões

- Um único Worker de staging serve frontend e API.
- D1 é o banco do MVP.
- API e frontend compartilham a mesma origem.
- Sessão via cookie HttpOnly, SameSite=Lax.
- Sessões são persistidas no D1.
- Senhas usam PBKDF2 SHA-256 com salt individual.
- IA recebe snapshots estruturados, nunca acesso irrestrito ao banco.
- Avaliações, rotinas e planos são versionados.
- Staging usa banco separado da futura produção.
- A PWA pessoal atual não é substituída neste bloco.

## Autorização

### Atleta
Pode ler e alterar seus próprios dados.

### Personal
Com vínculo `PENDING`:
- pode ler o contexto do atleta necessário para revisar a solicitação;
- não pode alterar avaliação ou gerar/aprovar plano para o atleta.

Com vínculo `ACTIVE` ou `TRANSITION`:
- pode ler contexto;
- pode gerar/revisar versões;
- pode aprovar/publicar conforme permissões do produto.

### Admin
Pode realizar operações administrativas previstas pela API.

A regra CREF será ativada na camada de autorização antes da comercialização.
