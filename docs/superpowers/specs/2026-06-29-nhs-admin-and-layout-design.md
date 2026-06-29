# NHS Admin & Layout Design
**Date:** 2026-06-29
**Project:** New Homes Section (newhomessection)

---

## Scope

Five targeted changes to the New Homes Section app:

1. Builder delete functionality in the admin
2. Sanitized HTML rendering for state and market page content boxes
3. Hero text alignment fix on the state page
4. Layout reorder — builder list moves directly below the hero on state and market pages
5. Full-width sections throughout

---

## 1. Builder Delete in Admin

### Files changed
- `src/app/admin/(protected)/builders/actions.ts` — new file (Server Action)
- `src/components/admin/BuilderDeleteButton.tsx` — new file (client component)
- `src/app/admin/(protected)/builders/page.tsx` — add `BuilderDeleteButton` to each row

### Server Action (`actions.ts`)

```ts
'use server'
// deleteBuilder(id: string): Promise<{ error?: string; cascadeInfo?: { communities: number; markets: number } }>
```

Steps inside the action:
1. Call `requireAdmin()` — throws redirect if not authenticated
2. Use `createAdminClient()` (service role, bypasses RLS)
3. Query `communities` count for `builder_id = id`
4. Query `builder_markets` count for `builder_id = id`
5. Delete the builder — cascade handles communities, homes (via communities), and builder_markets
6. Return `{ error }` on failure or `{}` on success
7. Call `revalidatePath('/admin/builders')` on success

The cascade is intentional: `communities.builder_id ON DELETE CASCADE` and `builder_markets.builder_id ON DELETE CASCADE` are already defined in the schema. Homes cascade through communities. No orphan rows remain.

### Client Component (`BuilderDeleteButton`)

- `'use client'`
- Props: `builderId: string`, `builderName: string`
- Internal state: `mode: 'idle' | 'confirming' | 'deleting' | 'error'`
- `errorMessage: string`

**Idle:** renders a ghost "Delete" button in red text, same size as the "Edit" button.

**Confirming:** replaces the button cell content with:
> "Delete **[Name]**?"  
> [Yes, Delete] (destructive red)  [Cancel] (ghost)

**Deleting:** shows a spinner + "Deleting…" text, buttons disabled.

**Error:** shows "Could not delete — [sanitized message]" in red with a dismiss link. Never exposes raw Supabase error strings; maps known error codes to plain English.

Uses `useTransition` for the async delete call. After success, calls `router.refresh()` to drop the row from the list without a full page reload.

### No cascade-count prompt needed

Because the schema already cascades, we simply inform: "Deleting **[Name]** will also remove all their communities, homes, and market profiles. This cannot be undone." This text appears in the confirming state.

---

## 2. Sanitized HTML Rendering

### Rationale

All content-rendering pages are React Server Components. DOMPurify requires a DOM and won't work in Node.js without JSDOM overhead. `sanitize-html` is a battle-tested Node.js package that runs at render time, strips unsafe markup, and is the standard choice for this pattern.

### Files changed
- `package.json` — add `sanitize-html` + `@types/sanitize-html`
- `src/lib/sanitize.ts` — new file
- `src/components/ui/RichContent.tsx` — new file (RSC)
- `src/app/markets/[state]/builders/page.tsx` — replace `textParagraphs()` blocks with `<RichContent />`
- `src/app/[state]/[city]/page.tsx` — replace `textParagraphs()` blocks with `<RichContent />`
- `src/app/[state]/page.tsx` — replace `textParagraphs()` blocks with `<RichContent />`

### `src/lib/sanitize.ts`

Allowlist:
- Block: `p`, `br`, `ul`, `ol`, `li`, `h2`, `h3`, `h4`, `div`, `section`
- Inline: `strong`, `b`, `em`, `i`, `span`, `a` (href + target + rel only; `rel="noopener noreferrer"` forced on all anchors)
- Denied: everything else, including `script`, `style`, `iframe`, `object`, `form`, `input`, `svg`

Exports:
```ts
export function sanitizeHtml(content: string): string
```

### `src/components/ui/RichContent.tsx`

```tsx
// Server component — no 'use client' needed
// Props: content: string, className?: string
// 1. Calls sanitizeHtml(content)
// 2. If content contains no HTML tags, converts double-newlines to <p> tags (backward compat)
// 3. Renders via dangerouslySetInnerHTML inside a div with class "rich-content"
```

### CSS for `.rich-content`

Added to `src/app/globals.css` (or equivalent Tailwind layer):

```css
.rich-content p + p { margin-top: 1em; }
.rich-content ul, .rich-content ol { margin-top: 0.75em; margin-bottom: 0.75em; padding-left: 1.5em; }
.rich-content li { margin-top: 0.25em; }
.rich-content strong { font-weight: 600; }
.rich-content a { color: #059669; text-decoration: underline; }
.rich-content h2, .rich-content h3, .rich-content h4 { font-weight: 600; margin-top: 1em; margin-bottom: 0.25em; }
```

---

## 3. Hero Text Alignment (State Page Only)

**File:** `src/app/markets/[state]/builders/page.tsx`

**Change:** Remove `text-center` from the outer hero wrapper div (`max-w-4xl mx-auto text-center`). Add `text-center` explicitly to the `Badge` and `h1` only. The intro `<p>` already has `max-w-2xl mx-auto` so it stays horizontally centered on the page while text reads left-to-right. Stats cards grid stays as-is.

The city page hero (`src/app/[state]/[city]/page.tsx`) is already left-aligned — no change needed there.

---

## 4. Layout Reorder

### State Page (`src/app/markets/[state]/builders/page.tsx`)

**Current order:**
1. Hero (dark)
2. Content boxes (market_overview, builder_landscape, etc.)
3. Search bar + filter sidebar
4. Builder list

**New order:**
1. Hero (dark)
2. Search bar — full-width, no sidebar
3. Builder list — full-width (remove `lg:flex-row` sidebar column)
4. Content boxes — full-width stacked (one per row, not `lg:grid-cols-2`)

Removing the sidebar does not remove filter functionality — the builder size filter was purely cosmetic at this stage (no real impact since most builders are the same category). The search bar is the actually-used control and stays.

### Market/City Page (`src/app/[state]/[city]/page.tsx`)

**Current order:**
1. Hero (dark)
2. City Overview section
3. Key Stats section
4. Builders section
5. Communities section (LAUNCH_HIDE_INVENTORY = true, hidden)
6. Market Info sections (neighborhoods, economy, schools, lifestyle)
7. Nearby Cities

**New order:**
1. Hero (dark)
2. Builders section
3. City Overview section
4. Key Stats section
5. Market Info sections (single-column full-width)
6. Nearby Cities

---

## 5. Full-Width Sections

**State page:** All sections use `container mx-auto px-4` — already appropriate. Removing the sidebar makes the builder list naturally full-width. Content boxes change from `grid gap-6 lg:grid-cols-2` to a `flex flex-col gap-6` (stacked).

**City page:** Content sections already use `container mx-auto px-4`. Market info sections change from `grid gap-6 lg:grid-cols-2` to `flex flex-col gap-6`.

---

## Data Model Notes

No database changes required. The schema already supports HTML stored in text columns. The sanitization happens at render time — whatever is stored gets sanitized before display.

---

## Testing Checklist

- [ ] Admin builders page loads; Edit still works
- [ ] Delete button appears beside Edit
- [ ] Confirming state shows builder name and cascade warning
- [ ] Successful delete removes the row; page refreshes
- [ ] Error state shows if delete fails (e.g., network issue)
- [ ] State page `/builders/alabama/` — builder list appears directly below hero
- [ ] State page hero — heading centered, intro paragraph left-aligned
- [ ] State page content boxes render HTML tags (add `<strong>test</strong>` to market_overview)
- [ ] City page `/builders/alabama/birmingham/` — builder list appears directly below hero
- [ ] City page content boxes render HTML
- [ ] `<script>` tags in content are stripped
- [ ] `npm run lint` passes
- [ ] `npm run build` passes
