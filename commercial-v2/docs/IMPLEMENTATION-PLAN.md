# Plano de implementação em blocos grandes

## Bloco 0 — Proteger o app atual
Objetivo: não quebrar a PWA pessoal publicada.

- criar branch `feature/commercial-v2-foundation`;
- manter arquivos atuais intactos;
- adicionar a versão comercial em `/commercial-v2`;
- usar Worker e D1 exclusivos de staging.

Critério de saída:
- app atual continua funcionando;
- nova aplicação roda localmente;
- staging possui URL própria.

## Bloco 1 — Fundação full-stack
Entregue neste pacote:

- React + TypeScript;
- Cloudflare Worker;
- D1 e migrations;
- autenticação por sessão;
- papéis;
- perfil do atleta;
- perfil do treinador;
- credenciais;
- diretório de Personais;
- vínculo atleta ↔ Personal;
- avaliação e reavaliação;
- composição corporal;
- rotina esportiva;
- texto/áudio para rotina;
- plano versionado;
- IA mock/OpenAI/Anthropic;
- evolução;
- timeline;
- Admin básico;
- exclusão de conta;
- PWA básica.

## Bloco 2 — Editor profissional e execução
Próximo grande bloco:

- editor completo de plano;
- edição de uma sessão específica;
- adicionar/remover exercício;
- `Aplicar nas próximas semanas`;
- revisão do rascunho do atleta;
- geração de nova versão pelo Personal;
- aprovação e publicação;
- tela de execução do atleta;
- timer robusto;
- carga/repetição/RPE e histórico de execução.

## Bloco 3 — Reavaliação programada e notificações
- regras de próxima reavaliação;
- notificações in-app;
- push;
- aviso na Home e no treino;
- comparação automática;
- recalibração da próxima fase;
- transição agendada de Personal.

## Bloco 4 — Beta instrumentado
- analytics;
- funil cadastro → avaliação → rotina → plano → treino;
- D1 de staging isolado;
- coortes D1/D7/D30;
- entrevistas;
- correções de UX.

## Bloco 5 — Pré-comercial
- validação jurídica;
- Responsável Técnico;
- regras CREF/PJ;
- permissões profissionais;
- termos e privacidade;
- cobrança;
- gateway;
- segurança;
- produção.

## Regra de execução
Só parar quando houver:
1. risco de perda de dados;
2. escolha irreversível;
3. requisito contraditório;
4. dependência externa que exija decisão do dono do produto.

Nos demais casos, adotar default técnico documentado e avançar.
