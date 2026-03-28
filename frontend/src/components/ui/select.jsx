import { cn } from '@/lib/utils'
import { CaretDown } from '@phosphor-icons/react'

export function Select({ value, onValueChange, children, className, ...props }) {
  return (
    <div className={cn('relative', className)}>
      <select
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        className={cn(
          'w-full appearance-none rounded-md border border-border bg-input px-3 py-2 pr-8 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer',
        )}
        {...props}
      >
        {children}
      </select>
      <CaretDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  )
}

export function SelectItem({ value, children }) {
  return <option value={value}>{children}</option>
}
