# Margin API: built from the repo root (npm workspaces share one lockfile).
FROM node:24-slim
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/mcp/package.json packages/mcp/
RUN npm ci --workspace @margin/api --include-workspace-root=false --no-audit --no-fund

COPY packages/api packages/api

# SQLite lives on the Railway volume mounted at /data, so cards and sales survive redeploys.
ENV MARGIN_DB_PATH=/data/margin.db
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace", "@margin/api"]
