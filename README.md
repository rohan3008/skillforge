This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Collabizil — Adaptation Studio

Collabizil adapts complex business communication across languages and cultures.
It goes beyond literal translation: it preserves the exact meaning of facts,
numbers, and commitments while re-tuning **tone, nuance, local idiom/slang, and
instructional framing** for the specific audience you're writing to (executives,
engineers, customers, frontline staff, and more).

- **UI:** `/studio` — pick source/target language, market/culture, audience,
  goal, tone, formality, and idiom level, then adapt any message.
- **API:** `POST /api/translate` — stateless JSON endpoint returning the adapted
  text, a back-translation meaning-check, tone analysis, nuance decisions, the
  local idiom used, delivery tips, and alternative phrasings.
- **Engine:** `src/lib/collabizil.js` (Gemini-powered, with a `MOCK_AI=true` mode
  for running without an API key). Shared option catalogs live in
  `src/lib/collabizil-options.js`.

Set `GEMINI_API_KEY` for real adaptations, or `MOCK_AI=true` to try the flow
without credits.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
