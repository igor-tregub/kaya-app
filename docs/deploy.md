# Deploying Kaya to Cloudflare

This guide takes you from nothing to Kaya running on your iPad, in small steps.
Everything runs on **one Cloudflare Worker** (the app and its API) plus **one D1
database** (Cloudflare's small SQL database), behind **Cloudflare Access**
(a login page that only lets your family in). The free plans are enough.

Who does what:

- **You** (the father): the steps marked **YOU**. Only you can log in to your own accounts.
- **Developer / Claude**: the steps marked **DEV**. These edit `wrangler.jsonc` in the repository.
- Never paste passwords, login codes or card details into a chat, an issue or a file in this repository. The repository is public.

Every command below is run in a terminal, inside the project folder, after `npm install`.

Cloudflare changes menu names from time to time. Each section lists the documentation page it was checked against (see the list at the end). Where the docs do not confirm a click path, this guide says so.

## Checklist

- [ ] Step 1: Cloudflare account and `wrangler login`
- [ ] Step 2: Create the database
- [ ] Step 3: First deploy (safe state: everything denied)
- [ ] Step 4: Father PIN (optional)
- [ ] Step 5: Cloudflare Access (the login page)
- [ ] Step 6: Second deploy
- [ ] Step 7: Check that the address is really protected (before any family data goes in)
- [ ] Step 8: iPad
- [ ] Step 9: Final checks

---

## Step 1 - YOU: account and login

1. Create a free account at <https://dash.cloudflare.com/sign-up>. Turn on two-factor authentication when Cloudflare suggests it.
2. In the project folder run:

```bash
npx wrangler login
```

A browser window opens. Approve the request there.
(If you are on a machine without a browser, use `npx wrangler login --device` and follow the printed link.)

3. Check it worked:

```bash
npx wrangler whoami
```

You should see your login and your account name. If it says you are not authenticated, run `npx wrangler login` again.

## Step 2 - YOU and DEV: the database

YOU run:

```bash
npx wrangler d1 create kaya
```

You should see "Successfully created DB 'kaya'" and a block like this (the id is different for you):

```json
{
  "d1_databases": [
    {
      "binding": "kaya",
      "database_name": "kaya",
      "database_id": "<database-id>"
    }
  ]
}
```

If Wrangler asks "Would you like Wrangler to add it on your behalf?", answer **No**: `wrangler.jsonc` already has the right binding (`DB`), and an automatic edit would add a second one.

**DEV:** copy the `database_id` value into `wrangler.jsonc`, replacing the all-zero placeholder in the `d1_databases` entry. Commit that change. A database id is an identifier, not a secret.

Then YOU create the tables (this also adds the first family and child rows):

```bash
npx wrangler d1 migrations apply kaya --remote
```

Wrangler lists the migrations (`0000_init.sql`, `0001_seed.sql`) and asks for confirmation. Answer `y`. You should see both with a green tick.
If it says the database cannot be found, the id in `wrangler.jsonc` is wrong or you are logged in to a different account (`npx wrangler whoami`).

Docs: [D1 get started](https://developers.cloudflare.com/d1/get-started/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [wrangler d1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/).

## Step 3 - YOU: first deploy

```bash
npm run deploy
```

This builds the app and uploads it. The first time, Wrangler may ask you to register a `workers.dev` subdomain for your account; choose a neutral name (it becomes part of the public address). At the end it prints the address:

```
https://kaya.<your-subdomain>.workers.dev
```

Write this address down. It is your `<host>` below.

What you should see now: the page opens in a browser, but the app cannot load data. Every `/api` request answers `403` with `{"error":"access_denied"}`. **This is the safe state**: the Worker refuses to answer any API call until Cloudflare Access is configured. Check it:

```bash
curl -i https://kaya.<your-subdomain>.workers.dev/api/state
```

Expected: `HTTP/2 403` and `access_denied`. If you instead see family data, **stop**, do not enter anything, and tell the developer.

If the deploy fails with "not logged in", repeat Step 1. If it fails during the build, run `npm test` and `npm run typecheck` and send the output to the developer.

Docs: [wrangler deploy](https://developers.cloudflare.com/workers/wrangler/commands/workers/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).

## Step 4 - YOU (optional): father PIN

The father PIN is four digits. Either:

- **Choose it in the app** the first time you open father mode (nothing to do now), or
- **Set it as a secret** now:

```bash
npx wrangler secret put INITIAL_FATHER_PIN
```

Wrangler asks "Enter a secret value:". Type the four digits (they are not shown) and press Enter. The secret is stored at Cloudflare, never in the repository. It creates a new version and deploys it. It is only used while no PIN exists yet.

If you choose it in the app, do it right after your first successful sign-in: until a PIN exists, whoever taps "Dad" first chooses it.

Never write the PIN in the repository, in a chat or in an issue.

Docs: [wrangler secret put](https://developers.cloudflare.com/workers/wrangler/commands/workers/).

## Step 5 - YOU: Cloudflare Access

Access puts a login page in front of the app. Family members receive a one-time code by email, so nobody needs a password.

### 5a. Create the Zero Trust organisation

1. In the dashboard open **Zero Trust**. Cloudflare asks you to choose a **team name**. It becomes `<your-team>.cloudflareaccess.com`, and **it ends up in `wrangler.jsonc`, which is public**, so pick a neutral name (not your family name).
2. Choose the **Free** plan. Cloudflare still asks for payment details even on Free; it says it will not charge.

Docs: [Zero Trust setup](https://developers.cloudflare.com/cloudflare-one/setup/). The team name is shown again under **Zero Trust > Settings** (per the setup page).

### 5b. Add the One-time PIN login method

It is **not on by default**.

1. **Zero Trust > Integrations > Identity providers**.
2. Under "Your identity providers" choose **Add new identity provider**, then **One-time PIN**.

The emailed code is valid for 10 minutes and works once.

Docs: [One-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/).

### 5c. Protect the Worker address

A `workers.dev` address does not belong to a domain in your account, so the normal "self-hosted application with a public hostname" form (which needs a domain from your account) does not fit it. Cloudflare's documented way for a `workers.dev` Worker is the Worker's own **Access** tab:

1. **Workers & Pages**, select the **kaya** Worker.
2. Open the **Access** tab and choose **Protect this Worker behind Access**.
3. Choose **All traffic** (not "Previews only").
4. Under **Authentication policy** pick one of the offered options (Cloudflare account or Email domain). You will replace it with the exact family list in the next step. If the tab offers a choice that does not fit, pick any and continue.
5. Choose **Apply Access**.

This creates a self-hosted Access application that covers the Worker, including its `workers.dev` address.

Docs: [Protect Workers with Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/). The docs name the buttons above but do not say what the created application is called in the Zero Trust list.

### 5d. Allow only the family's emails and set the session length

The Access tab only offers basic policies. Open the application itself: **Zero Trust > Access controls > Applications**, find the application created in 5c, **Edit**. (The docs say to edit the application in Zero Trust for anything advanced, but do not give click-by-click steps, so menu names inside the editor may differ slightly.)

1. **Policies:** there must be exactly one **Allow** policy. Set its rule to **Emails** and list **only the family's email addresses** (type them in the dashboard; they must never appear in this repository). Remove any broader rule you picked in 5c, such as "Email domain" or "Cloudflare account". Access denies everyone who does not match an Allow policy.
2. **Login methods:** tick **One-time PIN** only (untick everything else).
3. **Session Duration:** set **1 month**. The default is 24 hours, which would ask for a new code every day.

Then the **global** session length, which also defaults to 24 hours:

4. **Zero Trust > Access controls > Access settings**, find "Set your global session duration", **Edit**, choose **1 month** (the maximum).

Docs: [Self-hosted application](https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-public-app/), [Session management](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/).

### 5e. Copy two values

1. **AUD tag:** in the application's editor open **Additional settings** and copy the **Application Audience (AUD) Tag** (a long hex string). The AUD docs describe this path for normal applications; the docs do not confirm it for a Worker-created application. If you cannot find it, look in the same editor under the application's overview/basic information, and tell the developer what you see.
2. **Team domain:** `<your-team>.cloudflareaccess.com` (the team name from 5a plus `.cloudflareaccess.com`).

Send both to the developer. They are identifiers, not secrets.

Docs: [Validate the Access JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).

## Step 6 - DEV and YOU: second deploy

**DEV:** add both values to `vars` in `wrangler.jsonc` and commit:

```jsonc
"vars": {
  "FAMILY_ID": "family-1",
  "ACCESS_TEAM_DOMAIN": "<your-team>.cloudflareaccess.com",
  "ACCESS_AUD": "<aud-tag>"
}
```

(The team domain is written without `https://`.)

**YOU** deploy again:

```bash
npm run deploy
```

Never set `ACCESS_BYPASS` in `wrangler.jsonc` or as a secret on the deployed Worker. It is only for local development and switches the login check off.

## Step 7 - YOU: check the address is really protected

Do this **before any family data goes in** (before the first activity or goal).

1. **Private window.** Open a private/incognito browser window and go to `https://kaya.<your-subdomain>.workers.dev`. You must see the **Cloudflare login page** ("Get a login code emailed to you"), not the app. If you see the app, stop.
2. **No data without login.**

```bash
curl -i https://kaya.<your-subdomain>.workers.dev/api/state
```

Expected: `403`, or a `302` redirect to `...cloudflareaccess.com`. It must not return any JSON data other than `access_denied`.

3. **Not on the list.** In the private window enter an email address that is **not** on the list. You should not get in (Cloudflare may say a code was sent, or show no code; either way the code must not let you in).
4. **On the list.** Enter a family address, then the 6-digit code from the email (check spam). You should reach the app.

Remember the two safe states:

- Access not configured (Step 3): the page loads but every API call is `access_denied`. Nothing can be stored or read.
- Access configured but `ACCESS_AUD` or `ACCESS_TEAM_DOMAIN` missing or wrong in the Worker: the login works, but the app shows "Ask Dad to sign in" / access denied. Fix the two values; do not "fix" it by loosening anything.

## Step 8 - YOU: the iPad

Do this only after the app icon is online (Milestone 5): an icon added earlier keeps its old picture. Delete an older one first.

1. Open the address in **Safari**, sign in with the emailed code.
2. **Share > Add to Home Screen**. It must show the name **Kaya** and the doll's face in a Santa hat. If it shows a letter or a picture of the page instead, stop and tell the developer: then Cloudflare's login is in the way of the icon files.
3. Open the new icon. A Home Screen app may keep its own cookies, so sign in once more inside it if asked.
4. Leave it open for a minute with internet: it now stores all its pictures on the iPad.

## Step 9 - Final checks

Tick each only when you saw the expected result.

**On any computer**

- [ ] In a private window the address shows the Cloudflare login page, not the app.
- [ ] `curl -i https://<host>/api/state` without a login returns no data (403 or a redirect to the login page).
- [ ] An email address that is not on the list gets no access.
- [ ] After signing in, recording an **English** activity gives a balance of **2**.
- [ ] **Goal and "Present given", once.** In father mode set a goal with a cost of 2 or less, then use **Present given**. Check the goal disappears and the balance went down by the cost **exactly once** (not twice, not zero). Do not repeat it.
- [ ] **Father PIN on the real Worker.** Enter the father PIN on the deployed app. It must log you in. (The Free plan limits CPU time per request, and PIN checking is the heaviest request. If it fails with an error or a "try again" instead of a wrong-PIN message, tell the developer.)

**On the iPad, always from the Home Screen icon: the app**

- [ ] Close the app fully, reopen it. It is still signed in.
- [ ] Animations are smooth, and the page does not bounce when you drag the background.
- [ ] The father **date** field opens and a date can be chosen.
- [ ] Open father mode, switch to another app (or go to the Home Screen) and come back. Father mode must have **closed** (PIN needed again).

**The quiz**

- [ ] The voice speaks the first question, and also the second and later ones.
- [ ] Try it with the silent switch on and with the volume low: note what you hear.

**The tree**

- [ ] Painting follows the finger without delay.
- [ ] Dragging feels right and never scrolls or zooms the page. A palm on the screen does no harm.
- [ ] The names of decorations and paints are spoken.
- [ ] The home screen stays smooth with many decorations and all lights twinkling.

**Dress up**

- [ ] Clothes change without flashing, and their names are spoken.
- [ ] The snow in the window runs smoothly.

**Without internet**

- [ ] Switch on airplane mode, close the app fully and open it. Home is there as last seen: goal, points, doll and tree.
- [ ] Both games open with all their pictures, and the quiz works.
- [ ] Save an activity: "No internet." with "Try again". Switch airplane mode off, press **Try again**: the activity is there **once**.

**Login and updates**

- [ ] **Expired login:** in the dashboard go to **Zero Trust**, find the user's session and revoke it (the sessions/users list under Zero Trust; the docs reviewed for this guide do not give a click path for revoking, so use the Access users/sessions area and tell the developer what the menu is called). Then open the Home Screen app. "Ask Dad to sign in" appears. Its button leads to the login and back into the app. If the login gets stuck outside the app, stop and report it before going on.
- [ ] **After the next deploy** (any later one): open the app, wait some seconds, go to the Home Screen and come back. After one or two openings the new version is there by itself.

---

## Later updates

For a normal update (no new database migrations):

```bash
npm run deploy
```

If the new version has new files in `migrations/`, **apply them before the deploy**, so the new code never meets old tables:

```bash
npx wrangler d1 migrations apply kaya --remote
npm run deploy
```

The iPad takes over a new version by itself: it fetches it in the background and starts it right after the app is opened, never while Kaya is playing.

To see what is pending first: `npx wrangler d1 migrations list kaya --remote`. A failed migration is rolled back; earlier ones stay applied. Take a backup (below) before a migration.

## Backup

Export the whole database to a file on your Mac:

```bash
mkdir -p backups
npx wrangler d1 export kaya --remote --output=backups/kaya-$(date +%Y-%m-%d).sql
```

**Warning: this file contains the family's data. It must never be committed or published.** `.gitignore` already covers `*.sqlite`, `*.sql.backup` and `backups/`; keep backups inside `backups/`, and check `git status` before every commit. A running export blocks other requests to the database for a moment, so do it when the app is not being used.

To restore a backup into an empty database, ask the developer.

Docs: [D1 export](https://developers.cloudflare.com/d1/best-practices/import-export-data/).

## Forgotten father PIN

This clears the PIN and all father sessions for the family. Afterwards the app asks you to choose a new PIN the next time you open father mode. Nothing else (points, goal, activities) changes.

```bash
npx wrangler d1 execute kaya --remote --command "UPDATE families SET pin_hash = NULL, pin_salt = NULL, failed_pin_count = 0, locked_until = NULL WHERE id = 'family-1'; DELETE FROM father_sessions WHERE family_id = 'family-1';"
```

Wrangler asks you to confirm running it on the remote database. Answer `y`. Expected: it reports `"success": true`.

If you set `INITIAL_FATHER_PIN` as a secret in Step 4, that secret is used again as the first PIN once none exists. Change or remove it with `npx wrangler secret put INITIAL_FATHER_PIN` / `npx wrangler secret delete INITIAL_FATHER_PIN` if you do not want the old one.

(The developer tested this exact command against a throwaway local database with `--local --persist-to <temporary folder>`: the four PIN columns were cleared and the sessions deleted. Do not try it with `--local` on your own data folder if you want to keep your local test data.)

---

## Documentation pages used

- D1 get started: <https://developers.cloudflare.com/d1/get-started/>
- D1 migrations: <https://developers.cloudflare.com/d1/reference/migrations/>
- D1 export: <https://developers.cloudflare.com/d1/best-practices/import-export-data/>
- Wrangler D1 commands: <https://developers.cloudflare.com/workers/wrangler/commands/d1/>
- Wrangler login and whoami: <https://developers.cloudflare.com/workers/wrangler/commands/general/>
- Wrangler deploy and secret put: <https://developers.cloudflare.com/workers/wrangler/commands/workers/>
- workers.dev: <https://developers.cloudflare.com/workers/configuration/routing/workers-dev/>
- Protect a Worker with Access: <https://developers.cloudflare.com/workers/configuration/cloudflare-access/>
- Zero Trust setup: <https://developers.cloudflare.com/cloudflare-one/setup/>
- One-time PIN: <https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/>
- Self-hosted application: <https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-public-app/>
- Session management: <https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/>
- Validate the Access JWT (AUD tag, team domain): <https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/>

Not confirmed by the docs read for this guide: the exact click path to revoke a user's session; where the AUD tag shows for a Worker-created application; the name of the Access application created by the Worker's Access tab; the exact wording of the `wrangler d1 migrations apply` and `d1 execute --remote` confirmation prompts; and whether `wrangler secret put` works before the first deploy (this guide deploys first, so it does not matter).
