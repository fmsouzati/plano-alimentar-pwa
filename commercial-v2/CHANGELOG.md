## 0.32.1

- Sono e recuperação: seleção de duração e múltiplas percepções na rotina e na anamnese, preservando observações e registros anteriores.

## 0.32.0

- Confirmação de envio de avaliação e rotina, com opção presencial.
- Rotina semanal com escolhas de disponibilidade, refeições, sono, trabalho e atividades, revisão e identificação de autoria.
- Destaque de solicitações pendentes e ajustes de espaçamento na anamnese, perfil e navegação.

## 0.31.0

- Solicitações remotas de avaliação e rotina com revisão pelo atleta, vinculadas à relação ativa.
- Montagem manual de ciclo sem IA; rascunhos separados da publicação.
- Ajustes de marca, fotos, segurança e navegação.
- Migração 0011_remote_intake.sql.

## 0.30.0 — Iteração 30

- Marca Duke Personal, ajustes de avatar e apresentação editável.
- Anamnese e composição obrigatórias no cliente e no servidor; visualização, edição e exclusão de avaliações profissionais.
- Rotina manual sem gravação ou interpretação IA; acesso à ficha após salvar.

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

## 0.11.0 — 2026-12-03
- botão de mostrar/ocultar senha no login e cadastro;
- fluxo de solicitação de recuperação de senha;
- redefinição por link de uso único com expiração de 30 minutos;
- Admin Master pode liberar e copiar o link de recuperação no painel;
- sessões abertas são encerradas após redefinição da senha;
- botão “Compartilhar app” usa o compartilhamento nativo do celular;
- metadados Open Graph/Twitter passam a identificar o app como “Atleta”;
- título do navegador atualizado para “Atleta | Treino e Evolução”.

## 0.12.0 — 2026-12-03
- cadastro mobile passa a usar divulgação progressiva: primeiro escolhe atleta ou treinador, depois o formulário aparece;
- tela de treino ganha estado de carregamento e deixa de piscar o onboarding antes de abrir o plano já existente;
- ciclo pessoal passa a ser apresentado como `Projeto Meia Maratona • 21,1 km`;
- login/cadastro ganham ação `Instalar app`;
- Home do atleta ganha atalho de instalação;
- iPhone recebe instrução para Safari → Compartilhar → Adicionar à Tela de Início;
- navegadores compatíveis usam o prompt nativo de instalação quando disponível.

## 0.13.0 — 2026-12-03
- padronização de largura e safe area no iPhone/PWA;
- Semana, Musculação, Corrida e Funcional passam a usar a mesma escala visual mobile;
- calendário semanal exibe os sete dias sem estourar a lateral;
- seletores de sessão deixam de usar cards largos com recorte à direita;
- tabela de musculação vira uma lista mobile legível, sem largura mínima de desktop;
- timer, métricas de corrida e detalhes funcionais ficam mais compactos;
- barra inferior fica menor e ocupa menos área útil;
- alimentação recebe cabeçalho, lembretes, indicadores e dias da semana mais compactos;
- carregamento de Treino passa a usar uma transição curta `Abrindo seu treino…`.

## 0.14.0 — 2026-12-03
- cabeçalho do treino remove texto de importação e mantém o nome da meia maratona em uma linha no mobile;
- card do ciclo passa a mostrar uma única vez a fase da semana;
- abas Semana/Musculação/Corrida ficam alinhadas e reutilizam o mesmo espaçamento;
- calendário semanal volta a ser horizontal e arrastável;
- seletores de sessão de Musculação, Corrida e outras modalidades passam a usar a mesma faixa compacta;
- cards de corrida deixam de ocupar altura excessiva;
- descrição longa do Full Body é removida da execução da musculação;
- timer de descanso passa a seguir o padrão visual compacto da PWA pessoal, com duas linhas de três botões;
- remoção de exercício passa a exigir confirmação antes de persistir;
- botão de exclusão ganha alvo visual mais seguro no celular.

## 0.15.0 — 2026-12-04
- atleta passa a consumir/execução; avaliação, rotina e prescrição viram autoria exclusiva do profissional responsável;
- backend bloqueia escrita esportiva pelo próprio atleta, inclusive por chamada direta à API;
- workspace do Personal ganha ações claras de Avaliar, Rotina e Treino por aluno;
- vínculo pendente permanece somente leitura;
- Home do atleta deixa de pedir preenchimento de anamnese/rotina/plano e passa a aguardar prescrição profissional;
- rodapé do atleta reduzido para Início, Treino e Alimentação; rodapé profissional separado;
- seta de voltar adicionada globalmente nas telas internas;
- treino do atleta é redesenhado com base na PWA pessoal: abas simples, corrida colorida, protocolo pré-corrida, monitoramento de carga, timer e ficha Full Body enxutos;
- atleta pode reordenar/remover exercício somente da sessão específica; exclusão exige confirmação;
- inclusão de exercício fica reservada ao profissional;
- áudio da rotina tenta SpeechRecognition nativo e mantém fallback para transcrição via backend;
- provider mock deixa de inserir texto de desenvolvimento como se fosse transcrição;
- documentação preparada para futuro domínio de Nutricionista.

## 0.16.0 — 2026-12-04
- cabeçalho semanal, abas, seletor de Full Body, timer e ficha passam a usar a mesma largura útil;
- abas Semana / Full Body / Corrida distribuem espaço igualmente;
- Full Body A/B/C passam a ocupar colunas proporcionais;
- timer deixa de ter largura máxima própria e acompanha a ficha;
- modo Editar ficha ganha puxador maior e explícito para reordenação tipo playlist;
- reordenação é visual durante o arraste e persiste apenas ao soltar, reduzindo salvamentos repetidos.

## 0.17.0 — 2026-12-04
- corrige overflow horizontal global que permitia arrastar o PWA para uma faixa branca à direita;
- `.page` passa a rolar somente no eixo vertical;
- calendários e seletores horizontais continuam com rolagem própria;
- remove a barra de rolagem interna visível no web sem desativar scroll por mouse/touch;
- adiciona contenção de largura para Home, Treino, Alimentação e demais telas.

## 0.19.1 — 2026-12-05
- Iteração 19 consolidada em um único pacote para a tela de Treino;
- `Editar ficha` vira botão visual real;
- modo de edição alterna para `✓ Concluir edição`;
- puxadores e exclusão aparecem somente durante a edição;
- exclusão continua exigindo confirmação;
- até quatro abas principais ocupam a mesma linha com largura proporcional;
- cinco ou mais abas passam a usar faixa horizontal rolável sem quebrar o layout.

## 0.20.0 — 2026-12-05
- categoria principal `Full Body` passa a ser exibida como `Musculação`;
- ficha pronta usa três colunas úteis e dá prioridade real ao nome do exercício;
- modo de edição mantém grip e exclusão sem afetar o layout de leitura;
- botão `Editar ficha / Concluir edição` é movido para o cabeçalho do treino;
- timer ganha margem de segurança para valores positivos e negativos;
- controles do timer ficam mais compactos e deslocados para a direita;
- padrão é genérico para atletas com Treino A/B/C/D/E ou outras divisões de musculação.

## 0.21.0 — 2026-12-05
- timer passa a ser isolado por sessão de treino; trocar A/B/C não reutiliza o estado visual da sessão anterior;
- alimentação do dia atual prioriza o evento em andamento;
- eventos encerrados deixam de aparecer na linha do tempo operacional do dia;
- após o evento atual, aparecem apenas refeições e hidratações futuras;
- dias diferentes de hoje continuam exibindo a programação completa;
- Evolução volta ao rodapé do atleta com acesso direto ao histórico e gráficos;
- regra temporal de alimentação passa a ser padrão reutilizável para outros atletas.

## 0.22.0 — 2026-12-05
- avatar do topo ganha menu com Perfil e Sair;
- Perfil ganha ação explícita de logout e retorno ao login;
- foto salva no perfil passa a atualizar também `users.photo_url`, garantindo persistência no avatar após refresh/login;
- Evolução fica mais enxuta, sem textos redundantes;
- métricas disponíveis passam a ser Massa magra, Massa de gordura e Peso;
- `Massa sem gordura` passa a ser apresentada como `Massa magra`;
- Personal/Admin podem abrir a mesma Evolução do aluno pelo workspace;
- workspace do Personal ganha ação `Evolução`.

## 0.23.0 — 2026-12-05
- tela de login reorganizada para a primeira demonstração do produto;
- marca `ATLETA` deixa de ser fixa e passa a fazer parte do mesmo bloco responsivo do card;
- elimina colisão entre nome do aplicativo e formulário em telas menores;
- campos, recuperação de senha, entrada, criação de conta, instalação e compartilhamento ganham hierarquia visual própria;
- login respeita safe area e viewport mobile sem overflow.

## 0.24.0 — 2026-12-05
- cadastro ganha botão explícito `Voltar para o login`;
- data de nascimento passa a aceitar digitação com máscara DD/MM/AAAA;
- data digitada é validada e normalizada antes do envio ao backend;
- Cidade e UF deixam de sugerir Belo Horizonte/MG como padrão;
- Personal recém-cadastrado passa a entrar pela Home profissional, não pelo Perfil;
- `Prescrever` mostra pré-requisito de vínculo quando não existe aluno ativo;
- solicitações pendentes continuam visíveis mesmo no fluxo de prescrição;
- salvamento do perfil profissional ganha confirmação flutuante visível na posição atual da tela;
- instalação PWA ganha orientação específica para iPhone, Android, Chrome desktop e Edge.

### Complemento — diretório e vínculo
- diretório do atleta ganha CTA direto `Solicitar acompanhamento`;
- perfil público do Personal é centralizado e passa a exibir experiência, atendimento, região, formação, instituição, modalidades e CREF;
- busca por nome tolera correspondência pelo início do nome para reduzir erro de digitação;
- solicitação gera notificação para o Personal;
- enquanto a solicitação está pendente, o Personal consegue revisar avaliação, rotina, treino atual e evolução em modo leitura;
- após aceitar, o mesmo workspace libera Avaliar/Reavaliar, Rotina e Treino.

## 0.25.0 — 2026-12-05
- perfil público do Personal passa a ocupar a tela inteira;
- perfil ganha botão de fechar/voltar no topo;
- CTA `Solicitar acompanhamento` fica fixo e sempre visível no rodapé da tela do perfil;
- lista de Personais também ganha CTA direto `Quero este Personal`;
- após solicitar, o estado muda para `Solicitação enviada`;
- fluxo Atleta → Personal fica concluído sem depender de descobrir ações escondidas no modal.

## 0.26.0 — 2026-12-05
- card `Acompanhamento` do atleta passa a abrir diretamente o perfil do Personal já escolhido;
- a rota `/app/directory?trainer=<id>` abre o perfil do profissional automaticamente em tela cheia;
- vínculo `PENDING` passa a ser apresentado como `Solicitação em análise`;
- botão do acompanhamento pendente passa a ser `Ver solicitação`;
- perfil sem vínculo mantém o CTA `Solicitar acompanhamento`;
- o atleta não precisa voltar ao diretório nem refazer a busca depois de escolher um Personal.

## 0.27.0 — 2026-12-05
- aceite de vínculo no workspace `Revisar` ganha estado de processamento e atualização forçada após sucesso;
- recusa de solicitação exige confirmação para evitar toque acidental;
- atleta recebe aviso na Home quando o Personal aceita ou recusa o acompanhamento;
- reavaliação remove textos redundantes do primeiro registro importado;
- `Massa sem gordura` é apresentada como `Massa magra`;
- composição corporal passa a permitir Método da Marinha, Dobras cutâneas 3 pontos, Dobras cutâneas 7 pontos, Bioimpedância e percentual informado;
- protocolos de dobras cutâneas usam Jackson-Pollock + equação de Siri;
- rotina continua versionada e ganha histórico com restauração de versão anterior;
- treino ganha histórico de versões com restauração para revisão antes de liberar;
- Evolução passa a usar gráfico de barras;
- lembrete diário de treino é disparado no período da manhã quando o PWA está ativo e abre a sessão correta;
- notificações de alimentação e treino passam a carregar rota de destino para abrir o app na tela correspondente;
- Service Worker passa a tratar clique em notificações.


## 0.28.0 — 2026-12-07
- rodapé do Personal reduzido a Início, Alunos e Perfil, sem remover a prescrição do workspace;
- perfil do Personal com foto e nome centralizados, vitrine em modo leitura e edição sob demanda;
- atualização de foto independente da ficha profissional, sincronizada entre conta, perfil profissional e perfil de atleta;
- seção de sessão redundante removida do perfil do Personal;
- segurança e privacidade exibem os formulários após ação explícita, mantendo validação de senha e confirmação de exclusão.

## 0.29.0 — 2026-12-07
- Home do atleta: foto do Personal abre perfil; quatro atalhos; navegação inferior simplificada.
- Perfis: foto central com menu de visualização/edição; segurança e privacidade recolhidas; avatar circular e títulos redundantes removidos.
- API: foto do atleta independente da ficha; foto do Personal no dashboard.

## 0.30.0 — 2026-12-09
Ajustes do teste com aluna no preenchimento da rotina (solicitação do Personal):
- tela da rotina mostra que é a `Solicitação de avaliação do seu Personal` e um indicador de 3 etapas (Informações gerais, Sua semana, Revisar e enviar);
- `Ciclo desejado` passa a se chamar `Por quanto tempo você quer seguir este treino?`, com explicação e duração em meses;
- `Estrutura disponível` vira opções de toque (academia completa, academia básica/de prédio, em casa com ou sem equipamentos, ao ar livre), com mais de uma escolha;
- `Preferências esportivas` vira lista de modalidades para selecionar;
- campo `Cargo / ocupação` removido da rotina (a jornada de trabalho continua por dia);
- informações gerais são salvas primeiro (`Salvar e continuar`) e ficam resumidas com botão `Editar`;
- cada dia mantém disponibilidade para treino, jornada de trabalho e atividades; alimentação e sono saíram da rotina (sono já é perguntado na anamnese);
- características do trabalho ficaram opcionais;
- `Confirmar dia` virou `Salvar <dia>`; depois de salvar, aparece o botão `Copiar para todos os outros dias`, e qualquer dia pode ser ajustado depois;
- cabeçalho de cada dia mostra `✓ Preenchido` com o resumo do dia, no lugar do contador `0 atividades`; barra `X de 7 dias preenchidos`;
- `Revisar rotina` aparece assim que os 7 dias estão preenchidos;
- API `/api/intake/:id/routine` não exige mais `work`, `food` e `sleep`; respostas antigas que tinham esses campos continuam sendo exibidas ao Personal;
- triagem da anamnese: ao responder `Sim`, aparece um campo para descrever, com `Salvar` e `Editar`; a descrição é salva em `answers.screeningDetails` e aparece na revisão. Antes o texto se perdia ao salvar.

## 0.31.0 — 2026-12-09
Ajustes do teste das telas de acesso:
- `Esqueci minha senha` e `Redefinir senha` passam a usar o mesmo visual do login (logo e nome no topo, cartão centralizado), com `‹ Voltar para o login` no topo do cartão;
- depois de solicitar a recuperação, o botão vira `Voltar para o login`;
- `Criar conta` também usa o visual do login, centralizado;
- novo campo `Telefone (com DDD)` no cadastro, com máscara `(31) 99999-9999`; obrigatório na tela e gravado em `users.phone`;
- senha passa a ser o último passo do cadastro, com `Confirme a senha` e aviso em tempo real se as duas são iguais;
- botão do olho mostra o texto `Mostrar`/`Ocultar`, área de toque maior e controla os dois campos de senha juntos no cadastro;
- botão `Já tenho conta` removido do cadastro (o `Voltar para o login` já cumpre esse papel);
- aviso no celular quando o Personal envia solicitação de avaliação ou de rotina (mesmo mecanismo dos lembretes de alimentação e treino; cada solicitação avisa uma vez e abre direto o formulário);
- Home do atleta sem plano ganha o botão `🔔 Avisar no celular quando meu Personal pedir algo` quando as notificações ainda não estão liberadas;
- Home do atleta: quando há solicitação pendente, o primeiro cartão vira `SEU PERSONAL PEDIU`, com os botões `Preencher avaliação` e `Preencher rotina da semana` dentro dele; sem solicitação, o texto fala em `prescrição do seu próximo treino`; vínculo ainda pendente mostra `Aguardando <Personal> aceitar`;
- `Revisar avaliação` redesenhada: cartão de destaque, seções com ícones (Objetivos, Saúde, Histórico, Medidas), objetivos e histórico em etiquetas, medidas em quadradinhos, triagem mostra só os pontos de atenção com a descrição;
- rotina: frase explicando que é o padrão básico que a pessoa consegue manter, para o Personal montar a prescrição do próximo treino, não para controlar o dia a dia;
- rotina: `Atividades` em cartão próprio, com `Treino neste dia`, `Não treino neste dia` e `Não estou treinando atualmente / vou começar agora` (gravado em `trainingStatus` do dia);
- rotina: horário da atividade digitável (`07:00`, aceita `7` ou `0700`) e sem estourar o cartão;
- rotina: `Salvar <dia>` fica acima de `+ Adicionar outra atividade`;
- rascunho automático: rotina e avaliação solicitadas pelo Personal ficam salvas no aparelho; se o aluno sair no meio, continua de onde parou; o rascunho é apagado depois do envio;
- toda navegação para uma página nova abre no topo (janela e áreas com rolagem própria), e a troca de etapas da rotina e da avaliação também volta ao topo;
- migration `0012_user_phone.sql` (aditiva).

## 0.32.0 — 2026-12-09
Lado do Personal e prescrição de exercícios:
- carteira do Personal (Início e Alunos) mostra a situação real de cada aluno: `Aguardando o aluno preencher`, `✓ Avaliação e rotina recebidas • prescrever treino`, `Treino em rascunho`, `Treino ativo` (no lugar de `Prescrição pendente` fixo);
- workspace do aluno: cartão `PRÓXIMO PASSO` quando avaliação e rotina chegaram; botões viram `Avaliação recebida` / `Rotina recebida` (abrem a visualização) em vez de oferecer enviar a solicitação de novo; pedir reavaliação/rotina atualizada fica como link discreto;
- cartão `Treino` inteiro é clicável e abre a prescrição;
- cartão `Evolução` mostra gráfico de barras (peso, massa magra, massa de gordura) com marca da avaliação anterior e variação;
- avaliação aberta pelo Personal aparece no novo formato de leitura (cartão de destaque com peso, gordura, massa magra e massa de gordura) com `Editar avaliação`;
- rotina recebida aparece em formato visual: resumo, etiquetas e semana em cartões por dia;
- prescrição manual redesenhada: espaçamento entre títulos e campos, campos que não quebram ao remover treino, abas por dia (SEG…DOM), `Copiar de outro dia`, rascunho automático no aparelho;
- novo `+ Exercício` em cada treino: escolhe grupo muscular → exercício (biblioteca com os exercícios do Full Body A/B/C da PWA original, com séries/reps/descanso de referência, mais opções comuns e campo livre) → séries, repetições e descanso; editar, reordenar e remover;
- exercícios são gravados no plano (`content.weeks[].sessions[].exercises`) e aparecem na tela do treino.
- tela do aluno (visão do Personal): sai `Workspace do Personal` e o subtítulo; fica `Acompanhamento do aluno` com o nome do aluno em destaque, grande;
- nome do ciclo: campo `Nome do ciclo` na prescrição e botão `✎ Renomear ciclo` no cartão do plano (`PUT /api/plans/:id/title`);
- cartão do plano ocupa a largura toda: nome do ciclo, semanas, versão e status, modalidades e semana com contagem de exercícios.

## 0.33.0 — 2026-12-10
Ajustes da validação do Personal (prescrição e semana):
- semana começa no domingo em todo o treino: calendário, abas da modalidade, lista de sessões e abas da prescrição (DOM, SEG … SÁB); as sessões aparecem em ordem de dia, sem a segunda repetida no fim;
- quadro `Salvar alterações / Aprovar e liberar` saiu do rodapé flutuante e virou um cartão fixo no topo do plano, com a situação (`Rascunho • ainda não liberado` / `Liberado para o aluno`) e aviso de `Alterações não salvas`;
- `Aprovar e liberar` salva antes as alterações pendentes (`Salvar e liberar`), para nada se perder;
- exercício incluído, removido ou reordenado pelo Personal na tela do plano vale desta semana em diante (antes ficava só na semana aberta);
- título da prescrição mostra `PRESCRIÇÃO DE <ALUNO>` e o rótulo `Nome do ciclo` acima do nome do ciclo;
- `+ Adicionar exercício` na tela do plano usa o mesmo passo a passo da prescrição (grupo → exercício → séries), com botões `3 séries`, `8–12 reps`, descanso e a frase `Vai ficar: 3 séries de 8–12 repetições, descanso de 1min 30s`; sem valores pré-preenchidos sem explicação;
- rotina do aluno: depois de `Copiar para todos os outros dias`, sábado e domingo ficam marcados `⚠ Revisar` e aparece o lembrete `Revise o fim de semana`, com botões para abrir cada dia.

## 0.34.0 — 2026-12-10
Prescrição do Personal, segunda rodada de validação:
- topo da prescrição: `PRESCRIÇÃO DO ALUNO` com o nome do aluno em destaque; o nome do ciclo fica no cartão da semana, acima de `Semana 1/12 • <fase>`;
- ciclo dividido em três fases (Iniciação, Desenvolvimento, Meta), com faixa clicável e descrição da fase; planos antigos (`Ciclo manual`) recebem a divisão automaticamente; novos planos já gravam as fases;
- ações do plano: sem `Salvar alterações` quando não há mudança; com mudança, `Guardar rascunho` e `Salvar e liberar` lado a lado; sem mudança, só `Aprovar e liberar` na largura toda;
- Personal pode transformar um dia em descanso (`😴 Virar descanso`) e voltar (`Virar treino`), desta semana em diante; dia de descanso não exige exercício para liberar;
- vários treinos no mesmo dia aparecem identificados (`treino 1`, `treino 2`…) e podem ser removidos (`Remover este treino`);
- `+ Adicionar exercício` na largura toda do cartão;
- textos de cadastro e recuperação de senha com linguagem profissional (sem "testar" ou "beta"): `Sou treinador • Quero realizar o acompanhamento dos meus alunos`;
- prescrição: botão `😴 Marcar como descanso` por dia; aba sem treino mostra `descanso`; `+ Outro treino no mesmo dia` deixa claro que cria um segundo treino.

## 0.35.0 — 2026-12-10
- prescrição do Personal salva sozinha: cada ajuste (exercício, remover treino, descanso) é gravado automaticamente em ~1 s e também ao sair da tela; sai o botão `Guardar rascunho`; o cartão mostra `✓ Salvo automaticamente` e só `Aprovar e liberar`;
- corrige treino removido que voltava ao reabrir (a remoção ficava só na tela se o Personal saísse sem salvar);
- novo `PUT /api/plans/:id/content`: atualiza a versão em rascunho no lugar; se a versão atual já está liberada, cria uma nova versão em revisão (o aluno continua vendo a liberada até aprovar de novo);
- saem os três botões de fase (Iniciação/Desenvolvimento/Meta) e a descrição; a fase continua ao lado da semana;
- `Sessões da semana` e o cartão do plano no acompanhamento do aluno mostram um dia por linha, com as modalidades juntas (`Terça • Musculação + Corrida`), sem o tipo `ABC` no título; dia sem treino aparece como `😴 Descanso`;
- vários treinos no mesmo dia: atalhos por treino na linha do dia; `treino 1/2` só quando a mesma modalidade se repete; `Remover este treino` disponível sempre que o dia tem mais de um treino.

## 0.36.0 — 2026-12-10
- aba de cada modalidade (Musculação, Corrida…) virou um calendário com rolagem para o lado: um cartão por dia, só com os dias daquela modalidade; vários treinos do mesmo dia ficam lado a lado dentro do cartão (`Treino 1`, `Treino 2`), sem repetir o dia;
- calendário da semana e calendário da modalidade abrem rolados até o dia de hoje (no aluno e no Personal);
- mais espaço entre o selo `Hoje` e o emoji no calendário da semana;
- aluno: quando a ficha do dia fica sem exercícios, aparece `😴 Definir como descanso`; o dia vira descanso só naquela semana e a aba `Semana` (calendário e sessões) atualiza na hora; `Virar treino` desfaz e traz a ficha de volta;
- Personal: `Virar treino` traz de volta a ficha que o dia tinha antes de virar descanso (se não havia ficha, cria uma vazia).

## 0.37.0 — 2026-12-10
Fechamento da integração Personal ↔ aluno:
- calendário da modalidade volta ao formato do calendário da semana (um cartão por dia, tudo centralizado, sem caixas internas nem contagem de exercícios); vários treinos do dia ficam lado a lado no mesmo cartão; mais espaço entre o selo `Hoje` e o emoji;
- `Aprovar e liberar` diz quais dias estão sem exercício (`Falta exercício em: terça, quarta…`) antes de chamar o servidor;
- subtítulo do treino do aluno mostra o nome do ciclo definido pelo Personal (saiu o texto fixo `Full Body + corrida • meta 21,1 km`); o nome do ciclo aparece exatamente como o Personal escreveu;
- tela do plano sem treino: sai o formulário de duração/objetivo que não era usado; fica só `Montar treino`; `Criar novo ciclo` virou o botão `Montar novo ciclo` com confirmação;
- revisão de textos: sem `workspace`, `beta` ou textos internos de desenvolvimento; padronização para `aluno` e `Personal`; textos da rotina mais curtos (`Você treina neste dia?`, `PEDIDO DO SEU PERSONAL`); mensagens do servidor mais claras;
- documentação: fluxo atual em `UX-FLOWS.md`, roteiro ponta a ponta em `TESTING.md`, lacunas atualizadas em `KNOWN-GAPS.md`.

## 0.38.0 — 2026-12-10
Ajustes do teste ponta a ponta (rotina, início do aluno e contato com o Personal):
- rotina: botão `Editar` das informações gerais no padrão dos botões, sem texto vazando; texto de abertura da semana virou uma caixa só, mais curta;
- rotina: `Atividades` virou `Treinos do dia`, sem a pergunta; as três opções ficam organizadas (duas em cima, `Não estou treinando atualmente / vou começar agora` embaixo, largura inteira);
- rotina: novo botão `😴 Dia de descanso` em qualquer dia; limpa o que foi copiado, salva na hora e mostra o status `😴 Descanso`; `Preencher este dia` desfaz;
- rotina: o aviso `Revise o fim de semana` tem `Abrir sábado/domingo` (abre e rola até o dia) e `Dia de descanso` direto;
- rotina: `Copiar para os outros dias` aparece uma vez só (acaba o vai e volta de copiar e revisar); quando falta algum dia, a tela diz quais são e dá um botão para abrir cada um; o botão final virou `Revisar a rotina`, sem número;
- início do aluno: depois de enviar avaliação e rotina, o cartão diz que o próximo ciclo de treino está sendo preparado e normalmente fica pronto em menos de 24 horas;
- ícone do perfil (iniciais) abre direto a tela `Perfil`; sai o menu `Perfil/Sair`; `↪ Sair da conta` fica dentro do Perfil;
- cartão do Personal no início do aluno: o cartão inteiro abre o perfil do Personal e mostra o telefone dele (só com vínculo ativo).

## 0.39.0 — 2026-12-10
Conversa entre aluno e Personal dentro do app:
- nova tela `Mensagens`: o aluno conversa com o seu Personal; o Personal vê a lista de alunos com a última mensagem e as novas em destaque;
- mensagens em balões (minhas à direita), separadas por dia (`Hoje`, `Ontem`, data), com horário e `✓ Lida` na última mensagem enviada; atualiza sozinha a cada 5 s com a conversa aberta;
- selo vermelho com o número de mensagens não lidas no menu `Mensagens`; abrir a conversa marca como lida;
- aviso no celular (`💬 <nome>` + texto) quando chega mensagem nova, com o app aberto ou em segundo plano; tocar abre a conversa;
- atalhos: `💬 Conversar com <Personal>` no início do aluno e `💬 Mensagens` no acompanhamento do aluno (Personal);
- menu do aluno: Início, Treino, Mensagens, Alimentação; menu do Personal: Início, Alunos, Mensagens (o Perfil fica no ícone das iniciais);
- servidor: `GET /api/messages`, `GET /api/messages/unread`, `GET/POST /api/messages/:relationshipId`, `POST /api/messages/:relationshipId/read`; só aluno e Personal com vínculo ativo; até 2.000 caracteres; limite de 30 mensagens por minuto;
- migration `0013_messages.sql` (tabela `messages`).

## 0.40.0 — 2026-12-11
Eventos do Personal com confirmação de presença:
- Personal: nova tela `Eventos` (menu e atalho no início) para criar evento com título, data, início e término, local e descrição;
- descrição com formatação simples (negrito, itálico, lista com `•`), barra de emojis e `👁 Ver como fica`;
- convite para todos os alunos ativos de uma vez ou só os escolhidos; ao editar, dá para convidar mais alunos;
- lista de presença por evento: `✅ Vão`, `❌ Não vão`, `⏳ Sem resposta`, com contagem; `Editar evento` e `Cancelar evento` (com confirmação na tela);
- aluno: cartão no início (`1 CONVITE PARA RESPONDER` ou `PRÓXIMO EVENTO`), tela de convites com `✅ Vou` / `❌ Não vou` direto na lista, detalhe do evento com quem vai; pode mudar a resposta até o horário;
- aviso no celular `📅 Convite: <título>` quando chega convite novo (uma vez por evento); tocar abre o evento;
- servidor: `GET/POST /api/events`, `GET /api/events/pending`, `GET/PUT /api/events/:id`, `POST /api/events/:id/respond`, `POST /api/events/:id/cancel`;
- migration `0014_events.sql` (tabelas `events` e `event_invites`).

## 0.41.0 — 2026-12-11
Ajustes da validação de mensagens e eventos:
- conversa: horário legível também nas minhas mensagens; iniciais do avatar centralizadas; tocar no nome do Personal abre direto o perfil dele (sem passar pela tela `Encontrar Personal`) e voltar retorna à conversa;
- conversa: sem o menu de baixo; caixa de escrever fixa no rodapé, branca e sem desfoque; texto com 16 px (o iPhone não dá mais zoom ao tocar, nada de "pinça" para voltar); a conversa rola até a última mensagem ao enviar e receber;
- em qualquer tela, o menu de baixo some enquanto o teclado está aberto e a tela volta ao enquadramento quando o teclado fecha;
- `Mensagens` saiu do menu de baixo: aluno tem o atalho no início (Plano Alimentar, Treinos, Mensagens, Evolução, Guia 80/20, Eventos), Personal tem o atalho ao lado de Eventos; os dois mostram o número de mensagens novas;
- Perfil: `Sair da conta` antes de `Segurança`;
- eventos: data, início e término não se sobrepõem mais; saiu a lista de emojis (o teclado do celular já tem); formatação com negrito, itálico, sublinhado (`__texto__`) e lista; `Convidar todos os alunos` e a lista de alunos com caixa de marcar no tamanho certo.

## 0.41.1 — 2026-12-11
- corrige: no iPhone a caixa de escrever da conversa sumia (ficava presa dentro da área com rolagem); agora fica sempre visível no rodapé da tela;
- início do Personal com as mesmas cores do início do aluno: Meus alunos (verde), Solicitações (amarelo), Eventos (lilás), Mensagens (azul); Mensagens também azul no início do aluno.

## 0.42.0 — 2026-12-14
Iteração 45 — segurança técnica (backlog de conformidade, Épico 4):
- limite de tentativas: login (30 por rede a cada 15 min), cadastro (10 por rede por hora), recuperação de senha (5 por rede e 3 por e-mail por hora), troca de senha e exclusão de conta (5 a cada 15 min), IA/áudio (20 por hora) e gravações em geral (240 por minuto por rede); ao passar do limite o app mostra quanto tempo esperar;
- bloqueio após 5 senhas erradas seguidas no mesmo e-mail por 15 minutos (mensagem indica `Esqueci minha senha`); tentativas de login ficam registradas na auditoria, sem senha;
- senha nova (cadastro, troca e recuperação) com 10+ caracteres, letras e números; senhas antigas continuam entrando;
- sessão termina sozinha depois de 14 dias sem usar o app (além do prazo máximo de 30 dias); Perfil > Segurança ganhou `Sair de todos os aparelhos`;
- proteção contra pedido vindo de outro site (CSRF) mais rígida: o servidor recusa gravação quando o navegador indica outro site;
- cabeçalhos de proteção nas telas (`public/_headers`: política de conteúdo, proibição de abrir o app dentro de outro site, HSTS, etc.) e na API;
- HTTP é redirecionado para HTTPS na API; erros internos não mostram detalhes técnicos; o log de erro guarda só rota, código e mensagem;
- foto de perfil só aceita imagem enviada pelo app ou endereço `https`;
- acesso do Admin Master a dados de um aluno fica registrado na auditoria;
- bibliotecas com versão fixa (antes `latest`) e atualizadas: `npm audit` sem vulnerabilidades;
- `scripts/security-check.mjs`: teste automático (aluno A não lê dados do aluno B, Personal sem vínculo não lê aluno, CSRF, senha fraca, bloqueio, cabeçalhos);
- migration `0015_security.sql` (tabela `rate_limits` e índices da auditoria).

## 0.43.0 — 2026-12-14
Iteração 46 — privacidade e LGPD dentro do app (backlog de conformidade, Épicos 1, 2, 5 e 6):
- novas páginas `Termos de Uso` (`/termos`) e `Política de Privacidade` (`/privacidade`), abertas sem login, com links no login, no cadastro e no Perfil; textos marcados como rascunho para revisão jurídica, com espaços para nome/CNPJ e encarregado de dados;
- cadastro: caixa (desmarcada) `Li e aceito os Termos de Uso e a Política de Privacidade` obrigatória e aviso de saúde (o treino é do Personal; o app não substitui avaliação médica); o aceite fica registrado com data e versão do texto;
- quem já tinha conta vê uma tela de aceite uma única vez (e de novo sempre que a versão do texto mudar);
- dados de saúde: autorização própria, separada do cadastro, antes da avaliação; sem ela a avaliação não é salva e o Personal não vê a avaliação nem as medidas; o aluno pode retirar e dar de novo em Perfil > Privacidade; cartão no início do aluno quando o Personal pede avaliação;
- Personal: aviso `O aluno ainda não autorizou` no acompanhamento e na avaliação;
- Perfil > Privacidade: situação dos aceites, autorizar/retirar dados de saúde e `⬇ Baixar meus dados` (arquivo com cadastro, avaliações, rotina, treinos, mensagens, eventos, autorizações e registro de acessos);
- `Excluir conta` agora apaga de verdade: avaliações, rotina, treinos, alimentação, mensagens, eventos, notificações, foto e autorizações; a conta fica anônima (`Conta excluída`); o que um Personal prescreveu para outros alunos continua com eles;
- registros de login apagados depois de 6 meses;
- servidor: `GET /api/privacy`, `POST /api/privacy/consents`, `GET /api/account/export`; `GET /api/auth/me` devolve `legalPending`; cadastro exige `acceptLegal: true`;
- migration `0016_privacy.sql` (tabela `user_consents`);
- `scripts/security-check.mjs` com 40 verificações (inclui as de privacidade).
