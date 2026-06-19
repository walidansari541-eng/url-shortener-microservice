FROM node:20-alpine AS builder

WORKDIR /src

COPY package*.json ./
RUN npm install

COPY . .

FROM node:20-alpine AS runner
WORKDIR /src

ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /src ./

EXPOSE 3000
CMD ["node", "index.js"]