import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-kenyerlelke-rules',
  imports: [RouterLink],
  templateUrl: './kenyerlelke-rules.html',
  styleUrl: './kenyerlelke-rules.scss',
})
export class KenyerlelkeRulesComponent implements OnInit {
  private readonly seo = inject(SeoService);
  ngOnInit(): void {
    this.seo.update(
      'Kenyérlelke nyereményjáték – Hivatalos játékszabályzat',
      'A Biom Malom Kenyérlelke nyereményjátékának részletes feltételei.',
      { path: '/kenyerlelke/jatekszabalyzat' },
    );
  }
}
