# AGENTS.md

## Project Overview

This project is a red/black reward gaming platform. Users sign up, receive daily Energy, play games, earn Coins and XP directly through play, earn Points through approved capped systems such as Missions, then spend Points on Campaign entries and reward-related actions.

The product must be designed and implemented as a reward gaming platform, not as gambling, betting, casino, lottery, or real-money financial software.

## Non-Negotiable Product Rules

- This is not a casino.
- Do not support deposits.
- Do not support cash-out.
- Do not create a real-money wallet.
- Do not support betting.
- Do not support poker.
- Do not support stakes.
- Do not create jackpots.
- Do not support withdrawals.
- Do not create a user-funded prize pool.
- Do not use prize-pool language.
- Do not take commission from users.
- Do not use lottery mechanics or lottery wording.
- Do not accept deposits for prizes or Campaign participation.
- Do not use jackpot, cashout, stake, bet, casino, poker, withdraw, deposit, gambling, prize pool, or lottery wording in user-facing UI, code concepts, routes, database names, or docs unless explicitly discussing prohibited terms.

## Approved Language

Prefer these terms:

- Play
- Challenge
- Arena
- Energy
- Energy Shards
- Coins
- Points
- XP
- Missions
- Campaigns
- Rewards
- Score
- Rank
- Season
- Secure Reward
- End Run
- Refill Energy
- More Playtime

Avoid these terms:

- Bet
- Stake
- Cashout
- Jackpot
- Casino
- Withdraw
- Deposit
- Multiplier
- Mines
- Poker
- Gambling
- Prize Pool
- Lottery

When naming files, models, fields, routes, API endpoints, buttons, headings, analytics events, or docs, use the approved vocabulary.

## Currency And Economy Rules

The platform has five distinct economy units:

- Energy: used to start games.
- Energy Shards: used only to refill Energy and provide more playtime.
- Coins: used for games, game rooms, game features, cosmetics, and in-game spending.
- Points: used for campaign entries and reward-related actions.
- XP: used only for level and rank progression.

Rules:

- Energy Shards are playtime only.
- Energy Shards only convert into Energy.
- Energy only allows users to start games.
- Users may buy Energy Shards only to play more games after using their daily Energy.
- Buying Energy Shards must never credit Points.
- Buying Energy Shards must never credit Coins.
- Buying Energy Shards must never credit Campaign entries.
- Buying Energy Shards must never credit prize chances.
- Buying Energy Shards must never credit Campaign discounts.
- Buying Energy Shards must never create direct reward value.
- Energy Shards must not be redeemable or usable for anything except refilling Energy.
- Never mix Coins and Points.
- Never allow Coins to convert into Points.
- Never allow Points to convert into Coins.
- Games should directly reward Coins and XP.
- Games should not directly reward Points except through capped Mission systems.
- Points have no cash value.
- Coins have no cash value.
- Do not implement withdrawals.
- Do not imply that any balance can be redeemed for money.
- Every wallet balance change must create a ledger entry.
- Never update wallet balances without a corresponding ledger entry in the same transaction.
- Important economy values should be configurable by admins later, not hardcoded forever.

## Current Economy Values

Use these values as the current product baseline. Structure implementations so they can later move to admin-configurable settings.

- Daily free Energy: 10
- Max extra Energy per day: 10
- Max usable Energy per day: 20
- Signup bonus: 10 Points
- Verified friend invite reward: 5 Points
- Future 15-second ad reward: 2 Points
- Future 30-second ad reward: 4 Points + 1 Energy Shard
- Future 60-second ad reward: 8 Points + 2 Energy Shards
- Energy Shard conversion: 3 Energy Shards = 1 extra Energy
- Future ad cooldown: random 20-40 seconds
- Daily Campaign entry: 100 Points
- Weekly Campaign entry: 750 Points
- Monthly Campaign entry: 3000 Points
- No free daily campaign entry
- No free weekly campaign entry

## Business Constraints

- There are no sponsors yet.
- There are no active ads yet.
- Real prizes must be avoided or kept extremely limited.
- Early campaigns should mostly use virtual prizes:
  - badges
  - profile frames
  - XP boosts
  - Coins
  - extra Energy
  - titles
  - cosmetics
- Prioritize retention hooks and monetization readiness.
- Do not build features that make the owner lose money early.
- Avoid commitments to real-world rewards until sponsorships, compliance, and prize economics are explicitly defined.

## Design Direction

The visual identity should feel like a premium black/red gaming platform.

- Use dark backgrounds.
- Use red glow accents.
- Use glass-style cards.
- Use gold only for winner moments or rare celebratory states.
- Avoid cheap casino styling.
- Avoid visual motifs associated with casinos, betting, slot machines, poker tables, chips, cash piles, or lottery tickets.
- Build interfaces that feel energetic, polished, and gaming-native without implying gambling.

## Game Experience Goals

Upgrade games so they feel premium, exciting, compelling, retention-focused, and polished.

- Use sounds, animations, and immediate visual feedback to make play feel responsive.
- Use result modals, progress bars, score counters, streaks, and clear progression feedback.
- Build strong play-again loops with actions such as `End Run`, `Refill Energy`, and `More Playtime`.
- Use `Secure Reward` only for compliant reward actions that do not imply cash value.
- Keep Energy, Energy Shards, Coins, Points, and XP visibly and functionally separate throughout the game experience.
- Do not change currency separation to improve retention or monetization.
- Do not make Energy Shard purchases grant or improve Campaign or reward outcomes.

## Engineering Standards

- Use TypeScript.
- Use PostgreSQL.
- Use Prisma migrations for database changes.
- Use Tailwind CSS for styling.
- Use reusable components.
- Add validation from the beginning.
- Add basic anti-fraud checks from the beginning.
- Keep economy logic centralized and testable.
- Prefer server-side enforcement for economy, campaign, reward, and progression rules.
- Treat client-side checks as UX only, never as authority.

## Ledger Requirements

Any change to Energy, Coins, Points, XP, Energy Shards, campaign entries, or reward-related balances must create a ledger or audit entry.

Ledger entries should capture enough information to audit the change:

- user id
- unit type
- delta
- resulting balance where appropriate
- reason/action type
- related entity id when applicable
- request or idempotency key when applicable
- timestamp
- actor/system source

Balance updates and ledger writes must happen atomically in a database transaction. If the ledger write fails, the balance update must fail too.

## Anti-Fraud Baseline

Build basic protections early, especially around rewards, invites, ads, Energy, campaign entries, and repeatable actions.

Expected checks include:

- server-side validation for every reward grant
- idempotency keys for reward-issuing actions
- cooldown enforcement on the server
- daily caps enforced on the server
- invite verification before granting Points
- duplicate account and abuse signals where feasible
- rate limits for reward-related endpoints
- audit logs for admin or system grants

## Campaign Rules

- Campaign entries use Points only.
- Daily Campaign entry cost is 100 Points.
- Weekly Campaign entry cost is 750 Points.
- Monthly Campaign entry cost is 3000 Points.
- Do not create free daily campaign entries.
- Do not create free weekly campaign entries.
- Do not describe campaigns as lotteries.
- Campaign language should emphasize participation, rewards, seasons, missions, and entries, not chance-based gambling.

## Implementation Guidance

- Keep Coins, Points, Energy, Energy Shards, and XP as separate fields, types, and ledger categories.
- Use explicit domain names like `pointsLedger`, `coinLedger`, `energyGrant`, `campaignEntry`, and `xpProgression`.
- Do not create generic conversion systems between economy units.
- Model Energy Shard purchases as playtime purchases only, with no bundled Points, Coins, Campaign entries, Campaign discounts, prize chances, or direct reward value.
- Enforce daily Energy usage and extra Energy limits on the server.
- Enforce capped Mission Point rewards on the server.
- Do not create code paths that can be later misused for deposits, withdrawals, cash value, betting, or user-funded prize pools.
- If adding reward configuration, prefer database-backed settings or constants wrapped behind a configuration service so they can move to admin controls later.
- If a requested feature conflicts with the non-negotiable product rules, stop and propose a compliant alternative.

## Verification Expectations

After every implementation task:

- Run lint.
- Run build.
- Run tests.
- Summarize changed files.
- If lint, build, or tests cannot be run because the project is not scaffolded or scripts are missing, state that clearly.

For database changes:

- Add a Prisma migration.
- Verify generated Prisma client behavior if applicable.
- Ensure ledger writes and balance updates are covered by tests for economy-impacting changes.

## Current Repository State

The repository is scaffolded as a Next.js App Router project with TypeScript, Tailwind CSS, Prisma, PostgreSQL schema support, and Vitest.

Current commands:

- `pnpm dev`
- `pnpm build`
- `pnpm lint`
- `pnpm test`
- `pnpm prisma:generate`
- `pnpm prisma:migrate`
- `pnpm prisma:seed`

Primary folders:

- `src/app`: App Router pages and global layout.
- `src/components/ui`: reusable UI components.
- `src/components/layout`: app shell and navigation.
- `src/data`: placeholder dashboard data.
- `src/lib`: shared utilities and economy defaults.
- `prisma`: Prisma schema, seed script, config, and migrations.
