# Changelog

## 0.1.0 — 2026-12-02
- fundação React/Worker/D1;
- autenticação e papéis;
- perfis;
- credenciais;
- vínculo;
- avaliação/reavaliação;
- composição corporal;
- rotina manual/IA/áudio;
- HYROX com estações;
- planos versionados;
- providers OpenAI/Anthropic/mock;
- evolução/timeline;
- Admin;
- PWA;
- documentação para continuidade por IA.

## 0.2.0 — 2026-12-03
- Admin Master dedicado e separado das contas de atleta;
- lista administrativa de usuários;
- estado de vínculo no diretório de Personais;
- retorno à Home após avaliação inicial e rotina;
- reavaliação preenchida com dados anteriores;
- preferências de planejamento na rotina;
- mock de treino Full Body A/B/C com exercícios específicos;
- descanso explícito quando rotina Full Body está excessiva;
- edição do rascunho e nova versão;
- cabeçalhos de séries, repetições e descanso;
- avatar no topo;
- status de credencial em português.

## 0.3.0 — 2026-12-03
- Home do atleta baseada na PWA pessoal;
- semana atual, período e progresso do ciclo;
- treino de hoje com deep link para a sessão;
- visão compacta da semana;
- atalhos para treino, corrida, alimentação, guia 80/20, hidratação e evolução;
- ciclo passa a persistir `start_date`;
- filtro de modalidade e foco por dia no plano.

## 0.4.0 — 2026-12-03
- Home completa do Personal com área pessoal e carteira de alunos;
- Personais também passam a ter capacidade de atleta;
- reavaliação sem “não informado” artificial e triagem atual sem respostas pré-marcadas;
- datas corrigidas para o fuso de São Paulo;
- gráfico de evolução com eixo zero, escala e datas completas;
- plano sem rótulos técnicos de versão/status na experiência principal;
- português do objetivo normalizado na apresentação;
- adicionar, remover e reordenar exercícios;
- ajustes de sessão publicada persistidos sem sobrescrever o plano-base;
- editor simples de enquadramento/zoom da foto de perfil.

## 0.5.0 — 2026-12-03
- tela de treino reorganizada em `Semana → modalidade → sessão`;
- modalidades do plano geram abas dinamicamente;
- Musculação abre Full Body A/B/C ou o tipo real da sessão;
- Corrida ganha visão própria com distância, duração, intensidade, tags e orientações;
- HYROX ganha visão de sessão e estações;
- modalidades futuras usam renderer genérico sem redesign;
- `Treino de hoje` abre exatamente modalidade e sessão do dia;
- timer robusto por sessão de musculação com 60/90/120, pausa, reset, +30s e contagem negativa;
- geração mock melhora Corrida e HYROX.

## 0.6.0 — 2026-12-03
- uma pessoa continua sendo uma única entidade `User`, mesmo quando atua como Personal e Atleta;
- seletor explícito `Meu treino / Meus alunos` para contas de múltiplos papéis;
- Admin separa contas ativas, suspensas e encerradas;
- métricas administrativas contam apenas contas operacionais ativas;
- suspensão, reativação e encerramento administrativo;
- contas encerradas deixam de aparecer como operacionais;
- último Admin Master ativo protegido contra encerramento;
- foto do Admin e alteração de senha;
- troca de senha encerra todas as sessões;
- inclui a experiência de treino da Iteração 05.

## 0.7.0 — 2026-12-03
- comunicação de continuidade quando um Personal encerra a conta;
- notificação permanece na Home por até 7 dias ou até o atleta escolher uma ação;
- `Continuar por conta própria` e `Encontrar outro Personal`;
- encerramento de Personal cria evento na linha do tempo;
- backfill do caso Jorge e de vínculos antigos encerrados;
- semana destaca o dia atual no calendário e na lista;
- datas da semana usam `dd/mm`;
- Corrida mostra os cards da semana e seleciona o treino de hoje quando existir;
- protocolo de corrida alinhado à PWA pessoal usada como referência;
- documentação de migração da PWA real do Felipe.


## 0.9.0 — 2026-12-03
- plano alimentar real do Felipe migrado como seed local;
- rotina esportiva preenchida com base no ciclo 21K;
- hidratação 3,7 L e horários preservados;
- guia flexível 80/20 funcional;
- notificações locais de refeição/hidratação com as regras da PWA original;
- ciclo alimentar original preservado como concluído, mantendo o plano-base ativo.
