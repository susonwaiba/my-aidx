import React from 'react'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import remarkGfm from 'remark-gfm'
import { Copy, Check } from 'lucide-react'
import { useTheme } from '@/components/theme-provider/theme-provider'

interface MarkdownRendererProps {
  content: string
  className?: string
}

// Function to preprocess markdown content
const preprocessMarkdown = (content: string): string => {
  return content
    // Convert bullet points (•) to proper markdown list items
    .replace(/^[ \t]*•[ \t]+/gm, '- ')
    // Convert other bullet point variations
    .replace(/^[ \t]*[•▪▫◦‣⁃][ \t]+/gm, '- ')
    // Ensure proper spacing for list items
    .replace(/^[ \t]*-[ \t]+/gm, '- ')
}

export function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null)
  const { theme } = useTheme()

  // Preprocess the content
  const processedContent = preprocessMarkdown(content)

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCode(text)
      setTimeout(() => setCopiedCode(null), 2000)
    } catch (err) {
      console.error('Failed to copy text: ', err)
    }
  }

  // Choose theme based on current mode
  // For system theme, we need to check if the document has the 'dark' class
  const isDarkMode = theme === 'dark' || (theme === 'system' && document.documentElement.classList.contains('dark'))
  const syntaxTheme = isDarkMode ? oneDark : oneLight

  // Debug logging
  console.log('MarkdownRenderer theme:', { theme, isDarkMode, hasDarkClass: document.documentElement.classList.contains('dark') })

  return (
    <div className={`prose prose-sm dark:prose-invert max-w-none ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '')
            const language = match ? match[1] : ''
            
            if (inline) {
              return (
                <code
                  className="px-1.5 py-0.5 bg-muted text-foreground rounded text-sm font-mono"
                  {...props}
                >
                  {children}
                </code>
              )
            }

            const codeText = String(children).replace(/\n$/, '')
            const isCopied = copiedCode === codeText

            return (
              <div className="my-4">
                <div className="relative">
                  {/* Header with language and copy button */}
                  <div className="flex items-center justify-between px-4 py-2 bg-muted/50 border border-border/50 rounded-t-lg">
                    <span className="text-xs font-mono text-muted-foreground uppercase">
                      {language || 'text'}
                    </span>
                    <button
                      onClick={() => copyToClipboard(codeText)}
                      className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors rounded"
                      title="Copy code"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  
                  {/* Code block */}
                  <SyntaxHighlighter
                    style={syntaxTheme}
                    language={language}
                    PreTag="div"
                    className="rounded-b-lg border-x border-b border-border/50"
                    customStyle={{
                      margin: 0,
                      borderRadius: '0 0 0.5rem 0.5rem',
                      fontSize: '0.875rem',
                      lineHeight: '1.5',
                    } as any}
                    {...props}
                  >
                    {codeText}
                  </SyntaxHighlighter>
                </div>
              </div>
            )
          },
          // Custom styling for headings
          h1: ({ children }: any) => (
            <h1 className="text-2xl font-bold mb-4 mt-6 first:mt-0">{children}</h1>
          ),
          h2: ({ children }: any) => (
            <h2 className="text-xl font-semibold mb-3 mt-5">{children}</h2>
          ),
          h3: ({ children }: any) => (
            <h3 className="text-lg font-medium mb-2 mt-4">{children}</h3>
          ),
          h4: ({ children }: any) => (
            <h4 className="text-base font-medium mb-2 mt-3">{children}</h4>
          ),
          // Custom styling for lists
          ul: ({ children }: any) => (
            <ul className="list-disc list-inside space-y-1 mb-4">{children}</ul>
          ),
          ol: ({ children }: any) => (
            <ol className="list-decimal list-inside space-y-1 mb-4">{children}</ol>
          ),
          // Custom styling for paragraphs
          p: ({ children }: any) => (
            <p className="mb-3 leading-relaxed">{children}</p>
          ),
          // Custom styling for blockquotes
          blockquote: ({ children }: any) => (
            <blockquote className="border-l-4 border-primary/30 pl-4 italic text-muted-foreground mb-4">
              {children}
            </blockquote>
          ),
          // Custom styling for tables
          table: ({ children }: any) => (
            <div className="overflow-x-auto mb-4">
              <table className="min-w-full border-collapse border border-border">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }: any) => (
            <thead className="bg-muted">{children}</thead>
          ),
          th: ({ children }: any) => (
            <th className="border border-border px-3 py-2 text-left font-medium">
              {children}
            </th>
          ),
          td: ({ children }: any) => (
            <td className="border border-border px-3 py-2">{children}</td>
          ),
          // Custom styling for links
          a: ({ href, children }: any) => (
            <a
              href={href}
              className="text-primary hover:underline underline-offset-2"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
          // Custom styling for strong text
          strong: ({ children }: any) => (
            <strong className="font-semibold">{children}</strong>
          ),
          // Custom styling for emphasis
          em: ({ children }: any) => (
            <em className="italic">{children}</em>
          ),
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  )
} 