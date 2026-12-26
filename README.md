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
6. Under People, add everyone who should get in by email address. With the band's Gmail connected (see below) they get
   the link by email; without it, the panel shows the link to pass on.

### Free limits

Neon's free plan gives this project 5 GB of files and 5 GB of traffic a month. Past the traffic limit the database
stops too until the next month, so files have a limit (`lib/uploads.ts`) and long videos belong on YouTube.
Pictures on the site are made small and saved as WebP in the browser before they are sent; downloads stay as they are.
Photos are kept by Vercel's CDN and hardly count.

### Sign-in

- Passwords are stored as scrypt hashes, sessions and links as SHA-256 hashes. Sessions last 30 days.
- After 8 wrong passwords, that address has to wait 15 minutes.
- Whoever is invited gets a link that works once, for seven days. There they fill in their name and choose a password.
  No password is ever sent.
- Admins change the site, plan gigs and manage people. Band members see the gigs and the statistics, and
  manage their own account. Nobody can change their own role, so there is always an admin left.
- The panel loads everything once (`lib/server/panel.ts`) and draws its own pages, so moving around does not
  wait for the server. It catches up in the background.
- Statistics are counted in the project's own database (`lib/server/stats.ts`), without cookies or stored
  addresses. The country, region and town come from Vercel, so they are only known on the live site.
- `vercel.json` runs the server in Frankfurt, next to the database. Keep the two together.
- Nobody can get in any more? Run `delete from users` in the Neon console and open `/admin/setup` again. The content stays.

### While developing

Set `DATABASE_URL` to a local Postgres, `MEDIA_DIR` to a folder for uploads and `ADMIN_SETUP_CODE`.
`next start` over plain http also needs `ADMIN_INSECURE_COOKIE=1`. Never set that on a real server.

## Gigs, email and calendars

Requests from the site land in the panel under Gigs, where the band also adds gigs that came in another way.
Confirmed gigs go into a Google calendar that the band shares. There is also a calendar to subscribe to, at a
secret address, for people without Google.
Only confirmed gigs reach a calendar, and only their dates reach the site, where those days cannot be picked.

Mail and the shared calendar run through a free Gmail account, because free mail services only send to others from a
domain you own. An admin connects it in the panel under Email & calendars: they paste a script
(`lib/server/google-script.ts`) into Google Apps Script and give the panel the link of that web app. The script answers
only to the key inside it. Nothing has to be set in Vercel. Without it, requests are still kept in the panel.

After changing the script, raise `scriptVersion`; the panel then asks for the newer one, and until it is there the old
one keeps sending mail and filling the calendar.

Shows that are in a Google calendar but not in the panel are found by `lib/server/found.ts`. An admin chooses the
calendars. The panel then looks when it is opened (at most every fifteen minutes) and asks about each event whether it
is a gig; nothing is added without an answer. Repeating events are left out. An event in the band's own calendar is
taken over when it becomes a gig, so it is never in there twice.
