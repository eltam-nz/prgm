import { useEffect, useId, useRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from './Icon'
import type { IconName } from './Icon'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent',
  secondary: 'border border-line-strong bg-bg text-ink hover:bg-surface',
  quiet: 'text-accent hover:bg-accent-soft',
  danger: 'text-danger hover:bg-surface',
}
export const buttonClass = (variant: Variant = 'primary') =>
  `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-4 text-base font-semibold disabled:opacity-45 ${VARIANTS[variant]}`

export function Button({ variant, className = '', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />
}

export function IconButton({ icon, label, className = '', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...props}
      className={`grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink disabled:opacity-30 ${className}`}>
      <Icon name={icon} size={20} />
    </button>
  )
}

export function PageTitle({ children, sub, action, back }:
  { children: ReactNode; sub?: ReactNode; action?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-5 pt-2">
      {back && (
        <Link to={back.to} className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 text-muted hover:text-ink">
          <Icon name="back" size={18} />{back.label}
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-bold wrap-anywhere">{children}</h1>
          {sub && <p className="mt-0.5 text-muted">{sub}</p>}
        </div>
        {action}
      </div>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[15px] font-medium">{label}</label>
      {children(id)}
    </div>
  )
}

export function Segmented<T extends string>({ label, options, value, onChange }:
  { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-surface p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-10 flex-1 rounded-md px-3 text-[15px] font-medium ${
            o.value === value ? 'bg-bg text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Mount it to open it; unmount it to close it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      className="m-auto w-[calc(100%-24px)] max-w-md rounded-2xl border border-line bg-bg p-0 text-ink backdrop:bg-black/50">
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-2">
          <h2 id={titleId} className="pt-2 text-xl leading-snug font-bold">{title}</h2>
          <IconButton icon="close" label="Close" onClick={onClose} className="-mt-0.5 -mr-2" />
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, body, action, danger, onConfirm, onClose, cancel = 'Cancel' }: {
  title: string; body: ReactNode; action: string; cancel?: string; danger?: boolean
  onConfirm: () => void; onClose: () => void
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="mb-5 text-muted">{body}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>{cancel}</Button>
        <Button onClick={onConfirm} className={danger ? 'bg-danger!' : ''}>{action}</Button>
      </div>
    </Dialog>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="my-3 text-danger">{children}</p>
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl bg-surface px-5 py-10 text-center text-muted">
      <p>{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function NotFound({ what }: { what: string }) {
  return (
    <Empty action={<Link to="/" className={buttonClass('secondary')}>Go to Train</Link>}>
      This {what} doesn’t exist.
    </Empty>
  )
}
