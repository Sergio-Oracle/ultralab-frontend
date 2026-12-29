# Site statique UltraLab + relais nginx. Contexte : racine de ce dépôt. Les certificats TLS sont montés à l'exécution (/certs).
FROM node:20-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run setup && npx next build

FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/out /usr/share/nginx/html
EXPOSE 8443
