# Daymark

A responsive habit tracker built with React, Vite, Express, and MongoDB. It includes account-scoped habits, email/password registration, Google sign-in, streaks, dark mode, and data export.
## Screenshots

![Overview](screenshots/overview.png)
![My habits](screenshots/habits.png)
![Streaks](screenshots/streaks.png)

## Run locally

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env`. Set `MONGODB_URI`, `GOOGLE_CLIENT_ID`, and `CLIENT_ORIGIN` for local development, then run the API in another terminal:

```sh
npm run server
```

The Vite dev server proxies `/api` to `http://localhost:4000` unless `VITE_API_URL` is set.

## Deploy

The frontend is a static site for Netlify. The Express API must run on a Node host such as Render or Railway; MongoDB Atlas remains the database. Netlify does not run this Express server from `server/index.js` automatically.

### 1. Deploy the API

Create a Node web service from this repository. Use `npm install` as the build/install command and `npm run server` as the start command. Configure these server environment variables on the host:

- `MONGODB_URI`: your MongoDB Atlas connection string, with a database name such as `/daymark`.
- `GOOGLE_CLIENT_ID`: the Google OAuth web client ID.
- `CLIENT_ORIGIN`: the exact Netlify site origin, for example `https://your-site.netlify.app` (no trailing slash). Multiple origins may be comma-separated.
- `PORT`: use the port supplied by the host; the API defaults to 4000 locally.

Verify that `https://your-api-host/api/health` returns `{"status":"ok"}`.

### 2. Deploy the frontend to Netlify

Import the repository in Netlify. `netlify.toml` sets `npm run build` and `dist` as the publish directory. Add this Netlify environment variable:

- `VITE_API_URL`: the API origin including `/api`, for example `https://your-api-host/api`.

Trigger a fresh deploy after setting environment variables.

### 3. Allow Google sign-in on the deployed site

In Google Cloud Console, add the exact Netlify site origin (for example `https://your-site.netlify.app`) to **Authorized JavaScript origins** for the same OAuth web client. Add the Netlify domain to the OAuth consent screen's authorized domains if Google requests it. Keep the client ID identical in the API's `GOOGLE_CLIENT_ID` setting. For custom domains, add the custom origin too.

Keep `.env` and all database credentials private; only `.env.example` belongs in Git. If credentials have ever been committed, rotate them before deployment.
