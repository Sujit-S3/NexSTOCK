function assertIsolatedTestUri(uri) {
  let url;
  try {
    url = new URL(uri);
  } catch {
    throw new Error('MONGODB_TEST_URI must be a local MongoDB test database URI.');
  }
  if (
    url.protocol !== 'mongodb:' ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    !/^\/nexstock_test(?:_[a-zA-Z0-9-]+)?$/.test(url.pathname)
  ) {
    throw new Error(
      'Refusing to run destructive integration tests outside a local nexstock_test database.'
    );
  }
  url.searchParams.set('directConnection', 'true');
  return url.toString();
}

module.exports = { assertIsolatedTestUri };
