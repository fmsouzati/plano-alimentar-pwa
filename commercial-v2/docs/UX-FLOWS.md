# Fluxos UX aprovados

## Atleta independente
```text
Cadastro
→ perfil
→ avaliação/anamnese
→ objetivos
→ rotina manual ou IA
→ gerar rascunho
→ revisar
→ plano
→ execução
→ reavaliação
→ evolução
```

## Atleta com Personal
```text
Cadastro
→ buscar Personal por nome/código/cidade
→ solicitar vínculo
→ preencher avaliação/rotina
→ pode gerar rascunho de IA
→ Personal revisa solicitação + rascunho
→ aceita vínculo
→ revisa/edita/publica
→ atleta executa
```

## Personal
```text
Cadastro
→ perfil profissional
→ modalidades
→ formação
→ credenciais
→ solicitações
→ revisão do contexto
→ aceitar/recusar
→ carteira de alunos
→ revisão de planos
```

## Reavaliação
A interface reapresenta a mesma base comparável.

Exemplo:
> Na avaliação anterior você informou...

Campos vazios anteriormente:
> Não informado na avaliação anterior.

## Rotina
Manual:
`dia → modalidade → tipo/foco`

Permitir:
`+ mais um treino`

IA:
`texto/áudio → Analisar minha semana → estrutura editável`

## Plano
Não mostrar 16 semanas em grade redundante.
Usar:
- semana selecionada;
- anterior/próxima;
- sessões detalhadas.

Edição futura:
uma sessão específica só altera aquela data por padrão.
Propagação exige ação explícita:
`Aplicar nas próximas semanas`.


## Fluxo Personal ↔ aluno (atual, 0.37.0)
As seções acima são o desenho original. O fluxo em produção é:

1. Aluno cria conta (nome, telefone, e-mail, senha e confirmação) e escolhe o Personal em `Encontrar Personal`.
2. Personal aceita o vínculo em `Alunos`.
3. Personal pede **avaliação** e **rotina** (ou preenche pessoalmente). O aluno recebe aviso no app e o cartão `SEU PERSONAL PEDIU` no Início.
4. Aluno preenche a avaliação (anamnese, triagem com descrição no `Sim`, composição) e a rotina (3 etapas; copia um dia para os outros; lembrete para revisar o fim de semana). Rascunho fica salvo no aparelho.
5. No acompanhamento do aluno aparece `PRÓXIMO PASSO` → `Prescrever treino`.
6. Prescrição: nome do ciclo, duração, contexto e treino da semana por dia (DOM…SÁB), `+ Exercício` (grupo → exercício → séries/reps/descanso), `Marcar como descanso`, `Copiar de outro dia`.
7. Tela do plano (Personal): salva sozinha; `Virar descanso` / `Virar treino`; `Remover este treino`; `Aprovar e liberar` avisa quais dias estão sem exercício.
8. Aluno vê o treino: calendário da semana e por modalidade abrindo no dia de hoje; pode remover/reordenar exercícios e marcar descanso naquela semana.

## Mensagens entre aluno e Personal (0.39.0)
```text
Aluno: Início → cartão do Personal → 💬 Conversar com <nome>   (ou menu Mensagens)
Personal: menu Mensagens → lista de alunos (novas em destaque) → conversa
Personal: Acompanhamento do aluno → 💬 Mensagens
Selo vermelho no menu Mensagens = mensagens não lidas. Abrir a conversa marca como lida.
Aviso no celular: "💬 <nome>" com o texto; toque abre a conversa.
```

## Eventos (0.40.0)
```text
Personal: menu Eventos → ＋ Criar evento → título, data/horário, local, descrição (B, I, • Lista, emojis, Ver como fica) → convidar todos ou escolher → Criar e enviar convites → Lista de presença
Aluno: aviso "📅 Convite: <título>" ou cartão no Início → ✅ Vou / ❌ Não vou → vê quem vai
```
