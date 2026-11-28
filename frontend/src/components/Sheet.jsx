export function Sheet({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div className="max-h-[78vh] w-full max-w-[480px] overflow-auto rounded-t-2xl bg-[var(--sheet)] px-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--line)]" />
        {title && <div className="px-3 py-2 text-center text-sm font-semibold">{title}</div>}
        {children}
      </div>
    </div>
  )
}

export function SheetButton({ danger = false, onClick, children }) {
  return (
    <button onClick={onClick} className={`block w-full rounded-xl px-3 py-3 text-center text-[15px] font-medium ${danger ? 'text-[var(--danger)]' : ''}`}>
      {children}
    </button>
  )
}
