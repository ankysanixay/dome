import { useEffect, useRef, useState } from "react"
import { DiffEditor, Editor } from "@monaco-editor/react"

import { Spinner } from "@/components/ui/spinner"
import { monaco } from "@/lib/monaco"

const isDark = () => document.documentElement.classList.contains("dark")

// The editor in DOME's colors: its blue for the cursor and selection.
monaco.editor.defineTheme("dome-light", {
  base: "vs",
  inherit: true,
  rules: [],
  colors: {
    "editor.foreground": "#172b4d",
    "editorCursor.foreground": "#0c66e4",
    "editor.selectionBackground": "#cce0ff",
    "editor.lineHighlightBackground": "#f7f8f9",
    "editorLineNumber.foreground": "#8590a2",
    "editorLineNumber.activeForeground": "#172b4d",
  },
})
monaco.editor.defineTheme("dome-dark", {
  base: "vs-dark",
  inherit: true,
  rules: [],
  colors: {
    "editor.background": "#22272b",
    "editor.foreground": "#c7d1db",
    "editorCursor.foreground": "#579dff",
    "editor.selectionBackground": "#09326c",
    "editor.lineHighlightBackground": "#2c333a",
    "editorLineNumber.foreground": "#738496",
    "editorLineNumber.activeForeground": "#c7d1db",
  },
})

// Follows the portal's light or dark theme.
function useMonacoTheme() {
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()))
    observer.observe(document.documentElement, { attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])
  return dark ? "dome-dark" : "dome-light"
}

const options: monaco.editor.IStandaloneEditorConstructionOptions = {
  fontSize: 12,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  tabSize: 4,
  automaticLayout: true,
  fixedOverflowWidgets: true,
}

const diffOptions: monaco.editor.IDiffEditorConstructionOptions = {
  ...options,
  readOnly: true,
  renderSideBySide: true,
  useInlineViewWhenSpaceIsLimited: true,
}

const loading = <Spinner />

export function CodeEditor({
  path,
  language,
  value,
  onChange,
  onSave,
}: {
  // Keeps a separate undo history for each script.
  path: string
  language: string
  value: string
  onChange: (value: string) => void
  // Ctrl+S or Cmd+S.
  onSave: () => void
}) {
  const theme = useMonacoTheme()
  // Monaco keeps the first command it's given, so read the latest one.
  const saveRef = useRef(onSave)
  useEffect(() => {
    saveRef.current = onSave
  })

  return (
    <Editor
      path={path}
      language={language}
      value={value}
      theme={theme}
      loading={loading}
      options={options}
      onChange={(text) => onChange(text ?? "")}
      onMount={(editor) =>
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () =>
          saveRef.current()
        )
      }
    />
  )
}

export function CodeDiff({
  path,
  language,
  original,
  modified,
}: {
  // Names the two sides' models, so they're reused rather than recreated.
  path: string
  language: string
  original: string
  modified: string
}) {
  const theme = useMonacoTheme()
  return (
    <DiffEditor
      language={language}
      original={original}
      modified={modified}
      originalModelPath={`${path}/original`}
      modifiedModelPath={`${path}/modified`}
      // Otherwise Monaco throws when the diff closes, because the wrapper
      // disposes the models before Monaco lets go of them.
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      theme={theme}
      loading={loading}
      options={diffOptions}
    />
  )
}
