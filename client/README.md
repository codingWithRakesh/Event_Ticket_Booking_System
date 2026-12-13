# Encore

A dark React client for the [event ticket API](../server/README.md). Run the API on port 5000 and start the outbox, booking and email workers as described in the server README. Without the workers, bookings stay pending and verification codes cannot arrive.

From `client`, run `npm ci` once and `npm run dev` to open [localhost:3000](http://localhost:3000). Vite forwards `/api` to the local server. No client environment file is required.

Sign in with the existing admin account to create the first event. Customers register, verify their email and log in to book. Prices display in INR and dates use the browser's time zone.

- `src/main.jsx` defines the route objects. `src/utils/auth.jsx` protects customer and admin pages.
- `src/store.js` holds the Zustand session. The access token is kept in session storage for this tab. The app fetches the profile on reload.
- `src/utils/api.js` configures Axios. The client checks pending bookings every three seconds for up to 20 retries, then offers a manual status check.
- The API provides no event images. The banner and fallback covers are bundled [Unsplash](https://unsplash.com/) photos selected by event title.

Run `npm run lint` and `npm run build` before deploying. Serve `dist` with an index.html fallback for browser routes and forward `/api` to Express on the same origin.
