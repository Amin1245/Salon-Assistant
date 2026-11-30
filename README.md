# Salon Assistant

Multi-tenant platform for salons: website per salon, online booking, SMS and email, AI phone receptionist,
salon admin and super admin.

- `development` is the integration branch; all PRs target it.
- `main` is production and is updated only by the owner.
- Agent and workflow rules: [`CLAUDE.md`](CLAUDE.md) and [`docs/workflow-rules.md`](docs/workflow-rules.md).

## Local development

1. Copy `.env.example` to `.env` and fill it in. Use `PLATFORM_ROOT_DOMAIN=lvh.me` locally: `lvh.me` and every
   `*.lvh.me` subdomain resolve to `127.0.0.1`, so `http://lvh.me:3000/super` is the platform host and
   `http://salon.lvh.me:3000` acts as a shop subdomain.
2. `npm ci`, `npx prisma migrate deploy`, then `npm run db:seed` with `SEED_SUPER_ADMIN_EMAIL` and
   `SEED_SUPER_ADMIN_PASSWORD` set for that one command.
3. `npm run dev`.

Integration tests need a disposable database whose name contains `test` or `ci`:
`TEST_DATABASE_URL=postgresql://.../salon_test npm run test:integration`.
