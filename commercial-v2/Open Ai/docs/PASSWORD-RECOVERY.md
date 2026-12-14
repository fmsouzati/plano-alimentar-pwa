# Recuperação de senha

## Beta / staging

1. Usuário toca em `Esqueci minha senha` e informa o e-mail.
2. A API sempre devolve uma mensagem genérica para não revelar se o e-mail existe.
3. Se a conta existir e estiver ativa, uma solicitação `PENDING` é criada.
4. O Admin Master vê a solicitação em Administração > Recuperação de acesso.
5. O Admin gera um link de uso único com validade de 30 minutos.
6. O usuário abre o link e define uma nova senha com no mínimo 10 caracteres.
7. O token passa para `USED` e todas as sessões antigas da conta são encerradas.

## Produção futura

A tabela e o token já estão prontos para integração com um provedor de e-mail.
Quando houver envio transacional, o passo de liberação manual pelo Admin pode ser substituído pelo envio automático do link ao endereço da conta.

Nunca retornar token de recuperação diretamente ao solicitante sem um canal de verificação de posse do e-mail.
