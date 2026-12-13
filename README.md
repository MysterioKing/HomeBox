# HomeBox

**A digital passport for your apartment.**

HomeBox keeps household items, purchase details, warranties, receipts, and manuals in one place. It is a semester project built with React, TypeScript, Express, and SQLite, with a single Docker image for the complete application.

The web interface adapts to desktop and mobile screens. The current UI language is Russian.

![HomeBox dashboard](docs/images/homebox-desktop.png)

*The application running in Docker with sample data.*

## Features

- Register an account, sign in, and manage your profile.
- Create an apartment and organize its rooms.
- Add, edit, search, filter, and delete household items.
- Record categories, brands, models, serial numbers, purchase prices, and dates.
- Track warranties: active, expiring within 30 days, expired, or not specified.
- Upload receipts, warranty documents, and manuals as PDF, JPEG, or PNG files, up to 10 MiB each.
- Find, download, and delete documents associated with your items.
- View an overview of your apartment and purchase totals.
- Keep records and documents when a Docker container is recreated.

Each account owns one apartment. The backend checks ownership before granting access to apartment resources.

## Quick start with Docker

### Requirements

- Docker with Linux container support and Docker Compose v2.
- For Windows and macOS, use Docker Desktop; for Linux, use a compatible Docker Engine.

```bash
git clone https://github.com/MysterioKing/HomeBox.git
cd HomeBox
docker compose up -d --build
```

Open **[http://localhost:8080](http://localhost:8080)** and create an account. A fresh installation contains shared item categories; you add your own apartment, rooms, and items.

| Address | Purpose |
| --- | --- |
| `http://localhost:8080` | Web application |
| `http://localhost:8080/api/v1/health` | API health check |
| `http://localhost:8080/docs` | Interactive Swagger API documentation |

Useful commands:

```bash
docker compose ps
docker compose logs --tail 30
docker compose stop
docker compose up -d --no-build
```

The published port is bound to `127.0.0.1`, so the default setup is accessible from the local computer.

### Run an exported image

If you have the separately distributed `homebox-1.0.tar` archive, place it next to `compose.yaml`:

```bash
docker load -i homebox-1.0.tar
docker compose up -d --no-build
```

The multi-platform archive was tested with Docker Engine 29.10.1 and the containerd image store. Use a current Docker Desktop or a compatible Docker Engine 29+ setup to import it. The image archive is distributed separately from this source repository.

## How it works

During a Docker build, Vite builds the React frontend and TypeScript compiles the backend. The final image contains the completed application and production dependencies. One Express process serves both the static website and `/api/v1` endpoints; Vite is used only during development and builds.

SQLite stores structured records. Uploaded documents are stored as files, with their metadata and item relationships recorded in the database.

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, React Router, Vite, CSS, Manrope |
| Backend | Node.js 24, TypeScript, Express |
| Storage | SQLite through `node:sqlite`, server-side document files |
| Validation and authentication | Zod, JWT, salted scrypt password hashes |
| File uploads | Multer |
| API description | OpenAPI, Swagger UI |
| Testing | Node.js test runner, Playwright |
| Packaging | Multi-stage Docker build, Docker Compose |

## Persistent data

Compose mounts the named volume `homebox_homebox-data` at `/app/data`. It contains:

```text
/app/data/
├── HomeBox.sqlite
├── uploads/
└── .jwt-secret
```

The startup script generates a JWT signing secret on first use and reuses it on subsequent starts. Existing tokens remain subject to their normal expiration time.

Stopping or recreating a container preserves its named volume. **`docker compose down -v` deletes the volume and its data.** Exporting an image with `docker save` does not back up the volume; a data backup must include the database and uploaded files.

The image contains no working user database, personal documents, or preconfigured accounts.

## Local development

Install **Node.js 24 LTS** and open two terminals. Run the backend first.

**Terminal 1 — backend:**

```bash
cd HomeBox-backend
npm ci
npm run dev
```

The API is available at `http://127.0.0.1:3000/api/v1`, with Swagger UI at `http://127.0.0.1:3000/docs`.

**Terminal 2 — frontend, starting from the repository root:**

```bash
cd HomeBox-frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite forwards `/api` requests to the backend. Keep both terminals open; use `Ctrl+C` to stop them. Run `npm ci` again when the lockfile changes or dependencies need reinstalling.

On Windows PowerShell, use `npm.cmd` instead of `npm` if PowerShell blocks the npm script.

### Configuration

Defaults are sufficient for local development and the supplied Compose configuration. The backend can read an optional `.env` file from `HomeBox-backend`.

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend port; defaults to `3000` |
| `HOST` | Listening address; `127.0.0.1` locally, `0.0.0.0` in Docker |
| `DATA_DIR` | Data directory; `/app/data` in Docker |
| `STATIC_DIR` | Built frontend directory; `/app/public` in Docker |
| `JWT_SECRET` | Optional signing secret of at least 32 bytes; required in production unless supplied by the Docker startup script |
| `FRONTEND_ORIGIN` | Allowed origin for cross-origin browser requests |
| `API_TARGET` | Vite proxy target; defaults to `http://127.0.0.1:3000` |

Without a configured secret, local development uses a temporary key. Docker creates a persistent key in the data volume. Environment files and runtime data are excluded from Git.

## Project structure

```text
HomeBox/
├── HomeBox-backend/
│   ├── src/                 # API routes, business rules, storage, authentication
│   ├── sql/                 # Schema and shared categories
│   ├── test/                # Backend tests
│   └── openapi.json         # API contract
├── HomeBox-frontend/
│   ├── src/
│   │   ├── app/             # Routing, layout, shared apartment context
│   │   ├── features/        # Authentication, item forms, file uploads
│   │   ├── pages/           # Application screens
│   │   ├── shared/          # API client, types, hooks, reusable UI
│   │   └── styles/          # Design tokens and responsive styles
│   ├── public/              # Static assets
│   └── tests/               # Browser tests and isolated test API server
├── docker/
│   ├── entrypoint.mjs       # Persistent JWT secret and application startup
│   └── verify.mjs           # Container functionality and persistence checks
├── docs/images/             # README screenshot
├── Dockerfile
├── compose.yaml
└── LICENSE
```

## Tests and builds

From `HomeBox-backend`:

```bash
npm test
npm run build
```

Backend tests cover the account-to-item workflow, warranty date boundaries, document handling and ownership, database persistence, and serving the SPA alongside API routes.

From `HomeBox-frontend`, after installing dependencies in both projects:

```bash
npm test
npm run build
```

Playwright tests start an isolated API server with a temporary SQLite database. They cover desktop and 390 px mobile layouts, item operations, documents, and error states. The Windows configuration uses Microsoft Edge when available. Otherwise, install the matching Chromium browser with `npx playwright install chromium`, or set `PLAYWRIGHT_BROWSER_PATH` to a supported browser executable.

### Container validation

The Docker image was built for `linux/amd64` and `linux/arm64`. Both variants were tested on Windows 11 through Docker Desktop and WSL 2: amd64 natively and arm64 under emulation.

Checks included registration, login, apartment and item creation, validation errors, PDF upload, and downloads. After deleting and recreating each test container with the same volume, records, uploaded file contents, and an unexpired JWT remained valid. The exported archive was imported again and the resulting application was started successfully. Physical Linux and macOS hosts were not tested.

To rebuild both platforms with a compatible multi-platform builder and image store:

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t homebox:1.0 --load .
```

## Scope

HomeBox is an educational MVP. It provides a responsive web application; native mobile and desktop applications, shared household access, password recovery, and OCR are outside the current implementation.

## License

Licensed under the [MIT License](LICENSE).

Copyright © 2026 rmysterio. Third-party packages retain their respective licenses.
