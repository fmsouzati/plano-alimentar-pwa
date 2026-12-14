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


## Iteração 31: coleta remota e prescrição manual

- A solicitação é vinculada ao ID do relacionamento ativo, com tipos independentes ASSESSMENT e ROUTINE. Existe no máximo uma pendência de cada tipo por vínculo. O atleta vê somente as próprias pendências e só pode enviá-las uma vez.
- A avaliação remota utiliza o formulário e as validações de composição já existentes; o registro tem autoria do atleta e marca de proveniência `reportedByAthlete`. O profissional responsável pode revisar, editar e excluir conforme as regras existentes de histórico. Nenhum resultado é inferido sem medidas informadas.
- A rotina declarada pelo atleta fica em `intake_requests.response_json`, não em `sport_routines`. O ciclo desejado é uma preferência e não uma prescrição automática. O personal define e salva a semana de treinamento manualmente.
- O rascunho é salvo com origem MANUAL e status DRAFT, com exercícios inicialmente vazios. Uma versão ativa previamente publicada permanece acessível ao atleta enquanto o novo ciclo está em edição. A publicação continua sendo uma ação explícita do profissional.
- A geração de planos por IA está suspensa nesta iteração. Os endpoints antigos de interpretação de rotina e áudio não são usados na interface.
- A migração 0011 é aditiva; não altera avaliações ou prescrições já existentes.

## Iteração 33: rotina mais rápida

- Objetivo: reduzir o tempo de preenchimento da rotina pelo aluno para evitar desistência.
- A rotina deixa de coletar alimentação e sono por dia. Sono e recuperação ficam somente na anamnese, evitando pergunta duplicada. Alimentação será tratada no domínio de nutrição.
- `Cargo / ocupação` sai da rotina; a jornada de trabalho por dia é suficiente para o planejamento.
- Estrutura disponível e preferências esportivas viram opções fixas (texto separado por vírgula em `equipment` e `preferences`), mantendo o formato de texto da API para compatibilidade.
- O aluno salva um dia e pode copiá-lo para os dias ainda não preenchidos; dias já preenchidos nunca são sobrescritos pela cópia.
- A API passou a aceitar rotinas sem `work`, `food` e `sleep`. Sem migração: os dados continuam em `intake_requests.response_json`.
- Triagem: cada resposta `Sim` exige uma descrição no formulário, salva em `answers.screeningDetails` (somente para as perguntas marcadas como `Sim`, até 1000 caracteres). O backend não bloqueia avaliações antigas sem descrição.

## Iteração 34: telas de acesso

- Login, cadastro, recuperação e redefinição de senha usam um único layout (`AuthLayout` em `AuthPages.tsx`), para não quebrar o visual de uma tela quando outra muda.
- Telefone é obrigatório no formulário de cadastro, mas o backend aceita cadastro sem telefone para não quebrar versões do app ainda em cache; quando enviado, precisa ter de 10 a 13 dígitos e é gravado só com números em `users.phone`.
- A confirmação de senha é validada apenas no frontend; o backend continua recebendo uma única senha.
- Aviso de solicitação (avaliação/rotina) usa o mesmo mecanismo dos lembretes de alimentação e treino (`src/lib/request-notifications.ts`): o app consulta `/api/intake` a cada minuto e ao voltar para a tela, e mostra a notificação pelo Service Worker. Limitação conhecida: com o app totalmente fechado, o aviso só aparece quando o app é aberto de novo. Para avisar com o app fechado é preciso Web Push pelo Worker (próxima etapa).
- Rascunho da rotina e da avaliação solicitadas fica no `localStorage` do aparelho (`routine-draft:<id>`, `routine-draft-personal:<atleta>`, `assessment-draft:<id>`), apagado após o envio. Não vai para o servidor: se o aluno trocar de aparelho, recomeça.
- Cada dia da rotina tem `trainingStatus` (`TRAINS`, `REST`, `NOT_TRAINING`); o backend grava quando vier um desses valores e aceita respostas antigas sem ele.

## Iteração 35: prescrição de exercícios pelo Personal

- A prescrição manual passa a gravar exercícios por sessão no mesmo formato do plano (`name`, `sets`, `reps`, `restSeconds`, `notes`, `durationMinutes`) mais `muscleGroup`. O mesmo treino da semana é repetido em todas as semanas do ciclo; ajustes por semana ficam para a revisão do plano.
- Biblioteca de exercícios fica no frontend (`src/lib/exercise-library.ts`), começando pelos exercícios do Full Body A/B/C importado da PWA pessoal. Sem tabela no banco por enquanto; o Personal pode digitar exercícios fora da lista.
- Situação do aluno na carteira vem do dashboard (`pending_intakes`, `routine_received`, `assessment_received`) e é traduzida em `src/lib/athlete-status.ts`.
- Nome do ciclo é definido pelo Personal (`Nome do ciclo` na prescrição, padrão `Ciclo de treinamento`) e pode ser renomeado depois sem gerar nova versão do plano; a renomeação fica no histórico de auditoria (`PLAN_RENAMED`).
- A tela do aluno na visão do Personal mostra o nome do aluno como título principal; o nome vem de `GET /api/evolution` para não precisar de outra chamada.

## Iteração 36: semana a partir do domingo

- A semana do app começa no domingo (padrão do calendário brasileiro). O dado continua com `dayOfWeek` 1=segunda … 7=domingo; só a ordem de exibição muda. A prescrição manual grava as sessões já ordenadas de domingo a sábado.
- Ajuste do Personal na tela do plano é aplicado à semana aberta e às seguintes, na sessão equivalente (mesmo dia, modalidade e tipo). Semanas anteriores ficam como estavam.
- A cópia da rotina para todos os dias continua copiando o fim de semana, mas marca sábado e domingo para revisão em vez de bloquear o envio (decisão do Phil: um lembrete é suficiente).

## Iteração 37: fases do ciclo e dia de descanso

- Fases padrão em terços da duração: Iniciação, Desenvolvimento e Meta (12 semanas = 1–4, 5–8, 9–12). Calculadas no frontend (`src/lib/cycle-phases.ts`) para planos antigos e gravadas pelo Worker nos novos. Edição do texto das fases fica para depois.
- Dia de descanso é uma sessão `modality: "Descanso"` no conteúdo do plano. A aprovação só exige exercícios em sessões de Musculação, então descanso libera normalmente.
- Os três treinos de segunda no plano do Felipe eram cadastro (três sessões na segunda), não erro de exibição. Agora ficam numerados e podem ser removidos.

## Iteração 38: salvamento automático da prescrição

- O Personal não precisa mais salvar: a tela grava o conteúdo com atraso de ~0,7 s após a última mudança e ao sair da tela. Liberar para o aluno continua sendo uma ação explícita (`Aprovar e liberar`).
- Enquanto a versão atual não foi liberada, os ajustes atualizam essa mesma versão (sem criar uma versão por toque). Depois de liberada, o primeiro ajuste cria uma nova versão em revisão.
- Fases do ciclo deixam de ter botões na prescrição (Phil achou redundante); o nome da fase segue junto da semana.

## Iteração 39: calendário por modalidade e descanso do aluno

- Cada aba de modalidade mostra um cartão por dia (rolagem lateral), agrupando os treinos do dia. Evita a impressão de "dia repetido" quando há mais de um treino no mesmo dia.
- Descanso definido pelo aluno vale só para a semana em que ele marcou (usa a personalização por sessão já existente, `session-override`), sem alterar a prescrição do Personal. A sessão guarda `previousSession` para desfazer.
- Descanso definido pelo Personal guarda `previousSessions` (a ficha do dia) para `Virar treino` restaurar.

## Iteração 40: fechamento Personal ↔ aluno

- O app usa `aluno` e `Personal` (com P maiúsculo) em todo texto voltado ao usuário. `Atleta` fica só no cadastro (`Sou atleta/aluno`) e em telas administrativas.
- Textos de desenvolvimento (beta, blocos futuros, workspace) não aparecem para o usuário final.
- O nome do ciclo é exibido como o Personal escreveu, sem reescrita automática.

## Iteração 41: rotina, início do aluno e contato com o Personal

- Dia de descanso na rotina é um estado próprio do dia (`rest`), salvo na hora, sem exigir disponibilidade nem jornada. É enviado como `trainingStatus: "REST"`, `availability: "Dia de descanso"` e `workHours: ""`; o Worker passa a aceitar `workHours` vazio só nesse caso.
- `Copiar para os outros dias` é oferecido uma vez por rotina (o rascunho guarda `copied`). Depois disso, cada dia é ajustado individualmente, sem novo convite de cópia.
- O telefone do Personal só aparece para o aluno com vínculo `ACTIVE`/`TRANSITION` (não aparece em solicitação pendente).
- Contato entre aluno e Personal acontece dentro do app (iteração 42: chat próprio com histórico e aviso no celular). Não usar WhatsApp nem link `wa.me`: tira o usuário do app. A API oficial do WhatsApp (Meta) serve para empresa falar com cliente, tem custo por conversa e não atende conversa entre dois usuários.
- Iteração 43 (ideia do Phil): eventos criados pelo Personal, com convite aos alunos e confirmação de presença.

## Iteração 42: mensagens entre aluno e Personal

- Conversa própria do app, sem WhatsApp. Uma conversa por vínculo (`relationship_id`); só participantes de vínculo `ACTIVE`/`TRANSITION` leem ou escrevem. Vínculo encerrado esconde a conversa, mas o histórico fica no banco.
- Aviso de mensagem nova usa o mesmo mecanismo dos outros avisos (consulta ao servidor + notificação pelo Service Worker), sem serviço externo. Web Push com o app fechado fica para depois (precisa de chave VAPID).
- Na primeira abertura do app, mensagens antigas não lidas não geram aviso (só o selo); cada mensagem avisa uma vez.
- Usuário com os dois papéis vê na tela Mensagens só as conversas do modo atual (`Meu treino` ou `Meus alunos`).
- Leitura marca todas as mensagens recebidas da conversa como lidas ao abrir; `✓ Lida` aparece só na última mensagem enviada.

## Iteração 43: eventos do Personal

- Data e horário do evento ficam como horário local de quem criou (`AAAA-MM-DDTHH:MM`), sem conversão de fuso: Personal e alunos estão na mesma cidade na maioria dos casos.
- Descrição usa formatação simples em texto (`**negrito**`, `_itálico_`, linhas com `•`/`-`), mostrada sem HTML (não há como injetar código).
- Só alunos com vínculo ativo podem ser convidados. O aluno vê o primeiro nome e a inicial do sobrenome de quem confirmou (estimula a participação sem expor dados); só o Personal vê a lista completa.
- Cancelar não apaga: o evento aparece como cancelado para todos.
- Fora desta iteração: lembrete automático no dia, `Abrir no mapa`, eventos repetidos, foto do evento.

## Iteração 44: ajustes de mensagens e eventos

- Campos de texto com 16 px no celular evitam o zoom automático do iPhone.
- O menu de baixo fica escondido enquanto o teclado está aberto (qualquer campo de texto) e na tela de conversa; ao fechar o teclado, a janela volta ao topo para não ficar fora do enquadramento.
- Mensagens e Eventos ficam como atalhos no início, não no menu de baixo (pedido do Phil). O menu do Personal: Início, Alunos, Eventos.
- Aviso com o app fechado (Web Push) continua pendente; ver `KNOWN-GAPS.md`.

## Iteração 45: segurança técnica

- O backlog fala em Supabase/RLS; o app usa Cloudflare Worker + D1, que não tem RLS. O equivalente é a checagem de acesso no Worker (`canReadAthlete`, `canAccessAthlete`, `canProfessionallyWriteAthlete`, filtros por `user_id`/vínculo em cada consulta), validada por `scripts/security-check.mjs` a cada entrega.
- Limite de tentativas guardado no próprio D1 (`rate_limits`, janela fixa), sem serviço externo. Escolhido por funcionar igual em staging e produção e não depender de recurso pago. Limpeza automática das janelas com mais de 2 dias.
- Bloqueio de login por e-mail (5 erros em 15 min) e por rede (30 tentativas em 15 min). Bloqueio temporário, não permanente, para não permitir que alguém trave a conta de outra pessoa de propósito por muito tempo.
- Senha: PBKDF2-SHA256 com salt individual, 100.000 iterações (máximo aceito pelo Workers). Senha nova exige 10+ caracteres, letras e números. Comparação de hash em tempo constante.
- Sessão: cookie HttpOnly, SameSite=Lax, Secure; termina após 14 dias sem uso (`SESSION_IDLE_DAYS`) ou 30 dias no total (`SESSION_TTL_DAYS`). Troca e recuperação de senha encerram todas as sessões.
- CSRF: além da origem, o servidor recusa gravação com `Sec-Fetch-Site` de outro site. Toda gravação exige JSON (o navegador não envia JSON de outro site sem permissão).
- Cabeçalhos das telas em `public/_headers` (Workers Static Assets). Política de conteúdo só permite scripts do próprio app; imagens aceitam `data:` (fotos) e `https:`.
- Acesso do Admin Master a dados de aluno é permitido (suporte), mas sempre registrado em `audit_logs` (`ADMIN_ATHLETE_DATA_ACCESS`).
- Mantido: Personal com vínculo `PENDING` lê a avaliação do aluno que pediu acompanhamento (regra do AGENTS.md). Entra no texto do consentimento de dados de saúde (iteração 46).
- `@cloudflare/vite-plugin` fica na linha 1.x (1.72.2): a 2.x exige migrar o `wrangler.jsonc` para `cloudflare.config.ts`; fazer isso numa iteração própria.

## Iteração 46: privacidade e LGPD

- Aceites guardados em `user_consents` (tipo, versão do texto, data, retirada). Versões em `worker/privacy.ts` e `src/lib/legal.tsx` (precisam ser iguais). Mudar a versão pede novo aceite de todos.
- Textos legais são rascunho até a revisão do advogado (decisão D6). Campos de empresa e encarregado ficam entre colchetes até as decisões D1 e D2.
- Dados de saúde usam consentimento específico (LGPD art. 11, I), separado do aceite dos Termos. Sem ele: a avaliação não é gravada (nem pelo aluno, nem pelo Personal presencialmente) e `GET /api/assessments`/`/api/evolution` devolvem a lista vazia com `healthConsent:false` para quem não é o próprio aluno. Retirar a autorização não apaga a avaliação (o aluno continua vendo); só esconde do Personal.
- O Personal com vínculo `PENDING` continua vendo a avaliação de quem pediu acompanhamento; isso está escrito no texto da autorização.
- Exclusão a pedido do titular é definitiva e imediata (escolha recomendada ao Phil em 14/12): apaga dados pessoais e de saúde; a linha em `users` fica anônima porque registros de outras pessoas apontam para ela. A regra "histórico do atleta não é apagado" do AGENTS.md vale para troca de Personal e fim de assinatura, não para o pedido de exclusão do próprio aluno.
- `audit_logs` fica após a exclusão (só ids e ações, sem dado pessoal), para prestar contas. Registros de login: 6 meses.
- Cookies: só o cookie de sessão (essencial). Sem Analytics/Pixel, não há banner de cookies; se entrar alguma ferramenta assim, o banner vem antes.
