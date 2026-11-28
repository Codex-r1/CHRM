import Image from "next/image";
import { buttonClassName } from "../ui";
import { AutoGrid } from "./primitives";
import { currentGatherings } from "../../content/site";

/**
 * The society's flagship gatherings, with RSVP links to the school's events site.
 * Renders nothing once every gathering has passed.
 */
export default function FeaturedGatherings({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const gatherings = currentGatherings();
  if (gatherings.length === 0) return null;
  const Title = headingLevel === 2 ? "h3" : "h4";

  return (
    <AutoGrid min={340} gap="var(--space-12) var(--space-8)" as="ul" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {gatherings.map((g) => (
        <li key={g.id} className="ot-stack" style={{ gap: "var(--space-5)", minWidth: 0 }}>
          <div className="ot-media ot-media--square">
            <Image src={g.image} alt={g.imageAlt} fill sizes="(max-width: 767px) 100vw, 50vw" style={{ objectFit: "cover" }} />
          </div>
          <div className="ot-stack" style={{ gap: "var(--space-1)" }}>
            <Title className="ot-h3" style={{ margin: 0 }}>
              {g.title}
            </Title>
            {g.edition && <span className="ot-dense ot-muted">{g.edition}</span>}
          </div>
          <dl className="ot-dl" style={{ margin: 0 }}>
            <div>
              <dt>When</dt>
              <dd>{g.when}</dd>
            </div>
            <div>
              <dt>Where</dt>
              <dd>{g.where}</dd>
            </div>
          </dl>
          <p className="ot-body" style={{ margin: 0 }}>
            {g.blurb}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)", flexWrap: "wrap" }}>
            <a href={g.rsvpUrl} target="_blank" rel="noopener noreferrer" className={buttonClassName({ size: "lg" })}>
              RSVP
              <span className="ot-sr-only"> for {g.title} (opens the school&rsquo;s events site in a new tab)</span>
            </a>
            <span className="ot-caption">Opens the school&rsquo;s events site</span>
          </div>
        </li>
      ))}
    </AutoGrid>
  );
}
