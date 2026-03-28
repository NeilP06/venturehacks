import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import { X } from '@phosphor-icons/react'

export function Sheet({ open, onClose, children, className }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose?.() }
    if (open) document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      <div
        className={cn(
          'fixed right-0 top-0 z-50 h-full w-[520px] bg-card border-l border-border shadow-2xl slide-in-right flex flex-col',
          className,
        )}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-sm p-1 text-muted-foreground hover:text-foreground transition-colors z-10"
        >
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </>
  )
}

export function SheetHeader({ children, className }) {
  return <div className={cn('p-6 pb-4 border-b border-border', className)}>{children}</div>
}

export function SheetTitle({ children, className }) {
  return <h2 className={cn('text-base font-semibold text-foreground', className)}>{children}</h2>
}

export function SheetContent({ children, className }) {
  return <div className={cn('flex-1 overflow-y-auto', className)}>{children}</div>
}
