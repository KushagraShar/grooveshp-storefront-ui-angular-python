import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useObjectUrl } from '@core/browser';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiAvatar } from '@ui/avatar/avatar';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiFileUpload } from '@ui/file-upload/file-upload';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useToast } from '@ui/toast/use-toast';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { UserDetails, UserPublic } from '@shared/openapi/types.gen';
import { useApiError } from '@app/composables/use-api-error';
import { useAuthPreviewMode } from '@app/composables/use-auth-preview-mode';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { displayUserName } from '@app/utils/user-name';
import { MESSAGES } from './avatar.i18n';

@Component({
  selector: 'app-user-avatar',
  imports: [UiAvatar, UiFileUpload, UiIcon, UiSkeleton, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './avatar.html',
})
export class UserAvatar {
  // `UserDetails | UserPublic`: the API serves the full account only on
  // "my account" surfaces. Review and comment bylines carry `UserPublic`
  // — id, username, firstName, lastName, mainImagePath and nothing else
  // — because the account serializer was leaking every reviewer's email,
  // phone and address to anonymous readers.
  readonly userAccount = input.required<UserDetails | UserPublic>();

  readonly showName = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly size = input<
    '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl',
    '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | undefined
  >('sm', {
    transform: orDefault<
      '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl'
    >('sm'),
  });
  readonly changeAvatar = input(false, { transform: booleanAttribute });
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/User/Avatar', MESSAGES);
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  private readonly img = useMediaStreamImage();
  private readonly userSession = useUserSession();
  protected readonly authPreviewMode = useAuthPreviewMode();
  protected readonly loading = signal(false);
  protected readonly uploadFile = signal<File | null>(null);

  protected readonly iconSizeClass = computed(() => {
    const sizeMap: Record<string, string> = {
      '3xs': 'size-3',
      '2xs': 'size-3',
      xs: 'size-4',
      sm: 'size-4',
      md: 'size-5',
      lg: 'size-6',
      xl: 'size-6',
      '2xl': 'size-7',
      '3xl': 'size-8',
      '4xl': 'size-9',
      '5xl': 'size-10',
      '6xl': 'size-12',
      '7xl': 'size-14',
    };
    return sizeMap[this.size()] || 'size-8';
  });

  protected readonly skeletonSizeClass = computed(() => {
    const sizeMap: Record<string, string> = {
      '3xs': 'size-4',
      '2xs': 'size-5',
      xs: 'size-6',
      sm: 'size-7',
      md: 'size-8',
      lg: 'size-9',
      xl: 'size-10',
      '2xl': 'size-11',
      '3xl': 'size-12',
      '4xl': 'size-16',
      '5xl': 'size-20',
      '6xl': 'size-24',
      '7xl': 'size-28',
    };
    return sizeMap[this.size()] || 'size-8';
  });

  private readonly userImage = computed(() => {
    const image = this.userAccount()?.mainImagePath;
    if (!image) return '';

    return this.img(
      image,
      {
        width: 120,
        height: 120,
        fit: 'cover',
      },
      {
        provider: 'mediaStream',
      },
    );
  });

  // The chosen file's preview: its URL is revoked once the file changes or
  // the avatar is destroyed.
  private readonly uploadPreview = useObjectUrl(this.uploadFile);

  protected readonly avatarSrc = computed(() => this.uploadPreview() ?? this.userImage());

  // One precedence for every surface that names a person: the name, then
  // the generated handle. Never the email — this renders on public review
  // and comment cards, where an address would be exposed to anonymous
  // readers, and `UserPublic` does not carry one at all. Previously
  // duplicated here and in the comment byline, where it was written the
  // wrong way round and signed every comment with the handle.
  protected readonly avatarName = computed(() => displayUserName(this.userAccount()));

  private readonly handleUpload = async (file: File | null) => {
    if (!file) {
      return this.toast.add({
        title: this.i18n.t('no_file_selected'),
        color: 'error',
      });
    }

    const allowedExtensions = ['jpg', 'jpeg', 'png'];
    const fileExtension = file.name.split('.').pop()?.toLowerCase() || '';

    if (!allowedExtensions.includes(fileExtension)) {
      this.uploadFile.set(null);
      return this.toast.add({
        title: this.i18n.t('file_extension_not_allowed'),
        color: 'error',
      });
    }

    this.loading.set(true);

    const formData = new FormData();
    formData.append('image', file);

    if (!this.userAccount()) {
      this.loading.set(false);
      return;
    }

    try {
      await $api(`/api/user/account/${this.userAccount().id}`, {
        method: 'PATCH',
        body: formData,
      });
      this.toast.add({
        title: this.i18n.t('image.updated'),
        color: 'success',
      });
      // The session carries the avatar.
      await this.userSession.fetch();
    } catch (error) {
      log.error({ action: 'account:avatarUpload', error });
      this.apiError.notify('Avatar:1', error, { title: this.i18n.t('image.upload.error') });
    } finally {
      this.uploadFile.set(null);
      this.loading.set(false);
    }
  };

  constructor() {
    watch(this.uploadFile, (newFile) => {
      if (newFile) {
        this.handleUpload(newFile);
      }
    });
  }
}
