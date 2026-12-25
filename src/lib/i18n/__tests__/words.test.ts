import { expect, it } from '@jest/globals';
import ts from 'typescript';

// Node built-ins (the app's types don't include Node's).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readdirSync, readFileSync, statSync } = require('fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { join } = require('path');

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f: string) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !dir.endsWith('__tests__') ? [p] : [];
  });

// Props that end up on screen, or are read out by VoiceOver.
const SHOWN = /^(accessibilityLabel|accessibilityHint|placeholder|title|subtitle|label|body|message|detail|backLabel)$/;
// The app's name stays as it is in every language.
const words = (s: string) => /[A-Za-z]{2,}/.test(s.replace(/\bDo It\b/g, ''));

/** Words written straight into a file: on the page, in a shown prop, or in a message at the bottom of the screen. */
function untranslated(path: string) {
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const report = (n: ts.Node) => found.push(`${path.split('/src/')[1]}:${file.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${n.getText().replace(/\s+/g, ' ').slice(0, 60)}`);
  // Any text inside `n` that isn't handed to a function (t() above all), an index or a comparison.
  const check = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n)) return void (words(n.text) && report(n));
    if (ts.isTemplateExpression(n)) {
      if (words(n.head.text) || n.templateSpans.some((s) => words(s.literal.text))) return void report(n);
      return n.templateSpans.forEach((s) => check(s.expression));
    }
    if (ts.isConditionalExpression(n)) return void [n.whenTrue, n.whenFalse].forEach(check);
    if (ts.isBinaryExpression(n) && /^(\+|\|\||&&|\?\?)$/.test(n.operatorToken.getText())) return void [n.left, n.right].forEach(check);
    if (ts.isParenthesizedExpression(n) || ts.isJsxExpression(n)) return void (n.expression && check(n.expression));
  };
  const visit = (n: ts.Node) => {
    if (ts.isJsxText(n) && words(n.text)) report(n);
    else if (ts.isJsxExpression(n) && !ts.isJsxAttribute(n.parent)) check(n);
    else if (ts.isJsxAttribute(n) && SHOWN.test(n.name.getText()) && n.initializer) check(n.initializer);
    else if (ts.isCallExpression(n) && n.expression.getText() === 'showToast' && n.arguments[0]) check(n.arguments[0]);
    ts.forEachChild(n, visit);
  };
  visit(file);
  return found;
}

// t() is the only way a text gets translated: one written straight into a page stays English in every language.
it('puts every word on screen through t()', () => {
  expect(files(join(process.cwd(), 'src')).flatMap(untranslated)).toEqual([]);
});
