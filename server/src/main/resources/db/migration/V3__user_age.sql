ALTER TABLE users ADD COLUMN age INTEGER;

UPDATE users SET age = 42 WHERE username = 'demo_admin' AND age IS NULL;
UPDATE users SET age = 34 WHERE username = 'ivanov' AND age IS NULL;
UPDATE users SET age = 29 WHERE username = 'petrova' AND age IS NULL;
UPDATE users SET age = 37 WHERE username = 'sidorov' AND age IS NULL;
