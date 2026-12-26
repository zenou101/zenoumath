# Zenou Browser — local-only Scramjet proof of concept

Independent browser origin for ZenouMath. The project is not deployed and does not modify the live site. It uses the actual published Scramjet 2.1.0 core, controller 0.1.0, libcurl transport 2.0.6, utils 0.1.0 and Wisp JS 0.5.4. Dependencies are pinned in the lockfile.

## Local setup (Node 24 recommended)

In this directory:
```sh
npm ci
npm test
npm start
```

Open http://127.0.0.1:8088/ in a modern browser (localhost secure context). The server is deliberately bound to 127.0.0.1, and production origins are rejected. Default approved websites are example.com, www.example.com, en.wikipedia.org and upload.wikimedia.org. Search sends terms to Wikipedia's search page. Other destinations are rejected server-side; external sites may still not work, including assets from domains not in the allowlist.

To change approved exact hosts on a machine you administer:
PowerShell: `$env:PROXY_HOSTS = "example.com,www.example.com,en.wikipedia.org,upload.wikimedia.org"; npm start`
Use only websites approved for this service. Do not use an unrestricted wildcard allowlist.

## ZenouMath integration

This branch includes the launcher in web/index.html and js/scramjet-launch.js. It preserves the existing directory and only shows the new launcher on local ZenouMath until an approved HTTPS origin is configured. Run npm start from the repository root, then open http://127.0.0.1:8123/web/ while this browser server is running. Do not merge or deploy until approved.

## Production plan (not configured)

- Keep the existing site on its Cloudflare Pages project; no Node server can be started merely by uploading static assets.
- Host this separate browser and Wisp endpoint together on a machine you administer (no new hosting subscription if an existing always-on machine is available). An authenticated Cloudflare Tunnel can connect to that origin; the Cloudflare docs state a paid Access plan is not required to publish a tunnel, but a custom domain and plan limits may apply. Existing-machine power, bandwidth and availability are separate costs. Do not use a public anonymous Wisp endpoint.
- Before any public deployment, configure a named HTTPS host separate from ZenouMath, restrict access to nominated identities in Cloudflare Access, validate the Access JWT at the backend (including audience/issuer, expiry and signature) on both ordinary requests and WebSocket upgrades, prevent origin bypass, and configure resource/traffic limits. Update the local-only origin guard only after completing this. Test on a private preview using the actual network. Do not share credentials or use the experimental proxy for accounts, financial data or other sensitive browsing.
- After approval and successful production testing, set approvedOrigin in the ZenouMath launcher to that exact HTTPS origin. No secret should be put in the static frontend. Deploy the site's patch only after approval.
- Scramjet is experimental and licensed AGPL-3.0; this separate browser project is also AGPL-3.0-only. Preserve source availability and license notices for a future deployment; the ZenouMath directory merely links to the separate project. Review licensing before deployment.

## Verification

The server tests exercise published package asset serving, HTTP methods, Wisp WebSocket upgrade, rejection of incorrect Host/Origin, exact allowlist and private/direct IP/UDP/port restrictions, and local-only origin guard. Chromium initialized the service worker/controller. The outbound HTTPS test to example.com returned a libcurl TLS-connect error in this environment; end-to-end remote content loading and production deployment have NOT been verified.

Official sources:
- https://github.com/MercuryWorkshop/scramjet
- https://github.com/MercuryWorkshop/scramjet/tree/main/packages/demo
- https://github.com/MercuryWorkshop/wisp-js
- https://developers.cloudflare.com/pages/configuration/branch-build-controls/
- https://developers.cloudflare.com/pages/configuration/preview-deployments/
- https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/
