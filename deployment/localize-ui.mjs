import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';
const traverse = traverseModule.default ?? traverseModule;
const generate = generateModule.default ?? generateModule;
// Presentation-only transformation: never change data, handlers, validation or form values.
export function localizeUi() {
  return {
    name: 'bitkern-localized-text', enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/(routes|components)\/.*\.tsx(?:\?|$)/.test(id) || /\/(ui|LanguageProvider|LanguageSelector)\//.test(id) || /Language(Provider|Selector)\.tsx/.test(id)) return;
      const ast = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
      let changed = false;
      let attributesChanged = false;
      const hooked = new Set();
      const wrap = (expression) => t.jsxElement(t.jsxOpeningElement(t.jsxIdentifier('BitkernLocalizedText'), [], false), t.jsxClosingElement(t.jsxIdentifier('BitkernLocalizedText')), [t.jsxExpressionContainer(expression)], false);
      traverse(ast, {
        JSXAttribute(path) {
          if (!t.isJSXIdentifier(path.node.name) || !['placeholder', 'aria-label', 'title', 'alt'].includes(path.node.name.name) || !t.isStringLiteral(path.node.value) || !/[a-zA-Z]{2}/.test(path.node.value.value)) return;
          const fn = path.findParent(p => p.isFunction() && (p.node.id?.name?.match(/^[A-Z]/) || (p.parentPath.isVariableDeclarator() && p.parentPath.node.id.name?.match(/^[A-Z]/))));
          if (!fn || !t.isBlockStatement(fn.node.body)) return;
          if (!hooked.has(fn.node)) {
            fn.node.body.body.unshift(t.variableDeclaration('const', [t.variableDeclarator(t.identifier('bitkernTranslateAttribute'), t.memberExpression(t.callExpression(t.identifier('BitkernUseLanguage'), []), t.identifier('translate')))]));
            hooked.add(fn.node);
          }
          path.node.value = t.jsxExpressionContainer(t.callExpression(t.identifier('bitkernTranslateAttribute'), [path.node.value]));
          changed = true; attributesChanged = true;
        },
        JSXText(path) {
          if (!/[a-zA-Z]/.test(path.node.value)) return;
          // Preserve React JSX whitespace semantics.
          const lines = path.node.value.split(/\r\n|\n|\r/);
          let text = '';
          lines.forEach((line, i) => { let s = line.replace(/\t/g, ' '); if(i) s=s.replace(/^ +/,''); if(i<lines.length-1)s=s.replace(/ +$/,''); if(s){text+=s;if(i<lines.length-1)text+=' ';} });
          if (!text.trim()) return;
          path.replaceWith(wrap(t.stringLiteral(text))); path.skip(); changed = true;
        },
        JSXExpressionContainer(path) {
          if (!path.parentPath.isJSXElement() && !path.parentPath.isJSXFragment()) return;
          const expr = path.node.expression;
          if (t.isJSXEmptyExpression(expr) || t.isArrowFunctionExpression(expr) || t.isFunctionExpression(expr) || t.isJSXElement(expr) || t.isJSXFragment(expr)) return;
          if (t.isTemplateLiteral(expr)) {
            const template = expr.quasis.map((q, i) => q.value.cooked + (i < expr.expressions.length ? `__VAR_${i}__` : '')).join('');
            if (!/[a-zA-Z]{2}/.test(template.replace(/__VAR_\d+__/g, ''))) return;
            const element = t.jsxElement(t.jsxOpeningElement(t.jsxIdentifier('BitkernLocalizedText'), [
              t.jsxAttribute(t.jsxIdentifier('template'), t.stringLiteral(template)),
              t.jsxAttribute(t.jsxIdentifier('values'), t.jsxExpressionContainer(t.arrayExpression(expr.expressions))),
            ], true), null, [], true);
            path.replaceWith(t.jsxExpressionContainer(element)); path.skip(); changed = true; return;
          }
          // Collections and nested JSX contain their own translated text.
          if (t.isArrayExpression(expr)) return;
          const raw = code.slice(expr.start ?? 0, expr.end ?? 0);
          const semanticLabel = /\b(label|title|intro|eyebrow|children|message|tier|hint|status|mode|description|text|note|empty|role)\b|\.(label|short|description|title|message|status|mode)\b/.test(raw);
          const staticListLabel = t.isIdentifier(expr) && (() => {
            const binding = path.scope.getBinding(expr.name);
            if (!binding || binding.kind !== 'param') return false;
            const callback = binding.path.findParent(p => p.isArrowFunctionExpression());
            const call = callback?.parentPath;
            if (!call?.isCallExpression() || !t.isMemberExpression(call.node.callee) || call.node.callee.property.name !== 'map') return false;
            let source = call.node.callee.object;
            if (t.isIdentifier(source)) {
              const sourceBinding = call.scope.getBinding(source.name);
              source = sourceBinding?.path.isVariableDeclarator() ? sourceBinding.path.node.init : null;
            }
            return t.isArrayExpression(source) && source.elements.every(el => t.isStringLiteral(el) || (t.isArrayExpression(el) && el.elements.every(part => t.isStringLiteral(part))));
          })();
          if (!/["'`]/.test(raw) && !semanticLabel && !staticListLabel) return;
          if (raw.includes('<')) return;
          path.replaceWith(t.jsxExpressionContainer(wrap(expr))); path.skip(); changed = true;
        },
      });
      if (!changed) return;
      ast.program.body.unshift(t.importDeclaration([t.importSpecifier(t.identifier('BitkernLocalizedText'), t.identifier('LocalizedText')), ...(attributesChanged ? [t.importSpecifier(t.identifier('BitkernUseLanguage'), t.identifier('useLanguage'))] : [])], t.stringLiteral('@/components/LanguageProvider')));
      return { code: generate(ast, { retainLines: true }, code).code, map: null };
    },
  };
}
