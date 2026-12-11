# Iteração 42 — mensagens entre aluno e Personal

Origem: Phil, 10/12/2026: "permitir que eles pudessem conversar dentro do próprio aplicativo", sem WhatsApp.

- Migration `0013_messages.sql` (precisa rodar `db:migrate:remote`).
- Worker: rotas `/api/messages…` (ver `API-CONTRACTS.md`).
- Front: `src/pages/MessagesPage.tsx` (lista e conversa), `src/lib/messages.ts` (selo de não lidas e aviso no celular), atalhos no início do aluno e no acompanhamento do aluno, item `Mensagens` no menu.
- Testado localmente (wrangler dev + D1 local): Personal e aluno novos, vínculo aceito, troca de mensagens nos dois sentidos, selo de não lidas, leitura, bloqueio de terceiro (404).

Próxima: 43 = eventos do Personal com confirmação de presença.
