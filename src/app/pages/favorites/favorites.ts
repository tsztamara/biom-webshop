import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductCardComponent } from '../../components/product-card/product-card';
import { AuthService } from '../../services/auth';
import { FavoritesService } from '../../services/favorites';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-favorites',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './favorites.html',
  styleUrl: './favorites.scss',
})
export class FavoritesComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly favorites = inject(FavoritesService);
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update('Kedvenceim – BIOM', 'A kedvencnek jelölt BIOM termékeid.', {
      path: '/kedvenceim',
      noIndex: true,
    });
  }
}
