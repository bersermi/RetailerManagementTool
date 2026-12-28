import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// ============================================================================
// EVERY HOOK, EVERY TIME, IN THE SAME ORDER.
//
// ⚠️ NOTHING ELSE LOOKS: this repository has no ESLint, so React's own rule for
// hooks never ran, and neither the types nor a screen opened once can see it.
// `comandas && sePuede(usePoderes(…), …)` in an order's next step passed every check
// (2026-12-28). The same file as `app/test/ganchos.test.ts` and Itacate's.
// ============================================================================

/** The hook calls in `code` that some render could skip, as `line: name`. */
function saltables(code: string, name = 'x.tsx'): string[] {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const says = (call: ts.CallExpression) =>
    found.push(`${file.getLineAndCharacterOfPosition(call.getStart()).line + 1}: ${call.expression.getText()}`);

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && esGancho(node.expression) && seSalta(node)) says(node);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

function esGancho(called: ts.Expression): boolean {
  const name = ts.isPropertyAccessExpression(called) ? called.name : called;
  return ts.isIdentifier(name) && /^use[A-Z]/.test(name.text);
}

/** Up from the call to its own function: does anything on the way decide whether it runs? */
function seSalta(call: ts.Node): boolean {
  for (let node = call; node.parent !== undefined; node = node.parent) {
    const up = node.parent;
    if (ts.isFunctionLike(up)) return false;
    if (ts.isConditionalExpression(up) && node !== up.condition) return true;
    if (ts.isIfStatement(up) && node !== up.expression) return true;
    if (ts.isIterationStatement(up, false) || ts.isCaseClause(up) || ts.isCatchClause(up)) return true;
    if (
      ts.isBinaryExpression(up) &&
      node === up.right &&
      [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        up.operatorToken.kind,
      )
    ) {
      return true;
    }
    if (ts.isBlock(up) && up.statements.slice(0, up.statements.indexOf(node as ts.Statement)).some(sale)) return true;
  }
  return false;
}

/** A statement that may leave the function, so what follows it may not run. */
function sale(node: ts.Node): boolean {
  if (ts.isFunctionLike(node)) return false;
  return ts.isReturnStatement(node) || ts.forEachChild(node, (child) => sale(child) || undefined) === true;
}

describe('the hooks of the app', () => {
  it('sees each way of skipping one, and lets the rest be', () => {
    const inside = (body: string) => saltables(`function A() {\n${body}\n}`);
    expect(inside('const a = n > 6 && useB();')).toEqual(['2: useB']);
    expect(inside('const a = n ?? React.useB();')).toEqual(['2: React.useB']);
    expect(inside('const a = n ? useB() : 1;')).toEqual(['2: useB']);
    expect(inside('if (n) { useB(); }')).toEqual(['2: useB']);
    expect(inside('for (const x of n) useB(x);')).toEqual(['2: useB']);
    expect(inside('if (n) return null;\nuseB();')).toEqual(['3: useB']);
    expect(inside('const a = useB() && n;\nconst c = useB() ? 1 : 2;\nuseC(() => { if (n) return; });\nuseB();\nif (n) return null;')).toEqual([]);
  });

  it('are never skipped by a render', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((one) => /\.tsx?$/.test(one));
    expect(files.length).toBeGreaterThan(100);
    const bad = files.flatMap((one) => saltables(readFileSync(join('src', one), 'utf8'), one).map((hook) => `${one}:${hook}`));
    expect(bad).toEqual([]);
  });
});
