# Reward Arena

Premium black/red reward gaming platform built with Next.js App Router, TypeScript, Tailwind CSS, Prisma, PostgreSQL, and Vitest.

Users receive daily Energy, play mini-games for Coins and XP, complete Missions for Points, and use Points for fixed-reward Campaign entries. Coins, Points, Energy, Energy Shards, and XP are separate units with ledger-backed balance changes.

## Setup

1. Install dependencies:

```bash
pnpm install
```

2. Create local environment variables:

```bash
cp .env.example .env
```

3. Start PostgreSQL:

```bash
docker compose up -d
```

4. Apply Prisma migrations and seed data:

```bash
pnpm prisma:migrate
pnpm prisma:seed
```

5. Run the app:

```bash
pnpm dev
```

Open `http://localhost:3000`.

## Commands

```bash
pnpm dev
pnpm build
pnpm lint
pnpm test
pnpm prisma:generate
pnpm prisma:migrate
pnpm prisma:seed
```

## Product Guardrails

- Energy starts games.
- Coins support games, game features, and cosmetics.
- Points support Campaign entries and reward-related actions.
- XP supports level and Rank progression.
- Wallet changes must create ledger entries in the same transaction.
- Campaign entries use Points only and rewards are fixed before entry begins.

See `ENVIRONMENT.md` for environment variable details.

## License

The source is available under the [MIT license](LICENSE).
