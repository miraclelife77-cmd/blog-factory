# BLOG FACTORY Blogger OAuth integration candidate v0.2
2026-12-21. Existing app and queue unchanged. This is a new OAuth bootstrap route and server-only adapter. Do not publish until the established approval workflow is integrated with a transactional ledger.

## Actual configuration completed
- Google Cloud project: Neo Life Lab Blogger / neo-life-lab-blogger, project number 315622213222, no organization.
- Blogger API: enabled, confirmed in Console.
- Google Auth Platform: BLOG FACTORY Blogger; external/testing; one test user (owner); sole scope https://www.googleapis.com/auth/blogger.
- Web OAuth client: BLOG FACTORY Server; registered redirect https://blog-factory-omega.vercel.app/api/blogger-oauth-callback. No other redirects or JavaScript origins.
- Vercel project seolbisuri/blog-factory: GOOGLE_BLOGGER_CLIENT_ID and GOOGLE_BLOGGER_CLIENT_SECRET created as Secret, Production only; no values recorded here. Credential application requires new deployment.
- Actual OAuth consent and token exchange: NOT completed. Browser disconnected. No live API calls, no Blogger write, no billing registration.
- Main source baseline: 94bf82675e4a2e8b792e626cf84e35448de77d5f; package uses @vercel/blob; queue uses private queue/ and queue-assets/; new credential path separate.

## Files
* api/blogger-oauth-callback.js: server endpoint, disabled by default and restricted to production hostname.
* lib/blogger-oauth.mjs: exact scope and blog, encrypted 10-minute OAuth state, PKCE, admin-key POST with origin check, offline token exchange, read-only blog and admin-list verification; AES-256-GCM encrypted offline token.
* lib/blogger-linked-client.mjs: server-only adapter decrypts token on demand; read-only by default. Posting requires separate server-side flag.
* lib/blogger-bridge/: previous v0.1 core, client, private queue adapter, ledger and runner, retained for later development. File ledger is for single host only, NOT Vercel persistence.

## Before production
1. Security-review code and test actual Vercel Node function & @vercel/blob private read and no-overwrite behavior. Validate function quota and no new billing requirements. Validate package layout and route deployment.
2. Provision a random at least 32-character operator key and independent 64-hex AES-256 key as Vercel Production Secrets BLOGGER_CONNECT_ADMIN_KEY and BLOGGER_TOKEN_ENCRYPTION_KEY. Never log or publish, never store in Git or chat. Enable BLOGGER_CONNECT_ENABLED=YES only during initial owner authorization. Do not share setup key with unauthorized party. No preview access. Browser POST form uses setup key; user reviews Google consent for Blogger management (Google supports account-level scope; code restricts blog ID).
3. Connect through registered callback only after the endpoint is deployed and verified. OAuth external testing may expire the refresh token after 7 days; actual long-running operation requires permitted production configuration and Google verification if required. No app-publication or additional scope granted here. 
4. Verify correct blog and ADMIN read, then disable bootstrap. Enable BLOGGER_BRIDGE_CONNECTED=YES for authenticated read-only integration; leave BLOGGER_BRIDGE_LIVE unset. 
5. Integrate protected review UI and authenticated runner, transactional deduplication/storage, publication result reporting. Separate approval on each actual content/time. No write endpoint introduced here. Existing auto-create API can incur AI costs; do not invoke or connect directly. 
 
Credential storage uses private path blogger-auth-v02/token.sealed.json (not under queue or assets) and authenticated encryption. A request timeout after token exchange may leave uncertain state; don't blindly retry or revoke existing tokens. Recovery requires explicit authorization.

## Testing
node --test test/*.test.mjs 
All data simulated; test output in TEST_RESULTS.txt. Live OAuth and APIs, production deployment, blog writes and scheduling are unverified.
