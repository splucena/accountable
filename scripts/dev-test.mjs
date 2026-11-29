// `npm run dev:test`: the app in test mode, for the ui-check agent and for trying it without Supabase.
// http://localhost:5190, signed in with any email and the password `test-password`.
// It has its own SQLite file with the sample data, and never touches Supabase or your `npm run dev` data.
import path from "node:path";
import { freshDatabase, root, run, testServers } from "./test-servers.mjs";

const database = path.join(root, "data", "dev-test.db");
freshDatabase(database);
console.log("Accountable in test mode: http://localhost:5190 (sign in with any email and the password test-password)");
run(testServers({ apiPort: 8200, webPort: 5190, database }));
