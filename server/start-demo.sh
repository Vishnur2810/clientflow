#!/bin/sh
set -eu
# The demo sites share one free Render database. This keeps ClientFlow's tables and migration history in their own schema.
export DATABASE_URL="$(node -e "const u=new URL(process.env.DATABASE_URL);u.searchParams.set('schema','clientflow');u.searchParams.set('connection_limit','3');console.log(u.href)")"
npm run db:deploy
npm run db:seed
exec node dist/index.js
