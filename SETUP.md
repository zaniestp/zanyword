# Setting up zanyWord

Do the parts in order. After part 1, solo and two-player already work. Part 2 switches on races. Part 3 is the Play Store.

## Part 1: the website (GitHub Pages)

1. Create a **public** repo called `zanyword` under your account, and put everything from this folder in it (including the hidden `.github` folder).
2. In the repo: **Settings > Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/docs**, then **Save**.
3. After a minute or two, open https://zaniestp.github.io/zanyword/

## Part 2: remote races (Cloudflare)

This makes a new Worker called `zanyword-server`. It doesn't touch `sg-bus-proxy`.

1. In the Cloudflare dashboard, open **Workers & Pages > Create application** and choose to import a GitHub repository. Pick `zanyword`. (If it isn't listed, give the Cloudflare GitHub app access to it.)
2. Settings to use:
   - Project name: `zanyword-server` (it must match exactly)
   - Build command: leave empty
   - Deploy command: `npx wrangler deploy`
   - Root directory / Path (under advanced settings): `worker`
3. Deploy. The dashboard shows the Worker's address. Open it: it should say *zanyWord server is running.*
4. Compare that address with the one in `docs/config.js`. It's set to `https://zanyword-server.zanyzanzen.workers.dev`, based on your bus map's address. If yours differs, change `config.js` and push.
5. For removing rude IDs: open the Worker's **Settings > Variables and Secrets**, add a **Secret** called `ADMIN_KEY`, and make up a long password for it.

From now on, each push to `main` redeploys the Worker by itself.

**Free plan limit:** Cloudflare allows 13,000 GB-seconds of Durable Object time a day. A room uses 128 MB while it's open, so that's about 28 hours of open rooms a day in total. If it runs out, races stop until 8 am Singapore time (00:00 UTC). Solo and two-player carry on. The allowance is shared with any other Durable Objects in your account.

## Part 3: the Play Store

### 3a. Make a signing key (once)

On a computer with Java installed:

```
keytool -genkeypair -v -keystore zanyword-key.jks -alias zanyword -keyalg RSA -keysize 2048 -validity 10000 -storetype PKCS12
```

Turn it into one line of text:

- Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("zanyword-key.jks")) | Set-Clipboard`
- Mac: `base64 -i zanyword-key.jks | pbcopy`

In the repo: **Settings > Secrets and variables > Actions > New repository secret**. Add:

- `KEYSTORE_B64`: the line of text you copied
- `KEYSTORE_PASSWORD`: the password you chose

Back up the `.jks` file and its password somewhere safe. **Never put them in the repo.**

### 3b. Build the app

1. **Actions > Build Android app > Run workflow**, version `1.0.0`.
2. When it finishes, download **zanyWord-android** from the bottom of the run's page. Inside:
   - `zanyWord-1.0.0.aab`: upload this to the Play Store
   - `zanyWord-1.0.0.apk`: install this on your own phone to try it
3. The same page shows your **upload key fingerprint** (SHA-256). You need it in 3d.

### 3c. Play Console

1. Create the app: name **zanyWord**, type **Game**, **Free**.
2. Set up a **Closed testing** track and upload the `.aab`. Accept Play App Signing when asked.
3. Fill in the store listing and forms. Everything you need is in `play-store/listing.md`.

If your developer account is a personal one created after 13 November 2023, you need at least 12 testers opted in for 14 days in a row before you can apply for production.

### 3d. Remove the address bar (do this carefully)

Until this is done, the app works but shows a thin address bar at the top.

1. In Play Console, find the **app signing key certificate** (search Play Console for "App signing") and copy its **SHA-256 fingerprint**.
2. Open `play-store/assetlinks.json` from this repo. It already contains SGBus3D's entry, unchanged. Replace the two placeholders in the zanyWord entry:
   - `PASTE-PLAY-APP-SIGNING-SHA256-HERE`: the fingerprint from step 1
   - `PASTE-UPLOAD-KEY-SHA256-HERE`: the one from 3b
3. Only when **both** are filled in, copy the whole file over `.well-known/assetlinks.json` in your **zaniestp.github.io** repo. If you've changed that file since 26 December 2026, add just the zanyWord entry instead.
4. Check that SGBus3D still opens full screen, then reinstall zanyWord and check that too.

### Later versions

Run the build again only to change the icon, name or Android settings, or when Google raises the required Android version. Use a higher version name. The internal version code goes up by itself.
