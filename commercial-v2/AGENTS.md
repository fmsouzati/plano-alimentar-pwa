# AGENTS.md

Este arquivo orienta qualquer IA ou desenvolvedor que trabalhar neste projeto.

## Antes de alterar código

Leia nesta ordem:

1. `docs/PRODUCT.md`
2. `docs/ROADMAP.md`
3. `docs/DECISIONS.md`
4. `docs/ARCHITECTURE.md`
5. `docs/DATA-MODEL.md`
6. `docs/UX-FLOWS.md`
7. `docs/AI.md`
8. `docs/SECURITY.md`
9. `docs/LEGAL-COMPLIANCE.md`
10. `docs/KNOWN-GAPS.md`

## Regras que não podem ser quebradas silenciosamente

- A PWA pessoal antiga não deve ser substituída por esta aplicação sem migração explícita.
- Histórico do atleta não é apagado por troca de Personal ou fim de assinatura.
- Avaliações e planos são versionados.
- Uma versão publicada não deve ser editada in-place.
- IA sempre gera uma versão identificável.
- O provider de IA não deve vazar para o domínio.
- Transcrição de áudio é provider separado.
- CREF não bloqueia o beta.
- Antes da comercialização, permissões profissionais reguladas precisam de validação jurídica.
- Vínculo `PENDING` permite ao Personal ler o contexto da solicitação, mas não escrever como profissional do atleta.
- Dados de saúde são sensíveis.
- Nunca colocar secrets no frontend ou no Git.

## Forma de trabalhar

- Fazer mudanças pequenas e auditáveis dentro de cada grande bloco.
- Criar migration nova; nunca editar migration já aplicada em produção.
- Atualizar `CHANGELOG.md`.
- Registrar decisão arquitetural nova em `docs/DECISIONS.md`.
- Rodar `npm run typecheck` e `npm run build` antes de deploy.
- Não trocar Cloudflare D1, Workers, autenticação ou formato de IA sem registrar a razão.
