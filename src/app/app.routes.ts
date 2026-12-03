import { Routes } from '@angular/router';
import { GLS_PREVIEW_ENABLED, WORKSHOPS_ENABLED } from './features';

import { CheckoutComponent } from './pages/checkout/checkout';
import { HomeComponent } from './pages/home/home';
import { ProductDetailComponent } from './pages/product-detail/product-detail';
import { ProductsComponent } from './pages/products/products';
import { CartComponent } from './pages/cart/cart';
import { OrderSuccessComponent } from './pages/order-success/order-success';
import { Adatkezeles } from './pages/adatkezeles/adatkezeles';
import { Aszf } from './pages/aszf/aszf';
import { Impresszum } from './pages/impresszum/impresszum';
import { SzallitasFizetes } from './pages/szallitas-fizetes/szallitas-fizetes';
import { NotFound } from './pages/not-found/not-found';
import { ProfileComponent } from './pages/profile/profile';
import { FavoritesComponent } from './pages/favorites/favorites';
import { OrderHistoryComponent } from './pages/order-history/order-history';
import { ResetPasswordComponent } from './pages/reset-password/reset-password';
import { Cookies } from './pages/cookies/cookies';
import { DeliveryMethodsComponent } from './pages/delivery-methods/delivery-methods';
import { PaymentMethodsComponent } from './pages/payment-methods/payment-methods';
import { KenyerlelkeComponent } from './pages/kenyerlelke/kenyerlelke';
import { KenyerlelkeRulesComponent } from './pages/kenyerlelke-rules/kenyerlelke-rules';

export const routes: Routes = [
  { path: 'liszt-ajandekkartya', data: { giftKind: 'FLOUR' }, loadComponent: () => import('./pages/gift-cards/gift-cards').then(m => m.GiftCardsComponent) },
  ...(GLS_PREVIEW_ENABLED ? [{ path: 'gls-elonezet', loadComponent: () => import('./components/gls-preview/gls-preview').then(m => m.GlsPreviewComponent) }] : []),
  ...(WORKSHOPS_ENABLED
    ? [{ path: 'workshop-ajandekkartya', loadComponent: () => import('./pages/gift-cards/gift-cards').then(m => m.GiftCardsComponent) }, { path: 'workshopok', loadComponent: () => import('./pages/workshops/workshops').then(m => m.WorkshopsComponent) }]
    : [{ path: 'workshopok', redirectTo: '', pathMatch: 'full' as const }]),
  { path: 'kenyerlelke', component: KenyerlelkeComponent },
  { path: 'kenyerlelke/jatekszabalyzat', component: KenyerlelkeRulesComponent },
  {
    path: 'termekek',
    component: ProductsComponent,
  },
  {
    path: 'termekek/:id',
    component: ProductDetailComponent,
  },
  {
    path: 'kosar',
    component: CartComponent,
  },
  {
    path: 'penztar',
    component: CheckoutComponent,
  },
  {
    path: 'rendeles-sikeres',
    component: OrderSuccessComponent,
  },
  { path: 'fiokom', component: ProfileComponent },
  { path: 'jelszo-visszaallitas', component: ResetPasswordComponent },
  {
    path: 'kedvenceim',
    component: FavoritesComponent,
  },
  {
    path: 'rendeleseim',
    component: OrderHistoryComponent,
  },
  { path: 'adatkezeles', component: Adatkezeles },
  { path: 'aszf', component: Aszf },
  { path: 'impresszum', component: Impresszum },
  { path: 'cookies', component: Cookies },
  { path: 'szallitasi-modok', component: DeliveryMethodsComponent },
  { path: 'fizetesi-modok', component: PaymentMethodsComponent },
  { path: 'szallitas-fizetes', component: SzallitasFizetes },
  {
    path: '',
    component: HomeComponent,
  },
  {
    path: '**',
    component: NotFound,
  },
];
