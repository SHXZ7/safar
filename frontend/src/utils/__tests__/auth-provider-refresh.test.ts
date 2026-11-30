import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const React = require('react');
const { renderToString } = require('react-dom/server');
const providerFile = fileURLToPath(new URL('../../context/auth-context.tsx', import.meta.url));

function refreshedProviderModules() {
  const sharedModules = new Map<string, { exports: Record<string, any> }>();
  function evaluate(file: string, cache = true): Record<string, any> {
    if (cache && sharedModules.has(file)) return sharedModules.get(file)!.exports;
    const module = { exports: {} as Record<string, any> };
    if (cache) sharedModules.set(file, module);
    const javascript = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const load = (id: string) => {
      if (id === '../services/api-client') return { createDefaultUserProfile: (userId: string) => ({ userId }), authSession: {} };
      if (id === '../utils/profile-settings') return { removeSavedTrip: () => [] };
      if (id === '../utils/demo-auth') return {};
      if (id === '../utils/profile-setup') return evaluate(resolve(dirname(file), id + '.ts'));
      if (id.startsWith('./')) return evaluate(resolve(dirname(file), id + '.ts'));
      return require(id);
    };
    new Function('require', 'module', 'exports', javascript)(load, module, module.exports);
    return module.exports;
  }
  const original = evaluate(providerFile, false);
  const refreshed = evaluate(providerFile, false);
  const useAuth = refreshed.useAuth || evaluate(resolve(dirname(providerFile), 'auth-state.ts')).useAuth;
  return { original, useAuth };
}

test('provider refresh keeps the context identity used by existing consumers', () => {
  const { original, useAuth } = refreshedProviderModules();
  function Consumer() { return React.createElement('span', null, useAuth().profile.userId); }
  assert.equal(renderToString(React.createElement(original.AuthProvider, null, React.createElement(Consumer))), '<span>guest_user</span>');
});

test('an auth consumer outside the provider still reports the real wiring error', () => {
  const { useAuth } = refreshedProviderModules();
  function Consumer() { useAuth(); return null; }
  assert.throws(() => renderToString(React.createElement(Consumer)), /useAuth must be used within an AuthProvider/);
});
