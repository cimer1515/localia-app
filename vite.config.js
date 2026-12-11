import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  base: "/",
  build: {
    rollupOptions: {
      input: {
        app: resolve(process.cwd(), "index.html"),
        demo: resolve(process.cwd(), "demo.html"),
        verify: resolve(process.cwd(), "verify.html"),
        admin: resolve(process.cwd(), "admin.html"),
        review: resolve(process.cwd(), "review.html"),
        legal: resolve(process.cwd(), "legal.html")
      }
    }
  }
});
