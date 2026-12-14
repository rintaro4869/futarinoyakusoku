// Compare two trusted checkouts against one synthetic SQLite database.
// Requires Node 24, the existing TypeScript dependency and a generated SQLite client.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");
const { DatabaseSync } = require("node:sqlite");
const { performance } = require("node:perf_hooks");

const candidate = path.resolve(__dirname, "..");
assert.ok(process.argv[2], "Pass the path to the trusted baseline checkout");
const baseline = path.resolve(process.argv[2]);
assert.notEqual(fs.realpathSync(candidate), fs.realpathSync(baseline));
const dbRequire = createRequire(path.join(candidate, "packages/db/package.json"));
const clientModule = process.argv[3] ? path.resolve(process.argv[3]) : "@prisma/client";
const { Prisma, PrismaClient } = dbRequire(clientModule);
const tables = ["Membership", "PointLedger", "RuleEvent", "RepairAction", "RuleOccurrenceAction"];
const models = new Map(Prisma.dmmf.datamodel.models.map(model => [model.name, model]));
const start = Date.parse("2026-09-06T15:00:00Z");
const end = Date.parse("2026-09-13T14:59:59.999Z");

function quote(name) {
  assert.match(name, /^\w+$/);
  return '"' + name + '"';
}

function columns(model) {
  return model.fields.filter(field => field.kind === "scalar");
}

function sqlName(item) {
  return quote(item.dbName || item.name);
}

// Populate every scalar, including fields that were only selected by the old handlers.
// No migrations, indexes, persistent database, or remote adapter are involved.
function schema(db) {
  const sqlTypes = { String: "TEXT", DateTime: "DATETIME", Boolean: "BOOLEAN", Int: "INTEGER", Float: "REAL" };
  for (const key of tables) {
    const model = models.get(key);
    assert.ok(model, "Regenerate the client for the matching SQLite schema");
    const definitions = columns(model).map(field => {
      assert.ok(sqlTypes[field.type], "Add an explicit test mapping for the new scalar type");
      return sqlName(field) + " " + sqlTypes[field.type];
    });
    db.exec("CREATE TABLE " + sqlName(model) + " (" + definitions.join(",") + ")");
  }
}

function insert(db, key, rows) {
  const model = models.get(key);
  const fields = columns(model);
  const values = fields.map(() => "?").join(",");
  const query = db.prepare("INSERT INTO " + sqlName(model) + " VALUES(" + values + ")");
  for (const row of rows) {
    query.run(...fields.map(field => {
      if (Object.hasOwn(row, field.name)) return row[field.name];
      if (!field.isRequired) return null;
      if (field.type === "String") return "synthetic";
      return field.type === "DateTime" ? start : 0;
    }));
  }
}

const generate = (count, create) => Array.from({ length: count }, (_, index) => create(index));
const rules = generate(12, i => ({
  id: "r" + i, title: "R" + i, active: i % 2 === 0, objective: null,
  pointValue: 2, thankYouThreshold: 5, nobishiroThreshold: 4, daysOfWeek: null,
  assignee: "both", mode: "adhoc", recurrenceInterval: 1, createdAt: new Date(start)
}));

function seed(db, n, member, partner) {
  db.exec("BEGIN");
  for (const table of tables) db.exec("DELETE FROM " + sqlName(models.get(table)));
  const membership = (userId, leftAt = null) => ({
    id: "m-" + userId, coupleId: "pair", userId, leftAt, displayName: userId
  });
  insert(db, "Membership", [
    ...(member ? [membership("self")] : []),
    ...(partner ? [membership("partner")] : []),
    membership("old", start)
  ]);
  const couple = i => i % 17 === 16 ? "other" : "pair";
  const reporter = i => i % 2 ? "self" : "partner";
  insert(db, "RuleEvent", generate(n, i => ({
    id: "e" + i, coupleId: couple(i), ruleId: "r" + (i % 12), reporterUserId: reporter(i),
    targetUserId: "partner", reportType: "self",
    status: ["approved", "rejected", "expired", "pending", "approved"][i % 5],
    memo: i % 2 ? "note" : null,
    createdAt: i === 1 ? end : i === 2 ? end + 1 : i === 3 ? start - 1 : start + i * 1000,
    expiresAt: end
  })));
  insert(db, "PointLedger", generate(n, i => ({
    id: "p" + i, coupleId: couple(i), weekKey: i % 7 === 6 ? "other" : "fixture",
    points: (i % 9) - 2, userId: reporter(i), sourceEventId: "e" + i,
    pointKind: ["thank_you", "nobishiro", "other", null, "thank_you"][i % 5],
    createdAt: start + i * 1000
  })));
  insert(db, "RuleOccurrenceAction", generate(n, i => ({
    id: "a" + i, ruleId: "r" + (i % 12), actionType: i % 3 ? "recorded" : "skipped",
    occurrenceDate: start, note: "event:e" + i, createdAt: start + i * 1000
  })));
  insert(db, "RepairAction", generate(n, i => ({
    id: "z" + i, coupleId: couple(i), status: ["open", "done", "completed", "declined"][i % 4],
    createdAt: start + i * 1000
  })));
  db.exec("COMMIT");
}

function context(client, status) {
  return {
    get: key => key === "prisma" ? client : "self",
    req: { param: () => "pair", query: key => key === "status" ? status : undefined },
    json: (body, status = 200) => ({ body, status })
  };
}

// See compare.cjs. Both checkouts use the same performance/fixtures.cjs.
const handlers = directory => require(path.join(directory, "performance/fixtures.cjs")).handlers;
const original = handlers(baseline);
const revised = handlers(candidate);
assert.ok(original && revised, "Copy the current fixtures.cjs to both test checkouts first");

async function compare(db, client, count) {
  const totals = { pairs: 0, oldQueries: 0, newQueries: 0 };
  const sizes = [
    [0, false, false], [0, true, false], [3, true, false],
    [13, true, true], [97, true, true], [1250, true, true]
  ];
  const calls = [["home"], ["weekly-summary"], ["events"], ["events", "approved"], ["events", "pending"]];
  for (const sample of sizes) {
    seed(db, ...sample);
    for (const [route, status] of calls) {
      const before = await count();
      const a = await original[route](context(client, status));
      const middle = await count();
      const b = await revised[route](context(client, status));
      const after = await count();
      assert.equal(a.status, sample[1] ? 200 : 403);
      assert.deepStrictEqual(b, a);
      totals.pairs++;
      totals.oldQueries += middle - before;
      totals.newQueries += after - middle;
    }
  }
  assert.equal(totals.pairs, sizes.length * calls.length);
  assert.ok(totals.newQueries > 0 && totals.newQueries <= totals.oldQueries, "Unexpected query growth");
  return totals;
}

async function measure(client) {
  const times = {};
  for (const route of ["home", "weekly-summary", "events"]) {
    const old = [], updated = [];
    for (let i = 0; i < 8; i++) {
      const order = i % 2 ? [revised, original] : [original, revised];
      for (const handlers of order) {
        const began = performance.now();
        const result = await handlers[route](context(client));
        const elapsed = performance.now() - began;
        assert.equal(result.status, 200);
        if (i) (handlers === original ? old : updated).push(elapsed);
      }
    }
    const median = list => list.sort((a, b) => a - b)[3];
    times[route] = { old: median(old), updated: median(updated) };
  }
  return times;
}

async function run() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pairlog-sqlite-"));
  let db, prisma;
  try {
    const file = path.join(temp, "fixture.sqlite");
    db = new DatabaseSync(file);
    schema(db);
    prisma = new PrismaClient({
      datasources: { db: { url: "file:" + file } },
      log: [{ emit: "event", level: "query" }]
    });
    let requests = 0;
    // Query events may reach JS after the operation's promise resolves. Drain
    // earlier events before assigning them to one version. The marker query
    // is excluded from both the counts and the separately timed workload.
    let mark;
    prisma.$on("query", event => {
      if (event.query.includes("pairlog_measurement_boundary")) mark?.();
      else requests++;
    });
    async function count() {
      const observed = new Promise(resolve => { mark = resolve; });
      await prisma.$queryRaw`SELECT 1 AS pairlog_measurement_boundary`;
      let timer;
      try {
        await Promise.race([observed, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Query event timeout")), 5000);
        })]);
        return requests;
      } finally {
        clearTimeout(timer);
        mark = undefined;
      }
    }
    // Fixtures supply rule lookups, auth context and a fixed week boundary.
    const client = new Proxy(prisma, {
      get: (target, key) => key === "rules" ? async () => rules : target[key]
    });
    const totals = await compare(db, client, count);
    console.log(JSON.stringify({ ...totals, times: await measure(client) }));
  } finally {
    try {
      await prisma?.$disconnect();
    } finally {
      db?.close();
      for (const suffix of ["", "-shm", "-wal", "-journal"]) {
        const own = path.join(temp, "fixture.sqlite" + suffix);
        if (fs.existsSync(own)) fs.unlinkSync(own);
      }
      fs.rmdirSync(temp);
    }
  }
}

run().catch(error => {
  // Keep client configuration, SQL text and row values out of logs.
  console.error("SQLite comparison failed", error.name, error.code || "");
  process.exitCode = 1;
});
