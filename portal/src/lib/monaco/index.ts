// Monaco from the portal's own bundle, so the editor works without internet
// access. By default @monaco-editor/react loads it from a public CDN.
import { loader } from "@monaco-editor/react"
import * as monaco from "monaco-editor/editor/editor.api"
import EditorWorker from "monaco-editor/editor/editor.worker?worker"

import "./contributions.js"

// The SQL and shell languages only need the basic editor worker.
self.MonacoEnvironment = { getWorker: () => new EditorWorker() }

loader.config({ monaco })

export { monaco }
