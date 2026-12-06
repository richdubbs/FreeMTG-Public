/**
 * About (branding slot 8, docs/design/m8-client.md screen 10): logo, creator credit, Donate, the full Fan Content disclaimer, MIT license and
 * third-party notices.
 */
import { ScreenHeader } from '../app/ScreenHeader';
import { CREATOR_CREDIT, FAN_CONTENT_POLICY_URL } from '../branding/brand';
import { AppTitle, Disclaimer, DonateLink } from '../branding/Branding';
import { Logo3D } from '../branding/Logo3D';
import './screens.css';

export function AboutScreen() {
  return (
    <div className="screen about">
      <ScreenHeader title="About" />
      <section className="hud-panel about-credits" aria-label="Credits">
        <Logo3D size={112} track="window" />
        <div className="about-credits-text">
          <h2>
            <AppTitle />
          </h2>
          <p>{CREATOR_CREDIT}</p>
          <p>Free and open source. No ads, no paid tiers, no accounts. Donations unlock nothing.</p>
          <DonateLink />
        </div>
      </section>
      <section className="hud-panel" aria-label="Fan Content">
        <h2>Fan Content</h2>
        <Disclaimer />
        <p>FreeMTG is not affiliated with, endorsed by, or sponsored by Wizards of the Coast.</p>
        <p>
          <a href={FAN_CONTENT_POLICY_URL} target="_blank" rel="noopener noreferrer">
            Wizards of the Coast Fan Content Policy
          </a>
        </p>
      </section>
      <section className="hud-panel" aria-label="Licenses">
        <h2>Licenses</h2>
        <p>FreeMTG&apos;s code is licensed under the MIT License, copyright © 2026 DigiDice LLC.</p>
        <p>
          The MIT License does not cover Wizards of the Coast&apos;s intellectual property (card names, card text, card art, mana and set symbols, logos,
          the Comprehensive Rules text). The DigiDice name, logos and card back belong to DigiDice LLC and are not licensed under the MIT License.
        </p>
        <ul>
          <li>
            <a href="/legal/LICENSE.txt" target="_blank" rel="noopener">
              MIT License
            </a>
          </li>
          <li>
            <a href="/legal/NOTICE.txt" target="_blank" rel="noopener">
              Notice
            </a>
          </li>
          <li>
            <a href="/legal/THIRD_PARTY_NOTICES.md" target="_blank" rel="noopener">
              Third-party notices
            </a>
          </li>
          <li>
            <a href="/brand/README.md" target="_blank" rel="noopener">
              DigiDice brand assets notice
            </a>
          </li>
        </ul>
      </section>
    </div>
  );
}
