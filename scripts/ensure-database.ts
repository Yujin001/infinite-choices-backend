import pg from "pg";

const { Client } = pg;
const connection = {
  host: process.env.PGHOST ?? "127.0.0.1",
  port: Number.parseInt(process.env.PGPORT ?? "5432", 10),
  user: process.env.PGUSER ?? "postgres",
  password: process.env.PGPASSWORD ?? "postgres",
  database: "postgres",
};
const databaseName = process.env.PGDATABASE ?? "infinite_choices";
const client = new Client(connection);

await client.connect();
const result = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [databaseName]);
if (result.rowCount === 0) {
  await client.query(`CREATE DATABASE "${databaseName.replaceAll('"', '""')}"`);
  console.log(`Created database ${databaseName}`);
} else {
  console.log(`Database ${databaseName} already exists`);
}
await client.end();
