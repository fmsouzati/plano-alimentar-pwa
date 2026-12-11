# Iteração 41 — rotina, início do aluno e contato com o Personal

Origem: teste ponta a ponta de 10/12/2026 (Phil como aluno no celular, Claude como Personal) na versão 0.37.0.

- Rotina: `Editar` no padrão; texto de abertura mais curto; `Treinos do dia` sem pergunta e com opções organizadas; `Dia de descanso` em qualquer dia; revisar sábado/domingo abre o dia; cópia oferecida uma vez; dias faltando listados com botão; `Revisar a rotina`.
- Início do aluno: próximo ciclo em menos de 24 horas.
- Ícone do perfil abre o Perfil; `Sair da conta` dentro do Perfil.
- Cartão do Personal clicável, com telefone.

Worker alterado: `GET /api/dashboard` (aluno) devolve `relationship.trainer_phone`; rotina aceita `workHours` vazio em dia de descanso. Precisa de deploy. Sem migration.

Próximas: 42 = chat aluno ↔ Personal dentro do app; 43 = eventos do Personal com confirmação de presença.
