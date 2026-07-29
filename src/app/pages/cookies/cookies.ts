import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Inject,
  OnInit,
  OnDestroy,
  PLATFORM_ID,
  Renderer2,
  ViewChild,
} from '@angular/core';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-cookies',
  imports: [],
  templateUrl: './cookies.html',
  styleUrl: './cookies.scss',
})
export class Cookies implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('cookiesEmbedHost', { static: true }) private readonly cookiesEmbedHost?: ElementRef<HTMLElement>;

  private readonly anchorScriptId = 'barat_script';
  private readonly scriptId = 'fbarat-embed';

  constructor(
    @Inject(PLATFORM_ID) private readonly platformId: object,
    private readonly renderer: Renderer2,
    private readonly seo: SeoService,
  ) {}

  ngOnInit(): void {
    this.seo.update(
      'Cookie tájékoztató – BIOM',
      'A BIOM webshop cookie tájékoztatója és a weboldal működéséhez használt sütik leírása.',
      { path: '/cookies' },
    );
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.cookiesEmbedHost) return;

    this.removeExistingScript();
    this.cookiesEmbedHost.nativeElement.textContent = '';

    const anchorScript = this.renderer.createElement('script') as HTMLScriptElement;
    anchorScript.id = this.anchorScriptId;

    const script = this.renderer.createElement('script') as HTMLScriptElement;
    script.src = `${window.location.protocol === 'http:' ? 'http:' : 'https:'}//admin.fogyasztobarat.hu/e-api.js`;
    script.type = 'text/javascript';
    script.id = this.scriptId;
    script.setAttribute('data-id', '1E1D3PR9');
    script.setAttribute('data-type', 'cookie');

    this.renderer.appendChild(this.cookiesEmbedHost.nativeElement, anchorScript);
    this.cookiesEmbedHost.nativeElement.insertBefore(script, anchorScript);
  }

  ngOnDestroy(): void {
    this.removeExistingScript();
  }

  private removeExistingScript(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    document.getElementById(this.scriptId)?.remove();
    document.getElementById(this.anchorScriptId)?.remove();
  }
}
