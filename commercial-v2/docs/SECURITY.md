# Segurança

Atualizado na iteração 45 (0.42.0). Status de cada item do backlog em `docs/COMPLIANCE-STATUS.md`.

## Como está hoje
- Acesso por pessoa: cada rota da API confere quem está logado e o vínculo (equivalente ao RLS do Supabase). Testado por `scripts/security-check.mjs`.
- Senhas: PBKDF2-SHA256, salt individual, 100.000 iterações; nunca em texto, log ou e-mail. Regra: 10+ caracteres, letras e números.
- Sessão: cookie HttpOnly, SameSite=Lax, Secure; expira após 14 dias sem uso ou 30 dias no total; `Sair de todos os aparelhos`; troca/recuperação de senha encerra todas as sessões.
- Bloqueio: 5 senhas erradas no mesmo e-mail = 15 minutos de espera; limites por rede em login, cadastro e recuperação.
- CSRF: origem conferida + `Sec-Fetch-Site` + gravações só em JSON.
- XSS: React escapa todo texto; descrição de eventos usa formatação própria sem HTML; nenhuma tela usa `dangerouslySetInnerHTML`; política de conteúdo só aceita scripts do próprio app.
- SQL: todas as consultas usam parâmetros (`?` + `bind`), sem juntar texto do usuário no SQL.
- HTTPS: Cloudflare com certificado; API redireciona HTTP para HTTPS; HSTS nas telas e na API.
- Segredos: só em `wrangler secret`/`.dev.vars` (fora do Git). O front-end não tem chave nenhuma.
- Auditoria (`audit_logs`): cadastro, login (sucesso/falha), troca/recuperação de senha, sair de todos os aparelhos, exclusão de conta, ações e acessos do Admin Master.
- Dependências: versões fixas; `npm audit` a cada entrega (no script de publicação).

## Rotina a cada entrega
1. `npm.cmd audit` sem vulnerabilidade alta ou crítica.
2. `node scripts/security-check.mjs <endereço>` com `0 com problema`.
3. Mudança em login, permissões, dados pessoais ou pagamento: revisar com a lista acima antes de publicar.

## Dados sensíveis
Anamnese e informações de saúde são dados sensíveis (LGPD). Aplicar: minimização, acesso só do aluno e do Personal vinculado, logs sem conteúdo de saúde, retenção definida e consentimento específico (iteração 46).

## Ainda falta (ver `KNOWN-GAPS.md`)
- verificação de e-mail e e-mails automáticos (depende de provedor);
- Turnstile/anti-robô;
- fotos em R2 em vez de data URL;
- backup/restauração testados (D1 Time Travel) e plano de incidentes com responsável nomeado.
