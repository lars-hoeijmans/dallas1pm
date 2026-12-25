# Dallas 1pm

Website of Dallas 1pm, a Dutch Saxon tribute. Next.js (App Router), React and TypeScript.

    npm install
    npm run dev

## Where things are

- `lib/content.ts`: all copy. Text in `[square brackets]` still needs filling in.
- `components/desktop`, `components/mobile`: the two layouts (switch at 1000px).
- `components/shared`: player, tracks, reviews, booking, downloads.
- `lib/metal.js`, `lib/smoke.js`: the WebGL metal and smoke.
- `public/`: images and press downloads.

## Booking form

Requests are emailed through [Resend](https://resend.com). Set `RESEND_API_KEY`, `BOOKING_TO`
and `BOOKING_FROM` (see `.env.example`). Until then the form says the request was not sent.

## Not real yet

The video and audio players are previews without media files, and the music and technical
downloads are listed without files.
