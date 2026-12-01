# Gridacre for Netlify

Gridacre is a responsive website theme with a private editor at `/admin`. Netlify serves the site. Your own Supabase project stores its content and uploads and authenticates the editor.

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

## Edit the site

Choose a page under **Images and PDFs** to see its image slots, document links, and editable text. Replace an image by uploading to that slot or choosing a file from the library. Replace existing PDF links or add named downloads. Homepage retirement artwork has separate desktop, mobile, and transparent foreground slots. The Contact section has separate background and phone artwork slots. Keeping similar crops and transparency preserves their layout.

You can also change the logo, headlines, and the headings and figures in the comparison table. Select a page, choose **Preview changes**, then **Save changes** to publish your edits immediately. Replace the image file itself to change text that’s printed into artwork.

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

The dashboard supports USD records and a read-only investor experience. Bank transfers, investment execution, automatic reinvestment, and live account updates require your provider's integration. The dashboard reads the most recent dated prices available and shows their dates. Deposits into a separate cash account are outside the holdings and return calculations.

The white dashboard opens at `/dashboard`. Its **More information** menu opens Portfolio Performance, Gridacre Core, Portfolio Assets, Historical Performance, the Returns Calculator, dividends, and the separate dark performance view at `/dashboard/performance`. The impact and historical breakdowns show an unavailable state until the corresponding data is supplied. The Core allocator and Returns Calculator illustrate allocations and returns and do not place orders.

For a fictional sample dashboard, run `node scripts/dashboard-preview.mjs` and serve `dist/dashboard-preview` locally. The sample does not seed your Supabase project.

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
2. Open `netlify/lib/crypto-destinations.mjs` in GitHub and independently compare each full receiving address with the Receive screen in your wallet. The module rejects incorrect checksums. The address list is separate from the content editor. Keep private keys and recovery phrases entirely outside this project.
3. Once you have verified the addresses and have a way to verify investor ownership of payments, set `GRIDACRE_CRYPTO_DEPOSITS_ENABLED=true` in Netlify’s production Functions environment and redeploy. The default is disabled. Sign in at `/dashboard/deposits` and verify the displayed address, clipboard value, and decoded QR on the live deployment for every network. For continuous monitoring, run those comparisons from a separate system using your independently verified address list.
4. The investor submits the amount received in BTC, USDT, or USDC, along with the transaction ID. The reported amount is visible in Deposit history and for review in Supabase. Use the verified on-chain amount to calculate any USD credit. In Supabase, use **Table Editor → gridacre_crypto_deposits** to find pending claims. Verify the chain, destination, exact asset or token contract, amount, and required confirmations. Also verify the investor actually sent the payment. With shared receiving addresses, a transaction ID can be copied by anyone. Approve only when you have independent ownership evidence, such as a wallet signature from a previously verified sending address.
5. In the SQL Editor, approve the specific verified row with the following query. Replace the example ID, USD cents, and note with the verified values. A null credit amount marks the claim rejected instead. Each transaction can be credited only once. Review notes stay private.

```sql
select public.gridacre_review_crypto_deposit(
  '00000000-0000-0000-0000-000000000000'::uuid,
  12500,
  'Verified the transfer and linked the sending wallet to the investor.'
);
```

Approved amounts appear in **Deposit history** and separately as **Approved crypto deposits** on the regular wallet. Deposit approval does not spend funds or place an investment. IRA funding and withdrawals are outside this flow. The private preview contains no receiving addresses or live submission endpoints.
