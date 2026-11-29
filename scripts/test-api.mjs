// For Playwright: the API in test mode on the end-to-end tests' port, with an empty database file.
// Usage: node scripts/test-api.mjs <database file> <port>
import { freshDatabase, root, run, testServers } from "./test-servers.mjs";
import path from "node:path";

const [file, port] = process.argv.slice(2);
const database = path.resolve(root, file);
freshDatabase(database);
const [api] = testServers({ apiPort: Number(port), webPort: 0, database });
run([api]);
