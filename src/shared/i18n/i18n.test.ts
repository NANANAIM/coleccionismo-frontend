import type * as Localization from 'expo-localization';
import type { Platform } from 'react-native';

type I18nModule = typeof import('./i18n');
type StoreModule = typeof import('./language-store');

/** Carga i18n desde cero con la plataforma y el idioma del dispositivo indicados. */
function loadI18n(os: typeof Platform.OS, deviceLanguage: string) {
  let modules: { i18n: I18nModule; store: StoreModule } | undefined;
  // isolateModules usa un registro de módulos nuevo: la plataforma y el idioma
  // se preparan en las copias que va a usar i18n.
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { Platform: IsolatedPlatform } =
      require('react-native') as typeof import('react-native');
    Object.defineProperty(IsolatedPlatform, 'OS', {
      value: os,
      configurable: true,
    });
    const IsolatedLocalization =
      require('expo-localization') as typeof Localization;
    jest
      .spyOn(IsolatedLocalization, 'getLocales')
      .mockReturnValue([
        { languageCode: deviceLanguage } as Localization.Locale,
      ]);
    modules = {
      i18n: require('./i18n') as I18nModule,
      store: require('./language-store') as StoreModule,
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
  if (!modules) throw new Error('No se cargó i18n');
  return modules;
}

describe('i18n', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('en el teléfono arranca con el idioma del dispositivo', () => {
    const { i18n } = loadI18n('android', 'en');
    expect(i18n.i18next.language).toBe('en');
  });

  it('en web arranca en español, igual que la página del servidor, y después aplica el del dispositivo', async () => {
    const { i18n } = loadI18n('web', 'en');
    expect(i18n.i18next.language).toBe('es');

    // Es lo que hace useDeviceLanguage al montar.
    await i18n.applyCurrentLanguage();

    expect(i18n.i18next.language).toBe('en');
  });

  it('el idioma elegido por la persona manda sobre el del dispositivo', () => {
    const { i18n, store } = loadI18n('ios', 'en');

    store.useLanguageStore.getState().choose('es');
    expect(i18n.i18next.language).toBe('es');

    store.useLanguageStore.getState().choose(null);
    expect(i18n.i18next.language).toBe('en');
  });
});
