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
  selector: 'app-aszf',
  imports: [],
  templateUrl: './aszf.html',
  styleUrl: './aszf.scss',
})
export class Aszf implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('aszfEmbedHost', { static: true }) private readonly aszfEmbedHost?: ElementRef<HTMLElement>;

  private readonly anchorScriptId = 'barat_script';
  private readonly scriptId = 'fbarat-embed';

  constructor(
    @Inject(PLATFORM_ID) private readonly platformId: object,
    private readonly renderer: Renderer2,
    private readonly seo: SeoService,
  ) {}

  ngOnInit(): void {
    this.seo.update(
      'Általános szerződési feltételek – BIOM',
      'A BIOM webshop általános szerződési feltételei, rendelési és vásárlási információi.',
      { path: '/aszf' },
    );
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.aszfEmbedHost) return;

    this.removeExistingScript();
    this.aszfEmbedHost.nativeElement.textContent = '';

    const anchorScript = this.renderer.createElement('script') as HTMLScriptElement;
    anchorScript.id = this.anchorScriptId;

    const script = this.renderer.createElement('script') as HTMLScriptElement;
    script.src = `${window.location.protocol === 'http:' ? 'http:' : 'https:'}//admin.fogyasztobarat.hu/e-api.js`;
    script.type = 'text/javascript';
    script.id = this.scriptId;
    script.setAttribute('data-id', '1E1D3PR9');
    script.setAttribute('data-type', 'aszf');

    this.renderer.appendChild(this.aszfEmbedHost.nativeElement, anchorScript);
    this.aszfEmbedHost.nativeElement.insertBefore(script, anchorScript);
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
