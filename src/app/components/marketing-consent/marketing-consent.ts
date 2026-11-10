import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MetaPixelService } from '../../services/meta-pixel';

@Component({
  selector: 'app-marketing-consent',
  imports: [RouterLink],
  template: `
    @if (pixel.settingsOpen()) {
      <section class="consent-panel" aria-labelledby="marketing-consent-title">
        <h2 id="marketing-consent-title">Süti beállítások</h2>
        <p>A működéshez szükséges tároláson felül, az engedélyeddel a Meta Pixelt is használjuk az oldalmegtekintések és vásárlások mérésére, valamint személyre szabott Facebook- és Instagram-hirdetésekhez. Az adatok címzettje a Meta. A hozzájárulás bármikor visszavonható a Süti beállítások gombbal.</p>
        <p><a routerLink="/cookies">Süti tájékoztató</a> · <a routerLink="/adatkezeles">Adatkezelés</a></p>
        <div class="actions">
          <button type="button" (click)="pixel.setConsent(false)">Csak a szükségesek</button>
          <button type="button" (click)="pixel.setConsent(true)">Marketing sütik elfogadása</button>
        </div>
      </section>
    } @else {
      <button type="button" class="settings" (click)="pixel.settingsOpen.set(true)">Süti beállítások</button>
    }
  `,
  styles: [`
    :host { position: relative; z-index: 1100; }
    .consent-panel { position: fixed; bottom: 16px; left: 16px; right: 16px; max-width: 640px; max-height: calc(100dvh - 32px); overflow: auto; padding: 24px; border: 1px solid #d7cdbb; border-radius: 16px; background: #faf8f4; color: #302c24; box-shadow: 0 6px 32px #0003; }
    h2 { font-size: 1.25rem; margin: 0 0 12px; }
    p { font-size: .9rem; line-height: 1.5; }
    a { color: inherit; text-decoration: underline; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; }
    button { cursor: pointer; padding: 10px 14px; border: 1px solid #645c43; border-radius: 8px; background: #fff; color: #302c24; font: inherit; }
    button:focus-visible { outline: 3px solid #645c43; outline-offset: 3px; }
    .settings { position: fixed; bottom: 8px; left: 8px; font-size: .75rem; }
  `],
})
export class MarketingConsentComponent {
  readonly pixel = inject(MetaPixelService);
}
