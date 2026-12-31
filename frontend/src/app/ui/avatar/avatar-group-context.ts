import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';

/** What a group of avatars says to the ones in it; an avatar and a chip say it to what they hold in their turn. */
export interface AvatarGroupContext {
  readonly groupSize: Signal<string | undefined>;
  readonly groupColor?: Signal<string | undefined>;
}
export const AVATAR_GROUP = new InjectionToken<AvatarGroupContext>('AVATAR_GROUP');

/** What a group puts on the root element of one of its members. */
export interface AvatarGroupMember {
  readonly rootClass: string;
}
export const AVATAR_GROUP_MEMBER = new InjectionToken<AvatarGroupMember | null>('AVATAR_GROUP_MEMBER');
