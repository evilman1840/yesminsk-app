// Run before React compiles JSX. Translate display copy only, never values, IDs,
// form data, callback arguments or comparison operands.
export default function localizeJsx({ types: t }) {
  const visible = new Set(['aria-label', 'alt', 'placeholder', 'title', 'subtitle', 'label', 'description',
    'summary', 'hint', 'emptyText', 'buttonText', 'confirmText', 'cancelText']);
  const russian = /[а-яё]/i;
  const field = /^(label|subtitle|hint|placeholder|buttonText|actionLabel|emptyText|errorMessage|tooltip|ariaLabel)$/;
  function translatable(n, file) {
    if (t.isStringLiteral(n)) return russian.test(n.value);
    if (t.isTemplateLiteral(n)) return n.quasis.some(q => russian.test(q.value.raw));
    if (t.isIdentifier(n)) return field.test(n.name) ||
      (/OnboardingScreen|\/Legal\.tsx/.test(file) && ['t', 'title', 'text'].includes(n.name));
    if (t.isCallExpression(n)) return translatable(n.callee, file) ||
      (t.isIdentifier(n.callee) && /^(priceLabel|priceShort|audienceLabel|attendedLabel|formatWhenButtonLabel|formatWhen|dayLabel|relativeDay|formatDistance|formatAge|formatTimeAgo)$/.test(n.callee.name));
    if (!t.isMemberExpression(n)) return false;
    let root = n;
    while (t.isMemberExpression(root)) root = root.object;
    return (/\/ContactSheet\.tsx$/.test(file) && t.isIdentifier(root, {name:'labels'})) ||
      (t.isIdentifier(root) && ['step','preset','tab','option','filter','category'].includes(root.name) &&
      t.isIdentifier(n.property) && ['label','title','text','description','hint'].includes(n.property.name)) ||
      (t.isIdentifier(root) && /^(?:[A-Z_]+_TEXTS|[A-Z]{1,4}|TEXTS|LEGAL_UI|actionLabels)$/.test(root.name)) ||
      (t.isIdentifier(n.property) && field.test(n.property.name)) ||
      (/\/Legal\.tsx/.test(file) && ['doc','s'].includes(root.name));
  }
  return {
    name: 'gulyai-ui-copy',
    visitor: {
      Program(path, state) {
        const file = state.filename || '';
        if (!/\.tsx?$/.test(file) || file.includes('/i18n/') || file.endsWith('/LanguageSwitch.tsx')) return;
        const id = path.scope.generateUidIdentifier('ui');
        const locale = path.scope.generateUidIdentifier('dateLocale');
        let usesLocale = false;
        let used = false;
        function wrap(n) {
          used = true;
          return t.callExpression(t.cloneNode(id), [n]);
        }
        function display(n) {
          if (t.isConditionalExpression(n)) {
            n.consequent = display(n.consequent);
            n.alternate = display(n.alternate);
          } else if (t.isLogicalExpression(n)) {
            n.right = display(n.right);
            if (n.operator !== '&&') n.left = display(n.left);
          } else if (translatable(n, file)) return wrap(n);
          return n;
        }
        path.traverse({
          JSXText(p) {
            if (!russian.test(p.node.value)) return;
            const children = t.react.buildChildren(t.jsxFragment(t.jsxOpeningFragment(), t.jsxClosingFragment(), [p.node]));
            if (children.length === 1) p.replaceWith(t.jsxExpressionContainer(wrap(children[0])));
          },
          JSXAttribute(p) {
            if (!visible.has(p.node.name.name) && !(p.node.name.name === 'text' && p.parent.name.name === 'Label')) return;
            const v = p.node.value;
            if (t.isStringLiteral(v) && russian.test(v.value)) p.node.value = t.jsxExpressionContainer(wrap(v));
          },
          JSXExpressionContainer(p) {
            if (p.parentPath.isJSXAttribute() && !visible.has(p.parent.name.name)) return;
            p.node.expression = display(p.node.expression);
          },
          CallExpression(p) {
            const { callee, arguments: args } = p.node;
            if (t.isMemberExpression(callee) && /^toLocale(Date|Time)?String$/.test(callee.property.name) &&
              t.isStringLiteral(args[0], {value:'ru-RU'})) {
              usesLocale = true;
              p.replaceWith(t.callExpression(t.cloneNode(locale), [callee.object, t.stringLiteral(callee.property.name), ...args.slice(1)]));
            }
            if (t.isIdentifier(p.node.callee, {name:'toast'}) || t.isMemberExpression(p.node.callee) &&
                t.isIdentifier(p.node.callee.object, {name:'toast'})) {
              if (p.node.arguments.length) p.node.arguments[0] = display(p.node.arguments[0]);
            }
          }
        });
        if (usesLocale) path.unshiftContainer('body', t.importDeclaration(
          [t.importSpecifier(locale, t.identifier('displayDate'))], t.stringLiteral('/src/i18n/translate.ts')));
        if (used) path.unshiftContainer('body', t.importDeclaration(
          [t.importSpecifier(id, t.identifier('ui'))], t.stringLiteral('/src/i18n/translate.ts')));
      }
    }
  };
}
