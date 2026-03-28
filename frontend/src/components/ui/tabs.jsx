import { cn } from '@/lib/utils'

export function Tabs({ value, onValueChange, children, className, ...props }) {
  return (
    <div className={cn('', className)} data-value={value} {...props}>
      {typeof children === 'function' ? children({ value, onValueChange }) : children}
    </div>
  )
}

export function TabsList({ children, className, ...props }) {
  return (
    <div
      className={cn(
        'inline-flex h-9 items-center gap-1 rounded-lg bg-muted p-1',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function TabsTrigger({ value, activeValue, onValueChange, children, className, ...props }) {
  const isActive = value === activeValue
  return (
    <button
      onClick={() => onValueChange?.(value)}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-all focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        isActive
          ? 'bg-background text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
