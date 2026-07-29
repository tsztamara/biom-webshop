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
  selector: 'app-delivery-methods',
  imports: [],
  templateUrl: './delivery-methods.html',
  styleUrl: './delivery-methods.scss',
})
export class DeliveryMethodsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('deliveryEmbedHost', { static: true }) private readonly deliveryEmbedHost?: ElementRef<HTMLElement>;

  private readonly anchorScriptId = 'barat_script';
  private readonly scriptId = 'fbarat-embed';

  constructor(
    @Inject(PLATFORM_ID) private readonly platformId: object,
    private readonly renderer: Renderer2,
    private readonly seo: SeoService,
  ) {}

  ngOnInit(): void {
    this.seo.update(
      'Szállítási módok – BIOM',
      'A BIOM webshop szállítási módjai, MPL átvételi lehetőségek és személyes átvételi információk.',
      { path: '/szallitasi-modok' },
    );
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.deliveryEmbedHost) return;

    this.removeExistingScript();
    this.deliveryEmbedHost.nativeElement.textContent = '';

    const anchorScript = this.renderer.createElement('script') as HTMLScriptElement;
    anchorScript.id = this.anchorScriptId;

    const script = this.renderer.createElement('script') as HTMLScriptElement;
    script.src = `${window.location.protocol === 'http:' ? 'http:' : 'https:'}//admin.fogyasztobarat.hu/e-api.js`;
    script.type = 'text/javascript';
    script.id = this.scriptId;
    script.setAttribute('data-id', '1E1D3PR9');
    script.setAttribute('data-type', 'dm');

    this.renderer.appendChild(this.deliveryEmbedHost.nativeElement, anchorScript);
    this.deliveryEmbedHost.nativeElement.insertBefore(script, anchorScript);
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
