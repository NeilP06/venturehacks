import { cn } from '@/lib/utils'

export function Slider({ value, onValueChange, min = 0, max = 100, step = 1, className, ...props }) {
  const current = Array.isArray(value) ? value[0] : value

  return (
    <div className={cn('relative flex items-center w-full', className)}>
      <div className="relative w-full h-2 rounded-full bg-secondary">
        <div
          className="absolute h-full rounded-full bg-primary"
          style={{ width: `${((current - min) / (max - min)) * 100}%` }}
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => onValueChange?.([Number(e.target.value)])}
        className="absolute w-full opacity-0 h-2 cursor-pointer"
        {...props}
      />
      <div
        className="absolute h-4 w-4 rounded-full border-2 border-primary bg-background shadow-sm"
        style={{ left: `calc(${((current - min) / (max - min)) * 100}% - 8px)` }}
      />
    </div>
  )
}
