// Baixa do OpenStreetMap (Overpass) os trilhos e as estações das linhas usadas no roteiro
// e grava transit.js. Uso: node tools/build-transit.js
const fs = require("fs");
const path = require("path");

const LINES = {
  L1: { rel: 3596994, name: "Linha 1-Azul", short: "Linha 1", kind: "metrô", color: "#0455a1" },
  L2: { rel: 3619669, name: "Linha 2-Verde", short: "Linha 2", kind: "metrô", color: "#007e5e" },
  L3: { rel: 419274, name: "Linha 3-Vermelha", short: "Linha 3", kind: "metrô", color: "#ee372f" },
  L5: { rel: 419266, name: "Linha 5-Lilás", short: "Linha 5", kind: "metrô", color: "#9b3894" },
  L10: { rel: 420129, name: "Linha 10-Turquesa", short: "Linha 10", kind: "trem", color: "#00a8a8" }
};

// Estações que faltam na relação do OSM (posição aproximada; o site encaixa cada uma nos trilhos).
const EXTRA = {
  L10: [
    { name: "Juventus-Mooca", lat: -23.5592, lng: -46.6077 },
    { name: "Tamanduateí", lat: -23.59322, lng: -46.58913 },
    { name: "Utinga", lat: -23.6206, lng: -46.5476 }
  ]
};

const r5 = (x) => Math.round(x * 1e5) / 1e5;
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

async function overpass(q) {
  const hosts = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
  for (let i = 1; i <= 6; i++) {
    try {
      const r = await fetch(hosts[(i - 1) % hosts.length], {
        method: "POST",
        headers: { "User-Agent": "trip-map-local/1.0", "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(q)
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      console.log("falhou", e.message, "tentativa", i);
      await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }
  throw new Error("Overpass indisponível");
}

// Junta os trechos (ways) da relação numa linha só, invertendo os que vierem ao contrário.
function stitch(ways) {
  let line = [];
  for (const w of ways) {
    let pts = w.geometry.map((g) => [g.lon, g.lat]);
    if (!line.length) { line = pts; continue; }
    const end = line[line.length - 1], start = line[0];
    const opts = [
      [d2(end, pts[0]), "append"],
      [d2(end, pts[pts.length - 1]), "appendRev"],
      [d2(start, pts[pts.length - 1]), "prepend"],
      [d2(start, pts[0]), "prependRev"]
    ].sort((a, b) => a[0] - b[0]);
    const how = opts[0][1];
    if (how === "append") line = line.concat(pts.slice(1));
    else if (how === "appendRev") line = line.concat(pts.reverse().slice(1));
    else if (how === "prepend") line = pts.concat(line.slice(1));
    else line = pts.reverse().concat(line.slice(1));
  }
  return line;
}

(async () => {
  const out = {};
  for (const [key, L] of Object.entries(LINES)) {
    const j = await overpass(`[out:json][timeout:120];relation(${L.rel});out geom;`);
    const rel = j.elements[0];
    const ways = rel.members.filter((m) => m.type === "way" && (m.role === "" || m.role === "route") && m.geometry);
    const stops = rel.members.filter((m) => m.type === "node" && /^stop/.test(m.role));
    const ids = stops.map((s) => s.ref);
    const nodes = await overpass(`[out:json];node(id:${ids.join(",")});out;`);
    const byId = {};
    nodes.elements.forEach((n) => (byId[n.id] = n));
    const stations = [];
    stops.forEach((s) => {
      const n = byId[s.ref];
      if (!n) return;
      const name = (n.tags && (n.tags.name || n.tags["name:pt"])) || "?";
      if (stations.length && stations[stations.length - 1].name === name) return;
      stations.push({ name, lat: r5(n.lat), lng: r5(n.lon) });
    });
    (EXTRA[key] || []).forEach((x) => { if (!stations.some((s) => s.name === x.name)) stations.push(x); });
    const pathPts = stitch(ways).map(([x, y]) => [r5(x), r5(y)]);
    out[key] = { name: L.name, short: L.short, kind: L.kind, color: L.color, stations, path: pathPts };
    console.log(key, stations.length, "estações,", pathPts.length, "pontos:", stations.map((s) => s.name).join(" · "));
  }
  fs.writeFileSync(path.join(__dirname, "..", "transit.js"),
    "// Gerado por tools/build-transit.js a partir do OpenStreetMap (© colaboradores do OSM, ODbL).\nwindow.TRANSIT = " + JSON.stringify(out) + ";\n");
})();
