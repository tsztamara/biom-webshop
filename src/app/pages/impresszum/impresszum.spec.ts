import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Impresszum } from './impresszum';

describe('Impresszum', () => {
  let component: Impresszum;
  let fixture: ComponentFixture<Impresszum>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Impresszum],
    }).compileComponents();

    fixture = TestBed.createComponent(Impresszum);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
