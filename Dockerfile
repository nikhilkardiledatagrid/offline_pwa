FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install --legacy-peer-deps

COPY . .

# Build the production bundle. Vite inlines VITE_* env vars at build time, so
# any VITE_API_BASE_URL / VITE_API_STATIC_TOKEN must be set as Railway build
# variables for the built app to point at the right backend.
RUN npm run build

# Serve the built output with `vite preview`. This is what makes the PWA work
# offline (the dev server can't precache). Host/port/allowedHosts come from the
# `preview` block in vite.config.js; Railway routes its public domain to $PORT.
EXPOSE 4173

CMD ["npm", "run", "preview"]
