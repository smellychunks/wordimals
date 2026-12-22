import { MAX_WORD_LENGTH, MIN_WORD_LENGTH } from '../../constants/buckets'

type Range = { min: number; max: number }

type Props = {
  value: Range
  onChange: (range: Range) => void
  disabled?: boolean
}

const STOPS = Array.from(
  { length: MAX_WORD_LENGTH - MIN_WORD_LENGTH + 1 },
  (_, i) => MIN_WORD_LENGTH + i
)
const span = MAX_WORD_LENGTH - MIN_WORD_LENGTH

// Two-handle slider for the shortest and longest word length. Both handles on
// the same stop means every word has exactly that length.
export const LengthSlider = ({ value, onChange, disabled }: Props) => {
  const pct = (n: number) => ((n - MIN_WORD_LENGTH) / span) * 100
  // When the handles overlap, the one that can still move must be on top.
  const minOnTop = value.min === value.max && value.min === MAX_WORD_LENGTH

  return (
    <div>
      <div className="relative mx-0 h-8">
        <div className="absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gray-300 dark:bg-slate-600">
          <div
            className="absolute h-full rounded-full bg-green-500"
            style={{
              left: `${pct(value.min)}%`,
              width: `${pct(value.max) - pct(value.min)}%`,
            }}
          />
        </div>
        <input
          type="range"
          className="len-range"
          aria-label="Shortest word length"
          min={MIN_WORD_LENGTH}
          max={MAX_WORD_LENGTH}
          step={1}
          disabled={disabled}
          value={value.min}
          style={{ zIndex: minOnTop ? 3 : 2 }}
          onChange={(e) =>
            onChange({
              min: Math.min(Number(e.target.value), value.max),
              max: value.max,
            })
          }
        />
        <input
          type="range"
          className="len-range"
          aria-label="Longest word length"
          min={MIN_WORD_LENGTH}
          max={MAX_WORD_LENGTH}
          step={1}
          disabled={disabled}
          value={value.max}
          style={{ zIndex: minOnTop ? 2 : 3 }}
          onChange={(e) =>
            onChange({
              min: value.min,
              max: Math.max(Number(e.target.value), value.min),
            })
          }
        />
      </div>
      <div className="mx-3 mt-1 flex justify-between text-xs text-gray-500 dark:text-gray-300">
        {STOPS.map((n) => (
          <span
            key={n}
            className={
              n >= value.min && n <= value.max
                ? 'w-0 text-center font-semibold text-gray-900 dark:text-white'
                : 'w-0 text-center'
            }
          >
            <span className="relative -left-2 inline-block w-4">{n}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
