# Site do Camarote Savaris na VPS (179.199.149.119, contêiner "camarote-savaris").
# Inscrições = arquivo JSON em /data (volume do host). Build e subida: deploy/deploy.sh.

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 INSCRICOES_DIR=/data PORT=3000
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:3000/programacao || exit 1
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000"]
