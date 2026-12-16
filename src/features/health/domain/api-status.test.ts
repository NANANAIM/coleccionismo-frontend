import { toApiStatus } from './api-status';

describe('toApiStatus', () => {
  it('es «ok» cuando el servidor y la base de datos responden', () => {
    expect(toApiStatus({ status: 'ok', database: 'up' })).toBe('ok');
  });

  it('es «database-down» cuando la base de datos no responde', () => {
    expect(toApiStatus({ status: 'error', database: 'down' })).toBe(
      'database-down',
    );
  });

  it('nunca da «ok» si alguna de las dos partes falla', () => {
    expect(toApiStatus({ status: 'ok', database: 'down' })).toBe(
      'database-down',
    );
    expect(toApiStatus({ status: 'error', database: 'up' })).toBe(
      'database-down',
    );
  });
});
