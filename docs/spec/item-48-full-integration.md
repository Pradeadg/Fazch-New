# Item 48 · Full integration on the existing projects

## Ancestry and inventory

The integration starts from `origin/main` at `7da1d91012ac4747661b9e3bcc24112aa00b2560`. PR #9 added the narrow Admin login. The audit branch and main diverged at `f9e0de2`. The audit branch at `9f5de92` supplies the complete UI and interaction changes. The local glassfish tip `f7d386e` adds transactional owner authentication, cutover hardening, and the read-only hosted commerce snapshot. Use the existing repository, Vercel configuration, and Supabase adapter.

| Scope | Expected behavior |
| --- | --- |
| Storefront | Restore the editorial storefront, product detail and privacy mobile fixes, quick view, stock-aware variants, and the full-screen product gallery. Preserve checkout area and rate binding. |
| Wishlist and accounts | Require sign-in when saving a new wishlist item. Carry the item and a validated return path through successful customer login, merge existing guest/account state without duplicates, and retain legacy customer accounts in production. |
| Reviews | Preserve public review history, summaries and filters. Keep server-classified topics, previewed identity, purchase proof, helpful votes, photo moderation and the buyer gallery available in the synthetic local fixture. Keep the existing simple live review submission while hosted rich review writes await a transactional and private media backend. |
| Navigation and settings | Restore the contact map using validated settings, owner Dashboard navigation, catalog list/card views, shell subnavigation with mobile drawer and keyboard support, and store settings with dirty-state protection. |
| Admin content | Restore focused steps and previews for hero/banner, blog and lookbook, including crop/upload where already supported, product tags, schedule preservation and guarded exit. Preserve existing Admin catalog, content, order and settings writes in production. |
| Owner access | Keep operator-mediated setup, email proof, passkey/TOTP, sessions, transfer, recovery and explicit SQL retirement gates. The production app continues to use existing Admin bootstrap/login and credentials. The owner model is available in the isolated local fixture and after authorized staged setup. A code merge does not activate production owner login or retire legacy access. |

## Release behavior and acceptance

- Preserve public production checkout, stock reservation/expiry, signed notifications, replay handling and the existing snapshot adapter. Production ignores Preview owner flags. Do not run cutover SQL or apply migrations as part of the branch integration.
- Guard Vercel Preview commerce writes before providers and persistence, and serve Preview order reads without expiry sweeps. Hosted owner setup and sessions remain explicitly gated on Preview selection, configuration, canonical transport, installation binding and database readiness. Misconfigured owner mode fails closed. Local isolated fixtures and production commerce are separate from the staging write gate.
- Verify the existing lint, build, API, browser, hosted authentication and read-only commerce suites using synthetic data. Exercise the built serverless entry point with production-style flags, loopback persistence, and synthetic webhook and Admin activity. Record any unavailable runtime, real-device or hosted acceptance as pending.
- Production owner activation awaits the approved identity and inventory, verified isolated Preview, authorized OA2 cutover and commerce transaction readiness. Hosted rich review writes await approved persistence and media handling. The worker hands off a local descendant of live main for independent review. The coordinator owns any direct fast-forward to main and redeployment of the existing Vercel project. Production data, secrets, payments, branch pushes, pull requests, deployments and merges are outside the worker task.
