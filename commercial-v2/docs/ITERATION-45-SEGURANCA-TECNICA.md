# Iteração 45 — segurança técnica (0.42.0)

Origem: backlog de conformidade legal do Duke Personal, Épico 4 (P0/P1) e itens 7.2, 7.6, 7.8.

Entregue:
- limite de tentativas (login, cadastro, recuperação, troca de senha, exclusão de conta, IA, gravações);
- bloqueio temporário após 5 senhas erradas;
- regra de senha única (10+, letras e números) no app e no servidor;
- sessão expira após 14 dias sem uso; `Sair de todos os aparelhos`;
- CSRF mais rígido; cabeçalhos de proteção nas telas e na API; HTTPS obrigatório na API;
- erros sem detalhe técnico; log sem dados pessoais;
- foto de perfil validada; acesso do Admin a dados de aluno auditado;
- bibliotecas fixadas e sem vulnerabilidades conhecidas;
- teste automático `scripts/security-check.mjs`.

Migration: `0015_security.sql`.
