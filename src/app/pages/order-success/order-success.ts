import { MetaPixelService } from '../../services/meta-pixel';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../../services/seo';
import { CartService } from '../../services/cart';

@Component({
  selector: 'app-order-success',
  imports: [RouterLink],
  templateUrl: './order-success.html',
  styleUrl: './order-success.scss',
})
export class OrderSuccessComponent {
  orderNumber = signal(sessionStorage.getItem('lastOrderNumber'));
  simplePayTransactionId = signal(sessionStorage.getItem('lastSimplePayTransactionId'));
  paymentInterrupted = signal(false);
  paymentFailed = signal(false);
  private readonly pixel = inject(MetaPixelService);
  private readonly cartService = inject(CartService);
  private readonly seo = inject(SeoService);
  private readonly route = inject(ActivatedRoute);

  ngOnInit(): void {
    const simplePayData = this.getSimplePayReturnData();
    const transactionId = simplePayData?.transactionId;

    if (transactionId) {
      const normalizedTransactionId = String(transactionId);
      this.simplePayTransactionId.set(normalizedTransactionId);
      sessionStorage.setItem('lastSimplePayTransactionId', normalizedTransactionId);
    }

    this.paymentInterrupted.set(this.isInterruptedSimplePayReturn(simplePayData));
    this.paymentFailed.set(!this.paymentInterrupted() && this.isFailedSimplePayReturn(simplePayData));

    if (this.paymentInterrupted()) {
      this.seo.update('Megszakított fizetés – BIOM', 'A SimplePay fizetési folyamat megszakadt.', {
        path: '/rendeles-sikeres',
        noIndex: true,
      });
      return;
    }

    if (this.paymentFailed()) {
      this.seo.update('Sikertelen tranzakció – BIOM', 'A SimplePay tranzakció sikertelen volt.', {
        path: '/rendeles-sikeres',
        noIndex: true,
      });
      return;
    }

    if (this.isSuccessfulSimplePayReturn(simplePayData)) {
      this.pixel.completeCardOrder();
      this.cartService.clearCart();
    }

    this.seo.update('Rendelés sikeres – BIOM', 'Köszönjük a rendelésedet.', {
      path: '/rendeles-sikeres',
      noIndex: true,
    });
  }

  private isSuccessfulSimplePayReturn(
    simplePayData: {
      status?: string;
      resultCode?: string;
      transactionId?: string | number;
    } | null,
  ): boolean {
    const params = this.route.snapshot.queryParamMap;
    const paymentState = params.get('payment') ?? params.get('status');

    if (paymentState === 'success') {
      return true;
    }

    if (!simplePayData) {
      return false;
    }

    const status = simplePayData.status?.toUpperCase();
    const resultCode = simplePayData.resultCode?.toUpperCase();

    return status === 'FINISHED' && (!resultCode || resultCode === 'OK');
  }

  private isInterruptedSimplePayReturn(
    simplePayData: {
      status?: string;
      resultCode?: string;
      transactionId?: string | number;
    } | null,
  ): boolean {
    const params = this.route.snapshot.queryParamMap;
    const paymentState = params.get('payment') ?? params.get('status');

    if (paymentState && ['cancelled', 'canceled', 'cancel', 'interrupted'].includes(paymentState)) {
      return true;
    }

    if (!simplePayData) {
      return false;
    }

    const status = simplePayData.status?.toUpperCase();
    const resultCode = simplePayData.resultCode?.toUpperCase();

    return (
      status === 'CANCELLED' ||
      status === 'CANCELED' ||
      status === 'TIMEOUT' ||
      resultCode === 'CANCELLED' ||
      resultCode === 'CANCELED'
    );
  }

  private isFailedSimplePayReturn(
    simplePayData: {
      status?: string;
      resultCode?: string;
      transactionId?: string | number;
    } | null,
  ): boolean {
    const params = this.route.snapshot.queryParamMap;
    const paymentState = params.get('payment') ?? params.get('status');

    if (paymentState && ['failed', 'error', 'declined', 'rejected'].includes(paymentState)) {
      return true;
    }

    if (!simplePayData) {
      return false;
    }

    const status = simplePayData.status?.toUpperCase();
    const resultCode = simplePayData.resultCode?.toUpperCase();

    if (status && ['FAILED', 'ERROR', 'REJECTED', 'REFUSED', 'DECLINED'].includes(status)) {
      return true;
    }

    return Boolean(resultCode && resultCode !== 'OK');
  }

  private getSimplePayReturnData(): {
    status?: string;
    resultCode?: string;
    transactionId?: string | number;
  } | null {
    const simplePayResponse = this.route.snapshot.queryParamMap.get('r');

    if (!simplePayResponse) {
      return null;
    }

    try {
      return JSON.parse(atob(simplePayResponse)) as {
        status?: string;
        resultCode?: string;
        transactionId?: string | number;
      };
    } catch {
      return null;
    }
  }
}
