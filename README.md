# Workout log

A personal log of strength training, made for recording sets on an iPhone between sets. It records each set (exercise, weight and reps) and shows what was done last time, to decide the weight for today.

The app is for my own use, so sign-ups are closed: [the live app](https://workout-log.ryo-ml.workers.dev) shows only the login page to others. To see the screens, look at the snapshots of the design in [docs/design/](docs/design/), described in [Screens](docs/screens.md). To try it, run it locally (see [Development](#development)) with your own Auth0 tenant: put its values in [src/auth0.ts](src/auth0.ts) and in `vars` in [wrangler.jsonc](wrangler.jsonc).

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
npx wrangler d1 migrations apply workout-log-db --local   # first time, and after adding a migration
npm run dev            # http://localhost:5173, with the API and a local D1
npm test               # all tests
npm run lint
```

## Deployment
The app runs at https://workout-log.ryo-ml.workers.dev.

Every push to main deploys it. [ci](.github/workflows/ci.yaml) runs type check, lint and tests on every branch; when it passes on main, [cd](.github/workflows/cd.yaml) takes the same commit, applies new migrations to the production database, builds and deploys the Worker, then checks `/api/health`.

The workflow needs one secret, `CLOUDFLARE_API_TOKEN`, in the `production` environment of the GitHub repository (Settings → Environments → production → Environment secrets). The environment only allows main, so a workflow changed on another branch cannot read the token. The token is a Cloudflare account API token (Manage account → Account API tokens) for the entire account, with Workers Scripts: Edit, D1: Edit and Account Settings: Read. Everything else is in the repository.

To deploy by hand instead, for example from a branch:

```sh
npx wrangler login     # first time: log in to Cloudflare
npx wrangler d1 migrations apply workout-log-db --remote   # only when there is a new migration
npm run deploy         # builds the frontend and deploys the Worker
curl https://workout-log.ryo-ml.workers.dev/api/health    # {"ok":true}
```

- **Configuration**: the frontend's Auth0 domain, client ID and API audience are in [src/auth0.ts](src/auth0.ts), the same for development and production. The Worker reads the domain and audience from `vars` in [wrangler.jsonc](wrangler.jsonc), where the Cloudflare account ID also is. None of these are secrets, so they are committed; only the Cloudflare API token is secret.
- **Schema changes**: the production database holds real data. Add a new migration with `npx wrangler d1 migrations create workout-log-db <name>` and never edit one that has been applied. Migrations are applied before the deploy, so the new code never runs against the old schema; a migration that removes or renames something the running code uses needs to go out in two steps.
- **Auth0**: the app's URL must be in Allowed Callback URLs, Allowed Logout URLs and Allowed Web Origins of the Auth0 application, next to `http://localhost:5173`. Add it there when the URL changes, or login fails with a redirect_uri error.

## Licenses
Third-party code and assets are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
