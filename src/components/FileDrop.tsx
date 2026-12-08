import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { UploadSimple } from '@phosphor-icons/react'

interface FileDropProps {
  accept: string
  label: string
  hint: string
  onFile: (file: File) => void
  disabled?: boolean
  icon?: ReactNode
}

/**
 * Keyboard-accessible file picker with drag and drop. The real input stays in
 * the DOM so screen readers and mobile pickers behave normally.
 */
export function FileDrop({ accept, label, hint, onFile, disabled = false, icon }: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (file) onFile(file)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    handleFiles(event.dataTransfer.files)
  }

  return (
    <div
      className="file-drop"
      data-dragging={dragging}
      data-disabled={disabled}
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <span className="file-drop-icon" aria-hidden="true">
        {icon ?? <UploadSimple size={22} />}
      </span>
      <div className="file-drop-text">
        <strong>{label}</strong>
        <small>{hint}</small>
      </div>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
      >
        Choose file
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="visually-hidden"
        onChange={(event) => {
          handleFiles(event.target.files)
          event.target.value = ''
        }}
        disabled={disabled}
        tabIndex={-1}
      />
    </div>
  )
}
