import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('exibe as informações do MEI: experiência, serviços e endereço', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('mais de 6 anos de experiência');
    expect(text).toContain('Bolos confeitados');
    expect(text).toContain('Sobremesas');
    expect(text).toContain('Doces');
    expect(text).toContain('Serviços em eventos');
    expect(text).toContain('Rua Lima, Santa Regina, Camboriú - SC, 88345-659');
  });
});
