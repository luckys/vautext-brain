import type { NoteSummary } from '#shared/contracts/notes'

export interface NoteTreeFolder {
  type: 'folder'
  name: string
  path: string
  children: NoteTreeNode[]
}

export interface NoteTreeNote {
  type: 'note'
  name: string
  note: NoteSummary
}

export type NoteTreeNode = NoteTreeFolder | NoteTreeNote

export function notesInFolder(notes: readonly NoteSummary[], folderPath: string) {
  const prefix = `${folderPath}/`
  return notes.filter(note => note.path.startsWith(prefix))
}

interface MutableFolder extends NoteTreeFolder {
  folders: Map<string, MutableFolder>
}

function compareNodes(left: NoteTreeNode, right: NoteTreeNode) {
  if (left.type !== right.type) return left.type === 'folder' ? -1 : 1
  return left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
}

function finalize(folder: MutableFolder): NoteTreeNode[] {
  return [
    ...folder.folders.values(),
    ...folder.children.filter(node => node.type === 'note')
  ].map((node) => {
    if (node.type === 'note') return node
    return { type: 'folder', name: node.name, path: node.path, children: finalize(node) } satisfies NoteTreeFolder
  }).sort(compareNodes)
}

export function buildNoteTree(notes: readonly NoteSummary[]): NoteTreeNode[] {
  const root: MutableFolder = { type: 'folder', name: '', path: '', children: [], folders: new Map() }

  for (const note of notes) {
    const segments = note.path.split('/').filter(Boolean)
    const fileName = segments.pop() ?? note.path
    let parent = root
    let folderPath = ''

    for (const segment of segments) {
      folderPath = folderPath ? `${folderPath}/${segment}` : segment
      let folder = parent.folders.get(segment)
      if (!folder) {
        folder = { type: 'folder', name: segment, path: folderPath, children: [], folders: new Map() }
        parent.folders.set(segment, folder)
      }
      parent = folder
    }

    parent.children.push({
      type: 'note',
      name: note.title || fileName.replace(/\.md$/i, '') || 'Untitled',
      note
    })
  }

  return finalize(root)
}
