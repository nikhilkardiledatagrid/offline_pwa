FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install --legacy-peer-deps

COPY . .

# Build the production bundle. Vite loads .env.production (committed to the repo)
# in build mode and inlines VITE_API_BASE_URL etc. into the bundle here — so the
# build is self-contained and does NOT depend on Railway variables being set.
RUN npm run build

# Serve the built output with `vite preview`. This is what makes the PWA work
# offline (the dev server can't precache). Host/port/allowedHosts come from the
# `preview` block in vite.config.js; Railway routes its public domain to $PORT.
EXPOSE 8080

CMD ["npm", "run", "preview"]
