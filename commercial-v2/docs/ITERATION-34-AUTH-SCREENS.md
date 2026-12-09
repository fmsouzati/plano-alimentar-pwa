# Iteração 34 — telas de acesso

Origem: teste do Phil em 09/12/2026.

- `Esqueci minha senha` estava com layout quebrado (marca fixa no canto, sem o cartão do login). Agora usa o mesmo layout do login.
- Cadastro centralizado no mesmo layout; telefone; senha por último com confirmação; olho com texto Mostrar/Ocultar; sem `Já tenho conta`.
- Banco: migration `0012_user_phone.sql` adiciona `users.phone`.
- Aviso no celular quando o Personal pede avaliação ou rotina (`src/lib/request-notifications.ts`, iniciado em `App.tsx` para atletas).
- Home do atleta: cartão `SEU PERSONAL PEDIU` com os pedidos dentro dele; textos falam em "prescrição do seu próximo treino".
- Revisão da avaliação redesenhada (mais compacta e visual).
- Rotina: frase de valor, cartão de Atividades com "não estou treinando atualmente", horário digitável, Salvar acima de Adicionar.
- Rascunho automático da rotina e da avaliação no aparelho.
- Navegação abre sempre no topo: `navigate()` chama `scrollToTop()` em `src/lib/router.ts`, que zera a rolagem da janela e das áreas com rolagem própria (como `.page`).
