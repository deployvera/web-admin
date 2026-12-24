# DeployVera Web Admin

The admin UI of the [DeployVera](https://deployvera.com) dashboard. It is an overlay, not a standalone app: copy it over a checkout of [`deployvera/web`](https://github.com/deployvera/web).

- **License:** [FSL-1.1-ALv2](LICENSE), source-available. You may read, run and change it, but not offer it to others as a commercial product or service that competes with it. Each version becomes Apache-2.0 two years after it is published.
- **Trademarks:** the DeployVera name and logo are not licensed.

## Contents

- `app/admin/`: the pages under `/tiramisu` and their route table (`app/admin/routes.ts`)
- `tests/`: unit and Playwright tests of the admin UI
- `scripts/build-city-data.mjs`: regenerates the city coordinates of the audience map

## Use it

Use the two repositories at matching versions.

```sh
git clone https://github.com/deployvera/web
git clone https://github.com/deployvera/web-admin
cp -R web-admin/app web-admin/tests web-admin/scripts web/
cd web && npm ci && npm run typecheck && npm run test:unit && npm run build
```

The pages call the admin endpoints of the DeployVera API ([`deployvera/api`](https://github.com/deployvera/api) with [`deployvera/api-admin`](https://github.com/deployvera/api-admin)); authorisation is enforced there, not in this code. The engine that runs the apps is [`deployvera/engine`](https://github.com/deployvera/engine).

## Security

See [SECURITY.md](SECURITY.md). Please report vulnerabilities privately.
