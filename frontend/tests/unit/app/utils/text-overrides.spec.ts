import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { Texts } from '@core/i18n';
import type { MessagesByLocale } from '@core/i18n';
import { mergeStoreTexts } from '@app/utils/text-overrides';

const FOOTER = 'components/Chrome/Footer';
const COOKIE = 'components/Cookie/Banner';

const composer = (messages: Record<string, unknown>) => new Texts(signal('el' as const), messages as MessagesByLocale);

/** Fresh each time: a composer merges into the objects it was given. */
const defaults = () => ({
  el: { tagline: 'Προεπιλογή', links: { about: 'Σχετικά', contact: 'Επικοινωνία' }, greeting: 'Γεια {name}' },
  en: { tagline: 'Default', links: { about: 'About', contact: 'Contact' } },
});

describe('mergeStoreTexts', () => {
  it('replaces a text of the namespace and leaves every other key as the block has it', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'el', FOOTER, { tagline: 'Δική μας', 'links.about': 'Ποιοι είμαστε' });

    expect(i18n.t('tagline')).toBe('Δική μας');
    expect(i18n.t('links.about')).toBe('Ποιοι είμαστε');
    expect(i18n.t('links.contact')).toBe('Επικοινωνία');
    expect(i18n.t('greeting', { name: 'Ελένη' })).toBe('Γεια Ελένη');
  });

  it('compiles an override with its parameters, as it does the defaults', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'el', FOOTER, { greeting: 'Καλώς ήρθες, {name}!' });

    expect(i18n.t('greeting', { name: 'Ελένη' })).toBe('Καλώς ήρθες, Ελένη!');
  });

  it('merges only the locale it is given', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'en', FOOTER, { tagline: 'Ours' });

    expect(i18n.t('tagline', {}, { locale: 'en' })).toBe('Ours');
    expect(i18n.t('tagline', {}, { locale: 'el' })).toBe('Προεπιλογή');
  });

  it('merges over a message the build compiled', () => {
    const i18n = composer({ el: { tagline: () => 'compiled default' } });

    mergeStoreTexts(i18n, 'el', FOOTER, { tagline: 'Δική μας' });

    expect(i18n.t('tagline')).toBe('Δική μας');
  });

  it('ignores a locked text', () => {
    const i18n = composer({ el: { title: 'Cookies' } });

    mergeStoreTexts(i18n, 'el', COOKIE, { title: 'Hacked' });

    expect(i18n.t('title')).toBe('Cookies');
  });

  it('ignores a key the build does not have, so a stale override adds nothing', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'el', FOOTER, { removed: 'x', 'links.gone': 'y', 'links.about.deeper': 'z' });

    expect(i18n.getLocaleMessage('el')).toEqual(defaults().el);
  });

  it('ignores a key that names a group, so a stale override cannot replace the group', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'el', FOOTER, { links: 'flat' });

    expect(i18n.t('links.about')).toBe('Σχετικά');
  });

  it('ignores a name every object inherits', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'el', FOOTER, { constructor: 'x', toString: 'y', '__proto__.polluted': 'z' });

    expect(i18n.getLocaleMessage('el')).toEqual(defaults().el);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('may be run by each write of the composer, as the plugin has it', () => {
    const i18n = composer(defaults());
    const apply = (target: Pick<Texts, 'getLocaleMessage' | 'mergeLocaleMessage'>) =>
      mergeStoreTexts(target, 'el', FOOTER, { tagline: 'Δική μας' });
    const { getLocaleMessage, mergeLocaleMessage: merge, setLocaleMessage: set } = i18n;
    i18n.mergeLocaleMessage = (...written) => {
      merge(...written);
      apply({ getLocaleMessage, mergeLocaleMessage: merge });
    };
    i18n.setLocaleMessage = (...written) => {
      set(...written);
      apply({ getLocaleMessage, mergeLocaleMessage: merge });
    };

    i18n.setLocaleMessage('el', defaults().el);
    expect(i18n.t('tagline')).toBe('Δική μας');
    i18n.mergeLocaleMessage('el', { tagline: 'Της έκδοσης', greeting: 'Χαίρετε' });
    expect(i18n.t('tagline')).toBe('Δική μας');
    expect(i18n.t('greeting')).toBe('Χαίρετε');
  });

  it('does nothing without texts', () => {
    const i18n = composer(defaults());

    mergeStoreTexts(i18n, 'el', FOOTER, undefined);

    expect(i18n.getLocaleMessage('el')).toEqual(defaults().el);
  });
});
