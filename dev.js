// Local development with auto reload: `npm run dev`
//
// - client: webpack-dev-server on :8000 serves /js/bundle.js from memory and
//   reloads the browser when src/ changes
// - server: webpack --watch rebuilds app.dist.js, nodemon restarts it
//
// Open http://localhost:<PORT from .env> as usual.
require("dotenv").config();
const { spawn } = require("child_process");
const path = require("path");

const bin = name => path.join(__dirname, "node_modules", ".bin", process.platform === "win32" ? `${name}.cmd` : name);

const env = {
  ...process.env,
  // .env says production; development makes the SSR page load the bundle from
  // webpack-dev-server and skips minification/hashing
  NODE_ENV: "development",
  DISABLE_CRON: process.env.DISABLE_CRON || "true"
};
// webpack 4 hashes with md4, which OpenSSL 3 (Node 17+) disables by default
if (Number(process.versions.node.split(".")[0]) >= 17 && !/openssl-legacy-provider/.test(env.NODE_OPTIONS || "")) {
  env.NODE_OPTIONS = `${env.NODE_OPTIONS || ""} --openssl-legacy-provider`.trim();
}
if (!env.APP_URL) env.APP_URL = `http://localhost:${env.PORT}`;

const tasks = [
  ["client", bin("webpack-dev-server"), ["--config", "webpack.client.config.js"]],
  ["server", bin("webpack"), ["--watch", "--config", "webpack.server.config.js"]],
  ["app", bin("nodemon"), ["--watch", "app.dist.js", "--delay", "500ms", "app.dist.js"]]
];

const children = tasks.map(([name, cmd, args]) => {
  const child = spawn(cmd, args, { env, shell: process.platform === "win32" });
  const prefix = `[${name}] `;
  const pipe = (stream, out) =>
    stream.on("data", data =>
      out.write(
        data
          .toString()
          .split(/\r?\n/)
          .filter(Boolean)
          .map(line => prefix + line + "\n")
          .join("")
      )
    );
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", code => {
    console.log(`${prefix}exited with code ${code}`);
    shutdown();
  });
  return child;
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  children.forEach(child => {
    if (child.exitCode !== null) return;
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
    } else {
      child.kill("SIGINT");
    }
  });
  setTimeout(() => process.exit(0), 1000);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
