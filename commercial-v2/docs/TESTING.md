# Testes

## Smoke test manual do Bloco 1

### Atleta
- cadastrar;
- login/logout;
- atualizar perfil e foto;
- preencher avaliação;
- confirmar cálculo quando houver medidas suficientes;
- criar rotina manual;
- testar `+ mais um treino`;
- HYROX e estações;
- analisar rotina via mock;
- gravar áudio em navegador compatível;
- gerar plano mock;
- navegar semanas;
- abrir evolução;
- buscar Personal;
- solicitar vínculo.

### Personal
- cadastrar;
- preencher perfil;
- selecionar modalidades;
- adicionar credencial;
- aparecer no diretório;
- receber solicitação;
- revisar avaliação/rotina/rascunho em `PENDING`;
- aceitar vínculo;
- acessar plano após vínculo.

### Admin
- bootstrap via secret;
- logout/login;
- visualizar métricas.

## Testes técnicos
Rodar:
```bash
npm run typecheck
npm run build
```

## Regressão obrigatória
Sempre verificar que o diretório do app pessoal antigo não foi alterado quando o trabalho estiver restrito a `/commercial-v2`.


## Roteiro ponta a ponta Personal ↔ aluno (0.37.0)
Usar um Personal novo e um aluno novo, em dois aparelhos ou duas janelas anônimas.

1. Criar conta de Personal (`Sou treinador`). Completar o perfil profissional.
2. Criar conta de aluno (`Sou atleta/aluno`) com telefone e confirmação de senha.
3. Aluno: `Encontrar Personal` → escolher o Personal → `Solicitar acompanhamento`.
4. Personal: `Alunos` → aceitar.
5. Personal: abrir o aluno → pedir avaliação e rotina.
6. Aluno: ativar avisos; conferir o cartão `SEU PERSONAL PEDIU`; preencher a avaliação (marcar um `Sim` na triagem e descrever) e enviar.
7. Aluno: preencher a rotina; salvar segunda; `Copiar para todos`; revisar sábado e domingo; enviar.
8. Personal: na carteira o aluno aparece como `Avaliação e rotina recebidas`; abrir; conferir avaliação e rotina; `Prescrever treino`.
9. Personal: nomear o ciclo; montar a semana com exercícios; marcar um dia como descanso; `Salvar treino`.
10. Personal: na tela do plano, remover um treino, virar um dia em descanso e voltar; aguardar `✓ Salvo automaticamente`; sair e voltar (deve continuar igual); `Aprovar e liberar`.
11. Aluno: `Treino` → calendário abre em hoje; aba da modalidade com um cartão por dia; remover os exercícios de um dia e `Definir como descanso`; conferir a aba `Semana`.
12. Personal: renomear o ciclo no cartão do plano; conferir `Evolução`.
13. Aluno: no início, `💬 Conversar com <Personal>`; mandar uma mensagem com duas linhas e um emoji.
14. Personal: selo vermelho no menu `Mensagens`; abrir a lista (aluno em destaque); abrir a conversa e responder; o selo some.
15. Aluno: com a conversa aberta, a resposta aparece sozinha em até 5 s; com o app em segundo plano, chega o aviso `💬 <nome>` e o toque abre a conversa; a última mensagem enviada mostra `✓ Lida`.
16. Personal: `Eventos` → `＋ Criar evento`; preencher, usar negrito, lista e um emoji; `Ver como fica`; convidar só o aluno de teste; criar.
17. Aluno: cartão `1 CONVITE PARA RESPONDER` no início; abrir e tocar `✅ Vou`; conferir `Quem vai`.
18. Personal: lista de presença mostra o aluno em `✅ Vão`; `Editar evento` (mudar horário); `Cancelar evento` → aluno vê `Evento cancelado`.
