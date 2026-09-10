// eslint.config.js
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const prettierConfig = require("eslint-config-prettier");
const prettierPlugin = require("eslint-plugin-prettier");

module.exports = defineConfig([
  expoConfig,

  // Prettier amargado no quiere funiconan no perro.
  prettierConfig,

  {
    ignores: [
      ".agents/**",
      "dist/**",
      ".expo/**",
      "node_modules/**",
      "web-build/**",
    ],

    plugins: {
      prettier: prettierPlugin,
    },

    rules: {
      "prettier/prettier": "error",
    },
  },
]);
