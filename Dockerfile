# Multi-stage build: compile the React client, then run a slim Node image that serves API + client.
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json* ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm install --omit=dev --workspace server --include-workspace-root=false --no-audit --no-fund
COPY server server
COPY --from=build /app/client/dist client/dist
EXPOSE 5000
USER node
CMD ["node", "server/src/index.js"]
