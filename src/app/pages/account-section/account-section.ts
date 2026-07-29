import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-account-section',
  imports: [RouterLink],
  templateUrl: './account-section.html',
  styleUrl: './account-section.scss',
})
export class AccountSectionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  readonly auth = inject(AuthService);

  readonly title = String(this.route.snapshot.data['title'] ?? 'Fiókom');
  readonly description = String(this.route.snapshot.data['description'] ?? '');
  readonly icon = String(this.route.snapshot.data['icon'] ?? 'bi-person');
  readonly returnUrl = this.router.url;

  async ngOnInit(): Promise<void> {
    this.seo.update(`${this.title} – BIOM`, this.description, { noIndex: true });
    await this.auth.whenReady();
  }
}
