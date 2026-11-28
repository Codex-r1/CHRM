import SiteShell from "../components/site/SiteShell";
import { FeatureBand, PageIntro } from "../components/site/primitives";
import { ButtonLink } from "../components/ui";
import ContactSections from "../components/home/ContactSections";
import { ROUTES } from "../content/site";

export default function ContactPage() {
  return (
    <SiteShell showContactStrip={false}>
      <PageIntro
        eyebrow="Get in touch"
        title="Connect with the Old Turians"
        lede="Whether you have questions about membership, events, or simply want to reconnect with the Turi community, we're here to help."
      />

      <ContactSections />

      <FeatureBand title="Ready to reconnect with Turi?" spacing="last">
        <p className="ot-body-relaxed">Join thousands of Old Turians who stay connected through our alumni network</p>
        <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <ButtonLink href={ROUTES.membership} variant="accent" size="lg">
            Join now
          </ButtonLink>
          <ButtonLink href={ROUTES.about} variant="secondary" size="lg">
            Learn more
          </ButtonLink>
        </div>
      </FeatureBand>
    </SiteShell>
  );
}
