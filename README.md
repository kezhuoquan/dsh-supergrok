# SuperGrok

Adds SuperGrok / X Premium sign-in to DeepSeek Harness so Grok models can be
used from the model picker without an xAI API key.

## What it does

- The Models settings page gains a **SuperGrok** card and the xAI provider card
  gains a compact sign-in row.
- Signing in runs xAI's OAuth device-code flow (the same flow `pi-ai` ships):
  the card shows the verification code and a link to the xAI page, then reports
  when the account is connected.
- On a successful sign-in the plugin adds the `xai` provider route to the
  `llm-pi-ai` user-settings section, which puts Grok 4.x models in the model
  picker. Cancelling or failing the sign-in never adds the route. **Sign out**
  deletes the stored OAuth record but leaves the route in place, so the card
  warns that the listed Grok models need a new sign-in (or the provider row can
  be deleted in the Models page).
- The credential is stored in the Harness credential store as the
  `llm-pi-ai/xai` record and refreshed by the pi-ai adapter on demand. The
  plugin never reads or forwards the token.

## Requirements

The Web profile's default `dsh-base` composition already mounts
`@deepseek-ai/dsh-llm-pi-ai` (`id: llm-pi-ai`), the adapter that owns the xAI
sign-in flow and the Grok model catalog. If that plugin row is disabled or
replaced, the SuperGrok card reports that sign-in is unavailable instead of
starting a flow.

## Install

This repository is the plugin package itself (its root holds
`package.json` and the bundle patch).

1. Clone the repository to a permanent path:
   ```sh
   git clone https://github.com/kezhuoquan/dsh-supergrok.git ~/code/dsh-supergrok
   ```
2. In DeepSeek Harness open **Settings → Plugins**, choose **Add plugin**, and
   select the cloned directory (or install it with the plugin manager's
   `install_bundle` action and that absolute directory).
3. Restart DeepSeek Harness once so the Host half activates.

## Update

```sh
cd ~/code/dsh-supergrok
git pull
```

Then restart DeepSeek Harness when the Host half changed (`index.js`,
`cordis.patch.yml`); a browser refresh is enough for Client-only changes
(`client.js`, locale files). If the checkout moves, add the plugin again from
its new directory.

## Versioning

- The version lives in `package.json` and is what the Plugins page shows.
- For a release, bump the version, commit, tag, and push:
  ```sh
  npm version patch   # or minor / major
  git push --follow-tags
  ```
- `gh release create v0.1.0 --generate-notes` publishes release notes for a
  tag. The package has no build step, so a release needs no artifacts.
- Keep `private: true` while the plugin is only installed from Git; remove it
  if you later publish the package to npm (and rename the scoped package to a
  scope you own).

## Usage

1. Open **Settings → Models**.
2. Under the provider rows, use **Sign in with SuperGrok**.
3. The card pre-opens a tab for the xAI page and navigates it to the device
   verification URL as soon as xAI answers; if the browser blocks that tab, use
   the **Open xAI sign-in page** button and the code in the card.
4. Confirm the code on the xAI page, return to the card, and pick a Grok model
   in the model picker. The provider route was added after authorization.

Repeated clicks while a request is running are ignored, and an attempt left
over from an earlier click or page reload is withdrawn and retried
automatically before the card reports a failure.

## Notes and limitations

- One sign-in attempt runs at a time per process. Reloading the page during the
  attempt keeps that attempt alive on the Host; the next sign-in click withdraws
  the leftover attempt and retries before reporting a failure.
- Signing out deletes only the local record; it does not revoke the grant at
  xAI.
- The flow uses xAI's public OAuth client (the one `pi-ai` uses), not an API
  key; subscription entitlements and rate limits are xAI's.

## Disclaimer

This is an unofficial community plugin. It is not affiliated with xAI. It uses
the public xAI OAuth device flow that `pi-ai` ships; your SuperGrok or X
Premium subscription's terms and limits apply.
