export function Avatar({ src, name = '', size = 40, className = '' }) {
  const letter = (name || '?').trim().slice(0, 1).toUpperCase()
  if (!src) {
    return (
      <div className={`grid shrink-0 place-items-center rounded-full bg-neutral-700 font-semibold text-white ${className}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>
        {letter}
      </div>
    )
  }
  return <img src={src} alt="" className={`shrink-0 rounded-full object-cover bg-neutral-800 ${className}`} style={{ width: size, height: size }} />
}
