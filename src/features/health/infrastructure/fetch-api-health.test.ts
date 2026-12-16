import { healthControllerCheck } from '@/api/generated';

import { ApiUnreachableError, fetchApiHealth } from './fetch-api-health';

// Se simula solo el borde: la llamada HTTP del cliente generado.
jest.mock('@/api/generated', () => ({ healthControllerCheck: jest.fn() }));
const mockedCheck = jest.mocked(healthControllerCheck);

/** Respuesta con la forma que devuelve el cliente generado. */
function clientResult(result: {
  data?: unknown;
  error?: unknown;
  status?: number;
}) {
  return {
    data: result.data,
    error: result.error,
    request: new Request('http://localhost:3000/health'),
    response:
      result.status === undefined
        ? undefined
        : new Response(null, { status: result.status }),
  } as unknown as Awaited<ReturnType<typeof healthControllerCheck>>;
}

describe('fetchApiHealth', () => {
  afterEach(() => {
    mockedCheck.mockReset();
  });

  it('devuelve el informe cuando la API responde 200', async () => {
    mockedCheck.mockResolvedValue(
      clientResult({ data: { status: 'ok', database: 'up' }, status: 200 }),
    );

    await expect(fetchApiHealth()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('devuelve el informe cuando la API responde 503 (base de datos caída)', async () => {
    mockedCheck.mockResolvedValue(
      clientResult({
        error: { status: 'error', database: 'down' },
        status: 503,
      }),
    );

    await expect(fetchApiHealth()).resolves.toEqual({
      status: 'error',
      database: 'down',
    });
  });

  it('lanza ApiUnreachableError si no hay respuesta (sin red o API apagada)', async () => {
    mockedCheck.mockResolvedValue(
      clientResult({ error: new TypeError('Network request failed') }),
    );

    await expect(fetchApiHealth()).rejects.toBeInstanceOf(ApiUnreachableError);
  });

  it('lanza ApiUnreachableError ante una respuesta inesperada', async () => {
    mockedCheck.mockResolvedValue(
      clientResult({ error: 'Bad Gateway', status: 502 }),
    );

    await expect(fetchApiHealth()).rejects.toBeInstanceOf(ApiUnreachableError);
  });
});
