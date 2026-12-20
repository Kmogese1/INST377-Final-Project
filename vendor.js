const fs = require("node:fs");
fs.copyFileSync(
  "node_modules/chart.js/dist/chart.umd.min.js",
  "public/chart.js",
);
fs.copyFileSync(
  "node_modules/lucide/dist/umd/lucide.min.js",
  "public/icons.js",
);
