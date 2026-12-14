# Segurança

## Implementado no primeiro bloco
- cookie HttpOnly;
- `SameSite=Lax`;
- `Secure` em HTTPS;
- sessão persistida e revogável;
- password hashing PBKDF2/SHA-256 com salt individual;
- checagem de mesma origem em mutações com `Origin`;
- autorização por papel e vínculo;
- API keys apenas no Worker;
- `.dev.vars` ignorado pelo Git;
- audit log;
- separação staging/produção.

## Dados sensíveis
Anamnese e informações de saúde são dados sensíveis. Aplicar:
- minimização;
- necessidade de acesso;
- logs sem conteúdo sensível desnecessário;
- política de retenção;
- consentimentos quando juridicamente necessários.

## Antes de produção
Obrigatório revisar:
- rate limiting;
- Turnstile/anti-abuso;
- recuperação de senha;
- verificação de e-mail;
- rotação de sessão;
- política de senha;
- monitoramento;
- backup/restore;
- exclusão e retenção LGPD;
- CSP;
- headers adicionais;
- upload de mídia em R2 ou serviço equivalente;
- pentest/revisão de segurança.
