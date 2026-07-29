import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SzallitasFizetes } from './szallitas-fizetes';

describe('SzallitasFizetes', () => {
  let component: SzallitasFizetes;
  let fixture: ComponentFixture<SzallitasFizetes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SzallitasFizetes],
    }).compileComponents();

    fixture = TestBed.createComponent(SzallitasFizetes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
