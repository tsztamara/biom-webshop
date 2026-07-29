import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Adatkezeles } from './adatkezeles';

describe('Adatkezeles', () => {
  let component: Adatkezeles;
  let fixture: ComponentFixture<Adatkezeles>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Adatkezeles],
    }).compileComponents();

    fixture = TestBed.createComponent(Adatkezeles);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
