// Similarity + layout helpers for the customer constellation.
// Pure functions only: safe to run on the server and in the browser.

const STOP = new Set([
  "ltd", "limited", "enterprise", "enterprises", "ventures", "nig", "nigeria", "plc",
  "and", "&", "the", "co", "company", "services", "service", "global", "integrated", "sons",
]);

export const normalize = (value = "") =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const tokens = (value = "") =>
  normalize(value)
    .split(" ")
    .filter((t) => t.length > 1 && !STOP.has(t));

export const digits = (value = "") => String(value || "").replace(/\D/g, "");

const jaccard = (a, b) => {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size || !B.size) return 0;
  let shared = 0;
  A.forEach((t) => {
    if (B.has(t)) shared += 1;
  });
  return shared / (A.size + B.size - shared);
};

const prefixScore = (a, b) => {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.startsWith(y) || y.startsWith(x)) return 0.82;
  const min = Math.min(x.length, y.length);
  let i = 0;
  while (i < min && x[i] === y[i]) i += 1;
  return i >= 4 ? Math.min(0.75, i / Math.max(x.length, y.length) + 0.35) : 0;
};

/**
 * How strongly two client records look like the same customer.
 * Names dominate, but a shared phone, email or address can rescue a mis-spelling.
 */
export const similarity = (a, b) => {
  const nameA = a.business_name || a.name || "";
  const nameB = b.business_name || b.name || "";
  const nameScore = Math.max(
    jaccard(tokens(nameA), tokens(nameB)),
    prefixScore(nameA, nameB),
    jaccard(tokens(a.name || nameA), tokens(b.name || nameB)),
  );

  let signal = 0;
  const phoneA = digits(a.phone);
  const phoneB = digits(b.phone);
  if (phoneA && phoneB && phoneA.slice(-7) === phoneB.slice(-7)) signal = Math.max(signal, 0.95);

  const emailA = normalize(a.email);
  const emailB = normalize(b.email);
  if (emailA && emailB && emailA === emailB) signal = Math.max(signal, 0.9);
  else if (emailA && emailB && emailA.split("@")[1] === emailB.split("@")[1] && emailA.split("@")[1]?.length > 3)
    signal = Math.max(signal, 0.4);

  const addrScore = jaccard(tokens(a.address), tokens(b.address));
  if (addrScore > 0.6) signal = Math.max(signal, 0.55 + addrScore * 0.3);

  const tagA = (a.tags || []).map(normalize);
  const tagB = (b.tags || []).map(normalize);
  const sharedTags = tagA.filter((t) => tagB.includes(t)).length;

  return Math.min(1, nameScore * 0.72 + signal * 0.35 + Math.min(sharedTags, 2) * 0.08);
};

/** Ranked match candidates for a free-typed name (and optional phone). */
export const rankMatches = (query, clients, limit = 6) => {
  const probe = {
    name: query?.name || "",
    business_name: query?.business_name || query?.name || "",
    phone: query?.phone || "",
    email: query?.email || "",
    address: query?.address || "",
  };
  if (!normalize(probe.name) && !digits(probe.phone)) return [];
  return clients
    .map((c) => ({ client: c, score: similarity(probe, c) }))
    .filter((r) => r.score >= 0.32)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};

const bigrams = (value = "") => {
  const s = normalize(value);
  const set = new Set();
  for (let i = 0; i < s.length - 1; i += 1) set.add(s.slice(i, i + 2));
  return set;
};

/** Sets of profiles that look like the same customer (two or more each). */
export const similarGroups = (clients = [], threshold = 0.72) => {
  // Name, phone and letter pairs are read once per profile, not per pair.
  const read = clients.map((client) => {
    const name = client.business_name || client.name || "";
    return {
      client,
      name,
      key: normalize(name),
      pairs: bigrams(name),
      phone: digits(client.phone),
    };
  });

  const linked = (a, b) => {
    // A short name typed twice ("DV" and "Dv") is the same entry.
    if (a.key && a.key === b.key && a.key.length <= 3) return true;
    let shared = 0;
    a.pairs.forEach((pair) => {
      if (b.pairs.has(pair)) shared += 1;
    });
    const byName = a.pairs.size && b.pairs.size ? (2 * shared) / (a.pairs.size + b.pairs.size) : 0;
    if (byName >= threshold) return true;
    return Boolean(a.phone && b.phone && a.phone.slice(-7) === b.phone.slice(-7));
  };

  // Profiles joined by the same name or the same phone form one set; a shared
  // email alone is not enough, since one person can file two businesses.
  const parent = clients.map((_, i) => i);
  const find = (i) => {
    let root = i;
    while (parent[root] !== root) root = parent[root];
    while (parent[i] !== root) {
      const next = parent[i];
      parent[i] = root;
      i = next;
    }
    return root;
  };

  for (let i = 0; i < read.length; i += 1) {
    for (let j = i + 1; j < read.length; j += 1) {
      if (!linked(read[i], read[j])) continue;
      const a = find(i);
      const b = find(j);
      if (a !== b) parent[b] = a;
    }
  }

  const buckets = new Map();
  clients.forEach((client, i) => {
    const root = find(i);
    if (!buckets.has(root)) buckets.set(root, []);
    buckets.get(root).push(client);
  });

  return [...buckets.values()].filter((group) => group.length > 1);
};

/** Build nodes and edges for the constellation from client records. */
export const buildGraph = (clients = [], threshold = 0.42) => {
  const nodes = clients.map((c) => ({
    id: c.id,
    label: c.business_name || c.name || "Unnamed",
    phone: c.phone || "",
    jobs: c.job_count || 0,
    total: c.total_paid || 0,
    outstanding: c.outstanding || 0,
    to: `/clients/${c.id}`,
    weight: Math.max(1, Number(c.job_count || 0)),
  }));
  const links = [];
  for (let i = 0; i < clients.length; i += 1) {
    for (let j = i + 1; j < clients.length; j += 1) {
      const score = similarity(clients[i], clients[j]);
      if (score >= threshold) links.push({ source: clients[i].id, target: clients[j].id, strength: score });
    }
  }
  return { nodes, links };
};

/** Deterministic force layout (no randomness, so server and client agree). */
export const layoutGraph = (nodes = [], links = [], width = 760, height = 460) => {
  const n = nodes.length;
  if (!n) return [];
  const cx = width / 2;
  const cy = height / 2;
  const ring = Math.min(width, height) * 0.33;
  const pos = nodes.map((node, i) => {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    return {
      ...node,
      x: cx + Math.cos(angle) * ring * (0.6 + ((i * 37) % 40) / 100),
      y: cy + Math.sin(angle) * ring * (0.6 + ((i * 53) % 40) / 100),
    };
  });
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const pairs = links
    .map((l) => [index.get(l.source), index.get(l.target), l.strength || 0.5])
    .filter(([a, b]) => a != null && b != null && a !== b);

  for (let step = 0; step < 160; step += 1) {
    const dxs = new Array(n).fill(0);
    const dys = new Array(n).fill(0);
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        let dx = pos[i].x - pos[j].x;
        let dy = pos[i].y - pos[j].y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) {
          dx = 0.5;
          dy = 0.5;
          d2 = 0.5;
        }
        const d = Math.sqrt(d2);
        const force = 5200 / d2;
        dxs[i] += (dx / d) * force;
        dys[i] += (dy / d) * force;
        dxs[j] -= (dx / d) * force;
        dys[j] -= (dy / d) * force;
      }
    }
    pairs.forEach(([a, b, s]) => {
      const dx = pos[b].x - pos[a].x;
      const dy = pos[b].y - pos[a].y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const target = 190 - 90 * s;
      const f = (d - target) * 0.018;
      dxs[a] += (dx / d) * f;
      dys[a] += (dy / d) * f;
      dxs[b] -= (dx / d) * f;
      dys[b] -= (dy / d) * f;
    });
    for (let i = 0; i < n; i += 1) {
      dxs[i] += (cx - pos[i].x) * 0.006;
      dys[i] += (cy - pos[i].y) * 0.006;
      pos[i].x = Math.max(34, Math.min(width - 34, pos[i].x + Math.max(-12, Math.min(12, dxs[i]))));
      pos[i].y = Math.max(34, Math.min(height - 34, pos[i].y + Math.max(-12, Math.min(12, dys[i]))));
    }
  }
  return pos;
};