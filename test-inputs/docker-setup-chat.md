**Me:** I need to dockerize my Next.js app. It's using Prisma with PostgreSQL. Where do I start?

**Assistant:** You'll need a multi-stage Dockerfile for the Next.js app, plus a docker-compose.yml to run both the app and Postgres together. Let me walk you through it.

First, create a `Dockerfile` in your project root:

```dockerfile
FROM node:20-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
```

**Me:** I'm getting an error: "prisma generate" fails because there's no DATABASE_URL during build time.

**Assistant:** Good catch. Prisma generate doesn't actually need a real database URL — it just needs the env var to exist. Add a dummy one as a build arg:

```dockerfile
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy"
RUN npx prisma generate
RUN npm run build
```

The real DATABASE_URL gets set at runtime via docker-compose.

**Me:** OK that works. Now how do I set up docker-compose with Postgres?

**Assistant:** Create `docker-compose.yml`:

```yaml
version: '3.8'
services:
  db:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_USER: skillforge
      POSTGRES_PASSWORD: ${DB_PASSWORD:-changeme}
      POSTGRES_DB: skillforge
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U skillforge"]
      interval: 5s
      timeout: 5s
      retries: 5

  app:
    build: .
    restart: always
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://skillforge:${DB_PASSWORD:-changeme}@db:5432/skillforge
      AUTH_SECRET: ${AUTH_SECRET}
      NEXTAUTH_URL: ${NEXTAUTH_URL:-http://localhost:3000}
    depends_on:
      db:
        condition: service_healthy

volumes:
  pgdata:
```

**Me:** How do I run migrations when the container starts?

**Assistant:** You have a few options. The cleanest is to add a migration step in your entrypoint. Create an `entrypoint.sh`:

```bash
#!/bin/sh
npx prisma migrate deploy
node server.js
```

Then update your Dockerfile:

```dockerfile
COPY --from=builder /app/prisma ./prisma
COPY entrypoint.sh ./
RUN chmod +x entrypoint.sh
USER nextjs
CMD ["./entrypoint.sh"]
```

`prisma migrate deploy` only runs pending migrations — it's safe to run on every startup.

**Me:** Got it working! One last thing — how do I handle the .env file with docker-compose?

**Assistant:** Create a `.env` file next to your docker-compose.yml:

```
DB_PASSWORD=your-secure-password
AUTH_SECRET=your-auth-secret
NEXTAUTH_URL=http://localhost:3000
```

Docker Compose automatically reads `.env` files. Just make sure to add it to `.gitignore`. For production, use your platform's secret management (AWS Secrets Manager, Doppler, etc.) instead of .env files.

**Me:** Perfect, the whole stack is running with `docker compose up -d`. Thanks!
