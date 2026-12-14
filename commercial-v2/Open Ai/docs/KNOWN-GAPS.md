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
- recuperação de senha;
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
O push do app antigo ainda não foi migrado. A integração será feita sem interromper o Worker existente.
