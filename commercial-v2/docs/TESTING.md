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
