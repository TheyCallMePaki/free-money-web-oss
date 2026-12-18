# Environment Variables

Reward Arena expects these variables during local development and launch preparation.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma. |
| `AUTH_SECRET` | Yes | Secret used to hash OTP codes and session tokens. Use a long random value outside local development. |
| `MOCK_OTP_CODE` | No | Fixed OTP for local testing. Omit in production. |
| `SHOW_MOCK_OTP` | No | Shows the mock OTP in non-production login flows when set to `true`. |
| `NEXT_PUBLIC_APP_URL` | No | Public site URL used for metadata. Defaults to `http://localhost:3000`. |

Demo login and demo tools are available in development. To use a development demo account, set `ENABLE_DEMO_LOGIN=true` and supply an account number with `DEMO_LOGIN_PHONE` or `DEMO_ADMIN_PHONE`. The corresponding `DEMO_LOGIN_CODE` or `DEMO_ADMIN_CODE` overrides the local default OTP.

Copy `.env.example` to `.env` locally, then adjust values for your machine.
