# Lucina

An open source website, laid out for both computers and phones, that helps new parents follow the routine the nurses gave them, log what the baby does, and arrive at checkups with the right numbers.

- **Care plan**: write down instructions such as "feed every 3 hours, alternate sides" and tick them off each day. An item can also check in by itself, for example a bottle at midnight.
- **Emergency**: the ambulance and poison lines of your country, your doctors, and what they will ask you, one tap from the first screen and without a connection.
- **Documents**: hospital reports, vaccination records and photos of papers.
- **Log**: feeding (breast, bottle, solids), sleep, diapers, growth, temperature, medicine, pumping and notes. Feeds, sleep and diapers take one tap on the first screen, with undo. Feeds and sleep can run as timers, or you enter the times by hand, also for something that happened earlier.
- **Growth**: the numbers paediatricians ask for, growth curves against the WHO standards, and a text report to share with the doctor.
- **Apgar score**: the numbers from the birth record on the first screen, with the whole method explained and its sources. Later checks of the same five signs can be kept as a log over months; they are notes, not a medical score.
- **Milestones**: what children may learn from birth to six years, as ranges instead of dates. Note when your child got there. On each monthly birthday, Lucina shows what may begin at that age; the calendar file or your phone's calendar can remind you.
- **Your own stats**: a number, yes/no or text, with a chart for numbers.
- **Appointments**: checkups, vaccinations and specialists, with reminders.
- **Calendar**: appointments and care plan appear in Google Calendar or Apple Calendar.
- **Profiles**: every child has an animal or a photo that sits in the nest.
- **Kind words**: a short encouragement for the parents now and then, with its source. Can be switched off in the settings.
- **Languages**: Czech, Slovak and English.
- **Night look**: the app turns dark in the evening, so feeds at 3 a.m. stay dim.
- **Sharing**: Mom, Dad, grandparents, the doctor or anybody else follow along on their own phone. You choose who can log and which parts the others see.

Pin it to the home screen and it opens full screen like an app. It works offline and without an account: what you log stays in your browser. An account is needed only for sharing.

> Lucina keeps notes. It does not give medical advice. If you are worried about your baby, call your doctor.

## Run it

You need [Node.js](https://nodejs.org) 24.3 or newer (even-numbered version).

```
npm install
npm run web
```

`npm run web` opens the app in a browser, which is the quickest way to look around. For a phone, run `npm start` and scan the code with the [Expo Go](https://expo.dev/go) app. If your store version of Expo Go does not support this Expo SDK, use an installed build instead.

Expo Go cannot write to the phone's calendar. For that you also need an installed build.

## Put the website online

The website is a folder of plain files, so it can live on any static host. These steps use GitHub and Cloudflare, both free for this.

1. Put this folder in a GitHub repository. `.gitignore` already leaves out your keys and everything that can be built again.
2. In the Cloudflare dashboard, open **Workers & Pages**, create an application and connect the repository.
3. Set the build command to `npm run build:web` and the deploy command to `npx wrangler deploy`. The rest is in [wrangler.jsonc](wrangler.jsonc).
4. For sharing, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` as **build** variables (see [Turn on sharing](#turn-on-sharing)).

Every push to the main branch then updates the website. An open or pinned Lucina changes to the new version the next time it is opened.

To try the result first, run `npm run build:web` and serve the `dist` folder.

Two things to know about browsers:

- On an iPhone, a pinned app has its own storage, separate from Safari. Pin Lucina first, or move your entries with **More > Backup**.
- A browser can delete data of websites that are not pinned and not used for a while. Pin it, share it with an account, or save a backup now and then.

A website cannot write to the phone's calendar by itself. Single appointments open in Google Calendar with everything filled in, and a calendar file covers the rest.

## Installed app

The same code also builds real apps for Android and iPhone.

Builds run in Expo's cloud, so you can build for iPhone without a Mac. You need a free [Expo](https://expo.dev) account, and an Apple Developer membership for iPhone.

```
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile preview --platform ios
```

`preview` gives you an app to install directly, `production` one for the stores. The app ID `app.lucina.baby` in [app.json](app.json) is fixed after the first upload to a store. If you publish your own version, change it to an identifier you own.

## Turn on sharing

Sharing needs a server. Lucina uses [Supabase](https://supabase.com), which is open source: use a hosted project or [run it yourself](https://supabase.com/docs/guides/self-hosting).

1. Create a project in the Supabase dashboard. Its reference is the part of the URL before `.supabase.co`.
2. Set up your own SMTP server under **Authentication > Emails**. Supabase's built-in mail service only writes to members of your Supabase team, so your family would never receive their code.
3. Create the tables and access rules:

   ```
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   This also creates the private storage bucket for documents. Run `npx supabase db push` again after every update of Lucina: the app does not sync while the server is missing a table.

4. Under **Authentication > Emails > Templates**, replace the text of *Confirm signup* and *Reset password* with [confirmation.html](supabase/templates/confirmation.html) and [recovery.html](supabase/templates/recovery.html). The app asks for a code, and the default emails contain only a link. Set the code length to 6.
5. Copy `.env.example` to `.env.local` and fill in the project URL and the **publishable** (anon) key. Never use the secret key: everything in the app can be read by whoever installs it.
6. Restart `npm run web`. For the website, add the same two variables as build variables in Cloudflare; for installed apps, in the project on expo.dev.

Then, in the app: **More > Share with family**, choose who it is and create a code. The other person signs in and enters it. A code works once and expires after 48 hours.

| Role | See | Log and edit | Invite, remove, delete the profile |
| --- | --- | --- | --- |
| Owner | yes | yes | yes |
| Editor | yes | yes | no |
| Viewer | what the owner chose | no | no |

Who somebody is (Mom, Dad, Grandma, Grandpa, Doctor or your own words) is a name tag and suggests a role. It gives no rights by itself. For viewers, the owner ticks the parts they see, such as sleep and growth but not medicines. The profile with allergies and notes, and the emergency contacts, are visible to everyone who joined. Tap a person to change any of this later.

The database enforces these rules, not only the app. If two people edit the same entry, the later edit wins.

## Automatic check-ins

Switch on **Check in automatically** for an item of the care plan. When its time has passed and nobody logged it, the app adds the entry, marked "automatic, ± 5 min".

- A phone cannot run the app at a fixed minute. If the app was closed, it fills in the entries when it is next opened, up to 7 days back.
- An entry you log yourself within an hour of the planned time replaces the automatic one, also when it comes from your partner's phone.
- Deleting an automatic entry is final. Changing it turns it into a normal one.
- Medicines and measurements cannot check in by themselves. A dose must never look given when nobody confirmed it.

## Documents

Files stay on the phone and, for shared profiles, in the private `documents` bucket of your server. The limit is 20 MB per file. Another phone downloads a file when it is first opened there.

## Calendar

This is for the installed app. In **More > Google or Apple Calendar**, choose a calendar on the phone. Lucina writes to it and the phone syncs it as usual. On an iPhone, Google calendars appear once the Google account is added in the phone's settings.

- Changes go one way, from Lucina to the calendar.
- Lucina only touches events it created.
- If several people share a profile, let one person turn this on for a shared family calendar, or each use their own. Otherwise events appear twice.
- **Export calendar file** makes an `.ics` file that any calendar can import. It is a snapshot and does not update.

## Where things are

```
src/app/        Screens and navigation (Expo Router). Thin files that render features.
src/features/   One folder per part of the app: today, log, routines, stats, ...
src/domain/     Rules without any UI: dates, units, growth, stats, alerts, reports.
src/data/       Storage on the phone, the store, accounts, sync and backups.
src/calendar/   What belongs in the calendar, and writing it there.
src/i18n/       Czech and Slovak texts. The English ones are in the code.
src/ui/         Shared components, colours, icons, the sky and nest drawings, and charts.
public/         The page around the app, its icons and the manifest for pinning.
scripts/        Builds the website and its offline copy.
supabase/       Database tables, access rules and functions.
tests/          Tests. The database tests run the real migrations.
```

Every change is saved on the phone first and uploaded when there is a connection. Files ending in `.web.ts` or `.web.tsx` replace their neighbour in the browser.

Growth percentiles use the WHO Child Growth Standards for 0 to 24 months, from the tables published by the CDC. For babies born early they use the corrected age.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under [MIT](LICENSE).
