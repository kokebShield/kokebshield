import frictionCards from '../../../../../packages/content/friction-cards.json';
import rightsCards from '../../../../../packages/content/rights-cards.json';
import techAbuseItems from '../../../../../packages/content/tech-abuse.json';

export function RightsPage() {
  const sections = [
    { heading: 'Rights information (Draft)', items: rightsCards },
    { heading: 'Digital safety & tech-facilitated abuse (Draft)', items: techAbuseItems },
    { heading: 'Service access friction cards (Draft)', items: frictionCards },
  ];

  return (
    <section aria-label="Rights and digital safety">
      <div className="banner-row">
        <span className="badge warn">Draft, not reviewed</span>
      </div>
      <h1>Rights, digital safety &amp; practical guides</h1>
      <p className="notice">
        Plain-language information only — not legal or clinical advice. All items below are marked
        for domain-expert review.
      </p>

      {sections.map((section) => (
        <div key={section.heading}>
          <h2>{section.heading}</h2>
          <div className="grid-2">
            {section.items.map((item) => (
              <article key={item.id} className="panel">
                <span className="badge warn">
                  {item.status === 'draft' ? 'Draft, not reviewed' : 'Reviewed'}
                </span>
                <h2>{item.title}</h2>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
