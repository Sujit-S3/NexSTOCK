const { assertIsolatedTestUri } = require('./testDbSafety');

test('allows local isolated test databases only', () => {
  const valid = [
    'mongodb://127.0.0.1:27019/nexstock_test?replicaSet=rs0-test',
    'mongodb://localhost/nexstock_test_ci',
    'mongodb://[::1]/nexstock_test',
  ];
  const invalid = [
    'mongodb://127.0.0.1:27017/nexstock',
    'mongodb://localhost/admin',
    'mongodb://example.com/nexstock_test',
    'mongodb+srv://example.com/nexstock_test',
    'mongodb://localhost/nexstock_test/other',
    'not-a-uri',
  ];
  for (const uri of valid) {
    expect(new URL(assertIsolatedTestUri(uri)).searchParams.get('directConnection')).toBe('true');
  }
  expect(
    new URL(
      assertIsolatedTestUri('mongodb://localhost/nexstock_test?directConnection=false')
    ).searchParams.getAll('directConnection')
  ).toEqual(['true']);
  for (const uri of invalid) expect(() => assertIsolatedTestUri(uri)).toThrow();
});
