import Image from "next/image";
import SiteShell from "../components/site/SiteShell";
import { Section } from "../components/site/primitives";
import AboutSections from "../components/home/AboutSections";

export default function AboutPage() {
  return (
    <SiteShell>
      {/* Hero */}
      <Section spacing="none" style={{ paddingTop: "var(--space-3)" }}>
        <div className="ot-media ot-media--banner" style={{ minHeight: 320 }}>
          <Image src="/turi1.jpg" alt="Aerial view of St Andrew's Turi campus" fill priority sizes="(max-width: 1200px) 100vw, 1152px" style={{ objectFit: "cover" }} />
          <div style={{ position: "absolute", left: 0, bottom: 0, background: "#fff", padding: "var(--space-4) var(--space-8) 0 0" }}>
            <h1 className="ot-display-lg">About Turi</h1>
          </div>
        </div>
      </Section>

      <AboutSections last />
    </SiteShell>
  );
}
