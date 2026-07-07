FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install --legacy-peer-deps

COPY . .

# Vite inlines VITE_* variables into the bundle at BUILD time. In a Dockerfile
# build, Railway's service variables are NOT visible inside `RUN` steps unless
# declared as ARG here — Railway passes every service variable as a build-arg,
# and these ARG lines pull them in. We then promote each to ENV so `npm run
# build` (and Vite) can read them. Without this the app builds with an empty
# VITE_API_BASE_URL and calls resolve against the Railway origin instead of the
# real backend.
ARG VITE_API_BASE_URL
ARG VITE_API_STATIC_TOKEN
ARG VITE_APP_NAME
ARG VITE_APP_ENV
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_API_STATIC_TOKEN=$VITE_API_STATIC_TOKEN
ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_APP_ENV=$VITE_APP_ENV

# Build the production bundle (VITE_* values above are baked in here).
RUN npm run build

# Serve the built output with `vite preview`. This is what makes the PWA work
# offline (the dev server can't precache). Host/port/allowedHosts come from the
# `preview` block in vite.config.js; Railway routes its public domain to $PORT.
EXPOSE 8080

CMD ["npm", "run", "preview"]
