#!/usr/bin/env node
/*
 * Agent guardrails for this repo: turns three AGENTS.md rules into checks that
 * run on every tool call. Claude Code sends the tool call as JSON on stdin.
 * Exit 2 blocks the call and the stderr message goes back to the agent.
 * Exit 0 lets it through. Exit 1 does NOT block, so never use it to say no.
 */
import {existsSync, readFileSync} from 'node:fs'
import {isAbsolute, relative} from 'node:path'

const input = JSON.parse(readFileSync(0, 'utf8'))
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()
const tool = input.tool_name
const args = input.tool_input || {}

function block(rule, msg) {
  process.stderr.write(`Blocked by ${rule}: ${msg}\n`)
  process.exit(2)
}

function rel(p) {
  return (isAbsolute(p) ? relative(root, p) : p).split('\\').join('/')
}

/*
 * Counts useMemo/useCallback calls, skipping ones whose previous line has a
 * "keep-memo:" comment. AGENTS.md allows them for a specific reason (effect
 * dependencies, non-React libraries), and the comment records that reason.
 */
function countMemo(src) {
  const lines = (src || '').split('\n')
  let n = 0
  lines.forEach((line, i) => {
    const hits = line.match(/\buse(Memo|Callback)\s*\(/g)?.length || 0
    if (hits && !(lines[i - 1] || '').includes('keep-memo:')) n += hits
  })
  return n
}

// Rule 1 - AGENTS.md "Legacy Directories": no new files under src/view
if (tool === 'Write' && args.file_path) {
  const file = rel(args.file_path)
  if (file.startsWith('src/view/') && !existsSync(args.file_path)) {
    block(
      'AGENTS.md "Legacy Directories"',
      `${file} is a new file in the legacy src/view folder. Put new code in src/screens, src/components or src/features.`,
    )
  }
}

// Rule 2 - AGENTS.md "React Compiler is Enabled": no new useMemo/useCallback
if ((tool === 'Edit' || tool === 'Write') && /\.(t|j)sx?$/.test(args.file_path || '')) {
  const before =
    tool === 'Edit'
      ? args.old_string
      : existsSync(args.file_path)
        ? readFileSync(args.file_path, 'utf8')
        : ''
  const after = tool === 'Edit' ? args.new_string : args.content
  if (countMemo(after) > countMemo(before)) {
    block(
      'AGENTS.md "React Compiler is Enabled"',
      `this change adds useMemo/useCallback to ${rel(args.file_path)}. The compiler memoizes automatically, so write the plain function or value. If there is a specific reason (effect dependency, non-React library), put a "// keep-memo: <reason>" comment on the line above.`,
    )
  }
}

// Rule 3 - AGENTS.md "DO NOT run these commands": intl runs in CI only
if (tool === 'Bash' && /\bintl:(extract|compile)\b/.test(args.command || '')) {
  block(
    'AGENTS.md "DO NOT run these commands"',
    'intl:extract and intl:compile are handled by the nightly CI job. Do not run them locally.',
  )
}

process.exit(0)
