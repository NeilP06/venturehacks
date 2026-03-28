import { cn } from '@/lib/utils'
import { Check } from '@phosphor-icons/react'

export function Checkbox({ checked, onCheckedChange, id, className, ...props }) {
  return (
    <button
      id={id}
      role="checkbox"
      aria-checked={checked}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'h-4 w-4 shrink-0 rounded-sm border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer',
        checked ? 'bg-primary border-primary' : 'bg-transparent',
        className,
      )}
      {...props}
    >
      {checked && <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />}
    </button>
  )
}
