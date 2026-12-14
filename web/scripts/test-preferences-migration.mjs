import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const requireFromWeb = createRequire(path.join(webRoot, "package.json"));
const ts = requireFromWeb("typescript");

function loadTsModule(relPath, mocks = {}) {
  const fullPath = path.join(webRoot, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const customRequire = (specifier) => {
    if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
      return mocks[specifier];
    }
    return requireFromWeb(specifier);
  };
  const wrapped = `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`;
  const compiledFn = vm.runInThisContext(wrapped, { filename: fullPath });
  compiledFn(mod.exports, customRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const prefsMigration = loadTsModule("src/lib/preferencesMigration.ts", {
  "@/lib/i18n": {},
});

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => {
      map.set(key, String(val));
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

test("legacy 'standard' text scale safely migrates to canonical 'normal' without resetting other preferences", () => {
  const storage = createMemoryStorage({
    bashacare_theme: "dark",
    bashacare_lang: "bn",
    bashacare_text_scale: "standard",
    bashacare_easy_mode: "true",
    bashacare_tts_rate: "0.85",
  });

  const resolved = prefsMigration.resolveAndMigratePreferences(storage);
  assert.deepEqual(resolved, {
    theme: "dark",
    lang: "bn",
    scale: "normal",
    easyMode: true,
    migratedLegacyScale: true,
  });
  assert.equal(storage.dump().bashacare_text_scale, "normal");
  assert.equal(storage.dump().bashacare_tts_rate, "0.85");
});

test("existing 'large' and 'xlarge' text scales persist without truncation", () => {
  const largeStorage = createMemoryStorage({
    bashacare_text_scale: "large",
  });
  assert.equal(
    prefsMigration.resolveAndMigratePreferences(largeStorage).scale,
    "large"
  );

  const xlargeStorage = createMemoryStorage({
    bashacare_text_scale: "xlarge",
    bashacare_easy_mode: "false",
  });
  const xlargeResolved =
    prefsMigration.resolveAndMigratePreferences(xlargeStorage);
  assert.equal(xlargeResolved.scale, "xlarge");
  assert.equal(xlargeResolved.migratedLegacyScale, false);
  assert.equal(prefsMigration.toLegacyTextScale("xlarge"), "large");
  assert.equal(prefsMigration.fromLegacyTextScale("standard"), "normal");
});

test("corrupted or empty storage values degrade safely to defaults without throwing", () => {
  const badStorage = {
    getItem: () => {
      throw new Error("QuotaBlocked");
    },
  };
  assert.deepEqual(prefsMigration.resolveAndMigratePreferences(badStorage), {
    theme: "light",
    lang: "en",
    scale: "normal",
    easyMode: false,
    migratedLegacyScale: false,
  });

  const weirdStorage = createMemoryStorage({
    bashacare_theme: "neon",
    bashacare_lang: "fr",
    bashacare_text_scale: "giant",
    bashacare_easy_mode: "1",
  });
  assert.deepEqual(prefsMigration.resolveAndMigratePreferences(weirdStorage), {
    theme: "light",
    lang: "en",
    scale: "normal",
    easyMode: false,
    migratedLegacyScale: false,
  });
});

test("boot script synchronizes dark class, html lang, text scale, and easy mode cleanly", () => {
  const storage = createMemoryStorage({
    bashacare_theme: "dark",
    bashacare_lang: "bn",
    bashacare_text_scale: "standard",
    bashacare_easy_mode: "true",
  });
  const attrs = {};
  const classes = new Set();
  const fakeWindow = { localStorage: storage };
  const fakeDocument = {
    documentElement: {
      lang: "en",
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
      },
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
    },
  };

  vm.runInNewContext(prefsMigration.PREFERENCE_BOOT_SCRIPT, {
    window: fakeWindow,
    document: fakeDocument,
  });

  assert.equal(fakeDocument.documentElement.lang, "bn");
  assert.equal(classes.has("dark"), true);
  assert.equal(classes.has("text-scale-large"), false);
  assert.equal(attrs["data-text-scale"], "normal");
  assert.equal(attrs["data-easy-mode"], "true");
  assert.equal(storage.dump().bashacare_text_scale, "normal");
});
