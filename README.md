# Dallas 1pm

Website of Dallas 1pm, a Dutch Saxon tribute. Next.js (App Router), React and TypeScript.

    npm install
    npm run dev

## Where things are

- `lib/content.ts`: what can be edited, and the content the site starts with. Text in `[square brackets]` still needs filling in.
- `app/admin`, `components/admin`: the admin panel. `app/api/admin`: everything it can do. `lib/server`: sign-in, storage, database.
- `components/desktop`, `components/mobile`: the two layouts (switch at 1000px).
- `components/shared`: player, tracks, reviews, booking, downloads.
- `lib/metal.js`, `lib/smoke.js`: the WebGL metal and smoke.
- `public/`: images and press downloads.

## Admin panel

The band changes texts, photos, music, video and downloads at `/admin`. Nothing goes live until
someone presses Publish. The last 40 versions are kept under History.

Without a database the site shows the content in `lib/content.ts` and the panel shows what is missing.

### Setting it up on Vercel

1. In the project, open Storage and connect a **Neon Postgres** database.
2. Check that this also added `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`: the keys to
   Neon Object Storage, where uploads go. The site makes its own bucket (`dallas1pm-media`) at the first upload.
3. In Settings, Environment Variables, add `ADMIN_SETUP_CODE` with a code you make up.
4. In Settings, Domains, add an address for the panel: `<name>-admin.vercel.app` or `admin.<your domain>`.
   Both open the panel by themselves; for any other name, set `ADMIN_HOST`.
5. Redeploy, open the panel and make the first account with the code. After that the setup page is closed.
6. Under People, make a link for everyone who should get in.

### Free limits

Neon's free plan gives this project 5 GB of files and 5 GB of traffic a month. Past the traffic limit the database
stops too until the next month, so files have a limit (`lib/uploads.ts`) and long videos belong on YouTube.
Pictures on the site are made small and saved as WebP in the browser before they are sent; downloads stay as they are.
Photos are kept by Vercel's CDN and hardly count.

### Sign-in

- Passwords are stored as scrypt hashes, sessions and links as SHA-256 hashes. Sessions last 30 days.
- After 8 wrong passwords, that address has to wait 15 minutes.
- Owners manage people and make new-password links. Editors do everything else.
- Nobody can get in any more? Run `delete from users` in the Neon console and open `/admin/setup` again. The content stays.

### While developing

Set `DATABASE_URL` to a local Postgres, `MEDIA_DIR` to a folder for uploads and `ADMIN_SETUP_CODE`.
`next start` over plain http also needs `ADMIN_INSECURE_COOKIE=1`. Never set that on a real server.

## Gigs, email and calendars

Requests from the site land in the panel under Gigs, where the band also adds gigs that came in another way.
Confirming one sends everybody on the band list a calendar invitation; changes and cancellations follow (iCalendar
over email, `lib/server/gigs.ts`). There is also a calendar to subscribe to, at a secret address.
Only confirmed gigs reach a calendar, and only their dates reach the site, where those days cannot be picked.

Mail goes out through a free Gmail account, because free mail services only send to others from a domain you own:

1. Turn on 2-Step Verification for the account and make an app password at https://myaccount.google.com/apppasswords.
2. In Vercel, add `GMAIL_ADDRESS` and `GMAIL_APP_PASSWORD` and redeploy.
3. In the panel, under Email & calendars, send a test and fill in the addresses.

Without this, requests are still kept in the panel. `SMTP_HOST` and `SMTP_PORT` point it at another mail server.
