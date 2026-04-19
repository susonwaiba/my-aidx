import { useCallback, useRef, useState } from 'react'

export function useFileAttachment() {
  const [files, setFiles] = useState<File[]>([])
  const uploadInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const newFiles = Array.from(event.target.files)
      setFiles((prev) => [...prev, ...newFiles])
    }
  }, [])

  const handleRemoveFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
    if (uploadInputRef?.current) {
      uploadInputRef.current.value = ''
    }
  }, [])

  const clearFiles = useCallback(() => {
    setFiles([])
    if (uploadInputRef?.current) {
      uploadInputRef.current.value = ''
    }
  }, [])

  return {
    files,
    setFiles,
    uploadInputRef,
    handleFileChange,
    handleRemoveFile,
    clearFiles,
  }
}