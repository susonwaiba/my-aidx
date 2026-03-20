export async function copyToClipboard(text: string): Promise<boolean> {
  // Modern API (recommended)
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch (err: any) {
      // fallback below
    }
  }

  // Fallback for older browsers / insecure contexts
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text

    // Prevent scrolling to bottom
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    textarea.style.left = '-9999px'

    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()

    const successful = document.execCommand('copy')
    document.body.removeChild(textarea)

    return successful
  } catch (err: any) {
    return false
  }
}
