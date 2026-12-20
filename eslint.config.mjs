import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const sourceFiles = "**/*.{ts,tsx}";

// Layers ordered from lowest to highest; a layer may only import from layers below it.
const frontendLayers = [
  "utils",
  "models",
  "services",
  "contexts",
  "view-models",
  "components",
  "pages",
];

function frontendLayerRestrictions(
  layer,
  files = [`frontend/src/${layer}/**/${sourceFiles}`],
  extraPatterns = [],
) {
  const index = frontendLayers.indexOf(layer);
  const patterns = frontendLayers.slice(index + 1).map((name) => ({
    group: [`**/${name}`, `**/${name}/**`],
    message: `${layer} must not import from ${name} (dependencies flow ${frontendLayers.join(" <- ")}).`,
  }));
  if (index > frontendLayers.indexOf("services")) {
    patterns.push({
      group: ["**/services/offline", "**/services/offline/**"],
      message: "Call a service instead of importing offline cache internals.",
    });
  }
  return {
    files,
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...patterns, ...extraPatterns] },
      ],
    },
  };
}

// A page imported eagerly by routes.ts would load with the first screen; use lazyPage.
const lazyPageRoutes = frontendLayerRestrictions(
  "pages",
  [`frontend/src/pages/**/routes.ts`],
  [
    {
      regex: "^\\./\\w+Page$",
      allowTypeImports: true,
      message:
        "Load pages with lazyPage(() => import(...)) so they do not block the first render.",
    },
  ],
);

const scopedCalendarCache = frontendLayerRestrictions(
  "services",
  [`frontend/src/services/calendar/${sourceFiles}`],
  [
    {
      group: ["**/offline", "**/offline/**"],
      importNames: ["clearsOfflineCache"],
      message:
        "Use invalidatesOfflineReads for calendar writes to preserve unrelated offline data.",
    },
  ],
);

const noEnums = {
  selector: "TSEnumDeclaration",
  message:
    "Use a const object and a derived type instead of an enum (see conventions).",
};

const noExportAll = {
  selector: "ExportAllDeclaration",
  message:
    "Re-export by name (export { X } from ...) so a barrel lists its API.",
};

const noNodeNamespace = {
  selector: "TSQualifiedName[left.name='NodeJS']",
  message:
    "Browser code must not use NodeJS types; use ReturnType<typeof setTimeout> and similar.",
};

const noResponseLocals = {
  selector: "MemberExpression[property.name='locals']",
  message: "Read request state through RequestContext, not response.locals.",
};

const noProcessEnv = {
  selector: "MemberExpression[object.name='process'][property.name='env']",
  message: "Read the environment through readConfig() in config.ts.",
};

const noTryCatch = {
  selector: "TryStatement[handler]",
  message:
    "Use tryCatch() from utils/tryCatch and branch on the returned error; try/finally is fine.",
};

const noRawRequestInput = {
  selector:
    "MemberExpression[object.name='request'][property.name=/^(params|query|body)$/]",
  message:
    "Validate with validateParams, validateQuery or validateBody and read the result from RequestContext.",
};

const noDirectViteEnv = {
  selector: "MemberExpression[object.type='MetaProperty'][property.name='env']",
  message: "Read the environment through EnvironmentService.",
};

const noInlineResponseParse = {
  selector:
    "CallExpression[callee.name='zodValidate'] > AwaitExpression > CallExpression[callee.property.name='json']",
  message:
    "Read a response body with readJson(response, schema) from utils/validation.",
};

const noTextFallback = {
  selector:
    "JSXAttribute[name.name='fallback'] > Literal, JSXAttribute[name.name='fallback'] > JSXExpressionContainer > :matches(Literal, TemplateLiteral, JSXElement[openingElement.name.name=/^[a-z]/])",
  message:
    "A fallback is the suspended component's Fallback, built from components/loading, not text or a bare element.",
};

const noManualClassNames = {
  selector:
    "JSXAttribute[name.name='className'] > JSXExpressionContainer > :matches(TemplateLiteral, CallExpression[callee.property.name='join'])",
  message: "Combine class names with classes() from utils/styles/classes.",
};

const backendSourceRules = [
  noEnums,
  noExportAll,
  noTryCatch,
  noResponseLocals,
  noProcessEnv,
];

const sharedTypeScriptRules = {
  "@typescript-eslint/naming-convention": [
    "error",
    {
      selector: "interface",
      format: ["PascalCase"],
      custom: { regex: "^I[A-Z]", match: true },
    },
  ],
  "no-restricted-exports": [
    "error",
    { restrictDefaultExports: { direct: true } },
  ],
};

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**"] },

  {
    files: [sourceFiles],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    rules: sharedTypeScriptRules,
  },

  // Frontend
  {
    files: [`frontend/src/${sourceFiles}`],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      "no-restricted-globals": [
        "error",
        ...["confirm", "alert", "prompt"].map((name) => ({
          name,
          message: "Use ConfirmDialog or Modal from components/overlays.",
        })),
      ],
      "no-restricted-properties": [
        "error",
        ...["confirm", "alert", "prompt"].map((property) => ({
          object: "window",
          property,
          message: "Use ConfirmDialog or Modal from components/overlays.",
        })),
      ],
      "no-restricted-syntax": [
        "error",
        noEnums,
        noExportAll,
        noNodeNamespace,
        noDirectViteEnv,
        noInlineResponseParse,
        noTextFallback,
        noManualClassNames,
      ],
      "no-console": "error",
    },
  },
  {
    files: ["frontend/src/**/*.test.ts", "frontend/src/services/logging/**"],
    rules: { "no-console": "off" },
  },
  {
    files: ["frontend/src/services/environment/EnvironmentService.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        noEnums,
        noExportAll,
        noNodeNamespace,
        noInlineResponseParse,
      ],
    },
  },
  ...frontendLayers.map((layer) => frontendLayerRestrictions(layer)),
  lazyPageRoutes,
  scopedCalendarCache,

  // Backend
  {
    files: [`backend/**/${sourceFiles}`],
    languageOptions: { globals: globals.node },
    rules: {
      "no-restricted-syntax": ["error", noEnums, noExportAll, noTryCatch],
    },
  },
  {
    files: [`backend/src/**/${sourceFiles}`],
    rules: {
      "no-restricted-syntax": ["error", ...backendSourceRules],
      // Write structured events through the injected ILogger (see logging instructions).
      "no-console": "error",
    },
  },
  {
    // Interactive operator commands print for a person; their audit events still go through the logger.
    files: ["backend/src/seed/seedCli.ts", "backend/src/userCli.ts"],
    rules: { "no-console": "off" },
  },
  ...[
    ["backend/src/http/RequestContext.ts", noResponseLocals],
    ["backend/src/config.ts", noProcessEnv],
    ["backend/src/utils/tryCatch.ts", noTryCatch],
  ].map(([file, exempt]) => ({
    files: [file],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...backendSourceRules.filter((rule) => rule !== exempt),
      ],
    },
  })),
  {
    files: [`backend/src/controllers/**/${sourceFiles}`],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...backendSourceRules,
        noRawRequestInput,
      ],
    },
  },
  {
    files: [`backend/src/models/**/${sourceFiles}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/repositories/**",
                "**/services/**",
                "**/db/**",
                "**/app",
                "**/server",
              ],
              message: "Models are plain data and must not import behaviour.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [`backend/src/repositories/**/${sourceFiles}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/services/**",
                "**/app",
                "**/server",
                "**/http",
                "**/http/**",
                "**/middleware",
                "**/middleware/**",
                "**/controllers",
                "**/controllers/**",
                "**/container",
                "**/container/**",
              ],
              message:
                "Repositories must not depend on services or the HTTP layer.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [`backend/src/services/**/${sourceFiles}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "pg",
              message: "Services depend on repository interfaces, not on pg.",
            },
          ],
          patterns: [
            {
              group: [
                "**/db/**",
                "**/app",
                "**/server",
                "**/http",
                "**/http/**",
                "**/middleware",
                "**/middleware/**",
                "**/controllers",
                "**/controllers/**",
                "**/container",
                "**/container/**",
              ],
              message:
                "Services depend on repository interfaces, not on db or the HTTP layer.",
            },
          ],
        },
      ],
    },
  },
);
