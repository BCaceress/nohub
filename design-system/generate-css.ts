import * as fs from "fs"
import * as path from "path"
import { tokens } from "./tokens"
import { tokenKeyToCssVar, sidebarKeyToCssVar } from "./utils"

const CSS_PATH = path.join(__dirname, "../app/globals.css")
const START_MARKER = "/* TOKENS:START */"
const END_MARKER = "/* TOKENS:END */"

function generateCssBlock(): string {
  const lines: string[] = []

  // Light mode — :root
  lines.push(":root {")
  for (const [key, value] of Object.entries(tokens.light.colors)) {
    lines.push(`  ${tokenKeyToCssVar(key)}: ${value};`)
  }
  for (const [key, value] of Object.entries(tokens.light.sidebar)) {
    lines.push(`  ${sidebarKeyToCssVar(key)}: ${value};`)
  }
  for (const [key, value] of Object.entries(tokens.radius)) {
    lines.push(`  --radius-${key}: ${value};`)
  }
  lines.push("  --radius: 0.625rem;")
  lines.push("}")

  lines.push("")

  // Dark mode — .dark
  lines.push(".dark {")
  for (const [key, value] of Object.entries(tokens.dark.colors)) {
    lines.push(`  ${tokenKeyToCssVar(key)}: ${value};`)
  }
  for (const [key, value] of Object.entries(tokens.dark.sidebar)) {
    lines.push(`  ${sidebarKeyToCssVar(key)}: ${value};`)
  }
  lines.push("}")

  return lines.join("\n")
}

const cssBlock = generateCssBlock()
const isCheck = process.argv.includes("--check")

if (!fs.existsSync(CSS_PATH)) {
  if (isCheck) {
    console.error("❌ globals.css não encontrado")
    process.exit(1)
  }
  fs.writeFileSync(CSS_PATH, `${START_MARKER}\n${cssBlock}\n${END_MARKER}\n`)
  console.log("✅ globals.css criado com tokens")
  process.exit(0)
}

const current = fs.readFileSync(CSS_PATH, "utf-8")
const startIdx = current.indexOf(START_MARKER)
const endIdx = current.indexOf(END_MARKER)

const newBlock = `${START_MARKER}\n${cssBlock}\n${END_MARKER}`

if (startIdx === -1 || endIdx === -1) {
  if (isCheck) {
    console.error("❌ Marcadores não encontrados no globals.css")
    process.exit(1)
  }
  fs.writeFileSync(CSS_PATH, current + "\n" + newBlock)
  console.log("✅ Tokens inseridos no globals.css")
  process.exit(0)
}

const existingBlock = current.slice(startIdx, endIdx + END_MARKER.length)

if (isCheck) {
  if (existingBlock === newBlock) {
    console.log("✅ globals.css está sincronizado com tokens.ts")
    process.exit(0)
  } else {
    console.error("❌ globals.css desincronizado — rode: npm run tokens")
    process.exit(1)
  }
}

const updated = current.slice(0, startIdx) + newBlock + current.slice(endIdx + END_MARKER.length)
fs.writeFileSync(CSS_PATH, updated)
console.log("✅ Tokens atualizados no globals.css")
