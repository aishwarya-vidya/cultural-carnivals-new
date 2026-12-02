# Automatic "thank you" emails for registrations and stallholder applications

When a visitor submits **Register Now** (an event) or **Apply to Be a Stallholder**, the site calls the `submitForm` Cloud Function, which
1. validates and cleans the details (bad emails and over-long text are rejected),
2. saves the submission in Firestore (`formSubmissions`, never readable from a browser),
3. emails the visitor a "Thank you for registering / applying" confirmation (event name, date, time, venue and guests for registrations),
4. emails a copy of all details to the organiser (`ORGANISER_EMAIL`, reply goes straight to the visitor).
The visitor sees "Thank you for registering! We've emailed a confirmation to ...". If the function is not deployed or unreachable, the form falls back to the old behaviour (saves locally and opens the email app), so nothing breaks.

## Setup (uses the same Resend key, sender and secrets as the admin login)
1. Make sure the admin-login setup is done (Resend domain verified, `RESEND_API_KEY` and `OTP_PEPPER` secrets set, `functions/.env` filled).
2. Optional: add `ORGANISER_EMAIL=you@example.com` to `functions/.env` (defaults to culturecarnivals26@gmail.com).
3. `cd functions && npm test` then `firebase deploy --only functions`.
4. Rebuild and publish the site (`npm run build`).

## Test
* Register for an event with your own email: the thank-you arrives within seconds, and the organiser address gets the details.
* Apply as a stallholder: same.
* Enter a wrong email like `abc`: the form shows a clear error and nothing is sent.
* Submit the same email 4 times within an hour: the 4th is refused (limit: 3 per email and 10 per network address per hour).

## Notes
* Spam protection is rate limits plus validation. For stronger protection turn on Firebase App Check for the functions.
* Event name, date, time and venue in the email come from the page, because events are stored in the browser (not a server) today.
* Submissions in `formSubmissions` are not shown in the admin dashboard yet (it still lists browser-local data); moving the dashboard to Firestore would fix that.
