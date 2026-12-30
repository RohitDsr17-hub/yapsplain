# Putting Yapsplain.ai on our own server

One-time setup, about 20 minutes, all in a browser. After it, every merge to `main` goes live by itself.

## 1. Database: MongoDB Atlas (free)
1. Sign up at https://www.mongodb.com/cloud/atlas/register (Continue with Google).
2. Create a cluster: **Free (M0)**, provider **AWS**, region **Mumbai (ap-south-1)**, name `yapsplain`.
3. Create a database user (username `yapsplain`, let Atlas generate a password, keep it).
4. **Network Access > Add IP Address > Allow access from anywhere** (we narrow it to the server's IP later).
5. **Connect > Drivers**: copy the connection string and put the password into it. This is `MONGODB_URI`. The same string opens the database in MongoDB Compass.

## 2. Server: AWS EC2 (about $35 to $40 a month)
1. Create an AWS account at https://aws.amazon.com and add a budget alert (Billing > Budgets, e.g. $50 a month).
2. Switch the region (top right) to **Asia Pacific (Mumbai)**.
3. EC2 > **Launch instance**:
   - Name `yapsplain`, image **Ubuntu Server 24.04 LTS**, type **t3.medium** (2 vCPUs, 4 GB memory: the web app plus the video maker, which renders one video at a time, about 5 minutes each). Storage: **30 GB** gp3, for the finished videos.
   - Key pair: **Create new key pair**, name `yapsplain`, type RSA, format `.pem`. It downloads; keep it safe.
   - Network: allow **SSH**, **HTTPS** and **HTTP** from the internet.
   - Advanced details > **User data**: paste the whole of `deploy/server-setup.sh`.
   - Launch.
4. EC2 > **Elastic IPs > Allocate**, then **Associate** it with the `yapsplain` instance. This IP is the server's permanent address.

## 3. Google sign-in (free)
1. https://console.cloud.google.com > create a project `yapsplain`.
2. **APIs & Services > OAuth consent screen**: External, app name Yapsplain.ai, your email as support and developer contact. Then **Publish app** (in "Testing", sign-ins expire after 7 days).
3. **Credentials > Create credentials > OAuth client ID**: type **Web application**. Authorized redirect URIs:
   - `https://<elastic-ip-with-dashes>.sslip.io/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google` (for running it on a laptop)
4. Keep the **Client ID** and **Client secret** for the next step.

## 4. Connect GitHub to the server
In the repo: **Settings > Secrets and variables > Actions > New repository secret**, add:
- `DEPLOY_HOST`: the Elastic IP
- `DEPLOY_SSH_KEY`: open the `.pem` file in a text editor and paste all of it
- `MONGODB_URI`: the Atlas connection string
- `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`: from step 3
- `ADMIN_EMAIL`: your own Google email; you become the first admin and can invite others
- `GEMINI_API_KEY`: the same Gemini key you saved in Project settings (from https://aistudio.google.com/apikey)
- `ELEVENLABS_API_KEY`: your ElevenLabs key (https://elevenlabs.io > Developers > API keys), for the voiceovers
- Optional, for **sign in with an email code**: `EMAIL_SERVER` and `EMAIL_FROM` (see "Email codes" below)

## Email codes (free, with your Gmail)
Lets invited people sign in with a 6-digit code instead of Google. Gmail sends up to about 500 emails a day for free.
1. Turn on 2-Step Verification for the Gmail account at https://myaccount.google.com/security.
2. Open https://myaccount.google.com/apppasswords, type the name "Yapsplain" and press Create. Copy the 16-letter password (leave out the spaces).
3. Save two secrets (on your Mac, put the same two lines in `apps/web/.env.local`):
   - `EMAIL_SERVER`: `smtps://YOUR_GMAIL:THE16LETTERS@smtp.gmail.com:465` (with `%40` instead of `@` in your Gmail, for example `smtps://gr%40gmail.com:abcdabcdabcdabcd@smtp.gmail.com:465`)
   - `EMAIL_FROM`: `Yapsplain <YOUR_GMAIL>`
Codes then come from your Gmail address. Later, with a domain, a service such as Brevo or Resend can send from `codes@yapsplain.ai` instead: only these two values change.

Then **Actions > Deploy > Run workflow**. When it finishes, the app is live at `https://<elastic-ip-with-dashes>.sslip.io` (for example `https://13-233-10-20.sslip.io`). Later, a domain such as `app.yapsplain.ai` can point at the IP; save it as the `SITE_ADDRESS` secret.

## Checking it
- `https://<address>/api/health` should show `"ok": true` and `"database": {"status": "ok"}`.
- Each deploy's log is under the repo's **Actions** tab.
