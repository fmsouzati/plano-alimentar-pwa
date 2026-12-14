# ROADMAP DO PRODUTO — Plataforma de Treino e Evolução do Atleta

**Status:** Discovery funcional principal aprovado  
**Data da consolidação:** 02/12/2026  
**Objetivo:** servir como referência canônica para implementação, futuras IAs, auditoria de decisões e montagem posterior do pacote `.zip`.

## 1. Visão do produto
Plataforma multiusuário de treino e acompanhamento esportivo, inicialmente PWA, conectando atletas independentes, atletas acompanhados, treinadores, profissionais verificados, Admin e IA para geração assistida de planos e interpretação de contexto.

## 2. Princípios aprovados
1. `User` é a entidade central e pode ter múltiplos papéis.
2. O histórico pertence à conta do atleta.
3. Avaliações, reavaliações, vínculos e planos são versionados.
4. Toda geração por IA é identificável e auditável.
5. Toda aprovação profissional é auditável.
6. Credenciais profissionais são entidades separadas do perfil.
7. O fornecedor de IA é intercambiável.
8. O fornecedor de transcrição é independente do fornecedor de IA.
9. Perder ou trocar Personal não apaga histórico nem plano.
10. Vencimento de assinatura não apaga histórico.
11. Reavaliação não bloqueia treino vigente.
12. A experiência é mobile-first, rápida e responsiva.
13. Informações de saúde/composição não podem ser apresentadas como garantia de resultado.

## 3. Estratégia CREF
### Beta
- CREF não bloqueia cadastro nem participação nos testes.
- Treinadores sem CREF podem ser encontrados no ambiente de teste.
- O objetivo é validar UX, fluxos, criação de rotina, vínculo, IA e acompanhamento.

### Comercialização
Antes do lançamento comercial de funcionalidades profissionais reguladas:
- validar juridicamente o enquadramento da empresa;
- definir Responsável Técnico;
- validar eventual registro de Pessoa Jurídica no CREF;
- definir quais ações exigem CREF verificado;
- implementar a autorização no backend;
- impedir uso indevido da credencial de um RT para acobertar atuação de terceiros não habilitados.

### Responsável Técnico
O modelo deve permitir cadastrar um RT. Em cenário inicial comercial, caso exista apenas um sócio com CREF atuando como profissional habilitado, o sistema deve conseguir concentrar nele os processos profissionais que juridicamente forem necessários.

## 4. Informação de mercado
Referência recente do 5º Panorama Setorial Fitness Brasil:
- 92% dos personal trainers da amostra declararam CREF ativo;
- mais de 90% tinham bacharelado, isolado ou combinado com licenciatura;
- 79% atuavam como autônomos ou PJ.

É uma amostra, não um censo nacional.

Conclusão: a exigência futura de CREF tende a atingir principalmente uma minoria do mercado formal pesquisado, mas o beta não deve restringir participação por esse critério.

## 5. Papéis
### ADMIN_MASTER
Gestão global, exceções, usuários, Personais, atletas, transições, auditoria e futuramente cobrança.

### ATHLETE
Perfil, anamnese, avaliações, objetivos, rotina, plano, execução, evolução, histórico e vínculo opcional com Personal.

### TRAINER
Perfil profissional, modalidades, formação, experiência, credenciais, alunos, vínculos e revisão de planos.

### PROFESSIONAL_VERIFIED
Estado/permissão futura baseada em credencial verificada, sem necessidade de criar outro tipo rígido de usuário.

## 6. Perfil do treinador
### Cadastro básico
- nome;
- sobrenome;
- e-mail;
- data de nascimento;
- cidade;
- UF;
- autenticação.

### Perfil profissional
- foto;
- nome de exibição;
- cidade/UF;
- sobre mim;
- tempo de experiência;
- modalidades com familiaridade;
- formato de atendimento;
- região de atendimento.

### Formação
- escolaridade;
- graduação;
- curso;
- instituição;
- situação: concluído, cursando, não se aplica;
- pós-graduação;
- cursos;
- certificações.

### Credenciais
Entidade `ProfessionalCredential` com:
- tipo;
- número;
- emissor;
- UF/região;
- datas;
- status de verificação;
- fonte de verificação.

Tipos futuros:
- CREF;
- certificações de modalidade;
- cursos reconhecidos;
- outras credenciais.

## 7. Selos
Separar:
- credenciais verificadas;
- certificações verificadas;
- selos internos da plataforma.

Selos internos futuros podem incluir perfil completo, tempo de plataforma, quantidade de alunos acompanhados e indicadores de aderência.

## 8. Vínculo do atleta
Atleta pode procurar Personal por:
- nome;
- primeiro nome;
- código;
- cidade;
- UF.

Resultado exibe:
- foto;
- nome;
- código;
- cidade;
- modalidades;
- descrição;
- credenciais/selos.

Se o atleta já tiver criado um rascunho com IA, esse rascunho acompanha a solicitação de vínculo.

## 9. Anamnese inicial
### Identificação
Nome, sobrenome, e-mail, nascimento, cidade/UF.

### Triagem
Condições relevantes, sintomas, medicamentos, dores, lesões, limitações e cuidados.

### Histórico
Controles selecionáveis:
- nunca treinou;
- já treinou;
- menos de 6 meses;
- 6 a 12 meses;
- 1 a 2 anos;
- 2 a 5 anos;
- mais de 5 anos;
- tempo parado.

### Objetivos
- ganhar músculo;
- perder gordura;
- força;
- condicionamento;
- corrida;
- performance esportiva;
- saúde/disposição;
- mobilidade;
- outro.

Também permitir objetivo livre por texto ou áudio.

## 10. Composição corporal
Inicialmente usar método clássico de circunferências Navy como estimativa.

Guardar medidas brutas:
- altura;
- peso;
- pescoço;
- abdômen/cintura;
- quadril quando aplicável.

Apresentar:
- gordura corporal estimada;
- peso estimado de gordura corporal;
- massa corporal sem gordura estimada;
- meta, se definida.

## 11. Meta corporal
Exemplo: `14,3% atual → meta 10%`.

A plataforma acompanha a tendência, sem prometer resultado.

## 12. Rotina esportiva
### Manual
Por dia:
`Modalidade → Tipo/Foco`

Permitir `+ mais um treino` no mesmo dia.

### IA
Usuário pode escrever ou gravar áudio.
Botão: **Analisar minha semana**.

Fluxo:
`áudio/texto → interpretação → rotina editável → treino personalizado`.

## 13. Taxonomia inicial
### Musculação
Full Body, AB, ABC, ABCD ou mais, Upper/Lower, Push/Pull/Legs, personalizado, IA sugere.

### Corrida
Rodagem leve/moderada, ritmo/tempo, tiros, fartlek, subida, longão, regenerativo, prova/simulado.

### HYROX
Corrida em fadiga, técnica de estações, força específica, sessão híbrida, simulado parcial, simulado completo.

Estações oficiais representáveis individualmente:
SkiErg, Sled Push, Sled Pull, Burpee Broad Jumps, Row, Farmers Carry, Sandbag Lunges, Wall Balls.

### Futebol
Treino completo, técnico, tático, condicionamento, jogo, recreativo, recuperação.

### Vôlei
Treino completo, técnico, tático, condicionamento, jogo, recreativo.

### Natação
Técnica, contínuo leve, endurance, intervalado, velocidade, regenerativo, águas abertas, prova/simulado.

O banco deve aceitar novas modalidades sem redesign estrutural.

## 14. IA de treinamento
Receber somente contexto estruturado relevante:
- anamnese;
- triagem;
- objetivo;
- nível;
- histórico;
- composição;
- dores/limitações;
- rotina;
- modalidades;
- disponibilidade;
- duração;
- instruções do Personal;
- metodologia;
- evento-alvo.

Fluxo:
`input estruturado → IA → JSON estruturado → validação backend → draft → revisão → aprovação/publicação`

## 15. IA multi-provider
Arquitetura:
```text
TrainingAI
  ↓
AIProvider
  ├─ OpenAIProvider
  ├─ AnthropicProvider
  └─ FutureProvider
```

Contratos do produto:
- `TrainingPlanSchema`
- `RoutineInterpretationSchema`
- `AssessmentSummarySchema`

Áudio:
`Audio → TranscriptionProvider → Text → AIProvider → Structured JSON`

## 16. Planos e versionamento
### TrainingPlan
Plano lógico.

### TrainingPlanVersion
Snapshot completo por versão.

### PlanApproval
Guarda:
- versão;
- aprovador;
- credencial usada quando aplicável;
- data/hora;
- status.

Nunca sobrescrever versão aprovada.

## 17. Ciclos
Não fixar universalmente base, desenvolvimento, deload, específico ou taper.

O motor sugere fases conforme modalidade, objetivo, experiência, duração, disponibilidade, prova-alvo e resposta nas avaliações.

Alterar uma sessão não altera automaticamente ocorrências futuras.
Propagação só por ação explícita.

## 18. Reavaliação
Reavaliação = nova versão da avaliação inicial.

Interface:
> Na avaliação anterior você informou...

Se antes estava vazio:
> Não informado na avaliação anterior.

Comparar:
- dores;
- limitações;
- saúde/medicamentos;
- continuidade;
- sono/energia/recuperação;
- objetivos;
- disponibilidade;
- rotina;
- peso;
- circunferências;
- composição;
- metas.

## 19. Periodicidade
Configurável por modalidade, objetivo e metodologia.

Sugestão inicial:
- 4 semanas: inicial + final;
- 8 semanas: inicial + intermediária + final;
- 12 semanas: inicial + ~6 semanas + final;
- 16 semanas: checkpoints intermediários + final.

Reavaliação:
- notificação in-app;
- push opcional;
- destaque na Home;
- não bloqueia treino vigente;
- mostra próxima data prevista.

## 20. Minha Evolução
Área permanente do atleta.

Filtros:
- gordura corporal;
- peso;
- massa corporal sem gordura;
- medidas;
- performance futura;
- aderência futura.

Usar gráfico de linha para tendência longitudinal, sempre com números e interpretação textual.

## 21. Linha do tempo
Guardar eventos datados:
- conta criada;
- avaliação;
- reavaliação;
- plano;
- versão;
- aprovação;
- início/fim de vínculo;
- troca de Personal;
- período independente;
- período sem assinatura;
- novo plano;
- retomada;
- cancelamento;
- exclusão.

Mensagem de benefício:
> Seu histórico acompanha você.

## 22. Saída do Personal
Personal possui `effective_end_date`.

Antes:
- atleta é comunicado;
- vínculo permanece ativo.

Na data:
- backend encerra automaticamente;
- atleta passa a sem Personal;
- histórico permanece;
- plano permanece conforme regra comercial.

Atleta pode:
- continuar independente;
- procurar outro Personal.

## 23. Diretório de Personais
Filtros:
- nome;
- código;
- cidade;
- UF;
- modalidade.

Exibe:
- foto;
- nome;
- cidade;
- modalidades;
- apresentação;
- credenciais;
- selos.

Futuro:
- disponibilidade;
- atendimento online/presencial;
- faixa de preço;
- avaliações;
- ranking;
- recomendação por compatibilidade.

## 24. Perfil do atleta
Incentivar:
- foto;
- nome;
- cidade;
- objetivos;
- modalidades;
- avaliações atualizadas.

Mensagem contextual:
> Complete seu perfil para melhorar seu acompanhamento.

## 25. Assinaturas e cobrança
Separar:
- conta;
- vínculo;
- plano de treino;
- assinatura;
- cobrança.

Não escolher ainda Stripe, Mercado Pago, Pagar.me, Bling ou ERP.

Criar abstrações para evitar lock-in.

## 26. Métricas
Downloads são importantes, mas não definem sucesso sozinhos.

### Aquisição
Instalações, origem, cadastro iniciado/concluído.

### Ativação
Anamnese concluída, rotina criada, primeiro plano, primeiro treino.

### Engajamento
DAU, WAU, MAU, DAU/MAU, sessões, treinos planejados/concluídos.

### Retenção
D1, D7, D30, coortes, churn, retorno após fim do plano.

### Marketplace
Personais cadastrados/ativos, atletas vinculados/independentes, solicitações, aceite, troca, duração do vínculo.

### Evolução
Avaliações, reavaliações no prazo, aderência ao ciclo e conclusão.

### Monetização futura
Conversão, MRR, ARPU, churn, LTV, CAC, renovação.

Benchmark usado no discovery:
- Adjust: LATAM com referência ampla de ~26% D1 e ~5% D30.
- Sensor Tower: Health & Fitness global com 3,6 bilhões de downloads em 2024.

## 27. Arquitetura inicial
Frontend:
- PWA;
- mobile-first;
- responsivo;
- SPA leve;
- Capacitor futuramente se necessário.

Backend:
- Cloudflare Worker.

Banco:
- Cloudflare D1.

Preservar o app pessoal atual.
Construir nova versão em staging/branch separada.

## 28. Entidades preliminares
```text
User
UserRole
AthleteProfile
TrainerProfile
ProfessionalCredential
AthleteTrainerRelationship
Assessment
AssessmentVersion
AssessmentAnswer
BodyMeasurement
BodyCompositionEstimate
AthleteGoal
SportRoutine
SportRoutineSession
TrainingPlan
TrainingPlanVersion
TrainingCycle
TrainingPhase
TrainingWeek
TrainingSession
TrainingExercise
PlanGenerationRun
PlanApproval
Subscription
CommercialPlan
BillingCustomer
Payment
BillingEvent
Notification
PushSubscription
TimelineEvent
AuditLog
```

## 29. Estados
### AthleteTrainerRelationship
PENDING, ACTIVE, TRANSITION, ENDED, REJECTED

### TrainingPlanVersion
DRAFT, DRAFT_AI, DRAFT_ATHLETE_AI, UNDER_REVIEW, APPROVED, PUBLISHED, ARCHIVED

### Credential
NOT_PROVIDED, PROVIDED, PENDING_VERIFICATION, VERIFIED, REJECTED, EXPIRED

### Subscription
TRIAL, ACTIVE, PAST_DUE, CANCEL_SCHEDULED, CANCELLED, EXPIRED

## 30. Segurança e LGPD
- IDs internos;
- minimização de dados;
- dados de saúde tratados como sensíveis;
- autorização por papel e relacionamento;
- auditoria;
- chaves só no backend;
- reautenticação para exclusão;
- sessões revogáveis;
- logs sem dados sensíveis indevidos;
- política de retenção a definir;
- consentimentos versionados quando necessários.

## 31. Estrutura futura do `.zip`
```text
/docs
  PRODUCT.md
  ROADMAP.md
  ARCHITECTURE.md
  DATA-MODEL.md
  UX-FLOWS.md
  AI.md
  SECURITY.md
  LEGAL-COMPLIANCE.md
  DECISIONS.md
  API-CONTRACTS.md
  DEPLOYMENT.md
  TESTING.md

README.md
AGENTS.md
CHANGELOG.md
.env.example
package.json
```

Objetivo: qualquer IA ou desenvolvedor deve conseguir entender produto, decisões, arquitetura, setup, modelo de dados e regras críticas.

## 32. Decision log / ADR
Registrar:
- PWA primeiro;
- D1;
- histórico versionado;
- IA provider-agnostic;
- transcrição separada;
- credencial como entidade própria;
- estratégia CREF beta vs comercial;
- vínculo;
- saída do Personal;
- reavaliação.

## 33. Próxima fase
### A. Fundação documental
Consolidar documentos e nomenclatura.

### B. Modelo de dados
ERD, entidades, relacionamentos, estados, versionamento, auditoria, migrations D1.

### C. Backend
Auth, autorização, perfis, vínculo, avaliações, planos, IA, notificações.

### D. Frontend
Login/cadastro, onboarding, aluno, Personal, Admin, reavaliação, evolução, diretório.

### E. Beta
Testes internos, usuários sem bloqueio de CREF, analytics, entrevistas, ajustes.

### F. Pré-comercial
Validação jurídica, RT, CREF/PJ, permissões, cobrança, termos, privacidade, segurança e lojas.

## 34. Fora do escopo imediato
- nutrição;
- comunidade/social;
- ranking público;
- brindes;
- cashback;
- marketplace completo;
- pagamentos;
- ERP;
- comissão;
- pricing final;
- app stores;
- verificação automática de credenciais;
- chat;
- teleatendimento.

## 35. Critério para começar a codificar
- ROADMAP aprovado;
- modelo de dados inicial;
- estados definidos;
- autorização desenhada;
- contratos de IA definidos;
- staging definido.

**Status atual:** ROADMAP consolidado.  
**Próximo artefato:** `DATA-MODEL.md` + ERD inicial.
