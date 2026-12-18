'use client';

import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import {
  Bold, Code, CodeSquare, Heading2, Heading3, Italic, Link2, List, ListChecks, ListOrdered,
  Minus, Quote, Strikethrough, Underline, X,
} from 'lucide-react';
import { Toggle } from '@/components/ui/toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** The description and comments are Markdown in their text columns (16 Dec
 *  2026): what Copy as Markdown, search and old plain-text rows already speak.
 *  Tiptap edits it as rich text, the way Plane (built on Tiptap) and Jira do:
 *  `## `, `- `, `1. `, `[] `, `> `, ``` and **bold** turn into blocks as you
 *  type, ⌘B/I/U and ⌘K work, and the toolbar holds the rest.
 *  Raw HTML in the Markdown stays text, and Link refuses javascript: hrefs.
 *  ponytail: no images, mentions, tables or slash menu; each is an extension. */
const extensions = (placeholder?: string, editable = true) => [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: {
      openOnClick: !editable,
      autolink: true,
      defaultProtocol: 'https',
      HTMLAttributes: { target: '_blank', rel: 'noreferrer nofollow' },
    },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Markdown,
  ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
];

export function useRichEditor({
  markdown,
  placeholder,
  label,
  onModEnter,
}: {
  markdown: string;
  placeholder?: string;
  label: string;
  /** ⌘↵ / Ctrl↵, e.g. send a comment. */
  onModEnter?: () => void;
}) {
  // A ref: the editor is built once, and its key handler must see the latest callback.
  const enter = useRef(onModEnter);
  useEffect(() => { enter.current = onModEnter; }, [onModEnter]);
  return useEditor({
    extensions: extensions(placeholder),
    content: markdown,
    contentType: 'markdown',
    // Next renders on the server first; the editor exists only in the browser.
    immediatelyRender: false,
    editorProps: {
      attributes: { 'aria-label': label, 'aria-multiline': 'true', role: 'textbox', class: 'rich outline-none' },
      handleKeyDown: (_view, e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && enter.current) {
          enter.current();
          return true;
        }
        return false;
      },
    },
  });
}

/** Markdown out, '' for an empty document. */
export const markdownOf = (editor: Editor) => (editor.isEmpty ? '' : editor.getMarkdown().trim());

/** Read-only: the share page's description and every comment body. */
export function RichText({ markdown, className }: { markdown: string; className?: string }) {
  const editor = useEditor(
    {
      extensions: extensions(undefined, false),
      content: markdown,
      contentType: 'markdown',
      editable: false,
      immediatelyRender: false,
      editorProps: { attributes: { class: 'rich' } },
    },
    [markdown],
  );
  // ponytail: client-rendered, so the text arrives a beat after the page;
  // @tiptap/static-renderer on the server if that flash ever matters.
  return editor ? <EditorContent editor={editor} className={className} /> : <div className={cn('rich', className)} />;
}

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

/** http(s) and mailto only; a bare "example.com" gets https://. */
function normaliseUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  const u = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  try {
    const { protocol } = new URL(u);
    return protocol === 'http:' || protocol === 'https:' || protocol === 'mailto:' ? u : null;
  } catch {
    return null;
  }
}

export function RichToolbar({ editor, className }: { editor: Editor; className?: string }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      link: e.isActive('link'),
      href: (e.getAttributes('link').href as string | undefined) ?? '',
    }),
  });
  const [linking, setLinking] = useState(false);
  const [linkErr, setLinkErr] = useState(false);

  // ⌘K opens the link field, as in Jira, Plane and Linear.
  useEffect(() => {
    const dom = editor.view.dom;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setLinking(true);
      }
    };
    dom.addEventListener('keydown', onKey);
    return () => dom.removeEventListener('keydown', onKey);
  }, [editor]);

  const c = () => editor.chain().focus();

  function applyLink(raw: string) {
    if (!raw.trim()) {
      c().extendMarkRange('link').unsetLink().run();
      setLinking(false);
      return;
    }
    const href = normaliseUrl(raw);
    if (!href) {
      setLinkErr(true);
      return;
    }
    // No selection and not inside a link: the URL becomes its own text.
    if (editor.state.selection.empty && !editor.isActive('link')) {
      c().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      c().extendMarkRange('link').setLink({ href }).run();
    }
    setLinking(false);
  }

  if (linking) {
    return (
      <form
        className={cn('flex items-center gap-2', className)}
        onSubmit={(e) => {
          e.preventDefault();
          applyLink(new FormData(e.currentTarget).get('url') as string);
        }}
      >
        <Input
          name="url"
          autoFocus
          defaultValue={s?.href}
          placeholder="Paste a link, Enter to apply"
          aria-label="Link address"
          aria-invalid={linkErr || undefined}
          onChange={() => setLinkErr(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setLinking(false);
              editor.commands.focus();
            }
          }}
          className="h-8 flex-1"
        />
        <Button type="submit" size="sm" variant="outline">Apply</Button>
        {s?.link ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => applyLink('')}>Remove</Button>
        ) : null}
        <Button type="button" size="icon-sm" variant="ghost" aria-label="Cancel" onClick={() => { setLinking(false); editor.commands.focus(); }}>
          <X />
        </Button>
        {linkErr ? <span role="alert" className="text-xs text-error">http(s) or mailto only</span> : null}
      </form>
    );
  }

  const groups: { label: string; icon: React.ReactNode; on?: boolean; key?: string; run: () => void }[][] = [
    [
      { label: 'Heading', key: '⌥2', icon: <Heading2 />, on: s?.h2, run: () => c().toggleHeading({ level: 2 }).run() },
      { label: 'Subheading', key: '⌥3', icon: <Heading3 />, on: s?.h3, run: () => c().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: 'Bold', key: 'B', icon: <Bold />, on: s?.bold, run: () => c().toggleBold().run() },
      { label: 'Italic', key: 'I', icon: <Italic />, on: s?.italic, run: () => c().toggleItalic().run() },
      { label: 'Underline', key: 'U', icon: <Underline />, on: s?.underline, run: () => c().toggleUnderline().run() },
      { label: 'Strikethrough', key: '⇧S', icon: <Strikethrough />, on: s?.strike, run: () => c().toggleStrike().run() },
      { label: 'Inline code', key: 'E', icon: <Code />, on: s?.code, run: () => c().toggleCode().run() },
      { label: 'Link', key: 'K', icon: <Link2 />, on: s?.link, run: () => setLinking(true) },
    ],
    [
      { label: 'Bulleted list', key: '⇧8', icon: <List />, on: s?.bullet, run: () => c().toggleBulletList().run() },
      { label: 'Numbered list', key: '⇧7', icon: <ListOrdered />, on: s?.ordered, run: () => c().toggleOrderedList().run() },
      { label: 'Checklist', key: '⇧9', icon: <ListChecks />, on: s?.task, run: () => c().toggleTaskList().run() },
    ],
    [
      { label: 'Quote', key: '⇧B', icon: <Quote />, on: s?.quote, run: () => c().toggleBlockquote().run() },
      { label: 'Code block', key: '⌥C', icon: <CodeSquare />, on: s?.codeBlock, run: () => c().toggleCodeBlock().run() },
      { label: 'Divider', icon: <Minus />, run: () => c().setHorizontalRule().run() },
    ],
  ];

  return (
    <div role="toolbar" aria-label="Formatting" className={cn('flex flex-wrap items-center gap-0.5', className)}>
      {groups.map((g, i) => (
        <div key={i} className="flex items-center gap-0.5 border-line not-first:ml-1 not-first:border-l not-first:pl-1.5">
          {g.map((b) => {
            const tip = b.key ? `${b.label} (${MOD}${b.key})` : b.label;
            return (
              <Toggle
                key={b.label}
                size="sm"
                pressed={!!b.on}
                onPressedChange={() => b.run()}
                // Keep the editor's selection: a click must not move focus first.
                onMouseDown={(e) => e.preventDefault()}
                aria-label={tip}
                title={tip}
                className="rounded-none px-1.5 text-muted-foreground hover:bg-cell hover:text-ink aria-pressed:bg-cell aria-pressed:text-ink"
              >
                {b.icon}
              </Toggle>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function RichContent({ editor, className }: { editor: Editor | null; className?: string }) {
  return <EditorContent editor={editor} className={className} />;
}
