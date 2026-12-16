import type { Translations } from './types';

export const en = {
  common: {
    appName: 'Vitivo',
    retry: 'Try again',
  },
  home: {
    title: 'Home',
    tagline: 'Your collection, like an album that fills up.',
  },
  health: {
    checking: 'Checking the connection to the server',
    ok: 'Server and database are working',
    databaseDown: 'The server responds, but the database does not',
    unreachable: 'Could not connect to the server',
  },
} satisfies Translations;
