import { EditorState, StateEffect, StateField, Transaction } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentMore, indentLess } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { pythonLanguage, globalCompletion, localCompletionSource } from '@codemirror/lang-python';
import {
  autocompletion, closeBrackets, closeBracketsKeymap, ifNotIn,
} from '@codemirror/autocomplete';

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
            if (position !== null) inspect?.(position, false);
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
    sync() {
      if (view.state.doc.toString() === field.value) return;
      const { selectionStart, selectionEnd, selectionDirection } = field;
      const reverse = selectionDirection === 'backward';
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: field.value },
        selection: { anchor: reverse ? selectionEnd : selectionStart, head: reverse ? selectionStart : selectionEnd },
        annotations: Transaction.addToHistory.of(view.hasFocus),
      });
    },
    colors(ranges) {
      view.dispatch({ effects: setColors.of(ranges.map(({ from, to, classes }) =>
        Decoration.mark({ class: classes }).range(from, to))) });
    },
    inspect(callback) { inspect = callback; },
    focus(position) {
      if (position !== undefined) {
        view.dispatch({ selection: { anchor: Math.min(position, view.state.doc.length) }, scrollIntoView: true });
      }
      view.focus();
    },
    replace(from, to, insert) {
      view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, scrollIntoView: true });
      view.focus();
    },
  };
}

window.RaaiPython = { parser: pythonLanguage.parser };
window.РедакторPython = { mount };
