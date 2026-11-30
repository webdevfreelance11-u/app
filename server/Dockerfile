# Source-only image definition. Build it with: docker compose build backend
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json ./
RUN npm install

COPY tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma

# docker-compose.yml mounts the repository's shared/ folder here read-only at /app/shared.
# When running the image standalone, copy shared/ into /app/shared instead.

EXPOSE 4000
CMD ["npm", "run", "start"]
