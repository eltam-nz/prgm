import { Icon } from './Icon'

const PASTELS = ['var(--accent)', 'var(--peach)', 'var(--lilac)', 'var(--butter)', 'var(--sky)', 'var(--rose)']

/** Each workout keeps its pastel wherever it is listed. */
export function WorkoutTile({ index }: { index: number }) {
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-on-accent"
      style={{ background: PASTELS[index % PASTELS.length] }}>
      <Icon name="barbell" size={24} />
    </span>
  )
}
