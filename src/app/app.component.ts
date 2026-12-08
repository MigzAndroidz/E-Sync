import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { NativeService } from './core/services/native.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonApp, IonRouterOutlet]
})
export class AppComponent implements OnInit {
  private readonly native = inject(NativeService);

  ngOnInit(): void {
    void this.native.init();
  }
}
