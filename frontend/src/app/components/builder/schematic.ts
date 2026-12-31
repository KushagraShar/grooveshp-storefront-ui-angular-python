import { Component, computed, input } from '@angular/core';
import {
  BUILDER_PAGE_SCHEMATIC_VIEW,
  BUILDER_SCHEMATIC_VIEW,
  BUILDER_SCHEMATICS,
  builderPageSchematic,
} from '@app/utils/builder-schematics';
import type { BuilderSchematicTone } from '@app/utils/builder-schematics';

/** The tones of a schematic, as the editor's palette paints them. */
const TONE_CLASS = {
  frame: 'fill-(--ui-bg-accented)',
  text: 'fill-(--ui-text-dimmed)',
  accent: 'fill-(--ui-primary)',
} as const satisfies Record<BuilderSchematicTone, string>;

@Component({
  selector: 'app-builder-schematic',
  host: { 'data-host': '' },
  templateUrl: './schematic.html',
})
export class BuilderSchematic {
  /** The block type whose layout the picture shows (`BUILDER_SCHEMATICS`), or a page's, in order, for the page. */
  readonly type = input.required<string | readonly string[]>();

  protected readonly Math = Math;
  protected readonly TONE_CLASS = TONE_CLASS;

  protected readonly view = computed(() =>
    typeof this.type() === 'string' ? BUILDER_SCHEMATIC_VIEW : BUILDER_PAGE_SCHEMATIC_VIEW,
  );
  protected readonly shapes = computed(() => {
    const type = this.type();
    return typeof type === 'string' ? (BUILDER_SCHEMATICS[type] ?? []) : builderPageSchematic(type);
  });
}
