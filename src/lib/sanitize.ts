import sanitizeHtmlLib from 'sanitize-html'

const ALLOWED_TAGS = [
  'p', 'br', 'ul', 'ol', 'li',
  'h2', 'h3', 'h4',
  'strong', 'b', 'em', 'i', 'span',
  'a', 'div', 'section',
]

const ALLOWED_ATTRIBUTES: sanitizeHtmlLib.IOptions['allowedAttributes'] = {
  a: ['href', 'target', 'rel'],
  span: ['class'],
  div: ['class'],
  p: ['class'],
}

export function sanitizeHtml(content: string): string {
  return sanitizeHtmlLib(content, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          rel: 'noopener noreferrer',
          target: attribs.target || '_blank',
        },
      }),
    },
  })
}

/** True when the string contains at least one HTML tag. */
export function containsHtml(content: string): boolean {
  return /<[a-z][a-z0-9]*[\s/>]/i.test(content)
}

/**
 * Converts plain-text double-newline paragraphs to <p> tags.
 * Used as a fallback when the stored content has no HTML.
 */
export function plainTextToHtml(content: string): string {
  return content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${paragraph}</p>`)
    .join('\n')
}
