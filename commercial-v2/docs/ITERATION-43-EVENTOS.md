# Iteração 43 — eventos do Personal

Origem: ideia do Phil em 10/12/2026: o Personal cria um evento completo (título, descrição com emojis e formatação, local, horário), convida os alunos, e eles confirmam ou recusam. Objetivo: engajamento.

- Migration `0014_events.sql` (precisa rodar `db:migrate:remote`).
- Worker: rotas `/api/events…` (ver `API-CONTRACTS.md`).
- Front: `src/pages/EventsPage.tsx` (lista, criar/editar, detalhe e presença), `src/lib/events.ts` (aviso de convite), `src/lib/rich-text.tsx` (formatação), cartão no início do aluno, item `Eventos` no menu do Personal.
- Testado localmente (wrangler dev + D1 local): criação com formatação e emoji, convite a um aluno e a todos, resposta Vou/Não vou, lista de presença, edição, cancelamento, bloqueio de aluno criando ou editando evento.
