# Arquitetura de IA

## Contrato interno

O produto é dono do schema. O provider não define o domínio.

```text
TrainingPlanPayload
RoutineInterpretation
AssessmentSummary
```

## Providers

`AI_PROVIDER`:
- `mock`
- `openai`
- `anthropic`

### OpenAI
- Responses API;
- Structured Outputs via `text.format`;
- modelo configurável por `OPENAI_MODEL`.

### Anthropic
- Messages API;
- Structured Outputs via `output_config.format`;
- modelo configurável por `ANTHROPIC_MODEL`.

## Transcrição

`TRANSCRIPTION_PROVIDER`:
- `mock`
- `openai`

```text
Áudio
  ↓
TranscriptionProvider
  ↓
Texto
  ↓
AIProvider
  ↓
JSON estruturado
```

O áudio não fica acoplado ao modelo que gera o treino.

## Auditoria

Cada geração registra:
- solicitante;
- atleta;
- provider;
- model;
- input snapshot;
- output snapshot;
- status;
- erro quando houver;
- data/hora.

## Regra de segurança
A IA gera rascunho, não diagnóstico e não promessa de resultado.
