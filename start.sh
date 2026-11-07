#!/usr/bin/env bash
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
[ -f .env.local ] || printf 'SETUP_TOKEN=kingja-teste-1234567890\nAPP_URL=http://localhost:3000\n' > .env.local
echo "Abre http://localhost:3000/setup  (token: kingja-teste-1234567890)"
npm run dev
