import { AfterViewInit, Component, ElementRef, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-workshop-promo',
  imports: [RouterLink],
  templateUrl: './workshop-promo.html',
  styleUrl: './workshop-promo.scss',
})
export class WorkshopPromo implements AfterViewInit {
  @ViewChild('dialog') private dialog!: ElementRef<HTMLDialogElement>;
  private static shown = false;

  ngAfterViewInit(): void {
    if (WorkshopPromo.shown) return;
    this.dialog.nativeElement.showModal();
    WorkshopPromo.shown = true;
  }

  close(): void { this.dialog.nativeElement.close(); }
}
