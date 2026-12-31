// A small in-memory stand-in for the Supabase client, covering only the calls src/server makes.
// Unique keys are enforced the way Postgres does, so idempotency tests mean something.
type Row = Record<string, unknown>;
const keys: Record<string, string[][]> = {
  people: [["id"]], conversations: [["person_id"]], messages: [["id"], ["feed_id", "client_id"]],
};

export function fakeDb() {
  const tables: Record<string, Row[]> = {};
  let nextId = 1;
  const rpc: Record<string, (args: Row) => unknown> = { allow_action: () => true, spend: () => true };
  const files = new Map<string, Blob>();

  function from(name: string) {
    const rows = (tables[name] ??= []);
    const filters: ((r: Row) => boolean)[] = [];
    let op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
    let payload: Row | Row[] = {}; let opts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
    let orderBy: string | null = null; let limit = Infinity; let single: "one" | "maybe" | null = null;
    const same = (a: Row, b: Row, cols: string[]) => cols.every((c) => a[c] === b[c]);

    function run() {
      if (op === "insert" || op === "upsert") {
        const out: Row[] = [];
        for (const p of Array.isArray(payload) ? payload : [payload]) {
          const row: Row = name === "messages" ? { id: nextId++, created_at: new Date().toISOString(), ...p } : { ...p };
          const cols = opts.onConflict?.split(",");
          const hit = cols && rows.find((r) => same(r, row, cols));
          if (op === "upsert" && hit) { if (!opts.ignoreDuplicates) { Object.assign(hit, p); out.push(hit); } continue; }
          if ((keys[name] ?? []).some((k) => rows.some((r) => same(r, row, k) && k.every((c) => row[c] !== undefined))))
            return { data: null, error: { code: "23505", message: `duplicate key in ${name}` } };
          rows.push(row); out.push(row);
        }
        return { data: out, error: null };
      }
      let hits = rows.filter((r) => filters.every((f) => f(r)));
      if (op === "update") { hits.forEach((r) => Object.assign(r, payload)); return { data: hits, error: null }; }
      if (op === "delete") { for (const r of hits) rows.splice(rows.indexOf(r), 1); return { data: hits, error: null }; }
      if (orderBy) { const c = orderBy; hits = [...hits].sort((a, b) => (a[c] as number) - (b[c] as number)); }
      hits = hits.slice(0, limit);
      if (single === "one") return hits.length === 1 ? { data: hits[0], error: null } : { data: null, error: { message: "not one row" } };
      if (single === "maybe") return { data: hits[0] ?? null, error: null };
      return { data: hits, error: null };
    }

    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      gt: (c: string, v: number) => (filters.push((r) => (r[c] as number) > v), q),
      // Only the "a.eq.x,b.eq.y" form that src/server uses.
      or: (s: string) => (filters.push((r) => s.split(",").some((p) => { const [c, , v] = p.split("."); return String(r[c!]) === v; })), q),
      order: (c: string) => ((orderBy = c), q),
      limit: (n: number) => ((limit = n), q),
      insert: (p: Row | Row[]) => ((op = "insert"), (payload = p), q),
      upsert: (p: Row | Row[], o = {}) => ((op = "upsert"), (payload = p), (opts = o), q),
      update: (p: Row) => ((op = "update"), (payload = p), q),
      delete: () => ((op = "delete"), q),
      single: () => ((single = "one"), q),
      maybeSingle: () => ((single = "maybe"), q),
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve().then(run).then(ok, bad),
    };
    return q;
  }

  const bucket = (id: string) => ({
    upload: async (path: string, file: Blob) => (files.set(`${id}/${path}`, file), { data: { path }, error: null }),
    download: async (path: string) => {
      const f = files.get(`${id}/${path}`);
      return f ? { data: f, error: null } : { data: null, error: { message: "not found" } };
    },
    createSignedUrl: async (path: string, seconds: number) => files.has(`${id}/${path}`)
      ? { data: { signedUrl: `https://files.test/${id}/${path}?expires=${seconds}` }, error: null }
      : { data: null, error: { message: "Object not found" } },
  });

  return {
    tables, rpc, files,
    client: {
      from,
      rpc: async (fn: string, args: Row) => ({ data: rpc[fn]?.(args) ?? null, error: null }),
      storage: { from: bucket },
    },
  };
}
