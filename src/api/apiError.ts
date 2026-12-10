export type ErrorParams = Readonly<Record<string, string | number>>;

export class ApiError extends Error {
  readonly name = 'ApiError';

  constructor(
    readonly code: string,
    readonly params: ErrorParams = {},
    readonly status?: number,
    readonly requestId?: string,
  ) {
    super(code);
  }
}

/** Temporary compatibility for user-facing errors from the in-process demo. */
export class DemoServiceError extends Error {
  readonly name = 'DemoServiceError';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Convert an unsuccessful HTTP response before it reaches React. */
export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => undefined);
  const problem = isRecord(body) && isRecord(body.error) ? body.error : undefined;
  const code = typeof problem?.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(problem.code)
    ? problem.code : 'HTTP_ERROR';
  const params = isRecord(problem?.params)
    ? Object.fromEntries(Object.entries(problem.params).filter((entry): entry is [string, string | number] => (
      typeof entry[1] === 'string' || typeof entry[1] === 'number' && Number.isFinite(entry[1])
    ))) : {};
  const requestId = typeof problem?.requestId === 'string' ? problem.requestId : response.headers.get('x-request-id') ?? undefined;
  return new ApiError(code, params, response.status, requestId);
}
