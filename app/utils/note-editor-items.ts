import type { EditorSuggestionMenuItem, EditorToolbarItem } from '@nuxt/ui'

export const noteToolbarItems = [
  [
    { 'kind': 'undo', 'icon': 'i-lucide-undo-2', 'aria-label': 'Undo', 'tooltip': { text: 'Undo' } },
    { 'kind': 'redo', 'icon': 'i-lucide-redo-2', 'aria-label': 'Redo', 'tooltip': { text: 'Redo' } }
  ],
  [
    {
      label: 'Text',
      icon: 'i-lucide-type',
      items: [
        { kind: 'paragraph', label: 'Paragraph', icon: 'i-lucide-pilcrow' },
        { kind: 'heading', level: 1, label: 'Heading 1', icon: 'i-lucide-heading-1' },
        { kind: 'heading', level: 2, label: 'Heading 2', icon: 'i-lucide-heading-2' },
        { kind: 'heading', level: 3, label: 'Heading 3', icon: 'i-lucide-heading-3' }
      ]
    }
  ],
  [
    { 'kind': 'mark', 'mark': 'bold', 'icon': 'i-lucide-bold', 'aria-label': 'Bold', 'tooltip': { text: 'Bold' } },
    { 'kind': 'mark', 'mark': 'italic', 'icon': 'i-lucide-italic', 'aria-label': 'Italic', 'tooltip': { text: 'Italic' } },
    { 'kind': 'mark', 'mark': 'strike', 'icon': 'i-lucide-strikethrough', 'aria-label': 'Strikethrough', 'tooltip': { text: 'Strikethrough' } },
    { 'kind': 'mark', 'mark': 'code', 'icon': 'i-lucide-code', 'aria-label': 'Inline code', 'tooltip': { text: 'Inline code' } },
    { 'kind': 'link', 'icon': 'i-lucide-link', 'aria-label': 'Link', 'tooltip': { text: 'Link' } }
  ],
  [
    { 'kind': 'bulletList', 'icon': 'i-lucide-list', 'aria-label': 'Bullet list', 'tooltip': { text: 'Bullet list' } },
    { 'kind': 'orderedList', 'icon': 'i-lucide-list-ordered', 'aria-label': 'Numbered list', 'tooltip': { text: 'Numbered list' } },
    { 'kind': 'blockquote', 'icon': 'i-lucide-quote', 'aria-label': 'Blockquote', 'tooltip': { text: 'Blockquote' } },
    { 'kind': 'codeBlock', 'icon': 'i-lucide-square-code', 'aria-label': 'Code block', 'tooltip': { text: 'Code block' } },
    { 'kind': 'horizontalRule', 'icon': 'i-lucide-minus', 'aria-label': 'Divider', 'tooltip': { text: 'Divider' } }
  ]
] satisfies EditorToolbarItem[][]

export const noteBubbleToolbarItems = [
  { 'kind': 'mark', 'mark': 'bold', 'icon': 'i-lucide-bold', 'aria-label': 'Bold' },
  { 'kind': 'mark', 'mark': 'italic', 'icon': 'i-lucide-italic', 'aria-label': 'Italic' },
  { 'kind': 'mark', 'mark': 'strike', 'icon': 'i-lucide-strikethrough', 'aria-label': 'Strikethrough' },
  { 'kind': 'mark', 'mark': 'code', 'icon': 'i-lucide-code', 'aria-label': 'Inline code' },
  { 'kind': 'link', 'icon': 'i-lucide-link', 'aria-label': 'Link' }
] satisfies EditorToolbarItem[]

export const noteSuggestionItems = [
  { kind: 'paragraph', label: 'Paragraph', description: 'Plain text block', icon: 'i-lucide-pilcrow' },
  { kind: 'heading', level: 1, label: 'Heading 1', description: 'Large section heading', icon: 'i-lucide-heading-1' },
  { kind: 'heading', level: 2, label: 'Heading 2', description: 'Medium section heading', icon: 'i-lucide-heading-2' },
  { kind: 'heading', level: 3, label: 'Heading 3', description: 'Small section heading', icon: 'i-lucide-heading-3' },
  { type: 'separator' },
  { kind: 'bulletList', label: 'Bullet list', description: 'Create an unordered list', icon: 'i-lucide-list' },
  { kind: 'orderedList', label: 'Numbered list', description: 'Create an ordered list', icon: 'i-lucide-list-ordered' },
  { kind: 'blockquote', label: 'Blockquote', description: 'Quote a passage', icon: 'i-lucide-quote' },
  { kind: 'codeBlock', label: 'Code block', description: 'Write a block of code', icon: 'i-lucide-square-code' },
  { kind: 'horizontalRule', label: 'Divider', description: 'Separate sections', icon: 'i-lucide-minus' }
] satisfies EditorSuggestionMenuItem[]
