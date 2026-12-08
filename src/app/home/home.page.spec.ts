import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { HomePage } from './home.page';
import { provideTestBackend } from '../../testing/test-backend';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideIonicAngular(), provideRouter([]), provideTestBackend()]
    }).compileComponents();

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('rejects malformed student numbers and short passwords on sign-up', () => {
    component.signUpForm.setValue({
      firstName: 'Ana',
      lastName: 'Cruz',
      studentNumber: '2012',
      email: 'ana@vits.edu.ph',
      password: 'short'
    });
    expect(component.signUpForm.controls.studentNumber.hasError('pattern')).toBe(true);
    expect(component.signUpForm.controls.password.hasError('minlength')).toBe(true);
    component.signUpForm.controls.studentNumber.setValue('20-1234');
    component.signUpForm.controls.password.setValue('longenough1');
    expect(component.signUpForm.valid).toBe(true);
  });
});
