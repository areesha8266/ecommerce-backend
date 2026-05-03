require('dotenv').config();
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/db');

// Create the users table before all tests
beforeAll(async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
});

// Clean up test data after all tests
afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email LIKE '%@test.com'");
  await pool.end();
});

describe('POST /users', () => {
  it('should register a new user and store them in the database', async () => {
    const newUser = {
      name: 'Jane Doe',
      email: 'jane.doe@test.com',
      password: 'securepassword123',
    };

    const response = await request(app).post('/users').send(newUser);

    // Verify HTTP response
    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body.name).toBe(newUser.name);
    expect(response.body.email).toBe(newUser.email);
    expect(response.body).not.toHaveProperty('password'); // password not returned

    // Verify the user is actually stored in the database
    const dbResult = await pool.query('SELECT * FROM users WHERE email = $1', [newUser.email]);
    expect(dbResult.rows.length).toBe(1);
    expect(dbResult.rows[0].name).toBe(newUser.name);
    expect(dbResult.rows[0].email).toBe(newUser.email);
  });

  it('should return 400 if required fields are missing', async () => {
    const response = await request(app).post('/users').send({ name: 'No Email' });
    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
  });

  it('should return 409 if email already exists', async () => {
    const user = {
      name: 'Duplicate User',
      email: 'duplicate@test.com',
      password: 'password123',
    };

    // First registration
    await request(app).post('/users').send(user);

    // Second registration with same email
    const response = await request(app).post('/users').send(user);
    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Email already exists');
  });
});
