import { SchemaErrorPipe } from './schema-error.pipe';

describe('SchemaErrorPipe', () => {
  it('returns the first standard-schema message', () => {
    const pipe = new SchemaErrorPipe();
    expect(
      pipe.transform([
        { kind: 'required' },
        { kind: 'standardSchema', message: 'Enter your email.' },
        { kind: 'standardSchema', message: 'second' },
      ]),
    ).toBe('Enter your email.');
    expect(pipe.transform([{ kind: 'required' }])).toBe('');
  });
});
