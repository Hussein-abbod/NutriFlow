import { i18n } from '@/lib/i18n';
import type { ApiErrorBodyDto, ValidationErrorItemDto } from '@/types/api';

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response';

/** Our own messages are translated when the error is created, in the language of that moment. */
const fallbackMessage = () => i18n.t('errors.unknown');

/** A typed error for every failed API call. `message` is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  /** Field-level messages from a 422 response, keyed by the field name. */
  readonly fieldErrors: Readonly<Record<string, string>>;

  constructor(
    message: string,
    options: { status: number; kind: ApiErrorKind; fieldErrors?: Record<string, string> },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.kind = options.kind;
    this.fieldErrors = options.fieldErrors ?? {};
  }

  static network(): ApiError {
    return new ApiError(i18n.t('errors.network'), { status: 0, kind: 'network' });
  }

  static unavailable(): ApiError {
    return new ApiError(i18n.t('errors.unavailable'), { status: 0, kind: 'network' });
  }

  static timeout(): ApiError {
    return new ApiError(i18n.t('errors.timeout'), { status: 0, kind: 'timeout' });
  }

  static invalidResponse(status: number): ApiError {
    return new ApiError(i18n.t('errors.invalidResponse'), { status, kind: 'invalid-response' });
  }

  /** Build from a FastAPI error body: `{detail: string}` or `{detail: [{loc, msg}]}`. */
  static fromResponseBody(status: number, body: unknown): ApiError {
    const detail = isErrorBody(body) ? body.detail : undefined;
    if (typeof detail === 'string' && detail.trim()) {
      return new ApiError(detail, { status, kind: 'http' });
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const fieldErrors = toFieldErrors(detail);
      const firstMessage = detail[0]?.msg ?? fallbackMessage();
      return new ApiError(firstMessage, { status, kind: 'http', fieldErrors });
    }
    return new ApiError(fallbackMessage(), { status, kind: 'http' });
  }
}

function isErrorBody(body: unknown): body is ApiErrorBodyDto {
  return typeof body === 'object' && body !== null && 'detail' in body;
}

function toFieldErrors(items: ValidationErrorItemDto[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const item of items) {
    const field = item.loc.at(-1);
    if (typeof field === 'string' && !(field in result)) {
      result[field] = item.msg;
    }
  }
  return result;
}
