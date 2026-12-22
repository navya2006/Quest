/** Old addresses from the previous version keep working. */
const moved = {
  "/habits": "/",
  "/planner": "/calendar",
  "/character": "/arc",
  "/reset": "/arc",
  "/weekly-reset": "/progress",
  "/academics": "/study",
  "/wellness": "/journal",
  "/finance": "/money",
  "/projects": "/goals",
};

module.exports = {
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
  async redirects() {
    return Object.entries(moved).map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};
