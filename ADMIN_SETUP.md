# Admin login setup (Firebase)

## How access works

Administrators sign in with Firebase Authentication using an email address and password. The callable functions verify that the account:

- has the Firebase `admin` custom claim;
- uses an email listed in the `ADMIN_EMAILS` function parameter;
- has a non-revoked ID token with an authentication time less than 12 hours old.

The browser signs out after 30 minutes of inactivity and rechecks authorization with the server every two minutes. Firebase session persistence keeps the sign-in through a page refresh, but not after the tab or browser is closed.

## One-time setup

1. In Firebase Console, enable **Authentication > Email/Password** and create each administrator account. Disable public sign-up where possible.
2. Set the website's `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, and optionally `VITE_FUNCTIONS_REGION` values in `.env`.
3. Copy `functions/.env.example` to `functions/.env` and set `ADMIN_EMAILS` to a comma-separated list of administrator email addresses.
4. Install dependencies from the website root and from `functions/`, then sign in to Firebase CLI and select the correct Firebase project.
5. Grant the admin claim to each account:

   ```sh
   gcloud auth application-default login
   cd functions
   GCLOUD_PROJECT=your-project-id node scripts/admin-claim.js grant admin@example.com
   ```

   The email must also appear in `ADMIN_EMAILS`. To revoke access, remove it from that parameter and run the script with `revoke`.

## Deploy

Deploy the website's Firebase functions and Firestore rules with:

```sh
firebase deploy --only functions,firestore:rules
```

Functions run in `europe-west2`; keep `VITE_FUNCTIONS_REGION` in sync if you change the region. Deploying the updated functions removes the obsolete OTP callable exports from Firebase. Review the Firebase CLI's function deletion prompt before confirming.

Build the website with `npm run build`, then publish the generated `dist/` folder as usual.

## Local checks and limits

Run the function unit tests with `npm test --prefix functions`. Function emulators can be started with `firebase emulators:start --only functions,auth,firestore`.

The admin dashboard's events and submissions remain stored in browser `localStorage`; this sign-in does not make that data shared across devices or move it to a protected server database. Optional hardening includes enabling Firebase App Check for the callable functions.
