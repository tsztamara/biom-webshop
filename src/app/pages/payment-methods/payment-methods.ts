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
  selector: 'app-payment-methods',
  imports: [],
  templateUrl: './payment-methods.html',
  styleUrl: './payment-methods.scss',
})
export class PaymentMethodsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('paymentEmbedHost', { static: true }) private readonly paymentEmbedHost?: ElementRef<HTMLElement>;

  private readonly anchorScriptId = 'barat_script';
  private readonly scriptId = 'fbarat-embed';

  constructor(
    @Inject(PLATFORM_ID) private readonly platformId: object,
    private readonly renderer: Renderer2,
    private readonly seo: SeoService,
  ) {}

  ngOnInit(): void {
    this.seo.update(
      'Fizetési módok – BIOM',
      'A BIOM webshopban elérhető fizetési módok: bankkártyás fizetés SimplePay-jel, átutalás és utánvét.',
      { path: '/fizetesi-modok' },
    );
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.paymentEmbedHost) return;

    this.removeExistingScript();
    this.paymentEmbedHost.nativeElement.textContent = '';

    const anchorScript = this.renderer.createElement('script') as HTMLScriptElement;
    anchorScript.id = this.anchorScriptId;

    const script = this.renderer.createElement('script') as HTMLScriptElement;
    script.src = `${window.location.protocol === 'http:' ? 'http:' : 'https:'}//admin.fogyasztobarat.hu/e-api.js`;
    script.type = 'text/javascript';
    script.id = this.scriptId;
    script.setAttribute('data-id', '1E1D3PR9');
    script.setAttribute('data-type', 'pm');

    this.renderer.appendChild(this.paymentEmbedHost.nativeElement, anchorScript);
    this.paymentEmbedHost.nativeElement.insertBefore(script, anchorScript);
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
