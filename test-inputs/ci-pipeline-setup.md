**Me:** I want to set up a GitHub Actions CI pipeline for my TypeScript monorepo. It uses pnpm workspaces with three packages: `api`, `web`, and `shared`. I need linting, testing, and building on every PR.

**Assistant:** Great setup. Here's a CI pipeline that handles pnpm monorepo properly with caching and parallel jobs.

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm -r run lint

  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: testdb
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm -r run test
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/testdb

  build:
    runs-on: ubuntu-latest
    needs: [lint, test]
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm -r run build
      - uses: actions/upload-artifact@v4
        with:
          name: build-output
          path: |
            packages/api/dist
            packages/web/.next
          retention-days: 7
```

**Me:** Nice. Can I also add a deploy step that only runs on pushes to main?

**Assistant:** Sure, add a deploy job that's conditional on the event type:

```yaml
  deploy:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    needs: [build]
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: actions/download-artifact@v4
        with:
          name: build-output
      - name: Deploy API
        run: |
          curl -X POST "$DEPLOY_WEBHOOK_URL" \
            -H "Authorization: Bearer $DEPLOY_TOKEN" \
            -H "Content-Type: application/json" \
            -d '{"service": "api", "ref": "${{ github.sha }}"}'
        env:
          DEPLOY_WEBHOOK_URL: ${{ secrets.DEPLOY_WEBHOOK_URL }}
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
      - name: Deploy Web
        run: npx vercel --prod --token=${{ secrets.VERCEL_TOKEN }}
```

**Me:** What about caching pnpm store across runs?

**Assistant:** The `actions/setup-node` with `cache: pnpm` handles that automatically. It caches the pnpm store directory based on your `pnpm-lock.yaml` hash. But if you want more granular control:

```yaml
      - name: Get pnpm store directory
        id: pnpm-cache
        run: echo "STORE_PATH=$(pnpm store path)" >> $GITHUB_OUTPUT
      - uses: actions/cache@v4
        with:
          path: ${{ steps.pnpm-cache.outputs.STORE_PATH }}
          key: pnpm-store-${{ hashFiles('**/pnpm-lock.yaml') }}
          restore-keys: pnpm-store-
```

**Me:** Should I add branch protection rules too?

**Assistant:** Yes. Go to Settings → Branches → Add rule for `main`:

1. Require status checks to pass: select `lint`, `test`, `build`
2. Require branches to be up to date before merging
3. Require pull request reviews: at least 1
4. Do not allow bypassing: keep it strict

This ensures nothing merges to main without passing CI and getting reviewed.
