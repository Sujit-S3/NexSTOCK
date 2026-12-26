// Production is an explicitly enabled, single-owner pilot, not multi-tenant auth.
function getHostedPilotConfig(env, source = process.env) {
  if (!env.isProduction) {
    if (source.RENDER === 'true' || source.NEXSTOCK_HOSTED_PILOT === 'enabled') {
      throw new Error('Hosted NexSTOCK requires NODE_ENV=production.');
    }
    return null;
  }
  if (source.NEXSTOCK_HOSTED_PILOT !== 'enabled') {
    throw new Error('Production NexSTOCK requires explicit hosted pilot activation.');
  }

  const username = source.PILOT_USERNAME;
  const password = source.PILOT_PASSWORD;
  if (!username || !/^[A-Za-z0-9._-]{3,64}$/.test(username) ||
      !password || !/^[A-Za-z0-9_-]{32,128}$/.test(password)) {
    throw new Error('Configure a private pilot username and generated 32+ character URL-safe password.');
  }

  let origin;
  let database;
  try {
    origin = new URL(source.PILOT_ORIGIN);
    database = new URL(source.MONGODB_URI);
  } catch {
    throw new Error('Configure a valid HTTPS pilot origin and dedicated Atlas URI.');
  }
  if (origin.protocol !== 'https:' || source.PILOT_ORIGIN !== origin.origin ||
      origin.username || origin.password) {
    throw new Error('PILOT_ORIGIN must be the exact HTTPS origin, without trailing slash.');
  }
  if (database.protocol !== 'mongodb+srv:' ||
      !database.hostname.endsWith('.mongodb.net') || database.pathname !== '/nexstock_pilot' ||
      !database.username || !database.password || database.hash) {
    throw new Error('Hosted pilot requires an isolated authenticated Atlas nexstock_pilot database.');
  }
  for (const [name, value] of database.searchParams) {
    const key = name.toLowerCase();
    if ((['tls', 'ssl'].includes(key) && value.toLowerCase() !== 'true') ||
        (['tlsinsecure', 'tlsallowinvalidcertificates', 'tlsallowinvalidhostnames'].includes(key) &&
         value.toLowerCase() !== 'false') ||
        ['replicaset', 'directconnection', 'loadbalanced', 'authmechanismproperties'].includes(key)) {
      throw new Error('Hosted pilot does not permit insecure TLS or topology overrides.');
    }
  }
  if (!env.requireTransactions || env.allowSeedReset ||
      source.MONGODB_REQUIRE_TRANSACTIONS !== 'true' || source.ALLOW_SEED_RESET !== 'false') {
    throw new Error('Hosted pilot requires ACID transactions and ALLOW_SEED_RESET=false.');
  }
  return { username, password, origin: origin.origin };
}

module.exports = { getHostedPilotConfig };
