FROM node:22-bookworm-slim AS node

WORKDIR /home/node/app

RUN mkdir -p /home/node/app/node_modules && chown -R node:node /home/node/app

COPY ./package.json ./
COPY ./package-lock.json ./

RUN chown -R node:node /home/node/app

USER node

RUN npm ci

COPY --chown=node:node ./src ./src
COPY --chown=node:node ./scripts ./scripts
COPY --chown=node:node ./public ./public
COPY --chown=node:node ./downloads ./downloads
COPY --chown=node:node ./people.mjs ./people.mjs
COPY --chown=node:node ./astro.config.mjs ./astro.config.mjs
COPY --chown=node:node ./tsconfig.json ./tsconfig.json

RUN npm run build

FROM nginx:alpine

ENV CV_PERSON=antoine
ENV NGINX_ENVSUBST_FILTER=^CV_PERSON$

COPY --from=node /home/node/app/dist /usr/share/nginx/cvs
COPY ./docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY ./docker/docker-entrypoint.sh /cv-entrypoint.sh

RUN chmod +x /cv-entrypoint.sh

ENTRYPOINT ["/cv-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
