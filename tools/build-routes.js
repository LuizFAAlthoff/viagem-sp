// Calcula as rotas de todos os dias uma vez e grava routes.js, para o site não depender
// do servidor de rotas a cada visita. Uso: node tools/build-routes.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "data.js"), "utf8"), ctx);
const TRIP = ctx.window.TRIP;
const out = path.join(root, "routes.js");

let existing = {};
if (fs.existsSync(out)) {
  const c = { window: {} };
  vm.runInNewContext(fs.readFileSync(out, "utf8"), c);
  existing = c.window.ROUTES || {};
}

const PROFILE = { foot: "routed-foot", car: "routed-car", bus: "routed-car" };
const ll = (k) => ({ lat: TRIP.places[k][0], lng: TRIP.places[k][1] });
const key = (a, b, m) => a.lat + "," + a.lng + ">" + b.lat + "," + b.lng + "|" + m;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const legs = new Map();
for (const day of TRIP.days) {
  for (const list of [day.stops, day.alt || []]) {
    let prev = null;
    for (const s of list) {
      if (!s.p) continue;
      const here = ll(s.p);
      const mode = s.via || day.mode;
      if (prev && PROFILE[mode]) legs.set(key(prev, here, mode), { a: prev, b: here, mode });
      prev = here;
    }
  }
}

(async () => {
  const routes = {};
  let n = 0;
  for (const [k, { a, b, mode }] of legs) {
    n++;
    if (existing[k]) { routes[k] = existing[k]; continue; }
    const url = `https://routing.openstreetmap.de/${PROFILE[mode]}/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const r = await fetch(url, { headers: { "User-Agent": "trip-map-local/1.0" } });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json();
        const rt = j.routes[0];
        routes[k] = {
          geom: rt.geometry.coordinates.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]),
          dist: Math.round(rt.distance),
          secs: Math.round(rt.duration),
          approx: false
        };
        console.log(`${n}/${legs.size} ok ${mode} ${(rt.distance / 1000).toFixed(1)} km`);
        break;
      } catch (e) {
        console.log(`${n}/${legs.size} falhou (${e.message}), tentativa ${attempt}`);
        await sleep(3000 * attempt);
      }
    }
    await sleep(1300);
  }
  fs.writeFileSync(out, "// Gerado por tools/build-routes.js: rotas do OpenStreetMap (FOSSGIS OSRM).\nwindow.ROUTES = " + JSON.stringify(routes) + ";\n");
  console.log("gravado:", Object.keys(routes).length, "de", legs.size, "trechos");
})();
