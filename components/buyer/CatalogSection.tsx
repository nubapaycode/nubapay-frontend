import { CATALOG_GRID } from './CatalogItemCard'

interface CatalogSectionProps {
  title: string
  children: React.ReactNode
}

export function CatalogSection({ title, children }: CatalogSectionProps) {
  return (
    <section className="mb-9 md:mb-12">
      <h2
        className="mb-3 text-[17px] font-medium tracking-tight text-[#0A0A0F] md:text-xl"
        style={{ letterSpacing: '-0.02em' }}
      >
        {title}
      </h2>
      <div className={CATALOG_GRID}>{children}</div>
    </section>
  )
}
