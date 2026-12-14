# Decision log

## 2026-12-02 — PWA comercial isolada
A nova versão será criada em `/commercial-v2`, sem substituir a PWA pessoal atual.

## 2026-12-02 — Worker + D1
Frontend e API compartilham um deploy de staging em Cloudflare Workers. Dados ficam em D1 separado.

## 2026-12-02 — Beta sem bloqueio por CREF
CREF não impede cadastro, busca ou participação nos testes. A autorização regulatória será ativada antes da comercialização.

## 2026-12-02 — Credencial separada do perfil
`ProfessionalCredential` representa CREF e certificações futuras.

## 2026-12-02 — Histórico pertence ao atleta
Fim de vínculo ou assinatura não apaga avaliações, planos e timeline.

## 2026-12-02 — IA agnóstica
Provider e transcrição são abstrações independentes.

## 2026-12-02 — Versões auditáveis
Plano, geração e aprovação são separados. Uma versão publicada não é sobrescrita silenciosamente.

## 2026-12-02 — Vínculo pendente permite leitura
O Personal pode revisar avaliação, rotina e rascunho enquanto decide aceitar o aluno. Alterações exigem vínculo ativo ou Admin.

## 2026-12-02 — Desenvolvimento sem custo obrigatório de IA
`AI_PROVIDER=mock` e `TRANSCRIPTION_PROVIDER=mock` são defaults de staging/local.

## 2026-12-03 — Admin Master é conta separada
O Admin Master não reutiliza conta de atleta de teste. A conta administrativa nasce apenas com `ADMIN_MASTER`.

## 2026-12-03 — Conta real do Felipe será migrada separadamente
Os dados do app pessoal existente devem ser importados para uma futura conta real de atleta. Não usar o usuário Felipe criado apenas para testes locais.

## 2026-12-03 — Diretório respeita estado do vínculo
`PENDING`, `ACTIVE` e `TRANSITION` são refletidos na interface e substituem a ação de solicitar acompanhamento novamente.

## 2026-12-03 — Personal também usa o app como atleta
Toda conta `PERSONAL_TRAINER` recebe também capacidade `ALUNO` para gerenciar sua própria avaliação, treino e evolução. A Home do Personal apresenta essas áreas separadas da carteira de alunos.

## 2026-12-03 — Personalização de sessão publicada
O atleta pode adicionar, remover e reordenar exercícios de uma sessão publicada. A alteração é persistida como `training_session_overrides` vinculada à versão publicada, sem sobrescrever o plano-base aprovado.

## 2026-12-03 — Datas operacionais no fuso do produto
Avaliações e eventos de timeline usam `America/Sao_Paulo` como referência operacional do beta brasileiro, evitando avanço de data causado por UTC no período noturno.

## 2026-12-03 — Navegação do treino orientada por modalidade
A tela de execução não assume apenas musculação/corrida.

Estrutura:
`Semana → modalidade disponível → sessão`.

As modalidades são derivadas do plano da semana. Musculação, Corrida e HYROX possuem renderers especializados; qualquer modalidade adicional utiliza um renderer genérico até receber UX própria.

O deep link de `Treino de hoje` deve abrir a modalidade e a sessão exatas daquele dia.

## 2026-12-03 — Identidade única com múltiplos papéis
Uma pessoa física possui uma única entidade `User` e um único login.

Se o usuário for Personal e também quiser treinar no app:
- o mesmo `User` possui `PERSONAL_TRAINER` e `ALUNO`;
- `trainer_profiles` guarda a identidade profissional;
- `athlete_profiles` guarda a identidade esportiva pessoal;
- planos, avaliações e evolução do próprio profissional usam seu `athlete_user_id`;
- alunos acompanhados permanecem relacionados ao mesmo `trainer_user_id`.

Não criar contas duplicadas para a mesma pessoa apenas para trocar de papel.
A interface permite alternar explicitamente entre `Meu treino` e `Meus alunos`.

## 2026-12-03 — Saída imediata do Personal e continuidade do atleta
Quando um Personal encerra a conta no mesmo dia:
- a conta profissional deixa de operar imediatamente;
- os vínculos ativos são encerrados;
- o atleta mantém plano, avaliações, evolução e histórico;
- o atleta recebe uma notificação de continuidade;
- a Home mostra o aviso por até 7 dias ou até o usuário escolher uma ação;
- o atleta pode continuar independente ou buscar outro Personal;
- o evento é preservado na linha do tempo.

`TRANSITION` continua disponível para encerramentos realmente programados para uma data futura, mas não é usado para simular atividade após uma exclusão imediata.

## 2026-12-04 — autoria profissional

- O atleta deixa de criar avaliação, rotina e plano de treino.
- O Personal é o autor da anamnese/avaliação esportiva, rotina e prescrição de treino.
- O atleta continua dono do histórico e pode personalizar apenas a execução de uma sessão quando essa função existir.
- IA de interpretação e geração pertence ao workspace profissional.
- A arquitetura futura deve permitir Nutricionista com autoria exclusiva do domínio de alimentação, mantendo o mesmo atleta como centro dos dados.
