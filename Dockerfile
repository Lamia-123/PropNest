# Works on any host that runs containers (Railway, Fly.io, Koyeb, etc.)
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY public ./public
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["node", "server/start.js"]
