import ts from "typescript-eslint";
export default [...ts.configs.recommended, {ignores:["src/geometry.js","src/schema.d.ts"]}];
