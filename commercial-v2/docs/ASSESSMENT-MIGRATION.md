# Migração da avaliação corporal inicial

A primeira avaliação histórica do Felipe não continha anamnese.

Fonte preservada:
- altura: 1,75 m;
- peso: 72 kg;
- gordura corporal: 14,8%;
- faixa de meta: 10–12%;
- método informado pelo usuário: técnica da Marinha / US Navy.

Não foram encontrados na fonte preservada:
- pescoço;
- abdômen/cintura;
- respostas de triagem;
- saúde/medicamentos;
- dores/lesões;
- histórico esportivo.

Regra de migração:
- não inferir circunferências a partir do percentual final;
- não preencher respostas inexistentes;
- classificar como `BODY_COMPOSITION_ONLY`;
- preservar a ausência de anamnese;
- usar 05/10/2026 como data de referência porque é o início do plano alimentar em que os dados corporais aparecem, registrando explicitamente essa base de data.

Quando uma nova avaliação for feita, os campos atuais passam a compor uma `FULL` reavaliação e a Evolução compara somente métricas disponíveis em ambos os registros.
