import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-primary/10 text-primary border border-primary/20',
  secondary: 'bg-secondary text-secondary-foreground border border-border',
  destructive: 'bg-destructive/10 text-red-400 border border-destructive/20',
  outline: 'border border-border text-foreground',
  orange: 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
  green: 'bg-green-500/15 text-green-400 border border-green-500/30',
  yellow: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30',
  red: 'bg-red-500/15 text-red-400 border border-red-500/30',
  strong: 'bg-green-500/15 text-green-400 border border-green-500/30',
  possible: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30',
  unlikely: 'bg-red-500/15 text-red-400 border border-red-500/30',
}

export function Badge({ className, variant = 'default', children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide',
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
