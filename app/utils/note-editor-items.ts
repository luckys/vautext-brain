import type { EditorSuggestionMenuItem, EditorToolbarItem } from '@nuxt/ui'
import type { Translator } from './localization'

const tool = (kind: string, icon: string, label: string, extra = {}) => ({
  'kind': kind, 'icon': icon, 'aria-label': label, 'tooltip': { text: label }, ...extra
})

export const createNoteToolbarItems = (t: Translator) => [
  [tool('undo', 'i-lucide-undo-2', t('editor.undo')), tool('redo', 'i-lucide-redo-2', t('editor.redo'))],
  [{
    label: t('editor.text'), icon: 'i-lucide-type', items: [
      { kind: 'paragraph', label: t('editor.paragraph'), icon: 'i-lucide-pilcrow' },
      { kind: 'heading', level: 1, label: t('editor.heading1'), icon: 'i-lucide-heading-1' },
      { kind: 'heading', level: 2, label: t('editor.heading2'), icon: 'i-lucide-heading-2' },
      { kind: 'heading', level: 3, label: t('editor.heading3'), icon: 'i-lucide-heading-3' }
    ]
  }],
  [
    tool('mark', 'i-lucide-bold', t('editor.bold'), { mark: 'bold' }),
    tool('mark', 'i-lucide-italic', t('editor.italic'), { mark: 'italic' }),
    tool('mark', 'i-lucide-strikethrough', t('editor.strike'), { mark: 'strike' }),
    tool('mark', 'i-lucide-code', t('editor.inlineCode'), { mark: 'code' }),
    tool('link', 'i-lucide-link', t('editor.link'))
  ],
  [
    tool('bulletList', 'i-lucide-list', t('editor.bulletList')),
    tool('orderedList', 'i-lucide-list-ordered', t('editor.numberedList')),
    tool('blockquote', 'i-lucide-quote', t('editor.blockquote')),
    tool('codeBlock', 'i-lucide-square-code', t('editor.codeBlock')),
    tool('horizontalRule', 'i-lucide-minus', t('editor.divider'))
  ]
] as EditorToolbarItem[][]

export const createNoteBubbleToolbarItems = (t: Translator) => createNoteToolbarItems(t)[2]!

export const createNoteSuggestionItems = (t: Translator) => [
  { kind: 'paragraph', label: t('editor.paragraph'), description: t('editor.plainBlock'), icon: 'i-lucide-pilcrow' },
  { kind: 'heading', level: 1, label: t('editor.heading1'), description: t('editor.largeHeading'), icon: 'i-lucide-heading-1' },
  { kind: 'heading', level: 2, label: t('editor.heading2'), description: t('editor.mediumHeading'), icon: 'i-lucide-heading-2' },
  { kind: 'heading', level: 3, label: t('editor.heading3'), description: t('editor.smallHeading'), icon: 'i-lucide-heading-3' },
  { type: 'separator' },
  { kind: 'bulletList', label: t('editor.bulletList'), description: t('editor.unorderedDescription'), icon: 'i-lucide-list' },
  { kind: 'orderedList', label: t('editor.numberedList'), description: t('editor.orderedDescription'), icon: 'i-lucide-list-ordered' },
  { kind: 'blockquote', label: t('editor.blockquote'), description: t('editor.quoteDescription'), icon: 'i-lucide-quote' },
  { kind: 'codeBlock', label: t('editor.codeBlock'), description: t('editor.codeDescription'), icon: 'i-lucide-square-code' },
  { kind: 'horizontalRule', label: t('editor.divider'), description: t('editor.dividerDescription'), icon: 'i-lucide-minus' }
] as EditorSuggestionMenuItem[]
