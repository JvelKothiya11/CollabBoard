FROM mcr.microsoft.com/playwright:v1.52.0-noble

WORKDIR /e2e

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package.json ./
RUN npm install --no-package-lock

COPY . .

CMD ["npx", "playwright", "test"]
