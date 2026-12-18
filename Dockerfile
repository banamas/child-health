# Образ для показа прототипа и для продакшена.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build && npm prune --omit=dev --ignore-scripts

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 STORAGE_DIR=/data/uploads
COPY --from=build /app/package.json /app/prisma.config.ts /app/next.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/public ./public
COPY --from=build /app/.next ./.next
COPY --from=build /app/src/generated ./src/generated
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
EXPOSE 3000
# Миграции применяются при каждом запуске, потом стартует сервер.
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && node node_modules/next/dist/bin/next start -p ${PORT}"]
