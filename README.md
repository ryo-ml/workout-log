# Workout log

A personal log of strength training, made for recording sets on an iPhone between sets. It records each set (exercise, weight and reps) and shows what was done last time, to decide the weight for today.

## Documents
| Document | Contents |
|---|---|
| [Requirements](docs/requirements.md) | What the app is for: use cases, the primary task, non-functional requirements, what is out of scope |
| [Screens](docs/screens.md) | How the screens meet the requirements, with snapshots of the Figma design |
| [API](docs/api.md) | Endpoints, request and response bodies, behaviors |
| [Database](docs/database.md) | Tables, indexes and design principles |

The Figma file is the source of truth for the design. Change the design there first, then the code.

## Stack
- **Frontend**: React, React Router and Vite, styled with CSS modules
- **Backend**: Cloudflare Workers with Hono, validated with Zod
- **Auth**: Auth0. The frontend logs in with `@auth0/auth0-react`; the API checks the access token with `jose`
- **Database**: Cloudflare D1 (SQLite), migrations in [migrations/](migrations/)
- **Tests**: Vitest, the API in the Workers runtime and the UI in jsdom

The frontend and the API are served by one Worker: `/api/*` goes to the Worker, everything else to the built frontend.

## Development
```sh
npm install
cp .env.example .env   # first time: fill in the Auth0 domain, client ID and API audience
npx wrangler d1 migrations apply workout-log-db --local   # first time, and after adding a migration
npm run dev            # http://localhost:5173, with the API and a local D1
npm test               # all tests
npm run lint
```

To open the app on a phone on the same network, run `npm run dev -- --host` and open the address it prints. Plain HTTP on the LAN is not a secure context, so browser APIs such as `crypto.randomUUID` and service workers are not available there; they are on localhost and in production.

## Deployment
`npm run deploy` builds the frontend and deploys the Worker with Wrangler.

## Licenses
Third-party code and assets are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
