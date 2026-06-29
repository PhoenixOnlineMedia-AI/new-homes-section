import { sanitizeHtml, containsHtml, plainTextToHtml } from '@/lib/sanitize'

interface RichContentProps {
  content: string
  className?: string
}

export function RichContent({ content, className }: RichContentProps) {
  const raw = containsHtml(content) ? content : plainTextToHtml(content)
  const safe = sanitizeHtml(raw)

  return (
    <div
      className={`rich-content${className ? ` ${className}` : ''}`}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  )
}
