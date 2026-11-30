// Render the real voice components with device inset fixtures. Browser previews
// normally report zero insets and cannot catch status-bar overlap on a phone.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..');
let insets;
const flatten = style => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
const host = tag => function Host({ children, style, testID }) {
  return React.createElement(tag, { 'data-testid': testID, 'data-style': JSON.stringify(flatten(style)) }, children);
};
const View = host('div');
const native = {
  View, Text: host('span'), ScrollView: View, KeyboardAvoidingView: View,
  Pressable: View, TextInput: host('textarea'), ActivityIndicator: View,
  Platform: { OS: 'ios', select: options => options.ios ?? options.default }, StyleSheet: { create: value => value },
  useWindowDimensions: () => ({ width: 393, height: 852 }),
};
const cache = new Map();
function loadSource(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const mod = new Module(file, module);
  cache.set(file, mod);
  mod.filename = file;
  mod.paths = module.paths;
  mod.require = id => {
    if (id === 'react-native') return native;
    if (id === 'react-native-safe-area-context') return {
      SafeAreaView: View, useSafeAreaInsets: () => insets,
      SafeAreaProvider: ({ children }) => React.createElement('section', { 'data-safe-provider': true }, children),
    };
    if (id === 'expo-status-bar') return { StatusBar: ({ style }) => React.createElement('meta', { name: 'voice-status-bar', content: style }) };
    // Icons come from a native module; this check only needs their place in the layout.
    if (id === '@/components/ui/app-icon') return { AppIcon: () => null };
    if (id === 'expo-router') return { useLocalSearchParams: () => ({}) };
    if (id === 'react-native-reanimated') return {
      __esModule: true, default: { View }, Easing: { cubic: value => value, out: value => value },
      useReducedMotion: () => true, useSharedValue: value => ({ get: () => value }),
      useAnimatedStyle: callback => callback(),
    };
    if (id.startsWith('@/') || id.startsWith('.')) {
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      for (const suffix of ['.tsx', '.ts']) if (fs.existsSync(target + suffix)) return loadSource(target + suffix);
    }
    return require(id);
  };
  mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, file);
  return mod.exports;
}
const { VoicePlannerView } = loadSource(path.join(root, 'src/components/voice/voice-planner-view.tsx'));
const { CircularVoiceReveal } = loadSource(path.join(root, 'src/components/voice/circular-voice-reveal.tsx'));
for (const fixture of [
  { top: 59, bottom: 34, left: 0, right: 0 },
  { top: 24, bottom: 24, left: 0, right: 0 },
  { top: 0, bottom: 21, left: 44, right: 44 },
  { top: 0, bottom: 0, left: 0, right: 0 },
]) {
  insets = fixture;
  const markup = renderToStaticMarkup(React.createElement(CircularVoiceReveal, null,
    React.createElement(VoicePlannerView, {
      language: 'en-IN', details: {}, question: null, questionField: null,
      transcript: '', ready: true, recordingSeconds: 0,
    })));
  const match = markup.match(/data-testid="voice-safe-area" data-style="([^"]+)"/);
  assert.ok(match, 'The voice screen must apply explicit insets independently of the animated native SafeAreaView.');
  const style = JSON.parse(match[1].replaceAll('&quot;', '"'));
  for (const edge of ['top', 'bottom', 'left', 'right']) {
    assert.equal(style[`padding${edge[0].toUpperCase() + edge.slice(1)}`], fixture[edge], `${edge} inset must be respected`);
  }
  assert.match(markup, /name="voice-status-bar" content="dark"/, 'Light voice screen requires dark system icons.');
  assert.match(markup, /^<meta[^>]+>.*<section data-safe-provider="true">/, 'Inset provider must be outside the animated clip.');
}
console.log('Voice inset fixtures passed: notched iPhone, Android, landscape, and zero-inset web.');
