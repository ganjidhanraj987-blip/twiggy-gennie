-- Automatically creates an isolated local test database alongside twiggy_dev
SELECT 'CREATE DATABASE twiggy_test OWNER twiggy_dev'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'twiggy_test')\gexec
