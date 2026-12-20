import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["vendor/**", "dist/**", "node_modules/**", "graphify-out/**", ".bla-hardened/**"],
  },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      eqeqeq: "error",
      "prefer-const": "error",
    },
  },
  {
    files: ["proxy/src/**/*.js"],
    languageOptions: {
      globals: { ...globals.serviceworker },
    },
  },
];
