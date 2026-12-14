# Iteração 27 — validação real Personal ↔ Atleta

## Vínculo

### Personal
Ao revisar uma solicitação:
- `Aceitar acompanhamento` mostra estado de processamento;
- ao concluir, abre o workspace ativo do aluno;
- `Recusar` exige confirmação;
- o atleta recebe aviso da decisão.

### Atleta
A Home exibe a decisão:
- acompanhamento aprovado;
- solicitação não aceita.

O aviso pode ser marcado como lido.

## Avaliação e composição corporal

Métodos disponíveis:
1. Método da Marinha
2. Dobras cutâneas — 3 pontos
3. Dobras cutâneas — 7 pontos
4. Bioimpedância
5. Percentual informado pelo profissional

### Método da Marinha
Usa circunferências e altura.

### Dobras cutâneas
Usa Jackson-Pollock:
- 3 pontos, protocolo por referência sexual;
- 7 pontos;
- idade obtida da data de nascimento da conta do atleta;
- percentual de gordura convertido pela equação de Siri.

### Bioimpedância / manual
O profissional registra o percentual obtido pelo dispositivo/protocolo.

Todos os métodos convergem para:
- peso;
- massa de gordura;
- massa magra.

Isso mantém a Evolução comparável mesmo quando o método de coleta muda.

## Versionamento

### Rotina
Cada salvamento já gera nova versão.

Agora o Personal pode:
- ver histórico;
- restaurar uma versão anterior;
- a restauração cria uma nova versão, sem apagar histórico.

### Treino
As versões de prescrição ficam disponíveis no histórico.

Ao restaurar:
- a versão antiga é clonada como nova versão;
- entra em revisão;
- o Personal revisa;
- usa `Aprovar e liberar`.

Nenhuma versão anterior é apagada.

## Evolução

Gráfico alterado de linha para barras.

Métricas:
- Massa magra
- Massa de gordura
- Peso

## Notificações

### Alimentação
Mantém:
- 5 minutos antes do início;
- início;
- 5 minutos antes do fim.

Ao tocar, abre `/app/nutrition`.

### Treino
Horário operacional inicial: 06:00.

Quando o PWA estiver ativo entre 06:00 e 10:00:
- verifica o treino do dia;
- envia uma notificação única;
- ao tocar, abre diretamente a semana, modalidade e sessão do dia.

Importante: nesta etapa o lembrete de treino usa o runtime local do PWA, assim como a estrutura atual de alimentação. Com o app totalmente fechado, iOS/desktop não garantem execução em segundo plano. Push verdadeiro com app fechado exige uma próxima camada de Web Push no Worker, com assinatura e subscription persistida.

## Instalação como app

O projeto já possui:
- manifest;
- `display: standalone`;
- ícone;
- Service Worker;
- botão de instalação.

Quando o prompt automático não aparecer:
- iPhone: Safari > Compartilhar > Adicionar à Tela de Início;
- Android: Chrome > menu > Instalar app;
- Chrome desktop: ícone de instalação na barra ou menu de instalação;
- Edge: Aplicativos > Instalar este site como aplicativo.
