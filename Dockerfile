FROM node:26-bookworm-slim

WORKDIR /home/node/app

RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-liberation \
  && rm -rf /var/lib/apt/lists/*

COPY ./package.json ./package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

RUN npm run build \
  && mkdir -p /home/node/app/data/uploads /home/node/app/data/generated /home/node/app/data/cache \
  && chown -R node:node /home/node/app

ENV HOST=0.0.0.0
ENV PORT=4321
ENV NODE_ENV=production
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

USER node

EXPOSE 4321

CMD ["node", "./dist/server/entry.mjs"]
