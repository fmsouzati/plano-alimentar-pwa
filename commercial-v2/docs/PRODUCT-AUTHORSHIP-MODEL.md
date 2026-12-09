# Modelo de autoria do produto

## Regra principal

O atleta é o dono do histórico longitudinal, mas a autoria da prescrição pertence ao profissional habilitado no domínio.

### Atleta

Pode:
- consultar treino, alimentação, evolução e histórico;
- executar a sessão prescrita;
- personalizar a execução de uma sessão específica quando a interface permitir, por exemplo reordenar ou remover um exercício naquela semana;
- registrar aderência, percepção, observações e outros dados de execução quando esses recursos forem adicionados.

Não pode:
- criar ou preencher anamnese esportiva;
- criar avaliação esportiva;
- definir rotina esportiva;
- gerar ou publicar um ciclo de treino;
- editar a prescrição-base profissional.

### Personal Trainer

Pode, para alunos com vínculo ACTIVE ou TRANSITION:
- registrar anamnese e avaliação;
- definir a rotina esportiva;
- usar IA para interpretar a rotina;
- criar, revisar e publicar treino;
- acompanhar evolução e histórico.

Vínculo PENDING permite leitura para decisão, mas não escrita profissional.

### Admin Master

Pode atuar administrativamente e, quando necessário, executar as mesmas operações profissionais para suporte controlado.

## Personalização de execução

A remoção ou reordenação feita pelo atleta é salva como `training_session_override` vinculada a:
- plano;
- versão;
- semana;
- dia;
- ordem da sessão.

Assim, remover um exercício na semana 6 não altera a ficha-base da semana 7 nem a prescrição original.

## Propriedade do dado

Trocar ou perder um profissional não apaga:
- avaliações;
- planos;
- histórico;
- evolução;
- linha do tempo.

O histórico continua ligado ao atleta.
