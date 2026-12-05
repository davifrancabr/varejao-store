import globals from "globals";
import { config as baseConfig } from "./base";

/**
 * ESLint configuration for Node.js packages and applications.
 *
 * @type {import("eslint").Linter.Config[]}
 */
export const config = [
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
];
