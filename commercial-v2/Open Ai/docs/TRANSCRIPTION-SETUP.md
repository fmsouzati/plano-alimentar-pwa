# Áudio e transcrição

## Comportamento da Iteração 15

A tela de Rotina do Personal tenta primeiro a transcrição nativa do navegador em pt-BR quando `SpeechRecognition`/`webkitSpeechRecognition` está disponível.

Se o navegador não oferecer esse recurso, o app grava o áudio com `MediaRecorder` e envia para `/api/ai/transcribe`.

O backend aceita provider OpenAI. Se o provider continuar em `mock`, ele retorna uma mensagem clara em vez de inserir texto falso no campo.

## Ativar OpenAI no staging

A ativação é opcional e exige uma chave da OpenAI API, separada da assinatura do ChatGPT.

1. Execute `scripts/enable-openai-professional-ai.ps1` para alterar apenas as variáveis de provider no `wrangler.jsonc`, preservando o `database_id`.
2. Em um PowerShell normal, configure o segredo:

```powershell
npx.cmd wrangler secret put OPENAI_API_KEY
```

3. Faça novo deploy:

```powershell
npm.cmd run deploy
```

Configuração usada pelo projeto:
- texto/planejamento: `gpt-6.2-sol`;
- transcrição: `gpt-transcribe`.

Nunca coloque `OPENAI_API_KEY` no Git ou no `.dev.vars` que será compartilhado.
