import { Component, computed, signal } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiSelect } from '@ui/select/select';
import { UiSwitch } from '@ui/switch/switch';
import { UiTabs } from '@ui/tabs/tabs';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { contrastSideColor, evaluateContrastRules } from '@shared/builder/contrast-rules';
import { themeBandSides, themeContrastRulesFor } from '@shared/builder/document-roots';
import { BUILDER_THEME_DOCUMENT } from '@shared/constants/builder-editor';
import { CONTAINER_MAP, FONT_ALLOWLIST, FONT_FAMILY_NAMES, RADIUS_ALLOWLIST } from '@shared/theme/constants';
import { resolveDesign } from '@shared/theme/design';
import { fixContrast, withBandColour, withLightAsDark, withScaleColour } from '@shared/theme/editing';
import type { ThemeScaleColour } from '@shared/theme/editing';
import { zThemeSettings } from '@shared/theme/settings';
import type { ThemeBandColour, ThemeColorScheme, ThemeSettings } from '@shared/theme/settings';
import type { ContrastRule } from '@shared/types/builder';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { BuilderThemeColorField } from './theme-color-field';
import { MESSAGES } from './theme-panel.i18n';

type Scheme = 'light' | 'dark';

const SCALE_COLOURS = ['primary', 'secondary', 'neutral'] as const;

const BAND_COLOURS = ['ground', 'ink'] as const;

const FONT_ROLES = ['sans', 'display', 'mono'] as const;

const SINGLE_COLOURS = ['accent', 'success', 'warning', 'error', 'info', 'liked'] as const;

/**
 * The store's theme, edited in the settings pane: each colour scheme (light
 * and dark) with its colours, then the corners, the page width and the three
 * faces, and the contrast every pair the store's design paints must keep,
 * each rule that fails with a Fix (`fixContrast`). A colour with a scale makes
 * its eleven shades as it is picked; the action colour follows the primary
 * while `actionLinked` is on; the bands' two grounds are the design's own until
 * the store takes one over, from the colour it has. Every change goes through the editor store, so it
 * is undone, saved and drawn in the preview like any other.
 *
 * The rules, their names and what each Fix does are the design's
 * catalogue (`themeContrastRulesFor`), the names Django refuses a publish
 * with; each Fix says what it changes in its tooltip. On
 * Groove Volt the neutral colour paints borders and badges, not text, and
 * only the action and accent colours have rules.
 */
@Component({
  selector: 'app-builder-theme-panel',
  imports: [BuilderThemeColorField, UiAlert, UiBadge, UiButton, UiFormField, UiSelect, UiSwitch, UiTabs, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './theme-panel.html',
})
export class BuilderThemePanel {
  protected readonly String = String;
  protected readonly SCALE_COLOURS = SCALE_COLOURS;
  protected readonly SINGLE_COLOURS = SINGLE_COLOURS;
  protected readonly FONT_ROLES = FONT_ROLES;

  protected readonly i18n = useStoreI18n('components/Builder/ThemePanel', MESSAGES);
  protected readonly builderLabels = useBuilderLabels();
  private readonly store = useBuilderEditorStore();
  private readonly tenantStore = useTenantStore();
  private readonly design = computed(() => resolveDesign(this.tenantStore.schemaName()));
  protected readonly document = computed(() => this.store.theme());

  protected readonly settings = computed(() => {
    const parsed = zThemeSettings.safeParse(this.document()?.copy.draft.settings);
    return parsed.success ? parsed.data : undefined;
  });

  protected readonly disabled = computed(() => !this.store.canEdit());
  protected readonly scheme = signal<Scheme>('light');

  protected readonly schemes = computed(() => [
    { label: this.i18n.t('scheme.light'), value: 'light' as const, icon: 'i-lucide-sun' },
    { label: this.i18n.t('scheme.dark'), value: 'dark' as const, icon: 'i-lucide-moon' },
  ]);

  protected readonly colours = computed(() => this.settings()?.colors[this.scheme()]);

  /** The bands' grounds as they are painted now, and whether the design still decides. */
  protected readonly bands = computed(() =>
    BAND_COLOURS.map((colour) => {
      const own = this.colours()?.[colour] === undefined;
      return {
        colour,
        own,
        value: contrastSideColor(this.settings(), themeBandSides(this.design())[colour][this.scheme()]),
      };
    }),
  );

  /** What a colour paints, in this design. */
  protected readonly describe = (colour: string) =>
    this.i18n.t(`describe.${this.design() === 'volt' ? 'volt' : 'own'}.${colour}`);

  protected readonly radiusItems = computed(() => [...RADIUS_ALLOWLIST].map((value) => ({ label: value, value })));
  protected readonly containerItems = computed(() =>
    Object.keys(CONTAINER_MAP).map((value) => ({ label: this.i18n.t(`container.${value}`), value })),
  );
  protected readonly fontItems = computed(() =>
    Object.keys(FONT_ALLOWLIST).map((value) => ({
      label: FONT_FAMILY_NAMES[value] ?? this.i18n.t(`font.${value}`),
      value,
    })),
  );

  /** Every rule of the design on the theme as it is now. */
  private readonly rules = computed(() => themeContrastRulesFor(this.design()));

  protected readonly outcomes = computed(() =>
    this.settings() ? evaluateContrastRules(this.settings()!, this.rules()) : [],
  );

  /** Writes the theme, one undo step per thing edited (`coalesce`). */
  protected update(next: ThemeSettings, coalesce: string): void {
    const current = this.document();
    if (!current) return;
    this.store.change(
      BUILDER_THEME_DOCUMENT,
      { ...current.copy, draft: { ...current.copy.draft, settings: next } },
      { coalesce: `${BUILDER_THEME_DOCUMENT}/${coalesce}` },
    );
  }

  private setScheme(name: Scheme, next: ThemeColorScheme, coalesce: string): void {
    if (this.settings())
      this.update({ ...this.settings()!, colors: { ...this.settings()!.colors, [name]: next } }, `${name}/${coalesce}`);
  }

  protected pickScale(colour: ThemeScaleColour, value: string): void {
    if (this.colours())
      this.setScheme(
        this.scheme(),
        withScaleColour(this.colours()!, colour, value, this.design(), this.scheme()),
        colour,
      );
  }

  protected pickColour(
    colour: 'action' | 'accent' | 'success' | 'warning' | 'error' | 'info' | 'liked',
    value: string,
  ): void {
    if (this.colours()) this.setScheme(this.scheme(), { ...this.colours()!, [colour]: value }, colour);
  }

  protected setLinked(value: boolean): void {
    if (!this.colours()) return;
    const next = { ...this.colours()!, actionLinked: value };
    // Linking again takes the primary's shade at once, as picking the primary would.
    this.setScheme(
      this.scheme(),
      value ? withScaleColour(next, 'primary', next.primary.source, this.design(), this.scheme()) : next,
      'actionLinked',
    );
  }

  protected setBand(colour: ThemeBandColour, value: string | undefined): void {
    if (this.colours()) this.setScheme(this.scheme(), withBandColour(this.colours()!, colour, value), colour);
  }

  protected lightToDark(): void {
    if (this.settings()) this.update(withLightAsDark(this.settings()!), 'dark/all');
  }

  protected fix(rule: ContrastRule): void {
    if (this.settings()) this.update(fixContrast(this.settings()!, rule, this.rules()), `fix/${rule.id}`);
  }

  protected setFont(role: (typeof FONT_ROLES)[number], value: string): void {
    const settings = this.settings();
    if (settings) this.update({ ...settings, fonts: { ...settings.fonts, [role]: value } }, `fonts/${role}`);
  }
}
