# Domínios profissionais

A plataforma deve crescer por domínio profissional, sem transformar todo profissional em administrador de todos os dados do atleta.

## Esporte / Personal Trainer

Autoria:
- anamnese esportiva;
- avaliação corporal/esportiva;
- rotina esportiva;
- treino;
- revisão da prescrição.

Leitura pelo atleta:
- sim.

## Nutrição / futuro Nutricionista

Autoria futura:
- avaliação nutricional;
- plano alimentar;
- substituições;
- metas nutricionais;
- acompanhamento de adesão.

Leitura pelo atleta:
- sim.

O Personal não deve editar a prescrição nutricional e o Nutricionista não deve editar a prescrição de treino.

## Visão do atleta

O atleta pode reunir no mesmo aplicativo:
- treino prescrito pelo Personal;
- alimentação prescrita pelo Nutricionista;
- evolução;
- histórico longitudinal.

A interface do atleta é orientada a consulta e execução. A interface profissional é orientada a avaliação, decisão e prescrição.

## Evolução arquitetural sugerida

Quando o Nutricionista entrar no produto, evoluir permissões para capacidades por domínio, por exemplo:
- `SPORT_ASSESSMENT_WRITE`
- `SPORT_ROUTINE_WRITE`
- `TRAINING_PLAN_WRITE`
- `NUTRITION_ASSESSMENT_WRITE`
- `NUTRITION_PLAN_WRITE`

Evitar checks espalhados somente por nome de papel. O papel concede capacidades e o vínculo determina para qual atleta elas podem ser exercidas.
