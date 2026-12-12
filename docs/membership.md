# Knightfall membership codes

Members open **Settings → Membership**, enter a code and select **Redeem**.
Redemption works on HTTPS or localhost (Web Crypto). Dashes, whitespace and case
do not matter. A lower tier never replaces a higher one. The plan is saved in
this browser, not in an account. Keep the code to reactivate on another device
or after clearing site data.

## Issue codes

From the repository root, using Node 22.18+:

```sh
node scripts/issue-codes.mjs all "$HOME/knightfall-batch-01.txt" 3
node scripts/check-membership.mjs "$HOME/knightfall-batch-01.txt"
```

`all` issues three codes **per paid tier** in this example; substitute `plus`,
`pro` or `royal` for a single tier. The count defaults to one. Use a new file
outside the checkout for every batch. Share each code privately; never publish
or commit the batch file. The check script also runs without a file to test
the access rules alone.

Commit **only** the generated changes to `src/billing/code-hashes.json` and
rebuild and redeploy the static site. The site matches a SHA-256 digest of the
normalized input against those hashes. It never needs the plaintext list.

## Limits

These are reusable club passes, not a billing or authorization system. A
static client cannot enforce one-time use or prevent local edits. Removing a
hash and redeploying blocks new redemptions on the updated site, but does not
revoke plans already saved in browsers.
