import { Component, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useLoadingIndicator } from '@core/routing/navigation';
import { orDefault } from '@ui/core/theme';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './loading-indicator.i18n';

@Component({
  selector: 'app-loading-indicator',
  host: { 'data-host': '' },
  templateUrl: './loading-indicator.html',
})
export class LoadingIndicator {
  readonly throttle = input<number, number | undefined>(200, { transform: orDefault<number>(200) });
  readonly duration = input<number, number | undefined>(2000, { transform: orDefault<number>(2000) });
  readonly height = input<number, number | undefined>(3, { transform: orDefault<number>(3) });
  readonly color = input<string, string | undefined>(
    'repeating-linear-gradient(to right,#00dc82 0%,#34cdfe 50%,#0047e1 100%)',
    { transform: orDefault<string>('repeating-linear-gradient(to right,#00dc82 0%,#34cdfe 50%,#0047e1 100%)') },
  );

  protected readonly Math = Math;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/LoadingIndicator', MESSAGES);
    const { progress, isLoading, start, finish, clear } = useLoadingIndicator({
      duration: this.duration(),
      throttle: this.throttle(),
    });
    return { t, progress, isLoading, start, finish, clear };
  });

  get progress() {
    return this.vm().progress;
  }
  get isLoading() {
    return this.vm().isLoading;
  }
  get start() {
    return this.vm().start;
  }
  get finish() {
    return this.vm().finish;
  }
  get clear() {
    return this.vm().clear;
  }
}
