# The 2027 Life RPG

A 66-day life reset, a character arc and your 2027 goals in one place.

## Run it

You need Node.js 22.12 or newer (`node -v` shows yours). In this folder:

```bash
npm install
npm run build
npm start
```

Open http://localhost:3000. (`npm run dev` also works if you want to edit the code.)

**Unzip into a new, empty folder.** Copying these files over an older version leaves old files behind that break the start-up.

Both commands serve only this computer, so other people on your Wi-Fi cannot reach it.

## What changed in this version

- Optional **login and database**, so your phone and laptop share one set of data. See below.

- Painted headers on every page, picture cards for rituals and goals, and your arc drawn as a mountain trail.
- Each course in **Study** opens its own pop-up with two tabs: assignments and marks.
- **XP starts again at 0**, once, the first time you open it. Rituals, goals, calendar, marks and journal stay. **Settings → Reset XP to 0** does it again whenever you like.
- In **My arc**, each chapter you have reached has **Add your own ritual**, so your ideas sit beside the suggested ones. An existing ritual can be moved under a chapter in its edit form.
- **Journal → Day board**: every day as a coffee cup coloured by mood, by month, year or as a list of entries. Open a day to see what you wrote and what you ticked. The last 7 cups also sit on Today.
- **Notes** is a drawer for ideas, links, lists and pictures, with pinning and search. Notes earn no XP.
- Change a header picture with the button at its top right. Rituals, goals and courses have a picture choice in their edit form.

Already running the previous version? Open this one in the same browser at the same address as before (`localhost` and `127.0.0.1` keep separate data).

## Moving over from your old version

1. Keep your old folder until you have checked this one.
2. Stop the old app, start this one, and open it **in the same browser** at **http://localhost:3000**.
3. It imports what the old version saved. The old data is read, never changed.

What comes across: routines and quests (including the default ones the old app created, so archive any you never wanted), their history, goals, calendar items, grades, journal, exercise, money, and vision text.

What does not:

- The old 66-day day counter. You pick Day 1 again in setup.
- The push-up plan the old app attached to every goal, and sample goals you never touched.
- Grade weights, which were never recorded. Add them in **Study**.

Your XP starts at 0 after the import.

## First ten minutes

1. **Setup**: your name, a look, Day 1 (today or 1 January 2027) and a few small rituals.
2. **Study**: add your courses, then open one to add its assignments and marks.
3. **Goals**: add each 2027 goal. Give it a number to count ("300 problems"), milestones, or both. Attach a daily ritual so ticking it moves the goal. A goal starts on 1 January 2027 unless you change its start date.
4. **Calendar**: add classes (tick "repeats weekly"), assignments, exams and hackathons. Each type has its own colour.
5. **Today**: the page you open every day.

## How XP works

| Action | XP |
|---|---|
| Ritual: tiny / easy / medium / hard | 5 / 10 / 20 / 35 |
| Class / personal / study or workout | 5 / 10 / 15 |
| Assignment / exam / hackathon | 30 / 50 / 60 |
| Goal milestone | 50 |
| Finishing a measurable goal | 200 |
| Logging goal progress (per goal per day) | 10 |
| Journal / exercise / money entry (once a day) | 10 / 15 / 5 |
| Weekly review | 20 |

- Unticking takes back exactly what ticking gave.
- You can fill in the past 7 days, not the future.
- **Level** grows with all XP. **Chapters** unlock from XP earned during the current arc. The daily pace in **Settings** decides how far apart they are.
- Spending XP on a reward never lowers your level or chapter.
- Calendar XP values can be changed in **Settings**.

## Your data

Without the setup below, everything lives in this browser only. With it, you sign in and the same data appears on every device.

Either way, use **Settings → Export backup** now and then; the same page restores it.

## Login and database (Supabase)

1. **Make a project** at https://supabase.com (the free plan is enough). Save the database password it asks for.
2. **Create the table:** open **SQL Editor**, choose a new query, paste all of `supabase/schema.sql`, and press **Run**.
3. **Create your account:** **Authentication → Users → Add user → Create new user**. Enter your email and a password, and tick **Auto Confirm User**.
4. **Close sign-ups:** in the Authentication settings, switch off **Allow new users to sign up**. Only accounts you create yourself can then get in.
5. **Connect the app:** copy `.env.example` to `.env.local` and fill in the project URL and the **publishable** key (`sb_publishable_…`), both shown under **Connect** in your project. Never use a secret key here.
6. **Restart:** `npm install`, then `npm run dev`. You should see a sign-in page.

The first time you sign in on a browser that already has data, the app asks whether to upload it.

**On Vercel:** add the same two names and values under your project's **Settings → Environment Variables**, then deploy again with `npx vercel --prod`. They are read while building, so a redeploy is needed. `.env.local` is not uploaded.

Good to know:

- Supabase pauses free projects after about a week with little activity. If the app says it cannot reach your account, open the Supabase dashboard and resume the project.
- Changes made offline stay in the browser and are sent when you are back. The app needs a connection to open a page for the first time.
- If two devices changed things while apart, the app asks which copy to keep. It does not merge them.
- Forgot your password? In the Supabase SQL Editor run:
  `update auth.users set encrypted_password = extensions.crypt('your-new-password', extensions.gen_salt('bf')) where email = 'you@example.com';`
- Your data is private from other users of the app. As the owner of the Supabase project, you can read it in the dashboard.

## Code map

- `lib/` holds the rules (XP, goals, calendar, grades, import, storage) with no UI.
- `lib/cloud/` keeps the browser and the account in step, `lib/supabase/` and `proxy.ts` handle the login, `supabase/schema.sql` is the database.
- `app/` has one folder per page, `components/` the shared pieces.
- `npm test` checks the rules, `npm run typecheck` checks types.
