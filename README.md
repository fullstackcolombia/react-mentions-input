# react-mentions-input 💬

**Mentions for React text boxes.** `@people`, `#tags` or any trigger you choose, inside a real
`<textarea>` or `<input>`, saved as one plain string.

[![npm version](https://img.shields.io/npm/v/@fullstackcolombia/react-mentions-input)](https://www.npmjs.com/package/@fullstackcolombia/react-mentions-input)
[![license](https://img.shields.io/npm/l/@fullstackcolombia/react-mentions-input)](https://www.npmjs.com/package/@fullstackcolombia/react-mentions-input)
![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)
![React](https://img.shields.io/badge/React-18%20%7C%2019-61dafb)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

![Text box with two highlighted mentions and the suggestion list, light theme](https://unpkg.com/@fullstackcolombia/react-mentions-input@0.1.1/docs/light.png)

![The same text box in the dark theme](https://unpkg.com/@fullstackcolombia/react-mentions-input@0.1.1/docs/dark.png)

MIT licensed. No runtime dependencies, ready-made styles, no CSS framework needed.
Documentación en español: [README.es.md](https://github.com/fullstackcolombia/react-mentions-input/blob/main/README.es.md)

## 🎮 DEMO

Try it in your browser: **[probar-plugins.vercel.app/react-mentions-input](https://probar-plugins.vercel.app/react-mentions-input)**

## 📚 Contents

- [DEMO](#-demo)
- [Features](#-features)
- [Installation](#-installation)
- [Quick start](#-quick-start)
- [Usage examples](#-usage-examples)
- [Next.js](#-nextjs-app-router)
- [How values are stored](#-how-values-are-stored)
- [API reference](#-api-reference)
- [Theming](#-theming)
- [Languages](#-languages)
- [Keyboard and accessibility](#-keyboard-and-accessibility)
- [Troubleshooting](#-troubleshooting)
- [Migrating from react-mentions](#-migrating-from-react-mentions)
- [Limitations](#-limitations)

## ✨ Features

- **A real text box.** `<textarea>` or `<input>`, so the mobile keyboard, spell checker and forms keep working.
- **Several triggers** in one box, each with its own list and highlight color.
- **Lists from memory or from your server**, with debounce, `AbortSignal`, loading, empty, error and retry.
- **Create on the fly**: offer `Create "x"` when nothing matches.
- **Atomic mentions**: editing inside one removes it whole, so an id never keeps half a name.
- **Undo and redo** that restore text, mentions and caret.
- **Copy and paste** between boxes keeps the mentions; elsewhere you get plain text.
- **Forms**: `name`, `required` and reset. **Chat**: `onSubmit` sends with Enter.
- **Read on the server** with the `/server` entry, and show stored text with `<MentionsText>`.
- **Light, dark and auto themes**, English and Spanish, ARIA listbox with live announcements.

Common uses: comments, internal chat, task descriptions, ticket notes, tagging.

## 📦 Installation

```bash
npm install @fullstackcolombia/react-mentions-input
```

```bash
yarn add @fullstackcolombia/react-mentions-input
```

```bash
pnpm add @fullstackcolombia/react-mentions-input
```

It needs `react` and `react-dom` 18 or newer. Import the stylesheet **once** in your app, for
example in `main.tsx`:

```ts
import '@fullstackcolombia/react-mentions-input/styles.css';
```

## 🚀 Quick start

```tsx
import { MentionsInput } from '@fullstackcolombia/react-mentions-input';
import '@fullstackcolombia/react-mentions-input/styles.css';

const people = [
  { id: 'u1', label: 'Ana Ruiz' },
  { id: 'u2', label: 'José Peña' },
];

export function QuickStart() {
  return (
    <MentionsInput
      aria-label="Comment"
      placeholder="Type @ to mention someone"
      triggers={[{ char: '@', items: people }]}
      onChange={(value) => console.log(value)} // "Hi @[Ana Ruiz](u1) "
    />
  );
}
```

## 📖 Usage examples

### 1. Controlled value, with the list of mentioned ids

```tsx
import { useState } from 'react';
import { MentionsInput, parseMentions } from '@fullstackcolombia/react-mentions-input';

const people = [{ id: 'u1', label: 'Ana Ruiz', description: 'Design', keywords: ['anita'] }];

export function Controlled() {
  const [value, setValue] = useState('Ask @[Ana Ruiz](u1) ');
  const ids = parseMentions(value).map((mention) => mention.id);

  return (
    <>
      <MentionsInput
        aria-label="Note"
        triggers={[{ char: '@', items: people }]}
        value={value}
        onChange={setValue}
      />
      <p>Mentioned: {ids.join(', ') || 'nobody'}</p>
    </>
  );
}
```

### 2. Several triggers: people and tags

Accents and case are ignored (`jose` finds `José`), and `keywords` are searched too.

```tsx
import { MentionsInput, type MentionTrigger } from '@fullstackcolombia/react-mentions-input';

const triggers: MentionTrigger[] = [
  {
    char: '@',
    name: 'People',
    items: [{ id: 'u2', label: 'José Peña', avatarUrl: '/avatars/jose.png' }],
  },
  {
    char: '#',
    name: 'Tags',
    allowSpaces: false,
    items: [
      { id: 't1', label: 'urgent' },
      { id: 't2', label: 'billing', disabled: true },
    ],
  },
];

export function PeopleAndTags() {
  return <MentionsInput aria-label="Task" triggers={triggers} />;
}
```

### 3. Suggestions from your server

Pass the `signal` to `fetch`, and throw on failure to show the error with its retry option.

```tsx
import { MentionsInput, type MentionItem } from '@fullstackcolombia/react-mentions-input';

async function searchUsers(query: string, { signal }: { signal: AbortSignal }) {
  const response = await fetch(`/api/users?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error(`Search failed: ${response.status}`);
  return (await response.json()) as MentionItem[];
}

export function AsyncUsers() {
  return (
    <MentionsInput
      aria-label="Comment"
      triggers={[{ char: '@', items: searchUsers, minChars: 1, debounceMs: 300 }]}
      onError={(error) => console.warn(error.code, error.cause)}
    />
  );
}
```

![Suggestion list while results load](https://unpkg.com/@fullstackcolombia/react-mentions-input@0.1.1/docs/async.png)

### 4. Create a tag that does not exist

```tsx
import { useState } from 'react';
import { MentionsInput, type MentionItem } from '@fullstackcolombia/react-mentions-input';

async function createTag(name: string): Promise<MentionItem> {
  const response = await fetch('/api/tags', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error('Could not create the tag');
  return (await response.json()) as MentionItem;
}

export function Tags() {
  const [tags, setTags] = useState<MentionItem[]>([{ id: 't1', label: 'urgent' }]);

  return (
    <MentionsInput
      aria-label="Labels"
      triggers={[
        {
          char: '#',
          items: tags,
          onCreate: async (name) => {
            const tag = await createTag(name);
            setTags((current) => [...current, tag]);
            return tag;
          },
        },
      ]}
    />
  );
}
```

If `onCreate` fails, the typed text stays, the list says so and `onError` receives `CREATE_FAILED`.

### 5. Chat: Enter sends, Shift+Enter breaks the line

```tsx
import { useState } from 'react';
import { MentionsInput, MentionsText } from '@fullstackcolombia/react-mentions-input';

const people = [{ id: 'u1', label: 'Ana Ruiz' }];

export function Chat() {
  const [messages, setMessages] = useState<string[]>([]);
  const [draft, setDraft] = useState('');

  return (
    <>
      {messages.map((message, index) => (
        <p key={index}>
          <MentionsText value={message} />
        </p>
      ))}
      <MentionsInput
        aria-label="Message"
        triggers={[{ char: '@', items: people }]}
        value={draft}
        onChange={setDraft}
        onSubmit={(value) => {
          if (!value.trim()) return;
          setMessages((current) => [...current, value]);
          setDraft('');
        }}
        minRows={1}
        maxRows={5}
        maxLength={500}
      />
    </>
  );
}
```

While the list is loading, Enter does nothing, so half a name is never sent. Escape closes the list.

### 6. Inside a native form

`name` submits the markup, `required` uses the browser validation and reset goes back to
`defaultValue`.

```tsx
import { MentionsInput } from '@fullstackcolombia/react-mentions-input';

const people = [{ id: 'u1', label: 'Ana Ruiz' }];

export function CommentForm() {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const comment = new FormData(event.currentTarget).get('comment');
        console.log(comment);
      }}
    >
      <MentionsInput
        aria-label="Comment"
        name="comment"
        required
        triggers={[{ char: '@', items: people }]}
      />
      <button type="submit">Send</button>
      <button type="reset">Reset</button>
    </form>
  );
}
```

### 7. Your own list rows

```tsx
import { MentionsInput, type MentionTrigger } from '@fullstackcolombia/react-mentions-input';

interface Product {
  id: string;
  label: string;
  price: number;
}

const products: MentionTrigger<Product> = {
  char: '/',
  name: 'Products',
  items: [{ id: 'p1', label: 'Coffee 500 g', price: 28000 }],
  renderItem: (product, { active }) => (
    <span style={{ fontWeight: active ? 600 : 400 }}>
      {product.label} · ${product.price.toLocaleString('es-CO')}
    </span>
  ),
};

export function ProductPicker() {
  return <MentionsInput aria-label="Order" triggers={[products]} singleLine />;
}
```

### 8. Control the box from your own buttons

```tsx
import { useRef } from 'react';
import { MentionsInput, type MentionsInputHandle } from '@fullstackcolombia/react-mentions-input';

const people = [{ id: 'u1', label: 'Ana Ruiz' }];

export function Toolbar() {
  const box = useRef<MentionsInputHandle>(null);

  return (
    <>
      <MentionsInput ref={box} aria-label="Note" triggers={[{ char: '@', items: people }]} />
      <button type="button" onClick={() => box.current?.openSuggestions('@')}>
        @
      </button>
      <button type="button" onClick={() => box.current?.insertMention('@', people[0]!)}>
        Mention Ana
      </button>
      <button type="button" onClick={() => box.current?.clear()}>
        Clear
      </button>
    </>
  );
}
```

### 9. Show stored text with links to each profile

```tsx
import { MentionsText } from '@fullstackcolombia/react-mentions-input';

export function Comment({ value }: { value: string }) {
  return (
    <MentionsText
      value={value}
      theme="auto"
      renderMention={(mention) => <a href={`/users/${mention.id}`}>@{mention.label}</a>}
    />
  );
}
```

Everything is rendered as text: a label such as `<script>` is shown, never executed.

### 10. A custom trigger

The default list reads `@ # $ % & + / = ^`. Anything else, such as `:`, has to be passed **when
reading too**.

```tsx
import { useState } from 'react';
import { MentionsInput, MentionsText } from '@fullstackcolombia/react-mentions-input';

const emojis = [{ id: '1f680', label: 'rocket' }];

export function CustomTrigger() {
  const [value, setValue] = useState('');

  return (
    <>
      <MentionsInput
        aria-label="Reaction"
        triggers={[{ char: ':', items: emojis, minChars: 2 }]}
        value={value}
        onChange={setValue}
      />
      <MentionsText value={value} triggers={[':']} />
    </>
  );
}
```

### 11. Inside a modal

The list is rendered in a portal, so `overflow: hidden` does not cut it. Inside an open
`<dialog>` it mounts in the dialog, and Escape closes the list before the dialog.

```tsx
import { useRef } from 'react';
import { MentionsInput } from '@fullstackcolombia/react-mentions-input';

const people = [{ id: 'u1', label: 'Ana Ruiz' }];

export function InDialog() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()}>
        Comment
      </button>
      <dialog ref={dialog}>
        <MentionsInput aria-label="Comment" triggers={[{ char: '@', items: people }]} />
        <form method="dialog">
          <button>Close</button>
        </form>
      </dialog>
    </>
  );
}
```

## ▲ Next.js (App Router)

Import the stylesheet in the root layout:

```tsx
import type { ReactNode } from 'react';
import '@fullstackcolombia/react-mentions-input/styles.css';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

The box is a client component. It receives the Server Action as a prop:

```tsx
'use client';

import { useState } from 'react';
import { MentionsInput, type MentionItem } from '@fullstackcolombia/react-mentions-input';

export function NewComment(props: {
  people: MentionItem[];
  save: (value: string) => Promise<void>;
}) {
  const [value, setValue] = useState('');

  return (
    <MentionsInput
      aria-label="Comment"
      triggers={[{ char: '@', items: props.people }]}
      value={value}
      onChange={setValue}
      onSubmit={async (markup) => {
        await props.save(markup);
        setValue('');
      }}
    />
  );
}
```

The Server Action reads the mentions with `/server`, which does not load React.

> ⚠️ **The ids come from the client.** Anyone can send any id. Before saving or notifying, check
> them against the users the author is allowed to see (same company, same project...).

```ts
'use server';

import { parseMentions, toPlainText } from '@fullstackcolombia/react-mentions-input/server';

// Your own functions: session, database and notifications.
declare function currentUser(): Promise<{ id: string; companyId: string }>;
declare function visibleUserIds(companyId: string, ids: string[]): Promise<string[]>;
declare function insertComment(authorId: string, markup: string): Promise<void>;
declare function notify(userId: string, preview: string): Promise<void>;

export async function saveComment(markup: string) {
  const author = await currentUser();
  const asked = parseMentions(markup, ['@']).map((mention) => mention.id);
  const allowed = await visibleUserIds(author.companyId, [...new Set(asked)]);

  await insertComment(author.id, markup);
  const preview = toPlainText(markup, ['@']).slice(0, 120);
  await Promise.all(allowed.map((id) => notify(id, preview)));
}
```

The same works in a Route Handler:

```ts
import { parseMentions } from '@fullstackcolombia/react-mentions-input/server';

export async function POST(request: Request) {
  const { comment } = (await request.json()) as { comment: unknown };
  if (typeof comment !== 'string') return new Response('Bad request', { status: 400 });

  // Validate these ids against what the author can see before using them.
  return Response.json({ mentions: parseMentions(comment, ['@']) });
}
```

`<MentionsText value={...} />` can be rendered from a Server Component. To pass `renderMention`,
wrap it in your own client component, because functions cannot cross that boundary.

## 💾 How values are stored

The value is one string, fit for a text column:

```text
Hi @[Ana Ruiz](u1), this is #[urgent](t1)
```

- A mention is `<trigger>[label](id)`. In plain text it reads as trigger + label: `@Ana Ruiz`.
- `\ [ ] ( )` inside a label or id are escaped with `\`, for example `@[Julián \(Bodega\)](u6)`.
- Text typed by hand that looks like a mention is stored as `@\[...`, so it never becomes one.
- Line breaks are not allowed in labels or ids.
- Positions (`start`, `end`) are UTF-16 offsets in the plain text, as in JavaScript strings.

Use `toPlainText` for previews, searches and notifications.

## 📋 API reference

### `<MentionsInput>` props

| Prop | Type | Default | Description |
|---|---|---|---|
| `triggers` | `MentionTrigger[]` | required | What opens each list |
| `value` | `string` | – | Controlled value, as markup |
| `defaultValue` | `string` | `''` | Initial value when uncontrolled |
| `onChange` | `(value, { plainText, mentions }) => void` | – | Every edit |
| `onMentionAdd` | `(mention) => void` | – | A mention was added, also by undo, redo or paste |
| `onMentionRemove` | `(mention) => void` | – | A mention was removed |
| `onSubmit` | `(value, details) => void` | – | Enter sends; without it Enter breaks the line |
| `onError` | `(error: MentionsError) => void` | – | Loading, creating or trigger problems |
| `singleLine` | `boolean` | `false` | Uses an `<input>` |
| `minRows` | `number` | `3` | The box grows with its text |
| `maxRows` | `number` | `10` | Then it scrolls |
| `maxLength` | `number` | – | Counts plain text; a mention that does not fit is not inserted |
| `placeholder`, `id` | `string` | – | Passed to the box |
| `name` | `string` | – | Submits the markup in a form |
| `required`, `disabled`, `readOnly`, `autoFocus` | `boolean` | `false` | As in a native box |
| `theme` | `'light' \| 'dark' \| 'auto'` | `'light'` | `auto` follows the system |
| `locale` | `'en' \| 'es'` | `'en'` | Built-in texts |
| `labels` | `Partial<Labels>` | – | Replaces any text |
| `portalContainer` | `HTMLElement \| null` | open `<dialog>` or `body` | Where the list is rendered |
| `className` | `string` | – | Added to the root element |
| `style` | `CSSProperties` | – | Root styles; `--*` variables also reach the list |
| `aria-label`, `aria-labelledby`, `aria-describedby` | `string` | – | Accessible name and description |
| `onFocus`, `onBlur` | `FocusEventHandler` | – | Focus of the box |
| `ref` | `Ref<MentionsInputHandle>` | – | See below |

### `MentionTrigger`

| Field | Type | Default | Description |
|---|---|---|---|
| `char` | `string` | required | One character, unique in the box; not a letter, digit, space, bracket, parenthesis or `\` |
| `items` | `MentionItem[]` or `(query, { signal }) => Promise<MentionItem[]>` | required | Arrays are filtered for you; loader results are shown as returned |
| `name` | `string` | `labels.suggestions` | Accessible name of the list |
| `minChars` | `number` | `0` | Characters needed to open |
| `debounceMs` | `number` | `200` | Loaders only |
| `maxItems` | `number` | `8` | Rows shown |
| `allowSpaces` | `boolean` | `true` | Up to 4 spaces in the query (50 characters at most) |
| `onCreate` | `(query) => Item \| Promise<Item>` | – | Shows `Create "x"` when nothing matches exactly |
| `renderItem` | `(item, { active, query }) => ReactNode` | – | Content of a row |

`MentionItem`: `{ id: string; label: string; description?: string; avatarUrl?: string; keywords?: string[]; disabled?: boolean }`.
Ids must be non-empty strings (convert numbers with `String(id)`).

A loader runs again when the query changes or on retry, not when only the function changes. A
trigger opens at the start of the text, after a space or opening punctuation, or right after a
mention; never inside an e-mail address.

### Ref methods

| Member | Description |
|---|---|
| `focus()`, `blur()` | Moves the focus |
| `clear()` | Empties the box (undoable); works even when read only |
| `insertText(text)` | At the caret, replacing the selection |
| `insertMention(trigger, item)` | At the caret, followed by a space |
| `openSuggestions(trigger)` | Writes the trigger and opens its list |
| `getValue()` | Markup |
| `getPlainText()` | Plain text |
| `getMentions()` | `Mention[]` |
| `element` | The `<textarea>` or `<input>` |

The `insert*` and `openSuggestions` methods do nothing when the box is disabled or read only.

### `<MentionsText>` props

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` | `string` | required | Stored markup |
| `triggers` | `string[]` | `@ # $ % & + / = ^` | Characters that open a mention |
| `renderMention` | `(mention) => ReactNode` | highlighted text | Replaces each mention |
| `theme` | `'light' \| 'dark' \| 'auto'` | `'light'` | Highlight colors |
| `className`, `style` | | – | Applied to the wrapper `<span>` |

### Functions

Available from the package and from `/server`.

| Function | Returns |
|---|---|
| `parseMentions(value, triggers?)` | `Mention[]`: `{ trigger, id, label, start, end }` |
| `toPlainText(value, triggers?)` | The text as the user reads it |
| `createMention(trigger, { id, label })` | The markup of one mention |

### Errors

`MentionsError` has a `code` and, when there is one, the original `cause`.

| Code | When |
|---|---|
| `LOAD_FAILED` | A loader rejected (an `AbortError` is ignored) |
| `CREATE_FAILED` | `onCreate` failed or returned an item without id or label; also `createMention` with an empty one |
| `INVALID_TRIGGER` | Invalid or repeated trigger (it is ignored), `insertMention` with an unknown one, or `createMention` with an invalid one |

### Labels

`suggestions`, `loading`, `noResults`, `loadError`, `retry`, `create` (`{query}`), `creating`,
`createError` (`{query}`), `oneResult`, `results` (`{count}`), `mentionAdded` (`{mention}`),
`mentionRemoved` (`{mention}`), `tooLong` (`{mention}`, `{max}`).

Types exported: `MentionsInputProps`, `MentionsInputHandle`, `MentionsTextProps`,
`MentionTrigger`, `MentionItem`, `Mention`, `MentionsChange`, `MentionsTheme`, `Labels`, `Locale`,
`MentionsErrorCode`.

## 🎨 Theming

Choose `theme="light"`, `"dark"` or `"auto"`, then change any variable. The list lives in a
portal, so include `.rmi-popup` (and `.rmi-view` for `<MentionsText>`):

```css
.rmi-root,
.rmi-popup,
.rmi-view {
  --rmi-accent: #7c3aed;
  --rmi-radius: 6px;
}

/* Only the dark theme */
.rmi-root[data-rmi-theme='dark'],
.rmi-popup[data-rmi-theme='dark'] {
  --rmi-bg: #0b0f14;
}

/* A color for one more trigger */
.rmi-root .rmi-mention[data-trigger='$'] {
  --rmi-mention-color: #fde68a;
}
```

Load your CSS after the library stylesheet.

| Variable | Used for | Light | Dark |
|---|---|---|---|
| `--rmi-accent` | Focus, match, create and retry | `#2563eb` | `#6ea8ff` |
| `--rmi-bg` | Backgrounds | `#ffffff` | `#161b22` |
| `--rmi-fg` | Text | `#1f2328` | `#e6edf3` |
| `--rmi-muted` | Placeholder, descriptions, status | `#59636e` | `#9da7b3` |
| `--rmi-border` | List border | `#d8dee4` | `#3d444d` |
| `--rmi-box-border` | Box border | `#818b98` | `#6e7681` |
| `--rmi-hover` | Active option | `#eef2f8` | `#262d36` |
| `--rmi-mention-at-bg` | `@` mentions | `#d6e6ff` | `#173f75` |
| `--rmi-mention-hash-bg` | `#` mentions | `#d3f1dc` | `#17492a` |
| `--rmi-mention-bg` | Other mentions | `#e7e2fb` | `#3b3269` |
| `--rmi-radius` | Corners | `10px` | |
| `--rmi-font-size` | Text size (16px on touch screens) | `14px` | |
| `--rmi-z-index` | List stacking | `10000` | |

## 🌍 Languages

English and Spanish are built in. Replace any text, or write another language, with `labels`:

```tsx
import { MentionsInput } from '@fullstackcolombia/react-mentions-input';

export function Portuguese() {
  return (
    <MentionsInput
      aria-label="Comentário"
      triggers={[{ char: '@', items: [{ id: '1', label: 'João' }] }]}
      labels={{ noResults: 'Sem resultados', loading: 'Carregando…', create: 'Criar "{query}"' }}
    />
  );
}
```

## ⌨ Keyboard and accessibility

| Key | Action |
|---|---|
| `↑` `↓` | Move through the suggestions |
| `Enter`, `Tab` | Pick the active suggestion |
| `Esc` | Close the list (without closing the modal around it) |
| `Enter` | With `onSubmit`, send |
| `Shift` + `Enter` | New line |
| `Ctrl/⌘` + `Z` | Undo |
| `Ctrl/⌘` + `Shift` + `Z`, `Ctrl` + `Y` | Redo |

With the list closed, `Tab` and `Esc` behave as usual.

- The list uses `listbox` and `option` with `aria-activedescendant`; a `singleLine` box is a `combobox`.
- Result counts, loading, errors and mentions added or removed are announced with live regions.
- Text colors meet WCAG AA contrast in both themes, and the box border reaches 3:1.
- In forced colors mode, mentions and the active option are outlined.

![Text box and suggestion list in a narrow layout](https://unpkg.com/@fullstackcolombia/react-mentions-input@0.1.1/docs/mobile.png)

## 🛠 Troubleshooting

**The box looks unstyled or the highlight is misplaced.** Import
`@fullstackcolombia/react-mentions-input/styles.css`. If your global CSS targets every
`textarea` or `input` (padding, letter spacing, font), do not let it reach `.rmi-box`.

**The caret jumps or characters disappear with a controlled value.** `value` must be updated in
the same render cycle as `onChange`. A debounced or asynchronous update makes the box go back to
the old value. Keep the text in local state and save it later.

**A mention shows as `:[x](1)` when I read it.** Custom triggers must be passed to
`parseMentions`, `toPlainText` and `<MentionsText>`.

**The list is behind my modal.** A modal with a very high `z-index` covers it. Raise
`--rmi-z-index` on `.rmi-popup` or through the `style` prop, or render the list inside the modal
with `portalContainer`.

**Nothing happens when the list fails.** The list shows the error and a retry option; use
`onError` to log it.

## 🔁 Migrating from react-mentions

Data saved with the default markup of `react-mentions`, `@[__display__](__id__)`, is read as it
is, with no conversion. (Compared with `react-mentions` 4.4.10.)

Check your `markup` first:

| Your `markup` | Result |
|---|---|
| Default, or `#[__display__](__id__)` | Read as is |
| `@[__display__](user:__id__)` | Read, but the id is `user:...` |
| Another shape, such as `{{__id__}}` | Not read: convert the stored data first |

- A `<Mention>` without its own `markup` writes `@[...]` even if its trigger is `#`. Those values
  are read as `@` mentions.
- The text shown is trigger + label (`@Ana`). `react-mentions` shows the display value alone by
  default. If your labels already start with the trigger, remove it from the stored data.

| react-mentions | react-mentions-input |
|---|---|
| `<Mention trigger data>` children | `triggers={[{ char, items }]}` |
| `{ id, display }` | `{ id, label }` |
| `data={(search, callback) => ...}` | `items: (query, { signal }) => Promise` |
| `onChange(event, value, plainText, mentions)` | `onChange(value, { plainText, mentions })` |
| `renderSuggestion` | `renderItem` |
| `onAdd` | `onMentionAdd` |
| `allowSpaceInQuery` (off) | `allowSpaces` (on) |
| `appendSpaceOnAdd` | A space is always added |
| `inputRef` | `ref.current.element` |
| `suggestionsPortalHost` | `portalContainer` |
| `a11ySuggestionsListLabel` | `name` in each trigger |
| `allowSuggestionsAboveCursor` | Automatic |
| `ignoreAccents` | Always on |
| Inline styles and `classNames` | CSS variables and `rmi-` classes |

No equivalent: regular expressions as `trigger`, `markup`, `regex`, `displayTransform`,
`customSuggestionsContainer`, `forceSuggestionsAboveCursor` and `onKeyDown`.

## 🚧 Limitations

- Plain text only: no rich text, no file drag and drop, no built-in emoji list.
- No paging of suggestions, no regular expressions as triggers, no custom markup.
- Input methods (IME), screen readers, Safari and real mobile devices have **not been tested by
  hand yet**. Reports are welcome.

## 🤝 Contributing

Report bugs and suggest ideas in [GitHub issues](https://github.com/fullstackcolombia/react-mentions-input/issues).
To work on the code:

```bash
npm install
npm test
npm run build
```

## 📄 License

MIT © [FullStack Colombia](https://fullstackcolombia.com)

---

<div align="center">
  <p>Made with ❤️ by <a href="https://fullstackcolombia.com">FullStack Colombia</a></p>
  <p>Also by us: <a href="https://www.npmjs.com/package/@fullstackcolombia/react-image-markup">react-image-markup</a>, an image annotation editor for React · <a href="https://www.npmjs.com/package/@fullstackcolombia/roseselect">RoseSelector</a>, an azimuth and compass selector</p>
</div>
