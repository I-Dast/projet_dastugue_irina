// These controller tests stub Sequelize methods so they never need a PostgreSQL connection.
const { afterEach, test, mock } = require('node:test');
const assert = require('node:assert/strict');
const { scryptSync } = require('node:crypto');
const jwt = require('jsonwebtoken');
const express = require('express');

// Keep model initialization independent of any database URL inherited from the shell.
delete process.env.DATABASE_URL;
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'api_tests';
process.env.DB_USER = 'api_tests';
process.env.DB_PASSWORD = 'api_tests';
process.env.DB_SSL = 'false';

const db = require('../dist/models').default;
const pollutionController = require('../dist/controllers/pollution.controllers');
const userController = require('../dist/controllers/user.controllers');
const requireAdmin = require('../dist/middleware/require-admin').default;
const requireUser = require('../dist/middleware/require-user').default;
const { config } = require('../dist/config');
const {
  createAccessToken,
  verifyAccessToken
} = require('../dist/controllers/token-auth');

const pollutionPayload = {
  titreDeclarationDePollution: 'Déchets près du canal',
  typePollution: 'Plastique',
  description: 'Des déchets sont visibles près du canal.',
  dateObservation: '2026-10-28',
  lieu: 'Strasbourg',
  latitude: 48.58,
  longitude: 7.75,
  photoUrl: ''
};

const publicUser = {
  id: 1,
  login: 'ada.lovelace',
  nom: 'Lovelace',
  prenom: 'Ada',
  email: 'ada@example.com',
  telephone: '+33123456789',
  isAdmin: false
};

// Restore mocked ORM methods after each test to avoid leaking behavior between cases.
afterEach(() => {
  mock.restoreAll();
});

function createResponse() {
  return {
    statusCode: undefined,
    body: undefined,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    set(name, value) {
      this.headers[name.toLowerCase()] = value;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    }
  };
}

test('pollution POST rejects an invalid payload without writing to the database', async () => {
  const create = mock.method(db.pollutions, 'create');
  const response = createResponse();

  await pollutionController.create(
    { body: { ...pollutionPayload, latitude: 100 } },
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(create.mock.callCount(), 0);
});

test('pollution POST creates a valid declaration and returns 201', async () => {
  const payload = { ...pollutionPayload, indiceDangerosite: 51 };
  const created = { id: 4, ...payload };
  const create = mock.method(db.pollutions, 'create', async () => created);
  const response = createResponse();

  await pollutionController.create({ body: payload }, response);

  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.body, created);
  assert.deepEqual(create.mock.calls[0].arguments[0], payload);
});

test('pollution POST rejects a negative danger index', async () => {
  const create = mock.method(db.pollutions, 'create');
  const response = createResponse();

  await pollutionController.create(
    { body: { ...pollutionPayload, indiceDangerosite: -1 } },
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(create.mock.callCount(), 0);
});

test('pollution detail rejects a malformed id before querying Sequelize', async () => {
  const findByPk = mock.method(db.pollutions, 'findByPk');
  const response = createResponse();

  await pollutionController.getById({ params: { id: 'not-a-number' } }, response);

  assert.equal(response.statusCode, 400);
  assert.equal(findByPk.mock.callCount(), 0);
});

test('pollution detail returns 404 when a valid id is not found', async () => {
  mock.method(db.pollutions, 'findByPk', async () => null);
  const response = createResponse();

  await pollutionController.getById({ params: { id: '42' } }, response);

  assert.equal(response.statusCode, 404);
});

test('pollution PUT returns 404 when the requested declaration does not exist', async () => {
  mock.method(db.pollutions, 'findByPk', async () => null);
  const response = createResponse();

  await pollutionController.update(
    { params: { id: '42' }, body: pollutionPayload },
    response
  );

  assert.equal(response.statusCode, 404);
});

test('pollution DELETE returns 204 after deleting an existing declaration', async () => {
  mock.method(db.pollutions, 'findByPk', async () => ({
    destroy: async () => undefined
  }));
  const response = createResponse();

  await pollutionController.remove({ params: { id: '4' } }, response);

  assert.equal(response.statusCode, 204);
});

test('user POST rejects incomplete signup data', async () => {
  const create = mock.method(db.users, 'create');
  const response = createResponse();

  await userController.create({ body: { login: 'ada' } }, response);

  assert.equal(response.statusCode, 400);
  assert.equal(create.mock.callCount(), 0);
});

test('user POST stores and returns no address or birth date', async () => {
  const created = {
    ...publicUser,
    passwordHash: 'stored-hash'
  };
  const create = mock.method(db.users, 'create', async () => created);
  const response = createResponse();

  await userController.create(
    {
      body: {
        login: 'ada.lovelace',
        nom: 'Lovelace',
        prenom: 'Ada',
        email: 'ADA@example.com',
        telephone: '+33123456789',
        password: 'password123',
        adresse: 'ancienne adresse à ignorer',
        dateNaissance: '1815-12-10'
      }
    },
    response
  );

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.adresse, undefined);
  assert.equal(response.body.dateNaissance, undefined);
  assert.equal(create.mock.calls[0].arguments[0].adresse, undefined);
  assert.equal(create.mock.calls[0].arguments[0].dateNaissance, undefined);
  assert.equal(create.mock.calls[0].arguments[0].email, 'ada@example.com');
});

test('user list excludes the password hash from its Sequelize query', async () => {
  const findAll = mock.method(db.users, 'findAll', async () => [publicUser]);
  const response = createResponse();

  await userController.getAll({}, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, [publicUser]);
  assert.deepEqual(findAll.mock.calls[0].arguments[0].attributes, {
    exclude: ['passwordHash']
  });
});

test('user profile PATCH updates only allowed fields for the authenticated account', async () => {
  const updatedUser = {
    ...publicUser,
    email: 'ada.byron@example.com',
    passwordHash: 'must-not-be-returned'
  };
  const update = mock.method(db.users, 'findByPk', async (id) => {
    assert.equal(id, publicUser.id);
    return {
      ...updatedUser,
      update: async (values) => Object.assign(updatedUser, values)
    };
  });
  const response = createResponse();
  response.locals = { userId: publicUser.id };

  await userController.updateCurrent(
    { body: { email: ' ADA.Byron@example.com ' } },
    response
  );

  assert.equal(update.mock.callCount(), 1);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.email, 'ada.byron@example.com');
  assert.equal(response.body.passwordHash, undefined);
});

test('user profile PATCH rejects attempts to change the login or privileged fields', async () => {
  const findByPk = mock.method(db.users, 'findByPk');
  const response = createResponse();
  response.locals = { userId: publicUser.id };

  await userController.updateCurrent(
    { body: { login: 'new-login' } },
    response
  );
  assert.equal(response.statusCode, 400);

  await userController.updateCurrent(
    { body: { isAdmin: true } },
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(findByPk.mock.callCount(), 0);
});

test('password PATCH verifies the current password and stores a new hash', async () => {
  const salt = Buffer.alloc(16, 5);
  const oldHash = `scrypt:${salt.toString('hex')}:${scryptSync('current-pass', salt, 64).toString('hex')}`;
  const user = {
    id: publicUser.id,
    passwordHash: oldHash,
    async update(values) {
      Object.assign(this, values);
    }
  };
  mock.method(db.users, 'findByPk', async () => user);
  const response = createResponse();
  response.locals = { userId: publicUser.id };

  await userController.changePassword(
    { body: { currentPassword: 'current-pass', newPassword: 'new-pass-123' } },
    response
  );

  assert.equal(response.statusCode, 204);
  assert.notEqual(user.passwordHash, oldHash);
  const [, newSaltHex, newHashHex] = user.passwordHash.split(':');
  assert.equal(
    scryptSync('new-pass-123', Buffer.from(newSaltHex, 'hex'), 64).toString('hex'),
    newHashHex
  );
});

test('password PATCH rejects an incorrect current password without updating the account', async () => {
  const salt = Buffer.alloc(16, 6);
  const user = {
    id: publicUser.id,
    passwordHash: `scrypt:${salt.toString('hex')}:${scryptSync('current-pass', salt, 64).toString('hex')}`,
    update: mock.fn()
  };
  mock.method(db.users, 'findByPk', async () => user);
  const response = createResponse();
  response.locals = { userId: publicUser.id };

  await userController.changePassword(
    { body: { currentPassword: 'wrong-password', newPassword: 'new-pass-123' } },
    response
  );

  assert.equal(response.statusCode, 401);
  assert.equal(user.update.mock.callCount(), 0);
});

test('mock authentication returns 401 when the login does not exist', async () => {
  mock.method(db.users, 'findOne', async () => null);
  const response = createResponse();

  await userController.authenticate(
    { body: { login: 'unknown', password: 'password123' } },
    response
  );

  assert.equal(response.statusCode, 401);
});

test('regular user authentication returns a signed session token', async () => {
  const salt = Buffer.alloc(16, 4);
  const regularUser = {
    ...publicUser,
    passwordHash: `scrypt:${salt.toString('hex')}:${scryptSync('password123', salt, 64).toString('hex')}`
  };
  mock.method(db.users, 'findOne', async () => regularUser);
  const response = createResponse();

  await userController.authenticate(
    { body: { login: regularUser.login, password: 'password123' } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(typeof response.body.accessToken, 'string');
  assert.equal(response.headers.authorization, `Bearer ${response.body.accessToken}`);
  assert.equal(response.body.password, undefined);
  assert.equal(response.body.passwordHash, undefined);
});

test('email login returns the access token and public user in the requested shape', async () => {
  const salt = Buffer.alloc(16, 5);
  const regularUser = {
    ...publicUser,
    passwordHash: `scrypt:${salt.toString('hex')}:${scryptSync('password123', salt, 64).toString('hex')}`
  };
  const findOne = mock.method(db.users, 'findOne', async () => regularUser);
  const response = createResponse();

  await userController.authenticateByEmail(
    { body: { email: 'ADA@example.com', password: 'password123' } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    where: { email: 'ada@example.com' }
  });
  assert.equal(typeof response.body.accessToken, 'string');
  assert.deepEqual(response.body.user, publicUser);
  assert.equal(response.body.user.passwordHash, undefined);
});

test('login is mounted at the requested URL without removing the frontend URL', () => {
  const authRoutes = require('../dist/routes/auth.routes').default;
  const mountedPaths = [];
  let router;

  authRoutes({
    use(path, suppliedRouter) {
      mountedPaths.push(path);
      router = suppliedRouter;
    }
  });

  assert.deepEqual(mountedPaths, ['/api/auth', '/api/utilisateur/login']);
  assert.ok(router.stack.some((layer) =>
    layer.route?.path === '/login' && layer.route.methods.post
  ));
});

test('admin authentication returns a signed token without exposing the password hash', async () => {
  const salt = Buffer.alloc(16, 3);
  const adminUser = {
    ...publicUser,
    isAdmin: true,
    passwordHash: `scrypt:${salt.toString('hex')}:${scryptSync('password123', salt, 64).toString('hex')}`
  };
  mock.method(db.users, 'findOne', async () => adminUser);
  const response = createResponse();

  await userController.authenticate(
    { body: { login: adminUser.login, password: 'password123' } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.isAdmin, true);
  assert.equal(typeof response.body.accessToken, 'string');
  assert.equal(response.body.passwordHash, undefined);
});

test('admin middleware rejects requests without a token before querying users', async () => {
  const findByPk = mock.method(db.users, 'findByPk');
  const response = createResponse();
  response.locals = {};

  await requireAdmin(
    { get: () => undefined },
    response,
    () => assert.fail('next should not be called')
  );

  assert.equal(response.statusCode, 401);
  assert.equal(findByPk.mock.callCount(), 0);
});

test('admin middleware rejects a valid token when the account is no longer an admin', async () => {
  mock.method(db.users, 'findByPk', async () => ({ id: 8, isAdmin: false }));
  const response = createResponse();
  response.locals = {};

  await requireAdmin(
    { get: () => `Bearer ${createAccessToken(8)}` },
    response,
    () => assert.fail('next should not be called')
  );

  assert.equal(response.statusCode, 403);
});

test('admin middleware accepts a signed token only for an admin account', async () => {
  const adminUser = { id: 8, isAdmin: true };
  const findByPk = mock.method(db.users, 'findByPk', async () => adminUser);
  const response = createResponse();
  response.locals = {};
  let continued = false;

  await requireAdmin(
    { get: () => `Bearer ${createAccessToken(adminUser.id)}` },
    response,
    () => { continued = true; }
  );

  assert.equal(findByPk.mock.calls[0].arguments[0], adminUser.id);
  assert.equal(continued, true);
});

test('user middleware binds a valid session token to its account', async () => {
  const user = { id: publicUser.id, isAdmin: false };
  const findByPk = mock.method(db.users, 'findByPk', async () => user);
  const response = createResponse();
  response.locals = {};
  let continued = false;

  await requireUser(
    { get: () => `Bearer ${createAccessToken(user.id)}` },
    response,
    () => { continued = true; }
  );

  assert.equal(findByPk.mock.calls[0].arguments[0], user.id);
  assert.equal(response.locals.userId, user.id);
  assert.equal(continued, true);
});

test('access tokens are standard JWTs and verify their user id', () => {
  const token = createAccessToken(publicUser.id);

  assert.equal(token.split('.').length, 3);
  assert.equal(verifyAccessToken(token), publicUser.id);
});

test('access token verification rejects altered and expired JWTs', () => {
  const token = createAccessToken(publicUser.id);
  const [header, payload, signature] = token.split('.');
  const alteredToken = `${header}.${payload}.${signature.startsWith('a') ? 'b' : 'a'}${signature.slice(1)}`;
  const expiredToken = jwt.sign(
    { sub: publicUser.id },
    config.authTokenSecret,
    { algorithm: 'HS256', expiresIn: -1 }
  );

  assert.equal(verifyAccessToken(alteredToken), null);
  assert.equal(verifyAccessToken(expiredToken), null);
});

test('pollution list requires a valid Bearer token', async () => {
  const pollutionRoutes = require('../dist/routes/pollution.routes').default;
  mock.method(db.users, 'findByPk', async (id) =>
    id === publicUser.id ? { id, isAdmin: false } : null
  );
  mock.method(db.pollutions, 'findAll', async () => []);
  const app = express();
  pollutionRoutes(app);
  const server = app.listen(0, '127.0.0.1');

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('listening', resolve);
  });

  try {
    const address = server.address();
    const url = `http://127.0.0.1:${address.port}/api/pollutions`;
    const missingHeader = await fetch(url);
    const invalidScheme = await fetch(url, {
      headers: { Authorization: 'Token invalid-token' }
    });
    const expiredToken = jwt.sign(
      { sub: publicUser.id },
      config.authTokenSecret,
      { algorithm: 'HS256', expiresIn: -1 }
    );
    const expiredResponse = await fetch(url, {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
    const validResponse = await fetch(url, {
      headers: { Authorization: `Bearer ${createAccessToken(publicUser.id)}` }
    });

    assert.equal(missingHeader.status, 401);
    assert.equal(invalidScheme.status, 401);
    assert.equal(expiredResponse.status, 401);
    assert.equal(validResponse.status, 200);
    assert.deepEqual(await validResponse.json(), []);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('pollution write routes reject requests without a Bearer token', async () => {
  const pollutionRoutes = require('../dist/routes/pollution.routes').default;
  const app = express();
  app.use(express.json());
  pollutionRoutes(app);
  const server = app.listen(0, '127.0.0.1');

  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  try {
    const address = server.address();
    const url = `http://127.0.0.1:${address.port}/api/pollutions`;
    const responses = await Promise.all([
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
      fetch(`${url}/1`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
      fetch(`${url}/1`, { method: 'DELETE' }),
      fetch(`${url}/1`)
    ]);

    assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401]);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
