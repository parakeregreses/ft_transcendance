import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  engine: 'classic',
  datasource: {
    //tells the Prisma CLI where the database lives
    url: env('DATABASE_URL'),
  },
});

