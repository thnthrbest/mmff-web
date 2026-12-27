CREATE DATABASE IF NOT EXISTS mmff_test;
GRANT ALL PRIVILEGES ON mmff_test.* TO 'mmff'@'%';
-- Prisma Migrate (migrate dev) creates and drops a temporary shadow database.
GRANT CREATE, DROP, ALTER, REFERENCES, INDEX, SELECT, INSERT, UPDATE, DELETE ON *.* TO 'mmff'@'%';
FLUSH PRIVILEGES;
