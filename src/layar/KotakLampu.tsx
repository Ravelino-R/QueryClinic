import { useState, type ReactNode, type Ref } from 'react'

/** Kotak lampu tempat film dijepit. Ngengatnya hiasan: tertarik cahaya, dan kabur kalau disentuh. */
export function KotakLampu({ label, ref, children }: { label: string; ref?: Ref<HTMLElement>; children: ReactNode }) {
  const [kabur, setKabur] = useState(false)
  return (
    <section className="kotaklampu" aria-label={label} ref={ref}>
      <div className="film-film">{children}</div>
      <div className={`ngengat${kabur ? ' kabur' : ''}`} aria-hidden="true" onPointerDown={() => setKabur(true)} onAnimationEnd={(e) => { if (e.animationName === 'kabur') setKabur(false) }}>
        <svg viewBox="0 0 40 30"><g className="sayap"><path d="M19 14C12 0 1 2 3 11c1 5 9 6 16 5C11 17 7 21 10 25c4 4 9-3 9-8Z" /></g><g className="sayap kanan"><path d="M21 14C28 0 39 2 37 11c-1 5-9 6-16 5 8 1 12 5 9 9-4 4-9-3-9-8Z" /></g><path className="badan" d="M20 10v13M19 10l-4-6M21 10l4-6" /></svg>
      </div>
    </section>
  )
}
