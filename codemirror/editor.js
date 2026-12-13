import { getStyleTags, tags } from '@lezer/highlight';
import { parser as javascriptParser } from '@lezer/javascript';
import { parser as jsonParser } from '@lezer/json';
import { EditorState, StateEffect, StateField, Transaction } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentMore, indentLess } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { pythonLanguage, globalCompletion, localCompletionSource } from '@codemirror/lang-python';
import {
  autocompletion, closeBrackets, closeBracketsKeymap, ifNotIn,
} from '@codemirror/autocomplete';

const jsParsers = new Map([
  ['js', javascriptParser], ['mjs', javascriptParser], ['cjs', javascriptParser],
  ['jsx', javascriptParser.configure({ dialect: 'jsx' })],
  ['ts', javascriptParser.configure({ dialect: 'ts' })],
  ['tsx', javascriptParser.configure({ dialect: 'ts jsx' })], ['json', jsonParser],
]);
jsParsers.set('mts', jsParsers.get('ts'));
jsParsers.set('cts', jsParsers.get('ts'));

const fileExtension = name => (name || '').split(/[\\/]/).pop().split('.').pop().toLowerCase();
const pythonFile = name => ['py', 'pyw', 'pyi'].includes(fileExtension(name));
function canDetectFromContents(name) {
  const basename = (name || '').split(/[\\/]/).pop();
  return !basename.slice(1).includes('.') || fileExtension(name) === 'txt';
}

function languageOf(name, code = '') {
  const extension = fileExtension(name);
  if (pythonFile(extension) || jsParsers.has(extension)) return extension;

  if (!canDetectFromContents(name)) return '';
  const sample = code.slice(0, 8192);
  if (sample.startsWith('#!')) {
    const shebang = sample.split('\n', 1)[0];
    if (/\bpython(?:\d+(?:\.\d+)?)?(?:\s|$)/i.test(shebang)) return 'py';
    if (/\b(?:node|nodejs)(?:\s|$)/i.test(shebang)) return 'js';
    return '';
  }
  if (/^[ \t]*(?:(?:async[ \t]+)?def[ \t]+[_\p{L}][_\p{L}\p{N}]*\s*\([^)]*\)(?:[ \t]*->[^:\n]+)?[ \t]*:|from[ \t]+[_\p{L}.][_\p{L}\p{N}.]*[ \t]+import[ \t]+|if[ \t]+__name__[ \t]*==)/mu.test(sample)) return 'py';
  if (/^[ \t]*(?:export[ \t]+)?(?:interface[ \t]+[$\w]+[ \t]*[<{]|type[ \t]+[$\w]+[ \t]*=)/m.test(sample)) return 'ts';
  if (/^[ \t]*(?:export[ \t]+)?(?:(?:const|let|var)[ \t]+[$_\p{L}][$_\p{L}\p{N}]*[ \t]*=|(?:async[ \t]+)?function[ \t]+[$_\p{L}][$_\p{L}\p{N}]*\s*\(|import[ \t]+[^\n;]+\bfrom[ \t]+['"])/mu.test(sample)) return 'js';
  if (/^\s*[{[]/.test(sample) && code.length <= 512 * 1024) {
    try { JSON.parse(code); return 'json'; } catch { return ''; }
  }
  return '';
}

const syntaxNodes = new Set([
  'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'delete',
  'default', 'do', 'else', 'export', 'extends', 'finally', 'for', 'from', 'function', 'if',
  'import', 'in', 'instanceof', 'let', 'new', 'of', 'return', 'static', 'super', 'switch',
  'this', 'throw', 'try', 'typeof', 'var', 'void', 'while', 'yield', 'interface', 'type',
  'implements', 'readonly', 'enum', 'declare', 'satisfies', 'keyof', 'infer',
  'String', 'Number', 'BooleanLiteral', 'null', 'true', 'false', 'True', 'False', 'Null',
  'ArithOp', 'CompareOp', 'LogicOp', 'BitOp', 'UpdateOp', 'Equals', 'Arrow',
  '(', ')', '[', ']', '{', '}', ':', ',', '.', ';', 'InterpolationStart', 'InterpolationEnd',
]);
const functionNodes = new Set(['FunctionDeclaration', 'FunctionExpression', 'AmbientFunctionDeclaration']);
const functionValues = new Set(['FunctionExpression', 'ArrowFunction']);

function moduleName(node) {
  if (node.parent?.name === 'ImportDeclaration' || node.parent?.name === 'ImportGroup') {
    return ['String', 'VariableName', 'VariableDefinition'].includes(node.name);
  }
  if (node.name !== 'String') return false;
  return node.parent?.name === 'ExportDeclaration' && node.prevSibling?.name === 'from'
    || node.parent?.name === 'ImportType'
    || node.parent?.name === 'ArgList' && node.parent.parent?.name === 'DynamicImport'
      && node.prevSibling?.name === '(';
}

function identifierColor(node) {
  if (moduleName(node)) return 'цвет-кода-import';
  const parent = node.parent;
  if (!parent) return '';
  if (node.name === 'TypeDefinition') return 'own';
  if (node.name === 'TypeName') return 'py';
  if (node.name === 'VariableDefinition') {
    let assignment = node.nextSibling;
    if (assignment?.name === 'TypeAnnotation') assignment = assignment.nextSibling;
    const initializer = assignment?.name === 'Equals' && assignment.nextSibling;
    if (functionNodes.has(parent.name) || parent.name === 'VariableDeclaration' && functionValues.has(initializer?.name)) {
      return 'цвет-кода-function';
    }
    return 'own';
  }
  if (node.name === 'VariableName') {
    return ['CallExpression', 'TaggedTemplateExpression'].includes(parent.name) && !node.prevSibling
      ? 'цвет-кода-function' : 'own';
  }
  if (node.name === 'PropertyDefinition' || node.name === 'PrivatePropertyDefinition') {
    return parent.name === 'MethodDeclaration' ? 'цвет-кода-function' : 'own';
  }
  if (node.name === 'PropertyName' || node.name === 'PrivatePropertyName') {
    const call = ['CallExpression', 'TaggedTemplateExpression'].includes(parent.parent?.name)
      && !parent.prevSibling;
    return parent.name === 'MemberExpression' && call && !node.nextSibling ? 'цвет-кода-function' : 'own';
  }
  return '';
}

function fileColors(name, code, extension = languageOf(name, code)) {
  const parser = jsParsers.get(extension);
  if (!parser) return [];
  const tokens = [];
  const errors = [];
  parser.parse(code).iterate({ enter(ref) {
    if (ref.type.isError) {
      let { from, to } = ref;
      if (from === to) {
        while (from > 0 && /\s/u.test(code[from - 1])) from--;
        to = from;
        if (from > 0) from--;
        else if (code.length) to++;
      }
      if (from < to) errors.push({ from, to });
      return false;
    }
    const role = extension === 'json'
      ? (ref.name === 'PropertyName' ? 'own' : '')
      : identifierColor(ref.node);
    const style = getStyleTags(ref.node);
    const isSyntax = !ref.node.firstChild && style?.tags.some(tag => tag.set.includes(tags.punctuation)
      || tag.set.includes(tags.operator) || tag.set.includes(tags.keyword)
      || tag.set.includes(tags.literal));
    const isComment = style?.tags.some(tag => tag.set.includes(tags.comment));
    const classes = role || (isComment ? 'python-текст' : syntaxNodes.has(ref.name) || isSyntax ? 'py' : '');
    if (classes) {
      tokens.push({ from: ref.from, to: ref.to, classes });
      return false;
    }
  } });
  // Error marks can overlap colored identifiers and are applied above their color.
  return tokens.concat(errors.map(error => ({ ...error, classes: 'python-ошибка' })));
}

window.ЦветаКода = {
  pythonFile,
  language: languageOf,
  canDetectFromContents,
  supported: (name, code) => Boolean(languageOf(name, code)),
  ranges: fileColors,
  lessonTree(name, code, language = languageOf(name, code)) {
    const parser = pythonFile(language) ? pythonLanguage.parser : jsParsers.get(language);
    return parser?.parse(code);
  },
};

const setColors = StateEffect.define();
const colors = StateField.define({
  create: () => Decoration.none,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setColors)) return Decoration.set(effect.value, true);
    }
    return value.map(transaction.changes);
  },
  provide: field => EditorView.decorations.from(field),
});

function dictionaryCompletion(entries) {
  return context => {
    const word = context.matchBefore(/[\p{ID_Start}_][\p{ID_Continue}]*/u);
    if (!word) return null;
    const prefix = word.text.toLowerCase();
    const options = new Map();
    for (const entry of entries()) {
      for (const label of [entry.ru, entry.en, entry.zh]) {
        if (label === word.text || !/^[\p{ID_Start}_][\p{ID_Continue}]*$/u.test(label)) continue;
        if (!label.toLowerCase().startsWith(prefix)) continue;
        options.set(label, { label, detail: 'Словарь', type: 'text' });
      }
    }
    return options.size ? { from: word.from, options: [...options.values()] } : null;
  };
}

function lineCompletion(context) {
  const { doc } = context.state;
  const line = doc.lineAt(context.pos);
  if (line.to !== context.pos || doc.length > 100000) return null;
  const prefix = line.text.trimStart();
  if (prefix.trimEnd().length < 3 || !/^[\p{ID_Start}_]/u.test(prefix)) return null;
  const options = new Map();
  for (const text of doc.iterLines()) {
    const label = text.trim();
    if (label.length > prefix.length && label.length <= 250 && label.startsWith(prefix)) {
      options.set(label, { label, detail: 'Строка из кода', type: 'text', boost: 5 });
      if (options.size >= 6) break;
    }
  }
  return options.size
    ? { from: line.to - prefix.length, options: [...options.values()], filter: false }
    : null;
}

function mount(field, overlay, entries) {
  const parent = field.parentElement;
  let inspect;
  let lastSelection = '';
  let queued = false;
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: field.value,
      extensions: [
        lineNumbers(),
        pythonLanguage,
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Исходный код', spellcheck: 'false' }),
        colors,
        history(),
        closeBrackets(),
        autocompletion({
          override: [
            ifNotIn(['String', 'FormatString', 'Comment'], dictionaryCompletion(entries)),
            lineCompletion, localCompletionSource, globalCompletion,
          ],
          maxRenderedOptions: 12,
        }),
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          { key: 'Tab', run: editor => editor.state.selection.main.empty ? false : indentMore(editor), shift: indentLess },
          { key: 'Alt-Enter', run: editor => { inspect?.(editor.state.selection.main.head, true); return true; } },
        ]),
        EditorView.domEventHandlers({
          click(event, editor) {
            if (!editor.contentDOM.contains(event.target) || !editor.state.selection.main.empty) return;
            const position = editor.posAtCoords({ x: event.clientX, y: event.clientY });
            if (position === null) return;
            const previous = position > 0 ? editor.coordsForChar(position - 1) : null;
            const insidePrevious = previous && event.clientX >= previous.left && event.clientX < previous.right
              && event.clientY >= previous.top && event.clientY < previous.bottom;
            inspect?.(insidePrevious ? position - 1 : position, false);
          },
        }),
        EditorView.updateListener.of(update => {
          if (!update.docChanged && !update.selectionSet) return;
          const { anchor, head, from, to } = update.state.selection.main;
          const selection = from + ':' + to + ':' + (head < anchor);
          const changed = selection !== lastSelection;
          lastSelection = selection;
          const code = update.docChanged ? update.state.doc.toString() : field.value;
          const input = code !== field.value;
          if (input) field.value = code;
          if (input || changed) field.setSelectionRange(from, to, head < anchor ? 'backward' : 'forward');
          if (!input) return;
          if (queued) return;
          queued = true;
          queueMicrotask(() => {
            queued = false;
            field.dispatchEvent(new Event('input', { bubbles: true }));
          });
        }),
      ],
    }),
  });
  parent.classList.add('редактор-codemirror');
  field.hidden = true;
  overlay.hidden = true;

  return {
    sync(ranges) {
      const effects = setColors.of(ranges.map(({ from, to, classes }) =>
        Decoration.mark({ class: classes }).range(from, to)));
      if (view.state.doc.toString() === field.value) {
        view.dispatch({ effects });
        return;
      }
      const { selectionStart, selectionEnd, selectionDirection } = field;
      const reverse = selectionDirection === 'backward';
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: field.value },
        selection: { anchor: reverse ? selectionEnd : selectionStart, head: reverse ? selectionStart : selectionEnd },
        annotations: Transaction.addToHistory.of(view.hasFocus),
        effects,
      });
    },
    inspect(callback) { inspect = callback; },
    focus(position) {
      if (position !== undefined) {
        view.dispatch({ selection: { anchor: Math.min(position, view.state.doc.length) }, scrollIntoView: true });
      }
      view.focus();
    },
    indent(less) {
      (less ? indentLess : indentMore)(view);
      view.focus();
    },
    replace(from, to, insert, caret = from + insert.length) {
      view.dispatch({ changes: { from, to, insert }, selection: { anchor: caret }, scrollIntoView: true });
      view.focus();
    },
  };
}

window.RaaiPython = { parser: pythonLanguage.parser };
window.РедакторPython = { mount };
