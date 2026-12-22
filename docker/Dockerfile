FROM node:20-alpine AS node_modules
WORKDIR /app
COPY package-lock.json package.json ./
RUN npm ci
COPY . .

FROM node_modules AS prod_builder
RUN npm run build

## Production image: Node server (static site + optional name-based history).
## HISTORY_MODE=device keeps history in each browser (nothing stored on the
## server); HISTORY_MODE=profile keeps it on the server under /data by name.
FROM node:20-alpine AS prod
ENV NODE_ENV=production \
    PORT=8080 \
    HISTORY_MODE=device \
    DATA_DIR=/data \
    STATIC_DIR=/app/build
WORKDIR /app
COPY server ./server
COPY --from=prod_builder /app/build ./build
# the node user owns /data so a fresh named volume is writable
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/api/config || exit 1
CMD ["node", "server/server.js"]

## Static-only image: plain nginx, device history only (the original setup)
FROM nginx:1.25.2-alpine AS prod-nginx
COPY docker/etc/nginx/nginx.conf /etc/nginx/nginx.conf
COPY docker/etc/nginx/conf.d/default.conf /etc/nginx/conf.d/default.conf
COPY --from=prod_builder /app/build /usr/share/nginx/html
COPY docker/build_system.sh .
RUN ./build_system.sh && rm ./build_system.sh
# port use by Nginx within docker network.
EXPOSE 8080
USER reactle

## Development image
FROM node_modules AS dev
EXPOSE 3000
CMD npm run start
