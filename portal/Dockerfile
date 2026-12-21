FROM node:24-slim AS build
COPY --from=certs . /certs/
RUN find /certs -name '*.crt' -exec cat {} + > /extra-ca.pem
ENV NODE_EXTRA_CA_CERTS=/extra-ca.pem
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=15s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/
