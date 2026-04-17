import { build } from 'bun'
import plugin from 'bun-plugin-tailwind'
import path from 'path'

// Helper function to format file sizes
const formatFileSize = (bytes: number): string => {
  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unitIndex = 0

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`
}

export async function buildServer() {
  const start = performance.now()

  // Scan for server file in the project
  const entrypoints = [...new Bun.Glob('server.ts').scanSync('src')]
    .map((a) => path.resolve('src', a))
    .filter((dir) => !dir.includes('node_modules'))
  console.log(
    `📄 Found ${entrypoints.length} server ${entrypoints.length === 1 ? 'file' : 'files'} to process\n`
  )

  // Build all the HTML files
  const result = await build({
    entrypoints,
    outdir: 'dist/server',
    minify: true,
    target: 'bun',
    sourcemap: 'linked',
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
  })

  // Print the results
  const end = performance.now()

  const outputTable = result.outputs.map((output) => ({
    File: path.relative(process.cwd(), output.path),
    Type: output.kind,
    Size: formatFileSize(output.size),
  }))

  console.table(outputTable)
  const buildTime = (end - start).toFixed(2)

  console.log(`\n✅ Build completed in ${buildTime}ms\n`)
}
