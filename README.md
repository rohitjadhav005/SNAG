# SNAG mobile

A mobile-first SNAG prototype built with Expo and React Native. It includes account registration and sign-in, a PostgreSQL-backed snag API, and a role-protected, read-only admin overview.

## Requirements

- Node.js 22.13.0 or newer (`.nvmrc` pins the minimum for nvm)
- Docker with Compose, or another reachable PostgreSQL database

## Local setup

1. Copy `.env.example` to `.env`.
2. Replace `AUTH_SECRET` with a unique value, for example `openssl rand -hex 32`.
3. Change `ADMIN_EMAIL` and `ADMIN_PASSWORD` to the admin account you want. Use a password with at least 10 characters.
4. Start the local database:

   ```sh
   docker compose up -d db
   ```

5. Create the tables and the admin account:

   ```sh
   npm run db:migrate
   npm run admin:create
   ```

6. Start the API in one terminal:

   ```sh
   npm run server
   ```

7. Start Expo in another terminal:

   ```sh
   npx expo start --web
   ```

Open `http://localhost:8081`. Users can create their own regular accounts from the sign-in screen. Admin role assignment is only available through `npm run admin:create` and is never accepted from the public registration form.

The app derives the API host from the current browser address on web and from Expo’s development host on native. If you use a proxy or need to override it, set `EXPO_PUBLIC_API_URL` to your computer’s LAN address, such as `http://192.168.1.20:4100/api`, then restart Expo. `localhost` on a phone points to the phone itself.

## API routes

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/snags`
- `POST /api/snags`
- `PUT /api/snags/:id`
- `GET /api/admin/summary` (admin only)

PostgreSQL credentials and the signing secret stay in the server environment. Native app tokens use Expo SecureStore; the web preview stores its token in browser storage.
