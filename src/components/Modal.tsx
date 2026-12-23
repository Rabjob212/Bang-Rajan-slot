import { useEffect, useRef, type ReactNode } from 'react'

export function Modal({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className={`panel m-auto bg-transparent text-cream ${wide ? 'w-[1040px] max-w-none' : 'w-[620px]'}`}
    >
      <div className="p-3">
        <h2 className="mb-3 text-3xl text-glow">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
