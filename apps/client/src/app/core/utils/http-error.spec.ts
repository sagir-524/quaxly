import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage, httpStatus } from './http-error';

describe('http-error', () => {
  it('reads the status and the API message', () => {
    const err = new HttpErrorResponse({
      status: 404,
      error: { statusCode: 404, message: 'Gone' },
    });
    expect(httpStatus(err)).toBe(404);
    expect(apiErrorMessage(err)).toBe('Gone');
  });

  it('handles non-HTTP errors and message arrays', () => {
    expect(httpStatus(new Error('x'))).toBeNull();
    expect(apiErrorMessage(new Error('x'))).toBeNull();
    expect(
      apiErrorMessage(
        new HttpErrorResponse({ status: 400, error: { message: ['a', 'b'] } }),
      ),
    ).toBe('a');
  });
});
