# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## CollabFlow Member IDs

New users receive an immutable sequential ID (`CF-001`, `CF-002`, ...). Registration allocates IDs from the MongoDB `Counter` document named `collabflow_member_id` in the same transaction as user creation. MongoDB Atlas transactions are required for atomic counter rollback.

Before deploying the updated server, stop the API and run the idempotent backfill once against the configured `MONGODB_URI`. It assigns IDs to legacy users in `createdAt`, then `_id`, order; preserves valid IDs; and advances, never lowers, the counter. Run it again safely if needed:

```powershell
cd server
npm.cmd run migrate:member-ids
```

Then start the API and frontend in separate terminals:

```powershell
cd server
npm.cmd run dev
```

```powershell
cd client
npm.cmd run dev
```

Registration returns the generated ID in `user.memberId`, and authenticated `GET /api/auth/me` returns the same field. IDs are read-only in the UI and client-supplied registration IDs are ignored.
