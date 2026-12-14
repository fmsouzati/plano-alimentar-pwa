# Deploy

## Ambientes
### Local
D1 local gerenciado pelo Wrangler.

### Staging
- Worker: `athlete-platform-v2-staging`
- D1: `athlete-platform-v2-staging`
- URL `workers.dev`

### Produção
Ainda não criar.

## Ordem
1. `npm install`
2. `npx wrangler login`
3. criar D1 de staging
4. substituir `database_id`
5. `npm run db:migrate:local`
6. `npm run dev`
7. `npm run typecheck`
8. `npm run build`
9. `npm run db:migrate:remote`
10. cadastrar secrets
11. `npm run deploy`

## Regra de migration
Depois que uma migration for aplicada remotamente, não editar seu conteúdo.
Criar `0002_...sql`, `0003_...sql` etc.
