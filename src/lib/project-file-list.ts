/**
 * Shape stored in `Project.fileList` after a filesystem sync for LOCAL/CODE projects.
 * Paths are relative to the project root only (never absolute).
 */
export interface ProjectFileListPayload {
  syncedAt: string
  /** Project-relative paths using forward slashes; never absolute filesystem paths. */
  paths: string[]
  /** Present when the directory could not be fully scanned. */
  error?: string
}
