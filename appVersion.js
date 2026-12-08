// The app version is the short git commit hash, baked into the bundles at
// build time (webpack DefinePlugin → __APP_VERSION__, read in src/constants.js).
//
// - Docker build (deploy-ec2.yml): .git is not in the build context, so the
//   workflow passes the sha as the GIT_COMMIT build arg.
// - Local build: read from git.
const { execSync } = require("child_process");

function getAppVersion() {
  let commit = process.env.GIT_COMMIT;
  if (!commit) {
    try {
      commit = execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .trim();
    } catch (e) {
      return "unknown";
    }
  }
  return commit.slice(0, 7);
}

module.exports = getAppVersion;
