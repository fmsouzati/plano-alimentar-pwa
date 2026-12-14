# Status do backlog de conformidade legal

Referência: "Backlog — Conformidade legal do Duke Personal" (dez/2026). Atualizar a cada iteração.
Legenda: ✅ feito · 🟡 parcial · ⏳ planejado (iteração indicada) · 🔒 depende de decisão do Phil (D1–D7) · ⚖️ depende de advogado.

## Épico 4 — Segurança técnica
| # | História | Status | Onde |
|---|---|---|---|
| 4.1 | Acesso por usuário (RLS ou equivalente) | ✅ | checagem no Worker; `scripts/security-check.mjs` (it. 45) |
| 4.2 | Nenhum segredo no front-end | ✅ | chaves só no Worker; conferir `.dev.vars` fora do Git no script |
| 4.3 | Autenticação segura | 🟡 | senha forte, bloqueio, expiração, sair de todos (it. 45); falta recuperação por e-mail automático (provedor de e-mail) |
| 4.4 | Criptografia | 🟡 | HTTPS + D1 criptografado em repouso pela Cloudflare; sem criptografia extra por campo |
| 4.5 | HTTPS/TLS | ✅ | HSTS + redirecionamento (it. 45); conferir em produção |
| 4.6 | Hashing de senhas | ✅ | PBKDF2-SHA256 com salt |
| 4.7 | Injeção, XSS, CSRF | ✅ | consultas com parâmetros, React, política de conteúdo, CSRF (it. 45) |
| 4.8 | Rate limiting | ✅ | `rate_limits` (it. 45) |
| 4.9 | Auditoria de dependências | ✅ | versões fixas + `npm audit` no script de cada entrega |

## Épico 1 — LGPD
| # | História | Status |
|---|---|---|
| 1.1 | Política de Privacidade | 🟡 página `/privacidade` com rascunho (it. 46) · ⚖️ D1 D2 D6 |
| 1.2 | Consentimento específico para dados de saúde | ✅ it. 46 (sem autorização, nada é salvo nem mostrado ao Personal) |
| 1.3 | Checkbox de consentimento | ✅ caixa desmarcada no cadastro (it. 46); o app não tem formulário de novidades/marketing |
| 1.4 | Minimização | ⏳ it. 47 (inventário de campos e finalidade) |
| 1.5 | Exportar e excluir dados | ✅ `Baixar meus dados` e exclusão definitiva (it. 46); falta e-mail de confirmação (provedor) |
| 1.6 | Mapa de terceiros | ⏳ it. 47 (hoje: Cloudflare; OpenAI/Anthropic desligados) |
| 1.7–1.9 | Bases legais, finalidades, retenção | ⏳ it. 47 (proposta para revisão) · ⚖️ |
| 1.10 | Contratos com operadores | 🔒 Phil (aceitar DPA da Cloudflare) |

## Épico 2 — Termos e cookies
| # | História e status |
|---|---|
| 2.1 | Termos de Uso com aceite e versão: 🟡 aceite com versão pronto, texto rascunho (it. 46) · ⚖️ |
| 2.2–2.3 | Política e banner de cookies: ✅ não se aplica hoje: o app só usa o cookie de sessão (essencial) e não tem Analytics/Pixel. Se entrar Analytics, banner antes de ligar. |

## Épico 3 — Comercial
3.1 🔒 D1 · 3.2–3.5 🔒 D4 · 3.6–3.7 Phil (textos de divulgação) · 3.8 ⏳ it. 47 (licenças) · 3.9 ✅ IA desligada (`/api/plans/generate` suspenso); Termos e Política dizem que o treino é do Personal e que não há IA prescrevendo.

## Épico 5 — Saúde
5.1 ✅ aviso no cadastro, na tela de aceite e na autorização de saúde (it. 46) · 5.2 🔒 D3 (menores) · 5.3 ✅ anamnese só para o aluno, o Personal vinculado e o Admin (registrado).

## Épico 6 — Lojas
6.1 ⏳ após it. 47 (rótulos a partir do inventário) · 6.2 ✅ exclusão dentro do app (it. 46); link na página da loja quando publicar · 6.3 Phil.

## Épico 7 — Operação
| # | História | Status |
|---|---|---|
| 7.1 | Backups | 🟡 D1 Time Travel guarda 30 dias automaticamente; falta testar restauração |
| 7.2 | Logs seguros | ✅ auditoria + log de erro sem dados pessoais (it. 45) |
| 7.3 | Monitoramento | 🔒 D7 |
| 7.4–7.5 | Incidentes e notificação | ⏳ it. 47 (modelo do plano) · 🔒 D7 |
| 7.6 | Testes de segurança | ✅ `security-check.mjs` a cada entrega |
| 7.7 | Revisão de código | 🟡 checklist em `SECURITY.md` |
| 7.8 | Privilégios de admin | ✅ acesso auditado; Admin separado |
| 7.9–7.10 | Vulnerabilidades e auditoria periódica | 🟡 `npm audit` a cada entrega; revisão trimestral a combinar |

## Decisões em aberto (Phil)
D1 PF ou PJ · D2 encarregado de dados (DPO) e e-mail · D3 aceita menores de 18? · D4 provedor de pagamento · D5 ✅ decidido na prática: Cloudflare Worker + D1 · D6 advogado para revisar textos · D7 responsável por incidentes.
