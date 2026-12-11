# Lacunas conhecidas após o Bloco 1

Estas lacunas são intencionais e entram nos próximos blocos.

## Treino
- editor profissional completo por exercício;
- criar versão por edição;
- propagação explícita para semanas futuras;
- execução do treino;
- timer robusto;
- séries realizadas, carga, RPE;
- conclusão de sessão.

## Reavaliação
- agenda automática;
- data futura persistida;
- notificações;
- comparação mais completa;
- ajuste automático da próxima fase.

## Personal
- encerramento com `effective_end_date` ainda sem job automático;
- fluxo completo de transição;
- descoberta por disponibilidade;
- ranking/selos internos.

## Conta
- recuperação de senha é assistida: o Admin Master gera o link de uso único (sem envio automático de e-mail);
- verificação de e-mail;
- exclusão/retention policy final LGPD.

## Foto
No beta, a imagem é comprimida no navegador e salva como data URL no perfil.
Antes de escala/produção, migrar para R2 ou armazenamento de objetos.

## Analytics
Ainda não instrumentado.

## Billing
Não implementado.

## Push
Avisos de solicitação, alimentação e treino são mostrados pelo próprio app (consulta periódica + Service Worker). Com o app totalmente fechado, o aviso só aparece ao abrir. Web Push real pelo Worker ainda não foi feito.

## Prescrição (estado em 0.37.0)
- nomes e descrições das fases (Iniciação, Desenvolvimento, Meta) são fixos; o Personal ainda não edita;
- o mesmo treino semanal vale para todas as semanas; ajuste do Personal vale da semana aberta em diante; não há progressão automática de carga por fase;
- o aluno não adiciona exercícios (só remove, reordena e marca descanso na semana);
- rascunho da prescrição e da rotina fica só no aparelho (localStorage) até salvar/enviar.

## Mensagens (iteração 42)
- o aviso de mensagem nova funciona com o app aberto ou em segundo plano recente no celular (consulta a cada 30 s); com o app totalmente fechado ainda não chega aviso (falta Web Push com chave VAPID no Worker);
- só texto: sem foto, áudio ou anexo;
- sem apagar ou editar mensagem enviada;
- conversa existe só enquanto o vínculo está ativo; ao encerrar o vínculo, o histórico fica guardado mas não aparece.

## Eventos (iteração 43)
- sem lembrete automático no dia do evento;
- sem `Abrir no mapa`, foto ou evento repetido (ex.: todo sábado);
- aviso de convite só chega com o app aberto ou em segundo plano recente (mesma limitação das mensagens).
