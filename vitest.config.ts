import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // Built copies of the app (Next's standalone output) contain test files too; skip them.
  test: { exclude: [...configDefaults.exclude, "**/.next/**", "**/out/**"] },
});
