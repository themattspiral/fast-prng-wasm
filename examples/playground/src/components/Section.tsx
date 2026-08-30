import type { ReactNode } from 'react';

interface SectionProps {
  /** Pillar marker shown in the badge, e.g. "①" or "⑤". */
  badge: string;
  title: string;
  /** One-line framing shown under the title. */
  tagline: string;
  /** Longer supporting copy shown in the section header. */
  children?: ReactNode;
  /** The interactive body of the section. */
  body: ReactNode;
  /** Adds the muted "educational aside" treatment (used by the quality section). */
  aside?: boolean;
}

export function Section({ badge, title, tagline, children, body, aside = false }: SectionProps) {
  return (
    <section className={aside ? 'section section--aside' : 'section'}>
      <header className="section__header">
        <span className="section__badge" aria-hidden="true">{badge}</span>
        <div>
          <h2 className="section__title">{title}</h2>
          <p className="section__tagline">{tagline}</p>
          {children}
        </div>
      </header>
      <div className="section__body">{body}</div>
    </section>
  );
}
