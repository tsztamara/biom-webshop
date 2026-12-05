import { AfterViewChecked, AfterViewInit, Component, computed, effect, ElementRef, inject, input, OnDestroy, output, signal, ViewChild, ViewEncapsulation } from '@angular/core';
import { Map as MapLibreMap, Marker, NavigationControl, LngLatBounds, getVersion, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import { CheckoutService, MplPoint, PickupPoint, PickupPointProvider } from '../../services/checkout';
import { normalizeGlsDeliveryPoint } from '../../models/gls-shipping';
import { MPL_PICKUP_MAX_KG } from '../../utils/shipping-limits';

export type ShippingCategory = 'home-delivery' | 'pickup-point' | 'personal-pickup';
export type HomeDeliveryCarrier = 'mpl' | 'gls';
export type PickupFilter = 'all' | 'mpl-post-office' | 'mpl-parcel-shop' | 'mpl-locker' | 'gls-parcel-shop' | 'gls-locker';

export interface ShippingSelection {
  category: ShippingCategory;
  carrier?: HomeDeliveryCarrier | PickupPointProvider;
}

interface GlsDirectoryItem {
  id: string;
  name: string;
  type: 'parcel-shop' | 'parcel-locker';
  contact: { countryCode: string; postalCode: string; city: string; address: string };
  location?: [number, number];
}

@Component({
  selector: 'app-gls-preview',
  encapsulation: ViewEncapsulation.None,
  template: `
    <section class="shipping-picker" aria-labelledby="shipping-picker-title">
      <h2 id="shipping-picker-title">Szállítás</h2>
      <p class="shipping-intro">Válaszd ki, hogyan szeretnéd átvenni a rendelésed.</p>

      <div class="shipping-categories" role="radiogroup" aria-label="Szállítási mód">
        @for (option of categories; track option.category) {
          <button type="button" class="shipping-category" [class.selected]="category() === option.category" [attr.aria-pressed]="category() === option.category" (click)="selectCategory(option.category)">
            <span class="category-icon" aria-hidden="true"><i [class]="'bi ' + option.icon"></i></span>
            <span><strong>{{ option.label }}</strong><small>{{ option.description }}</small></span>
            <i class="bi bi-chevron-down category-chevron" aria-hidden="true"></i>
          </button>

          @if (category() === option.category && option.category === 'home-delivery') {
        <div class="shipping-suboptions" aria-label="Házhozszállítás futárszolgálata">
          <button type="button" class="carrier-card" [class.selected]="homeCarrier() === 'mpl'" (click)="selectHomeCarrier('mpl')">
            <span class="carrier-logo mpl-logo" aria-hidden="true">MPL</span>
            <span><strong>MPL házhozszállítás</strong><small>A kosár súlya alapján számolva</small></span>
            <b>{{ formatPrice(mplHomePrice()) }}</b>
          </button>
          <button type="button" class="carrier-card" [class.selected]="homeCarrier() === 'gls'" (click)="selectHomeCarrier('gls')">
            <span class="carrier-logo gls-logo" aria-hidden="true">GLS</span>
            <span><strong>GLS házhozszállítás</strong><small>A kosár súlya alapján számolva</small></span>
            <b>{{ formatPrice(glsHomePrice()) }}</b>
          </button>
        </div>
          }

          @if (category() === option.category && option.category === 'pickup-point') {
        <div class="pickup-panel">
          @if (largestPackageWeightKg() > mplPickupMaxKg) {
            <p class="pickup-status" role="status">A kosárban 20 kg-nál nehezebb kiszerelés van. Ehhez MPL automata, MPL CsomagPont és GLS automata nem választható; ezek a pontok nem jelennek meg a találatok között.</p>
          }
          <div class="pickup-search-row">
            <label class="pickup-search"><span>Keresés</span><input type="search" [value]="query()" (input)="setQuery($any($event.target).value)" (keydown.enter)="$event.preventDefault(); search()" placeholder="Irányítószám, város vagy cím" /></label>
            <button type="button" class="pickup-search-button" [disabled]="isSearching()" (click)="search()"><i class="bi bi-search" aria-hidden="true"></i> Keresés</button>
          </div>
          <div class="pickup-filters" role="toolbar" aria-label="Átvételi pont szűrése">
            @for (filter of filters; track filter.value) {
              <button type="button" [class.active]="pickupFilter() === filter.value" (click)="setFilter(filter.value)">
                @if (filter.provider === 'mpl') { <span class="filter-badge mpl-logo">MPL</span> }
                @if (filter.provider === 'gls') { <span class="filter-badge gls-logo">GLS</span> }
                {{ filter.label }}
              </button>
            }
          </div>
          @if (searchError()) { <p class="shipping-pending error" role="alert">{{ searchError() }}</p> }
          @if (isSearching()) { <p class="pickup-status" role="status">Átvételi pontok keresése…</p> }

          @if (visiblePoints().length > 0) {
            <div class="pickup-view-toggle" role="tablist" aria-label="Átvételi pont nézete">
              <button type="button" role="tab" [class.active]="viewMode() === 'map'" [attr.aria-selected]="viewMode() === 'map'" (click)="setViewMode('map')">
                <i class="bi bi-map" aria-hidden="true"></i> Térkép
              </button>
              <button type="button" role="tab" [class.active]="viewMode() === 'list'" [attr.aria-selected]="viewMode() === 'list'" (click)="setViewMode('list')">
                <i class="bi bi-list-ul" aria-hidden="true"></i> Lista
              </button>
            </div>
            <div class="pickup-map" [class.is-hidden]="viewMode() !== 'map'" [attr.aria-hidden]="viewMode() !== 'map'" aria-label="Átvételi pontok térképe">
              <div #mapElement class="map-canvas" aria-label="OpenStreetMap térkép az átvételi pontokról"></div>
            </div>
            <div class="pickup-results" [class.is-hidden]="viewMode() !== 'list'" [attr.aria-hidden]="viewMode() !== 'list'" aria-label="Átvételi pontok találatai">
              @for (point of visiblePoints().slice(0, 80); track point.provider + '-' + point.id) {
                <button type="button" class="pickup-result" [class.selected]="selectedPoint()?.id === point.id && selectedPoint()?.provider === point.provider" (click)="selectPoint(point)">
                  <span class="result-brand" [class.mpl-logo]="point.provider === 'mpl'" [class.gls-logo]="point.provider === 'gls'">{{ point.provider === 'mpl' ? 'MPL' : 'GLS' }}</span>
                  <span><strong>{{ point.name }}</strong><small>{{ point.zipCode }} {{ point.city }}, {{ point.address }}</small></span>
                  <i class="bi bi-chevron-right" aria-hidden="true"></i>
                </button>
              }
            </div>
          } @else if (hasSearched()) {
            <p class="pickup-status">Nincs találat. Próbálj másik irányítószámot vagy településnevet.</p>
          } @else {
            <div class="pickup-empty"><i class="bi bi-geo-alt" aria-hidden="true"></i><strong>Keress egy átvételi helyet</strong><span>Írj be egy irányítószámot vagy településnevet, majd szűrj MPL vagy GLS pontra.</span></div>
          }

          @if (selectedPoint(); as point) {
            <div class="selected-point" role="status">
              <span class="result-brand" [class.mpl-logo]="point.provider === 'mpl'" [class.gls-logo]="point.provider === 'gls'">{{ point.provider === 'mpl' ? 'MPL' : 'GLS' }}</span>
              <div><small>Kiválasztott átvételi hely · {{ point.typeLabel }}</small><strong>{{ point.name }}</strong><span>{{ point.zipCode }} {{ point.city }}, {{ point.address }}</span><span>Szállítási díj: {{ formatPrice(pickupPrice(point.type)) }} / csomag</span><span class="point-id">Azonosító: {{ point.id }}</span></div>
            </div>
          }
        </div>
          }

          @if (category() === option.category && option.category === 'personal-pickup') {
        <div class="personal-pickup-note"><i class="bi bi-shop" aria-hidden="true"></i><span><strong>Személyes átvétel</strong><small>Egyeztetett időpontban a BIOM telephelyén. Ez a meglévő beállítás változatlanul működik.</small></span><b>Ingyenes</b></div>
          }
        }
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .shipping-picker { margin: 2rem 0; }
    h2 { color: #574323; margin: 0 0 .35rem; }
    .shipping-intro { margin: 0 0 1rem; color: #766b5f; }
    .shipping-categories, .shipping-suboptions { display: grid; gap: .7rem; }
    .shipping-category, .carrier-card, .personal-pickup-note { width: 100%; border: 1px solid #ded7cc; border-radius: 13px; background: #fff; text-align: left; padding: .95rem 1rem; display: grid; grid-template-columns: 42px 1fr auto; align-items: center; gap: .8rem; font: inherit; color: inherit; cursor: pointer; transition: border-color .2s, box-shadow .2s, background .2s; }
    .shipping-category:hover, .carrier-card:hover, .pickup-result:hover { border-color: #c8a24a; }
    .shipping-category.selected, .carrier-card.selected { border-color: #c8a24a; background: #fffdf6; box-shadow: 0 0 0 2px rgba(200,162,74,.14); }
    .shipping-category span:nth-child(2), .carrier-card span:nth-child(2), .personal-pickup-note span { display: grid; gap: .18rem; }
    .shipping-category small, .carrier-card small, .personal-pickup-note small { color: #766b5f; }
    .category-icon { width: 34px; height: 34px; border-radius: 50%; background: #f5f0e8; display: grid; place-items: center; color: #735d35; font-size: 1.15rem; }
    .category-chevron { color: #897a68; }
    .shipping-suboptions { margin: .9rem 0 0 1.1rem; }
    .carrier-card { grid-template-columns: 48px 1fr auto; padding: .75rem .9rem; }
    .carrier-logo, .result-brand, .filter-badge { display: inline-grid; place-items: center; font-size: .72rem; font-weight: 800; letter-spacing: .02em; border-radius: 5px; min-width: 38px; height: 26px; }
    .mpl-logo { color: #fff; background: linear-gradient(90deg,#f04b3c 0 33%,#2aa66a 33% 66%,#f3c63b 66%); }
    .gls-logo { color: #fff; background: #1737a2; }
    .carrier-card b, .personal-pickup-note b { color: #574323; white-space: nowrap; font-size: .9rem; }
    .shipping-pending { display: flex; align-items: flex-start; gap: .55rem; margin: .8rem 0; padding: .8rem .9rem; border: 1px solid #ead7a6; border-radius: 10px; background: #fff8e6; color: #6b5017; line-height: 1.45; }
    .shipping-pending.error { color: #9b3c35; border-color: #e5b4ad; background: #fff2f0; }
    .pickup-panel { margin: .9rem 0 0 1.1rem; border: 1px solid #ded7cc; border-radius: 14px; overflow: hidden; background: #faf9f6; }
    .pickup-search-row { display: grid; grid-template-columns: 1fr auto; gap: .6rem; padding: .9rem; background: #fff; }
    .pickup-search { display: grid; gap: .25rem; font-size: .75rem; color: #897a68; }
    .pickup-search input { width: 100%; box-sizing: border-box; padding: .82rem .9rem; border: 1px solid #ded7cc; border-radius: 10px; font: inherit; color: #3d352c; }
    .pickup-search-button { align-self: end; border: 0; border-radius: 10px; padding: .82rem 1rem; background: #c8a24a; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .pickup-search-button:disabled { opacity: .55; cursor: wait; }
    .pickup-filters { display: flex; flex-wrap: wrap; gap: .45rem; padding: 0 .9rem .85rem; background: #fff; }
    .pickup-filters button { display: inline-flex; align-items: center; gap: .4rem; border: 1px solid #e4ddd2; border-radius: 999px; padding: .45rem .65rem; background: #fff; color: #574323; font: inherit; font-size: .82rem; cursor: pointer; }
    .pickup-filters button.active { border-color: #c8a24a; background: #fff7de; }
    .filter-badge { min-width: 27px; height: 19px; font-size: .58rem; }
    .pickup-view-toggle { display: inline-flex; gap: .2rem; margin: 0 .9rem .75rem; padding: .2rem; border: 1px solid #e4ddd2; border-radius: 999px; background: #f7f4ee; }
    .pickup-view-toggle button { display: inline-flex; align-items: center; gap: .35rem; border: 0; border-radius: 999px; padding: .45rem .8rem; background: transparent; color: #766b5f; font: inherit; font-size: .82rem; cursor: pointer; }
    .pickup-view-toggle button.active { background: #fff; color: #574323; box-shadow: 0 1px 4px rgba(87,67,35,.14); font-weight: 700; }
    .pickup-map { position: relative; height: 330px; overflow: hidden; background: #e2eadf; border-top: 1px solid #e3ddd4; border-bottom: 1px solid #e3ddd4; }
    .pickup-map.is-hidden, .pickup-results.is-hidden { display: none; }
    .map-canvas { width: 100%; height: 100%; }
    .map-marker { width: 34px; height: 38px; padding: 0; border: 0; background: transparent; color: #fff; cursor: pointer; }
    .map-marker span { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50% 50% 50% 0; font: 800 .72rem/1 inherit; transform: rotate(-45deg); box-shadow: 0 2px 5px rgba(0,0,0,.25); }
    .map-marker span b { transform: rotate(45deg); }
    .map-marker .mpl-marker { background: #238c62; }
    .map-marker .gls-marker { background: #1737a2; }
    .map-marker.selected span { outline: 3px solid #c8a24a; outline-offset: 2px; }
    .pickup-results { max-height: 250px; overflow: auto; padding: .55rem; display: grid; gap: .4rem; }
    .pickup-result { display: grid; grid-template-columns: 42px 1fr auto; align-items: center; gap: .65rem; border: 1px solid #e5ded4; border-radius: 10px; background: #fff; padding: .65rem; text-align: left; font: inherit; color: inherit; cursor: pointer; }
    .pickup-result.selected { border-color: #c8a24a; box-shadow: 0 0 0 2px rgba(200,162,74,.14); }
    .pickup-result span:nth-child(2) { display: grid; gap: .2rem; }
    .pickup-result small { color: #766b5f; }
    .pickup-result .result-brand, .selected-point .result-brand { min-width: 38px; }
    .pickup-status { padding: 1rem; margin: 0; color: #766b5f; }
    .pickup-empty { min-height: 170px; display: grid; place-content: center; justify-items: center; gap: .35rem; padding: 1.2rem; text-align: center; color: #766b5f; }
    .pickup-empty i { font-size: 2rem; color: #c8a24a; }
    .pickup-empty strong { color: #574323; }
    .selected-point { display: grid; grid-template-columns: 42px 1fr; gap: .7rem; margin: .6rem; padding: .8rem; border: 1px solid #bed6bb; border-radius: 10px; background: #eff8ee; }
    .selected-point div { display: grid; gap: .18rem; }
    .selected-point small, .selected-point span { color: #557050; }
    .selected-point strong { color: #2d4e2c; }
    .selected-point .point-id { font-size: .78rem; }
    .personal-pickup-note { margin-top: .9rem; cursor: default; }
    @media (max-width: 600px) { .shipping-category, .carrier-card { grid-template-columns: 34px 1fr auto; padding: .8rem; } .shipping-category small, .carrier-card small { font-size: .78rem; } .shipping-suboptions, .pickup-panel { margin-left: 0; } .pickup-search-row { grid-template-columns: 1fr; } .pickup-search-button { width: 100%; } }
  `,
})
export class GlsPreviewComponent implements AfterViewInit, AfterViewChecked, OnDestroy {
  private readonly checkoutService = inject(CheckoutService);
  private mapElement?: ElementRef<HTMLDivElement>;
  @ViewChild('mapElement') private set mapElementRef(element: ElementRef<HTMLDivElement> | undefined) {
    this.mapElement = element;
    if (element) queueMicrotask(() => this.initMap());
  }
  private map: MapLibreMap | null = null;
  private mapContainer: HTMLDivElement | null = null;
  private mapLoaded = false;
  private readonly mapMarkers = new Map<string, Marker>();
  private readonly mapStyle: StyleSpecification = {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap közreműködők',
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  };
  readonly shippingWeightKg = input(0);
  readonly largestPackageWeightKg = input(0);
  readonly mplPickupMaxKg = MPL_PICKUP_MAX_KG;
  readonly mplHomePrice = input<number | null>(null);
  readonly glsHomePrice = input<number | null>(null);
  readonly billingZipCode = input('');
  readonly billingCity = input('');
  readonly billingAddress = input('');
  readonly activeChange = output<boolean>();
  readonly selectionChange = output<ShippingSelection>();
  readonly pointChange = output<PickupPoint | null>();

  readonly category = signal<ShippingCategory>('home-delivery');
  readonly homeCarrier = signal<HomeDeliveryCarrier>('mpl');
  readonly pickupFilter = signal<PickupFilter>('all');
  readonly query = signal('');
  readonly mplPoints = signal<PickupPoint[]>([]);
  readonly glsPoints = signal<PickupPoint[]>([]);
  readonly glsDirectory = signal<PickupPoint[]>([]);
  readonly selectedPoint = signal<PickupPoint | null>(null);
  private readonly weightRestrictionEffect = effect(() => {
    const selected = this.selectedPoint();
    if (selected && !this.isPointAvailable(selected)) {
      this.selectedPoint.set(null);
      this.pointChange.emit(null);
    }
  });
  readonly viewMode = signal<'map' | 'list'>('map');
  readonly isSearching = signal(false);
  readonly hasSearched = signal(false);
  readonly searchError = signal('');
  private readonly mapEffect = effect(() => {
    this.mapPoints();
    this.mapCenter();
    if (this.map) queueMicrotask(() => this.syncMap());
  });

  readonly categories = [
    { category: 'home-delivery' as const, label: 'Házhozszállítás', description: 'Kézbesítés a megadott címre', icon: 'bi-house-door' },
    { category: 'pickup-point' as const, label: 'Átvételi pont', description: 'MPL és GLS pontok egy térképen', icon: 'bi-geo-alt' },
    { category: 'personal-pickup' as const, label: 'Személyes átvétel', description: 'Egyeztetett időpontban', icon: 'bi-shop' },
  ];
  readonly filters: Array<{ value: PickupFilter; label: string; provider?: PickupPointProvider }> = [
    { value: 'all', label: 'Mind' },
    { value: 'mpl-post-office', label: 'Postán maradó', provider: 'mpl' },
    { value: 'mpl-parcel-shop', label: 'MPL csomagpont', provider: 'mpl' },
    { value: 'mpl-locker', label: 'MPL automata', provider: 'mpl' },
    { value: 'gls-parcel-shop', label: 'GLS csomagpont', provider: 'gls' },
    { value: 'gls-locker', label: 'GLS automata', provider: 'gls' },
  ];

  readonly visiblePoints = computed(() => {
    const filter = this.pickupFilter();
    const all = [...this.mplPoints(), ...this.glsPoints()];
    return all.filter((point) => {
      if (!this.isPointAvailable(point)) return false;
      if (filter === 'mpl-post-office') return point.provider === 'mpl' && point.type === 'PM';
      if (filter === 'mpl-parcel-shop') return point.provider === 'mpl' && point.type === 'PP';
      if (filter === 'mpl-locker') return point.provider === 'mpl' && point.type === 'CS';
      if (filter === 'gls-parcel-shop') return point.provider === 'gls' && point.type === 'parcel-shop';
      if (filter === 'gls-locker') return point.provider === 'gls' && point.type === 'parcel-locker';
      return true;
    });
  });

  readonly mapPoints = computed(() => {
    const points = this.visiblePoints();
    return [
      ...points.filter((point) => point.provider === 'mpl').slice(0, 30),
      ...points.filter((point) => point.provider === 'gls').slice(0, 30),
    ];
  });

  readonly mapCenter = computed<[number, number]>(() => {
    const points = this.visiblePoints().filter((point) => point.latitude !== null && point.longitude !== null);
    const lat = points.length ? points.reduce((sum, point) => sum + (point.latitude ?? 47.5), 0) / points.length : 47.5;
    const lng = points.length ? points.reduce((sum, point) => sum + (point.longitude ?? 19.05), 0) / points.length : 19.05;
    return [lng, lat];
  });

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngAfterViewChecked(): void {
    this.initMap();
  }

  private initMap(): void {
    const container = this.mapElement?.nativeElement;
    if (!container) return;
    if (this.map && this.mapContainer === container) return;
    if (this.map) {
      for (const marker of this.mapMarkers.values()) marker.remove();
      this.mapMarkers.clear();
      this.map.remove();
      this.map = null;
      this.mapLoaded = false;
    }
    this.mapContainer = container;
    const workerUrl = new URL('assets/maplibre/maplibre-gl-worker.mjs', document.baseURI);
    workerUrl.searchParams.set('v', getVersion());
    setWorkerUrl(workerUrl.href);
    this.map = new MapLibreMap({
      container,
      style: this.mapStyle,
      center: this.mapCenter(),
      zoom: 11,
      attributionControl: { compact: true },
      dragRotate: false,
      touchPitch: false,
    });
    this.map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    this.map.once('load', () => {
      this.mapLoaded = true;
      this.syncMap();
    });
  }

  ngOnDestroy(): void {
    for (const marker of this.mapMarkers.values()) marker.remove();
    this.mapMarkers.clear();
    this.map?.remove();
    this.map = null;
    this.mapContainer = null;
  }

  private syncMap(): void {
    if (!this.map || !this.mapLoaded) return;
    const points = this.mapPoints().filter((point) => point.latitude !== null && point.longitude !== null);
    const activeKeys = new Set(points.map((point) => this.pointKey(point)));

    for (const [key, marker] of this.mapMarkers) {
      if (!activeKeys.has(key)) {
        marker.remove();
        this.mapMarkers.delete(key);
      }
    }

    for (const point of points) {
      const key = this.pointKey(point);
      const coordinates: [number, number] = [point.longitude as number, point.latitude as number];
      const existing = this.mapMarkers.get(key);
      if (existing) {
        existing.setLngLat(coordinates);
        continue;
      }

      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'map-marker';
      element.setAttribute('aria-label', `${point.name}, ${point.zipCode} ${point.city}, ${point.address}`);
      element.innerHTML = `<span class="${point.provider === 'mpl' ? 'mpl-marker' : 'gls-marker'}"><b>${point.provider === 'mpl' ? 'M' : 'G'}</b></span>`;
      element.addEventListener('click', () => this.selectPoint(point));
      const marker = new Marker({ element, anchor: 'bottom' }).setLngLat(coordinates).addTo(this.map);
      this.mapMarkers.set(key, marker);
    }

    this.updateMarkerSelection();
    if (points.length) {
      const bounds = new LngLatBounds();
      for (const point of points) bounds.extend([point.longitude as number, point.latitude as number]);
      this.map.fitBounds(bounds, { padding: 45, maxZoom: 14, duration: 0 });
    } else {
      this.map.jumpTo({ center: this.mapCenter(), zoom: 11 });
    }
  }

  private updateMarkerSelection(): void {
    const selected = this.selectedPoint();
    for (const [key, marker] of this.mapMarkers) {
      marker.getElement().classList.toggle('selected', !!selected && key === this.pointKey(selected));
    }
  }

  private pointKey(point: PickupPoint): string {
    return `${point.provider}-${point.id}`;
  }

  selectCategory(category: ShippingCategory): void {
    this.category.set(category);
    if (category === 'pickup-point') {
      this.viewMode.set('map');
      this.useBillingAddressAsSearchQuery();
    }
    this.selectedPoint.set(null);
    this.pointChange.emit(null);
    this.searchError.set('');
    this.activeChange.emit(false);
    this.selectionChange.emit({ category, carrier: category === 'home-delivery' ? this.homeCarrier() : undefined });
    if (category === 'pickup-point') void this.loadGlsPoints();
  }

  selectHomeCarrier(carrier: HomeDeliveryCarrier): void {
    this.homeCarrier.set(carrier);
    this.selectionChange.emit({ category: 'home-delivery', carrier });
    this.activeChange.emit(carrier === 'gls');
  }

  setFilter(filter: PickupFilter): void {
    this.pickupFilter.set(filter);
    this.selectedPoint.set(null);
    this.pointChange.emit(null);
    if (this.query().trim().length >= 2) void this.search();
  }

  setViewMode(mode: 'map' | 'list'): void {
    this.viewMode.set(mode);
    if (mode === 'map') queueMicrotask(() => {
      this.map?.resize();
      this.syncMap();
    });
  }

  setQuery(query: string): void {
    this.query.set(query);
    this.searchError.set('');
  }

  private useBillingAddressAsSearchQuery(): void {
    if (this.query().trim()) return;
    const postalCode = this.billingZipCode().trim();
    const query = postalCode || [this.billingCity(), this.billingAddress()]
      .map((value) => value.trim())
      .filter(Boolean)
      .join(' ');
    if (query.length >= 2) {
      this.query.set(query);
      void this.search();
    }
  }

  async search(): Promise<void> {
    const query = this.query().trim();
    if (query.length < 2) { this.searchError.set('Írj be legalább 2 karaktert vagy egy irányítószámot.'); return; }
    this.isSearching.set(true);
    this.hasSearched.set(true);
    this.searchError.set('');
    const filter = this.pickupFilter();
    const mplTypes = filter === 'mpl-post-office' ? 'PM' : filter === 'mpl-parcel-shop' ? 'PP' : filter === 'mpl-locker' ? 'CS' : filter.startsWith('gls-') ? '' : 'CS,PP,PM';
    const tasks: Promise<void>[] = [];
    if (mplTypes) tasks.push(this.searchMpl(query, mplTypes)); else this.mplPoints.set([]);
    if (!filter.startsWith('mpl-')) tasks.push(this.filterGls(query)); else this.glsPoints.set([]);
    try { await Promise.all(tasks); } finally { this.isSearching.set(false); }
  }

  selectPoint(point: PickupPoint): void {
    if (!this.isPointAvailable(point)) return;
    this.selectedPoint.set(point);
    this.updateMarkerSelection();
    this.pointChange.emit(point);
    this.selectionChange.emit({ category: 'pickup-point', carrier: point.provider });
    this.activeChange.emit(point.provider === 'gls');
  }

  private isPointAvailable(point: PickupPoint): boolean {
    return !(((point.provider === 'mpl' && (point.type === 'CS' || point.type === 'PP')) ||
      (point.provider === 'gls' && point.type === 'parcel-locker')) &&
      this.largestPackageWeightKg() > MPL_PICKUP_MAX_KG);
  }

  formatPrice(value: number | null): string { return value === null || !Number.isFinite(value) ? 'Díj egyeztetés alatt' : value === 0 ? 'Ingyenes' : value.toLocaleString('hu-HU') + ' Ft'; }

  pickupPrice(type: PickupPoint['type']): number {
    if (type === 'CS' || type === 'PP' || type === 'PM') return 1500;
    const isLocker = type === 'parcel-locker';
    return isLocker
      ? (this.shippingWeightKg() <= 5 ? 1800 : 2400)
      : (this.shippingWeightKg() <= 5 ? 1900 : 2500);
  }

  private async searchMpl(query: string, types: string): Promise<void> {
    try {
      const response = await new Promise<{ points: MplPoint[] }>((resolve, reject) => this.checkoutService.searchMplPoints(query, types).subscribe({ next: resolve, error: reject }));
      const points = response.points.map((point) => ({ ...point, provider: 'mpl' as const }));
      const normalizedQuery = query.replace(/\s+/g, '');
      const exactPostalMatches = /^\d{4}$/.test(normalizedQuery)
        ? points.filter((point) => point.zipCode === normalizedQuery)
        : [];
      this.mplPoints.set(exactPostalMatches.length ? exactPostalMatches : points);
    } catch (error) {
      this.mplPoints.set([]);
      this.searchError.set(error && typeof error === 'object' && 'error' in error ? String((error as { error?: { message?: string } }).error?.message ?? 'Az MPL kereső nem érhető el.') : 'Az MPL kereső nem érhető el.');
    }
  }

  private async loadGlsPoints(): Promise<void> {
    if (this.glsDirectory().length) return;
    try {
      const response = await fetch('https://map.gls-hungary.com/data/deliveryPoints/hu.json', { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('GLS directory');
      const data = await response.json() as { items?: GlsDirectoryItem[] };
      const points = (data.items ?? []).map((item): PickupPoint | null => {
        const point = normalizeGlsDeliveryPoint(item);
        return point ? { ...point, provider: 'gls' as const, typeLabel: point.type === 'parcel-locker' ? 'GLS automata' : 'GLS csomagpont', latitude: item.location?.[0] ?? null, longitude: item.location?.[1] ?? null } : null;
      }).filter((point): point is PickupPoint => point !== null);
      this.glsDirectory.set(points);
    } catch { this.searchError.set('A GLS átvételihely-lista nem tölthető be. Próbáld újra később.'); }
  }

  private async filterGls(query: string): Promise<void> {
    await this.loadGlsPoints();
    const normalized = query.toLocaleLowerCase('hu-HU');
    this.glsPoints.set(this.glsDirectory().filter((point) => (point.name + ' ' + point.zipCode + ' ' + point.city + ' ' + point.address).toLocaleLowerCase('hu-HU').includes(normalized)));
  }
}
