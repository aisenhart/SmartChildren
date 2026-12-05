import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const apiPort = process.env.SMART_CHILDREN_API_PORT || loadEnv(mode, resolve("backend"), "PORT").PORT || 5100;

  return {
    plugins: [react()],
    server: {
      host: "127.0.0.1",
      proxy: { "/api": `http://127.0.0.1:${apiPort}` },
      fs: {
        deny: [
          ".env", ".env.*", "*.{crt,pem,key}", "**/.git/**",
          "**/backend/**", "**/database/**", "**/server/**",
          "seed-credentials.csv*", "*.{db,db3,sqlite,sqlite3}{,-wal,-shm,-journal}", "*.{ibd,myd,myi,sql}",
        ],
      },
    },
  };
});
