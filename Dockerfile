# 選用：以 Docker 容器執行（正式展示使用 GitHub Pages，不需要 Docker）
# 建置：docker build --build-arg VITE_DEMO_PASSWORD=你的示範密碼 -t ntunhs-course-master .
# 執行：docker run -p 3000:3000 ntunhs-course-master

# Stage 1：安裝套件並打包靜態網站
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps
COPY . .
ARG VITE_DEMO_PASSWORD=""
ENV VITE_DEMO_PASSWORD=$VITE_DEMO_PASSWORD
RUN npm run lint && npm run build

# Stage 2：只放打包好的檔案，用非 root 帳號提供服務
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runner
WORKDIR /app
RUN npm install -g serve@14.2.8
COPY --from=builder --chown=node:node /app/dist ./dist
# 安全標頭（CSP、X-Frame-Options 等），見 serve.json
COPY --chown=node:node serve.json ./serve.json
USER node
EXPOSE 3000
CMD ["serve", "-s", "dist", "-l", "3000", "-c", "../serve.json"]
