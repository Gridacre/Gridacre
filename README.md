# Gridacre for Netlify

Gridacre is a responsive website theme with a private editor at `/admin`. Netlify serves the site. Your own Supabase project stores its content and uploads and authenticates the editor.

## Update an existing Netlify deployment

Commit the extracted package to the root of the GitHub repository connected to your existing Netlify project. Keep the current Netlify environment variables, Supabase project, SMTP configuration, and custom domain. GitHub triggers the Netlify build. Supabase schema changes are applied separately in Supabase. This dashboard merge adds no migrations. If an existing feature was set up only partially, apply its missing migrations in the order documented below.

After Netlify finishes, sign in at `/dashboard` and check the wallet, portfolio holdings, and account activity against a known test account. The dashboard starts with combined holdings and performance across accounts. Individual and Traditional IRA cash are shown separately. Personal impact values are unavailable until there is a source for account-level figures.

## Deploy your copy

1. Create a Supabase project. In **SQL Editor**, open a new query, paste all of [supabase/setup.sql](supabase/setup.sql), and run it. This creates the content and media tables and a private bucket named `gridacre-media`.
2. In Supabase **Authentication → Users**, add a user with an email address and password and enable **Auto Confirm User**. Use the same email in Netlify below. Supabase password resets and user management are handled in your Supabase dashboard.
3. Put the extracted theme files in the root of your own Git repository. In Netlify select **Add new project → Import an existing project** and choose that repository. The included [netlify.toml](netlify.toml) sets the build command, publish directory, function directory and Node version. Uploading the ZIP to Netlify Drop would publish static files without the editor functions, so use the Git import.
4. In the Netlify project add the following environment variables. Include the **Functions** scope if the dashboard offers scopes. To find the values, open your Supabase project's **Connect** dialog or its **API Keys** settings. Keep the secret key in Netlify's dashboard and out of the Git repository.

   | Netlify variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | The Supabase project URL, such as `https://your-project.supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | The Supabase publishable key. The legacy `anon` key also works. |
   | `SUPABASE_SECRET_KEY` | The Supabase secret key. The legacy `service_role` key also works. |
   | `GRIDACRE_EDITOR_EMAIL` | The confirmed editor's email address from step 2 |

5. Deploy or trigger a fresh deploy after adding the variables. Open your Netlify URL, then go to `/admin` and sign in. If you use a custom domain, use that domain's `/admin`. Each domain has its own sign-in session.

Use one Supabase project per independent copy. A Netlify deploy preview uses the same content and media if it receives the same environment variables. Scope production secrets to production, or give previews a separate Supabase project if you want isolated editing.

If you publish a distributable copy in a public GitHub template repository, you can use Netlify’s deployment button. Replace the example repository URL with your own. Buyers still need to complete the Supabase setup above.

```markdown
[Deploy to Netlify](https://app.netlify.com/start/deploy?repository=https://github.com/your-account/gridacre-netlify)
```

## Public website files

The supplied public website is in `public-handoff/`. The build publishes those pages at their original paths. Its sign-up and login links lead to this package's Supabase investor authentication. Public catalog pages use the supplied data snapshot. Forms inside the supplied public pages, such as contact forms, do not send submissions.

The replacement pages read the published hero figures, Core estimated annualized IRR range, and annual reports from the existing Supabase content store.

- In **Site editor → Homepage → Text → Homepage headline & template text → Public website figures**, edit Total Invested, Realized Return, Total MW, and the low and high estimated annualized IRR. Click **Save changes**. The published estimate is separate from the blended target calculated by the allocation sliders.
- In **Site editor → Annual Reports → PDFs → Published annual reports**, upload a PDF or select it from the library, set its title, then click **Save changes**. Open the public Annual Reports page to check the published link.
- Other template and theme settings in the editor apply to the legacy templates. The replacement pages use the supplied assets for the rest of their content.

This change reuses the existing content and media tables and requires no new SQL migrations.

## Edit the site

Sign in at `/admin` to open **Advanced site editor** for branding, page copy, images, and the shared media library. Use **Visual website editor** to edit figures, portfolio details, annual reports, careers, and reviews directly on the relevant page. Both editors link to Investors and Deposits.

Choose the page at the top. On a laptop, the draft preview sits beside the editing controls. Switch its viewport between **Desktop** and **Phone**. On a phone, open **Preview page** or tap a section to edit, then use **‹ Page** to return. Use **Refresh** to check current draft changes, and **Save changes** to publish.

Choose **Text**, **Images**, or **PDFs** to edit the selected page. Use **Library** for reusable uploads, **Branding** for the logo and site navigation labels, and **Comparison** for the homepage table. Homepage retirement artwork has separate desktop, mobile, and transparent foreground slots. The Contact section has separate background and phone artwork slots. Replace the image file to change text that is printed into the artwork.

Images can be PNG, JPEG, WebP, GIF, or AVIF up to 12 MiB, and PDFs can be up to 25 MiB. The logo field accepts PNG, JPEG or WebP up to 400 KB. Media linked from a page is intended for public viewing. Anyone with a finalized media URL can open it, so upload only files meant for the website. Content and uploaded media persist in your Supabase project when you redeploy the code.

## Local development

Use Node.js 22.13 or newer and run `npm ci`.

- `npm run dev` starts an offline development preview at `http://127.0.0.1:3000`. It uses local SQLite and files under `.local/`. Its local editor is open without sign-in.
- `npm run build:netlify` prepares the public assets and server bundle for Netlify.
- `npm test` runs the route, editor and rendering checks.

The theme ships with the starting design and site snapshots. Some reference media uses links to its original host. Replace those assets with media you own or have permission to resell before distributing the theme commercially. Public investor links open the dashboard sign-in. Create and enroll investor accounts in Supabase as described below.

## Set up the investor dashboard

1. In your Supabase **SQL Editor**, run all of [supabase/investor-dashboard.sql](supabase/investor-dashboard.sql). Run this once alongside `supabase/setup.sql`. For an existing Netlify deployment, the investor script is the only new migration. Redeploy the updated source after applying it.
2. In **Authentication → Users**, create or select a confirmed investor account and copy its **User UID**. Add that UUID as `user_id` in the `gridacre_investors` table. Investors use that email and password at `/dashboard`. The editor continues to use `/admin` and its own session.
3. Load the official portfolio, dated price, and investor activity records into the tables below through the Supabase dashboard or a trusted server integration. Once these records are present, the dashboard calculates market value, dividends, gain or loss, and personal annualized return. An enrolled investor with no history sees an empty account. Each investor reads only their own records.

| Table | Data |
| --- | --- |
| `gridacre_investors` | The confirmed user's Supabase Auth UUID. |
| `gridacre_investment_portfolios` | A stable lowercase portfolio ID and display name. Use separate IDs for share classes with different prices. |
| `gridacre_share_prices` | Each portfolio's dated closing share prices, in millionths of a US dollar. A price of $1.25 is entered as `1250000`. |
| `gridacre_investor_activity` | The investor UUID, a stable source transaction ID, portfolio ID, UTC effective date, activity type, positive amount in US cents, and positive share quantity in millionths of a share. Use zero shares for cash dividends. |

Supported activity types are `investment`, `sale`, `dividend`, and `reinvestment`. Include opening purchases and settled activity. Enter a reinvested distribution once as `reinvestment` with its distribution amount and shares issued. Use the source's transaction ID as `source_id` and upsert on `(user_id, source_id)` to make imports repeatable. Publish prices and activity from the same reconciled source. Keep any service-role key on the server.

The dashboard supports USD records. Wallet purchases can be enabled as described below. Bank transfers, automatic reinvestment, and live external account updates require a provider integration. The dashboard reads the most recent dated prices available and shows their dates. Deposits into a separate cash account are outside the holdings and return calculations.

The white dashboard opens at `/dashboard`. Its **More information** menu opens Portfolio Performance, Gridacre Core, Portfolio Assets, Historical Performance, the Returns Calculator, dividends, and the separate dark performance view at `/dashboard/performance`. The impact and historical breakdowns show an unavailable state until the corresponding data is supplied. The Core allocator and Returns Calculator illustrate allocations and returns and do not place orders.

For a fictional sample dashboard, run `node scripts/dashboard-preview.mjs` and serve `dist/dashboard-preview` locally. The sample does not seed your Supabase project.

### Solar projects and My Impact

Run [supabase/solar-projects.sql](supabase/solar-projects.sql) in the SQL Editor of the Supabase project used by Netlify. It seeds the existing project catalog and monthly generation readings. Reapplying it preserves published edits and corrected readings.

In **Admin → Solar projects → Add project**, choose the portfolio and add the name, location, status, capacity, description, and photo. Enter latitude and longitude if the project should have a map pin. Use **Save draft** to preview the project page before you publish. Existing generation readings appear under **Generation and impact**, where you can also enter or correct a completed month.

Under **Solar projects → Impact settings**, enter each portfolio’s actual outstanding shares and the date they took effect. Add a common ownership percentage only when it applies to the portfolio’s projects. Use a project’s **Generation and impact** section to record a project-specific ownership percentage where needed. Use the date the share count or stake actually took effect. These records give Gridacre the basis to allocate existing meter readings without re-entering them.

Actual impact weights the investor’s holdings and the applicable portfolio stake across each measured period. Dates with no recorded measurement or ownership basis contribute no attributed amount and appear as coverage gaps. U.S. household-years use 10.791 MWh per household-year (U.S. EIA, 2022). The CO₂ figure requires project-specific grid emissions factors. Lifetime shows the remaining forecast at current ownership when one is available.

### Enable passwordless sign-in and signup

1. In the project's Supabase **SQL Editor**, run `supabase/investor-sessions.sql` once after `supabase/investor-dashboard.sql`. This adds per-device sessions for the existing investor accounts.
2. On a test Supabase project, enable the email provider, **Confirm email**, a verified SMTP sender, and a 900-second email OTP expiry. Allow signup only if you want new users to register.
3. In **Authentication → Email → Templates**, use [the email code template](supabase/investor-email-code.html) for **Magic link** and, if signup is enabled, **Confirm signup**. Keep `{{ .Token }}` and remove the old confirmation link. Supabase still labels the passwordless template “Magic link.”
4. In the test Netlify project, set `GRIDACRE_PASSWORDLESS_ENABLED=true` and `GRIDACRE_SITE_URL` to the exact HTTPS test origin. Enable `GRIDACRE_SELF_SIGNUP_ENABLED=true` to test new accounts.
5. Test signup and returning sign-in using an emailed code. With **Keep me signed in** selected, a remembered session can last up to seven days of inactivity. A standard session uses a 30-minute cookie. Codes expire after 15 minutes when Supabase is configured as above and are single-use. Admin sign-in continues to use the owner’s credentials.

### Identity review

Apply [supabase/investor-identity.sql](supabase/investor-identity.sql) to the test project after the investor dashboard migration. The migration creates a private bucket, disables direct access to its objects, and adds a service-only review table. Signed-in investors submit one JPEG or PNG (up to 3 MB) through **Account settings → Identity verification**. The owner reviews the queue at **Identity reviews**, can download the photo through the authenticated admin route, and can approve it or ask the investor to upload a new photo with a reason. This does not change investment or withdrawal eligibility. Use synthetic photos in test deployments. Establish a retention policy before collecting real IDs.

### Legacy password signup

Deployments keeping `GRIDACRE_PASSWORDLESS_ENABLED=false` can still enable password-and-code signup with `GRIDACRE_SELF_SIGNUP_ENABLED=true`. In that mode use [supabase/confirm-signup.html](supabase/confirm-signup.html) as the **Confirm signup** template and keep **Confirm email** and SMTP enabled.

### Adjusted principal, cash, and account controls

Re-run `supabase/investor-dashboard.sql` to enable the market value chart on an existing installation. It reads recorded share prices and activity for the last year and uses the most recent applicable share price for each day. Import dated adjusted principal into `gridacre_position_principal` using the investor UUID and portfolio ID. Import reported cash balances into `gridacre_cash_balances` with account type `cash` or `ira_cash`. Enter both figures in positive US cents, or zero for a confirmed zero balance. The dashboard uses the latest available record and shows a dash for missing records.

The signed-in hamburger menu includes Crypto Deposits. Investment execution, automatic investing and tax documents require their respective provider integrations.


### Investor dashboard reference map

The recording is a mobile reference for the signed-in area. The public Gridacre site leads to investor sign-in. After sign-in, the white dashboard opens directly.

| Reference | Labels and paths visible in the recording |
| --- | --- |
| Information Architecture, 00:47–00:48 | Splash Screen → Login → Dashboard Home. Individual and Business registration each lead to their own pre-setup screen, then Account setup. Account setup branches into Beneficiary, Security, and Reinvestment. |
| Dashboard Home branches, 00:47–00:48 | Wallet, Documents, Notifications, Tax Center, Contact us, Referral Rewards, Invest (Build Portfolio), FAQ, Films, and Investor Resources. Wallet leads to Bank transfers. Investing includes Single invest, Multi-invest and Schedule Auto-Invest. The resource branches include About region, Returns Calculator, Portfolio Videos, Webinars, Portfolio memos, and Portfolio annual reports. |
| Account and impact, 00:21–00:24 | All accounts picker, account greeting, More information, My Impact, Actual and Lifetime, dividend summary, and individual activity cards. |
| Portfolio and projects, 00:25–00:40 | Core allocation, Portfolio Assets, individual portfolio and project screens, project stats, week-by-week generation, and performance. |
| Wallet and transfers, 00:42–00:47 | Wallet account picker, individual wallet and Traditional IRA cards. Cash wallet → Withdraw funds → amount → Choose a bank → completion. Traditional IRA → Add Funds → amount, funding source, and contribution year. |

The wallet preview uses fictional balances. The bank transfer screens in the recording are historical design references. The shipped wallet uses the manual crypto flow below.

## Enable manual crypto deposits

1. In your own Supabase SQL Editor, run `supabase/crypto-deposits.sql` after `supabase/investor-dashboard.sql`. If you are updating an existing deployment, run the updated crypto SQL again immediately before deploying the code update. It preserves existing claims and adds a reported amount column.
2. Open `netlify/lib/crypto-destinations.mjs` in GitHub and independently compare each full receiving address with the Receive screen in your wallet. The module rejects incorrect checksums. The address list is separate from the content editor. After replacing a receiving address, review pending deposits against the destination in use when the investor sent the payment. Keep private keys and recovery phrases entirely outside this project.
3. Once you have verified the addresses and have a way to verify investor ownership of payments, set `GRIDACRE_CRYPTO_DEPOSITS_ENABLED=true` in Netlify’s production Functions environment and redeploy. The default is disabled. Sign in at `/dashboard/deposits` and verify the displayed address, clipboard value, and decoded QR on the live deployment for every network. For continuous monitoring, run those comparisons from a separate system using your independently verified address list.
4. The investor submits the amount received in BTC, USDT, or USDC with the transaction ID.
5. Sign in at `/admin` using the configured editor account. Choose **Investor operations → Deposits → Pending** and open the claim. Verify the network, destination, token, amount, confirmations, and investor ownership. With shared receiving addresses, a transaction ID can be copied by anyone. Approve only with independent ownership evidence, such as a wallet signature from a verified sending address.
6. Enter the verified USD credit (for example, `125.00` for $125) and a note documenting the verification. Select **Approve deposit**. To reject, leave the credit blank, record the reason, and select **Reject deposit**. Each deposit can only be reviewed once, and the same transaction can only be credited once per network.

In Supabase SQL Editor, run `supabase/admin-investors.sql` once after the investor and deposit SQL files. In Gridacre, choose **Investors** and search by name, email, or User UID. Open an account to see its overview, deposits, or portfolio activity. To enroll an existing confirmed account, search for its full email or User UID and open **Overview → Enroll investor**.

Run `supabase/wallet-activity.sql` after the investor dashboard and crypto deposit SQL files. It adds finalized deposits to the regular Gridacre Wallet balance and to Account Activity, including its CSV. Existing approvals appear automatically. Pending or rejected claims never increase the balance. Deposits do not change IRA cash, portfolio holdings or investment returns.

The regular wallet adds approved crypto credits to the most recent reported regular cash amount. A reported cash amount is assumed to exclude those credits. If you import a balance that already reflects some or all Gridacre crypto credits, add a row to `gridacre_cash_reconciliation` with the same investor ID and date and enter the amount already accounted for in `included_crypto_cents`. For example, if an imported $3,000 balance already accounts for a $2,000 approved deposit, store `usd_cents=300000` and `included_crypto_cents=200000`. Deposit totals and activity are calculated from the approved claims, without altering the imported records.

IRA contributions and distributions require the IRA custodian. The 60-day IRA rollover rule applies to eligible distributions that are redeposited, and does not set a holding period. External investment execution and automated transfers require provider integration.

### Dashboard account tools update

Use `/dashboard` as the investor landing page. Older dashboard bookmarks forward to the current home or its matching account page. Verify Netlify’s published production deploy shows the expected GitHub commit. An owner-only design preview runs independently of the Netlify deployment.

Extract the GitHub update over the checkout and commit the files on a branch from current `main`. Netlify builds the update from that commit. The dashboard reuses the existing wallet, earnings and recurring investment functions in Supabase. If Identity verification reports that ID uploads are unavailable, apply `supabase/investor-identity.sql` in Supabase SQL Editor. The GitHub commit deploys website code through Netlify. Supabase SQL is run separately.

The dashboard shows share market value, posted dividends, and earnings payouts credited to the wallet. It also shows unpaid accrued earnings and the sum of share market value plus those accruals. Unpaid earnings are outside dividends received, wallet cash and IRR. Approved Gridacre earnings payouts enter account-level IRR on the credit date. Imported cash dividends remain separate, and the same distribution should be recorded only once. A scheduled wallet investment appears in What’s next. A payout request remains subject to review, so it has no promised payment date.

For internal-balance environments, apply `supabase/ira-wallet.sql` after `supabase/wallet-orders.sql` and set `GRIDACRE_IRA_LEDGER_ENABLED=true` in Netlify Functions alongside the wallet orders and manual earnings flags. The transfer debits the regular wallet and credits the IRA ledger atomically. IRA purchases debit that ledger and appear under the Traditional IRA account filter. Balance snapshots are opening balances and exclude transfers and purchases recorded by these ledgers. If you reapply earlier wallet, earnings, or investor snapshot SQL, reapply `ira-wallet.sql` afterward, followed by `dividend-reinvestment.sql` if installed. This feature moves internal balances and does not initiate external payments.


## Enable manual earnings, payouts, and crypto withdrawals

1. In **Supabase → SQL Editor → New query**, paste the entire contents of `supabase/manual-earnings.sql` and click **Run**. The migration needs `investor-dashboard.sql`, `crypto-deposits.sql`, and `wallet-activity.sql` applied first. Apply `admin-investors.sql` for the investor CRM and `investor-sessions.sql` if you are enabling passwordless signup. On an existing site, apply only migrations still missing.
2. In Netlify, open **Project configuration → Environment variables → Add a variable**. Set the key to `GRIDACRE_MANUAL_EARNINGS_ENABLED` and the value to `true` for Production and Functions, if scope options are offered. Keep your existing passwordless, deposit and domain settings. Upload the cumulative ZIP's extracted contents to the root of your GitHub repository and commit once to trigger the deploy.
3. Sign in at `/admin`, select **Earnings**, choose a portfolio from the recorded Supabase portfolios, and enter its documented annual rate and effective date. The date uses UTC. You can schedule a future rate or edit today's rate before its day's earnings are included. A portfolio earns only from an effective rate onward.
4. An investor opens **Earnings and withdrawals** from their dashboard or wallet. Confirmed investment and reinvestment activity starts a separate 30-day payout cycle for each purchase. The dashboard calculates simple daily earnings on held purchase principal using a 365-day basis. It displays them at weekly and payout checkpoints and at complete 365-day intervals. Rate changes affect days on and after the effective date. Share sales end earnings on the sold principal. The oldest purchased shares are counted as sold first. A deposit alone does not earn a return. Keep confirmed investment activity accurate and supply separately recorded dividends only for distributions outside this manual earnings ledger.
5. At maturity, investors can request up to their available earnings. In **Admin → Earnings → Review queue**, verify the payout is funded, add an internal review note, and choose **Approve and credit wallet**. The credit joins the regular Gridacre Wallet and Account Activity.
6. When the investor requests a withdrawal, the USD equivalent is reserved in the wallet. Verify the network, full destination and amount, then send the transfer through your external wallet. After it has been sent, choose **Mark as sent** to record completion and queue one receipt. Decline only if you have confirmed that no payment was made. Declining releases the reserve. Check the outgoing transaction history before resending an in-progress withdrawal.

Import regular cash snapshots excluding any earnings payouts, withdrawals, or investment orders recorded by Gridacre. The wallet adds approved payouts and deducts withdrawals itself. Continue using the crypto deposit reconciliation table if some deposit credits are included in an imported snapshot. These controls apply to the regular wallet. IRA transactions remain subject to the custodian.


## Enable wallet purchases and private offerings

1. Run `supabase/wallet-orders.sql` in **Supabase → SQL Editor** after `supabase/manual-earnings.sql`. On an existing deployment apply only missing migrations. If reapplying the earlier manual earnings migration, run wallet orders afterward to restore the shared wallet reader.
2. Set `GRIDACRE_MANUAL_EARNINGS_ENABLED=true` and `GRIDACRE_WALLET_ORDERS_ENABLED=true` in Netlify Production for Functions, and deploy the updated repository. Crypto deposit and passwordless settings continue to use their existing variables.
3. Open **Admin → Offerings**. For each portfolio authorized for sale, enter the real minimum order, USD share price, number of shares available to allocate, and an HTTPS link to its current offering terms. Confirm the inventory and enable purchases. Create or update the documented annual rate separately under **Admin → Earnings**. Each private market purchase requires investor eligibility. In **Admin → Investors**, open the investor record and copy the User UID from its URL, then grant access in that offering's **Investor eligibility** section. Only open offerings you operate and have actual shares available to sell. The reference portfolio listings and production snapshot are editorial content and confer no authority to sell shares in a third-party offering.
4. The investor opens **Gridacre Wallet → Invest balance** or **Dashboard → Build Portfolio**, enters a separate USD amount for each desired offering, reviews the quote and confirms. The confirmation deducts only the total entered. Gridacre allocates available shares and writes holdings, the purchase receipt, cash debit and account activity in one database transaction. The existing earnings calculation starts from the confirmed purchase date using the configured rate. This flow executes against your configured inventory and does not send an order to an external provider.
5. Verify the flow using a funded test account and test offering before making an offering available to investors. Each confirmed purchase is a ledger record. The site keeps the offering document URL and price shown at execution. Use versioned terms documents so historical links remain reproducible.

Portfolio Assets and Monthly Measured Production use the dated reference snapshot. Published platform-level numbers are separate from an investor's personal impact. Project pages show reported capacities and production where those records exist. Supply current production monitoring data for reporting on your own portfolio assets.


## Enable wallet-funded monthly investments

1. In Supabase SQL Editor, run `supabase/recurring-investments.sql` after `supabase/wallet-orders.sql`.
2. In Netlify, set `GRIDACRE_RECURRING_ENABLED=true` for production Functions and deploy the update. Keep `GRIDACRE_WALLET_ORDERS_ENABLED=true` and `GRIDACRE_MANUAL_EARNINGS_ENABLED=true`. The deployed `gridacre-recurring` scheduled function runs every 15 minutes. Netlify executes schedules automatically on production deploys. Local and branch previews are for testing.
3. From **Auto-Invest** or **Schedule recurring monthly investments**, the investor chooses an available portfolio, a monthly amount, and a first investment date after today in UTC. They authorize the wallet purchase and can edit, pause or cancel it from **Your schedules**.

The scheduler uses available wallet cash and verified offering inventory. A month with insufficient wallet cash or shares is skipped. Missed months are skipped without a catch-up charge. A schedule pauses if the published terms URL changes, the share price rises beyond the accepted price, the minimum increases above the authorized amount, or eligibility changes. Publish terms under a new permanent URL whenever they change. Purchases use the existing order and holdings transaction. Use a test Supabase project when testing the scheduled function against sample data.

## Live support chat

The public site loads the standard Tawk.to website widget for Gridacre’s existing property. The Gridacre launcher opens that widget directly. A two-line greeting rises above the launcher after 12 seconds on a visible public page, once per browser tab. The lines appear immediately for visitors who prefer reduced motion. Disable automatic maximization in the Tawk.to dashboard to let visitors choose when to open the chat.

Reply and view active visitors in the Tawk.to app or inbox. Set the chat title to **Gridacre Support** and update the widget colors in **Administration → Chat Widget**. If the property restricts domains, allow `gridacre.xyz` in Tawk.to. The checkout uses the public property and widget IDs, so this update does not need a Netlify chat variable or Supabase migration.

If the widget fails to load, the launcher opens the same Tawk.to conversation in an on-page dialog. It also uses that dialog on private routes so that Tawk.to’s script does not run against private site pages. Existing native Gridacre conversations remain in the Gridacre Support Inbox and are not imported into Tawk.to.

### Error and maintenance pages

Gridacre serves a branded page for missing browser routes and an availability message for application failures. Both are standalone and use the Gridacre logo.

For planned work, set `GRIDACRE_MAINTENANCE_MODE=true` for the production **Builds** scope in Netlify, then redeploy. The maintenance build responds with HTTP 503 on public and protected pages. After the work, remove the variable or set it to `false` and redeploy. This switch takes effect when a build is published. During a Netlify or DNS outage, the same domain may be unreachable. An independently hosted status page is needed for that case.

## Visual portfolio editor

In `/admin`, open **Visual portfolio editor** and select Community Solar in Brazil, U.S. Energy Infrastructure, Solarize Africa, or LATAM Energy. The editor opens the actual public page in a preview. Click a highlighted figure or detail in **Portfolio Metrics**, **Schedule**, or **Structure**, enter the new value, and choose **Apply to draft**. Use **Publish changes** to update the website. **Use original** removes an override.

The visual editor changes published portfolio descriptions. Configure actual order requirements and eligibility in **Offerings**, and earning rates in **Earnings**. Use the published offering terms when updating the public descriptions. This editor uses the existing Supabase content table.

## Visual website editor

Open **Website editor** in the admin navigation and select a page card. The actual page opens in a dialog. Click a highlighted value, choose **Done** to update the draft, and use **Publish changes** when ready. **Close page** returns to the page grid.

- Open portfolios controls which published portfolio cards appear in public listings. The public count follows the list. Actual offering availability and eligibility are controlled in **Offerings**.
- Portfolio return and invested figures share their published values between the public cards and portfolio details. Calculated targets, actual investor holdings, and earnings use their own data.
- Upload a PDF in **Annual Reports** and apply the draft to see its cover card before publishing.
- Run [supabase/career-applications.sql](supabase/career-applications.sql) once in Supabase SQL Editor to accept name-only applications. In the Careers preview, open the job posting section and use **Latest applications** to see recent submissions.
- Add or remove reviews under **Reviews**. Published reviews are served by Gridacre.

**Portfolio returns.** In the Homepage preview, use **Edit portfolio returns** to change a published portfolio IRR. You can also click a highlighted IRR directly on an Open Portfolios card. Both edit the same portfolio detail record. Clear an override to restore the supplied figure.

**Public climate impact.** The Impact page uses the measured-production reference snapshot bundled in the project when the supplied public data has no Impact metrics. It labels the snapshot and shows the reporting date. This is historical reference data.

### Dashboard returns and investment availability

In **Admin → Earnings → Returns Calculator settings**, enter the monthly percentage used in the calculator. Enter `0.55` to display **0.55% monthly**. This is an illustration setting. Use the existing **Annual earning rates** section to change how a portfolio accrues earnings.

To save a portfolio annual earning rate over 100%, run `supabase/earning-rate-limit.sql` in the Supabase SQL Editor after `supabase/manual-earnings.sql`. This migration preserves existing rates and their effective dates.

The Traditional IRA wallet uses the internal balance ledger where enabled. Check that `supabase/ira-wallet.sql` is installed after the wallet-order script and that `GRIDACRE_IRA_LEDGER_ENABLED`, `GRIDACRE_WALLET_ORDERS_ENABLED`, and `GRIDACRE_MANUAL_EARNINGS_ENABLED` are set to `true` for the deployed Netlify Functions. Auto-Invest has its own `GRIDACRE_RECURRING_ENABLED` flag and requires `supabase/recurring-investments.sql`.

### Withdrawal and deposit receipt setup

Apply `supabase/withdrawal-receipts.sql` in Supabase after `supabase/manual-earnings.sql`. Existing sent withdrawals keep their transaction references. The team sends a withdrawal in its existing wallet, then selects **Mark as sent** once in **Admin → Earnings**. Gridacre records that action and queues one receipt for the investor without requiring an amount in crypto or a transaction hash.

For receipt delivery, set `GRIDACRE_SMTP_HOST`, `GRIDACRE_SMTP_PORT` (465 for TLS or 587 for STARTTLS), `GRIDACRE_SMTP_USER`, `GRIDACRE_SMTP_PASSWORD`, and `GRIDACRE_SMTP_FROM` in Netlify Production for Functions. Use your verified transactional sender and keep `GRIDACRE_SITE_URL` on the HTTPS investor site. These settings can use the same email provider as your Supabase authentication email. The production scheduler checks the queue every five minutes. Email failures show **Email needs attention** on the request in Admin.

For deposit receipts, apply `supabase/deposit-receipts.sql` after `supabase/crypto-deposits.sql` and before deploying. With `GRIDACRE_CRYPTO_DEPOSITS_ENABLED=true`, the existing SMTP settings also deliver a receipt when Admin approves and credits a deposit. The migration queues future approvals only. Undelivered or interrupted deposit receipts are recorded as `needs_attention` in `gridacre_deposit_receipt_outbox`.

### Automatic dividend reinvestment

1. Run `supabase/dividend-reinvestment.sql` after `supabase/ira-wallet.sql`. If you reinstall `ira-wallet.sql`, apply `dividend-reinvestment.sql` again immediately afterward so the wallet reader includes the dividend ledger.
2. Set `GRIDACRE_DIVIDEND_REINVESTMENT_ENABLED=true` in Netlify Production for Functions. The existing manual earnings and wallet-order flags must also be enabled. IRA controls additionally use `GRIDACRE_IRA_LEDGER_ENABLED`.
3. Investors turn reinvestment on or off under **Dashboard → Dividends → Auto reinvest dividends**, separately per holding and funding account. Gridacre records the current offering terms and share price when an investor turns it on. Terms changes and price increases require renewed consent.
4. After payment is verified, open **Admin → Investors → [account] → Activity → Record a paid dividend**. Use a payment reference unique to the individual wallet credit. The credit and any reinvestment execute in one transaction. A below-minimum or ineligible payout remains in the original account as cash. Reusing the same payment reference does not credit it twice. Previously credited distributions, accrued earnings, and imported activity are excluded from this posting workflow. An authorized payment integration may call `gridacre_record_paid_dividend` using its service role and a stable payment reference.
