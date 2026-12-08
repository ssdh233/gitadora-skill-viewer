# ---- build stage ----
FROM node:16.15.0-bullseye AS build
WORKDIR /app

# devDependencies are needed at build time (webpack/babel)
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV NODE_ENV=production
# .git is not in the build context; the app version is this sha (appVersion.js)
ARG GIT_COMMIT
ENV GIT_COMMIT=$GIT_COMMIT
RUN npm run build:prod && npm run build:scripts:prod

# ---- runtime stage ----
FROM node:16.15.0-bullseye-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

COPY --from=build /app /app

EXPOSE 3000
# app.dist.js is the prebuilt server bundle (webpack.server.config.js);
# lighter than babel-node app.js. node_modules stay for the externals.
CMD ["node", "app.dist.js"]
