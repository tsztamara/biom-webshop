import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-szallitas-fizetes',
  imports: [RouterLink],
  templateUrl: './szallitas-fizetes.html',
  styleUrl: './szallitas-fizetes.scss',
})
export class SzallitasFizetes implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update(
      'Szállítás és fizetés – BIOM',
      'Szállítási és fizetési információk a BIOM webshop rendeléseihez.',
      { path: '/szallitas-fizetes', noIndex: true },
    );
  }
}
