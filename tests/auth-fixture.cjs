const { readFileSync } = require("node:fs");
const ts = require("typescript");

function load(file, dependencies, fetch) {
  const source = ts.transpileModule(readFileSync(require.resolve(file), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const api = {};
  new Function("exports", "require", "fetch", source)(
    api, (key) => Object.hasOwn(dependencies, key) ? dependencies[key] : require(key), fetch,
  );
  return api;
}

function authFixture(fetch, session = null, overrides = {}) {
  const auth = {
    getSession: async () => ({ data: { session }, error: null }),
    ...overrides,
  };
  const deps = {
    "@/lib/supabase": { supabase: { auth } },
    "@/lib/email-verification": {
      confirmedSession: (value) => value?.user.email_confirmed_at ? value : null,
    },
  };
  const store = load("../src/lib/session.ts", deps);
  const api = load("../src/lib/auth-fetch.ts", { ...deps, "@/lib/session": store }, fetch);
  return { store, api, auth };
}

module.exports = { load, authFixture };
