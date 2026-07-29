import { Component, model } from '@angular/core';

@Component({
  selector: 'app-quantity-selector',
  imports: [],
  templateUrl: './quantity-selector.html',
  styleUrl: './quantity-selector.scss',
})
export class QuantitySelectorComponent {
  quantity = model(1);

  decrease(): void {
    if (this.quantity() > 1) {
      this.quantity.update((value) => value - 1);
    }
  }

  increase(): void {
    this.quantity.update((value) => value + 1);
  }
}
