(function () {
  "use strict";
  var TRIP = window.TRIP;
  var P = TRIP.places;
  var DAYS = TRIP.days;
  var panel = document.getElementById("panel");
  var statusEl = document.getElementById("status");

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toMin(hm) { var a = hm.split(":"); return +a[0] * 60 + +a[1]; }
  function hhmm(m) {
    m = Math.round(m);
    var h = Math.floor(m / 60) % 24, mm = ((m % 60) + 60) % 60;
    return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
  }
  function dur(m) {
    m = Math.round(m);
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60), r = m % 60;
    return h + "h" + (r ? (r < 10 ? "0" : "") + r : "");
  }
  function dist(d) {
    if (d == null) return "";
    if (d < 1000) return Math.round(d / 10) * 10 + " m";
    return (d / 1000).toFixed(d < 10000 ? 1 : 0).replace(".", ",") + " km";
  }
  function ll(key) { var c = P[key]; return c ? { lat: c[0], lng: c[1] } : null; }
  function haversine(a, b) {
    var R = 6371000, r = Math.PI / 180;
    var dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function showStatus(t) { if (!t) { statusEl.hidden = true; return; } statusEl.textContent = t; statusEl.hidden = false; }

  var MODES = {
    foot: { icon: "🚶", label: "a pé", profile: "routed-foot", kmh: 4.5, buffer: 0 },
    car: { icon: "🚗", label: "carro ou app", profile: "routed-car", kmh: 24, buffer: 10 },
    bus: { icon: "🚌", label: "ônibus", profile: "routed-car", kmh: 65, buffer: 0 },
    transit: { icon: "🚆", label: "trem e metrô", profile: null, kmh: 25, buffer: 0 }
  };
  var KIND_ICON = { meal: "🍽", meet: "♥", home: "⌂", hub: "↗" };

  // ---------- state ----------
  var state = { day: null, legs: {}, rows: [], markers: [], sel: -1, touring: false, gen: 0, editing: false };
  function toggleOn(day) {
    if (!day.toggle) return true;
    var v = localStorage.getItem("toggle:" + day.toggle.key);
    return v === null ? true : v === "1";
  }
  function variant(day) { return day.toggle && !toggleOn(day) ? "alt" : "main"; }
  function baseStops(day) { return variant(day) === "alt" ? day.alt : day.stops; }
  function baseStart(day) { return variant(day) === "alt" ? day.altStart : day.start; }
  // Mudanças feitas no site ficam no navegador (localStorage), por dia e por variante.
  function editKey(day) { return "roteiro2:" + day.id + ":" + variant(day); }
  function startKey(day) { return "inicio2:" + day.id + ":" + variant(day); }
  function activeStops(day) {
    try { var v = localStorage.getItem(editKey(day)); if (v) return JSON.parse(v); } catch (e) { /* ignora */ }
    return baseStops(day);
  }
  function activeStart(day) { return localStorage.getItem(startKey(day)) || baseStart(day); }
  function isEdited(day) { return !!(localStorage.getItem(editKey(day)) || localStorage.getItem(startKey(day))); }
  function saveStops(day, stops) { localStorage.setItem(editKey(day), JSON.stringify(stops)); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  // Nome legível de cada lugar, para o seletor de novas paradas.
  var OPTIONS = TRIP.options || [];
  var PLACE_NAME = {};
  OPTIONS.forEach(function (o) { if (o.p) PLACE_NAME[o.p] = o.name; });
  DAYS.forEach(function (d) {
    (d.stops.concat(d.alt || [])).forEach(function (s) {
      if (s.p && !PLACE_NAME[s.p] && s.kind !== "home" && s.kind !== "hub" && s.kind !== "meal" && s.kind !== "meet") PLACE_NAME[s.p] = s.name;
    });
  });
  function usedPlaces() {
    var used = {};
    DAYS.forEach(function (d) {
      var v = toggleOn(d);
      activeStops(d).forEach(function (s) { if (s.p) used[s.p] = d; });
      if (d.toggle && v) (d.alt || []).forEach(function (s) { if (s.p && !used[s.p]) used[s.p] = d; });
    });
    return used;
  }
  // Onde entra uma parada nova: depois da selecionada; senão antes do fim do dia (volta, aeroporto, encontro da noite).
  function insertIndex(stops) {
    if (state.sel >= 0 && state.sel < stops.length - 1) return state.sel + 1;
    var i = stops.length;
    while (i > 1) {
      var s = stops[i - 1];
      var row = state.rows[i - 1];
      var evening = row && row.s.name === s.name && row.arrive >= 18 * 60;
      if (s.kind === "home" || s.kind === "hub" || s.kind === "meet" || (s.kind === "meal" && evening) || (s.open && toMin(s.open) >= 19 * 60)) i--; else break;
    }
    return i;
  }
  function addStop(day, stop) {
    var stops = clone(activeStops(day));
    var at = insertIndex(stops);
    stops.splice(at, 0, stop);
    saveStops(day, stops);
    state.sel = at;
  }
  function stopFromOption(o) {
    var s = { name: o.name, dur: 60 };
    if (o.p) s.p = o.p; else s.travel = 20;
    if (o.note) s.note = o.note;
    return s;
  }

  // ---------- routing (OSRM da FOSSGIS, com cache e plano B em linha reta) ----------
  // Rotas já calculadas (routes.js); o servidor de rotas só é consultado para trechos novos.
  var mem = Object.assign({}, window.ROUTES || {});
  function legKey(a, b, mode) { return a.lat + "," + a.lng + ">" + b.lat + "," + b.lng + "|" + mode; }
  function straight(a, b, mode) {
    var d = haversine(a, b) * (mode === "transit" ? 1 : 1.35);
    return { geom: [[a.lng, a.lat], [b.lng, b.lat]], dist: d, secs: d / (MODES[mode].kmh * 1000 / 3600), approx: mode !== "transit" };
  }
  function fetchLeg(a, b, mode) {
    var key = legKey(a, b, mode);
    if (mem[key]) return Promise.resolve(mem[key]);
    var prof = MODES[mode].profile;
    if (!prof) { mem[key] = straight(a, b, mode); return Promise.resolve(mem[key]); }
    try {
      var cached = localStorage.getItem("leg:" + key);
      if (cached) { mem[key] = JSON.parse(cached); return Promise.resolve(mem[key]); }
    } catch (e) { /* sem cache */ }
    var url = "https://routing.openstreetmap.de/" + prof + "/route/v1/driving/" +
      a.lng + "," + a.lat + ";" + b.lng + "," + b.lat + "?overview=full&geometries=geojson";
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(url, { signal: ctl.signal }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      if (!j.routes || !j.routes.length) throw new Error("sem rota");
      var rt = j.routes[0];
      var leg = { geom: rt.geometry.coordinates, dist: rt.distance, secs: rt.duration, approx: false };
      mem[key] = leg;
      try { localStorage.setItem("leg:" + key, JSON.stringify(leg)); } catch (e) { /* cheio */ }
      return leg;
    }).catch(function () {
      clearTimeout(timer);
      return straight(a, b, mode);
    });
  }

  // ---------- trem e metrô (trilhos e estações do OpenStreetMap, em transit.js) ----------
  var LINES = window.TRANSIT || {};
  function norm(t) { return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  // Cada estação é encaixada no ponto mais próximo dos trilhos e as estações ficam na ordem da linha.
  Object.keys(LINES).forEach(function (k) {
    var L = LINES[k], cum = [0];
    for (var i = 1; i < L.path.length; i++) {
      cum.push(cum[i - 1] + haversine({ lng: L.path[i - 1][0], lat: L.path[i - 1][1] }, { lng: L.path[i][0], lat: L.path[i][1] }));
    }
    L.cum = cum;
    L.stations.forEach(function (st) {
      var best = 0, bd = Infinity;
      L.path.forEach(function (pt, i) { var d = (pt[0] - st.lng) * (pt[0] - st.lng) + (pt[1] - st.lat) * (pt[1] - st.lat); if (d < bd) { bd = d; best = i; } });
      st.idx = best;
    });
    L.stations.sort(function (a, b) { return a.idx - b.idx; });
  });
  function station(lineKey, q) {
    var L = LINES[lineKey]; if (!L) return null;
    var n = norm(q);
    return L.stations.find(function (s) { return norm(s.name) === n; }) ||
      L.stations.find(function (s) { return norm(s.name).split(/\s+[-–]\s+/).indexOf(n) >= 0; }) ||
      L.stations.find(function (s) { return norm(s.name).indexOf(n) >= 0; }) || null;
  }
  function shortName(st) { var parts = st.name.split(/\s+[-–]\s+/); return parts.length > 1 && /santo andre|tiete|liberdade/.test(norm(parts[1])) ? parts[1] : parts[0]; }
  // Um trecho de trem/metrô entre duas estações: geometria pelos trilhos, estações no caminho e tempo.
  function rideSeg(lineKey, fromName, toName, first) {
    var L = LINES[lineKey], a = station(lineKey, fromName), b = station(lineKey, toName);
    if (!L || !a || !b) return null;
    var lo = Math.min(a.idx, b.idx), hi = Math.max(a.idx, b.idx);
    var coords = L.path.slice(lo, hi + 1);
    var between = L.stations.filter(function (s) { return s.idx >= lo && s.idx <= hi; });
    if (a.idx > b.idx) { coords = coords.slice().reverse(); between = between.slice().reverse(); }
    var dist = Math.abs(L.cum[b.idx] - L.cum[a.idx]);
    var stops = between.length - 1;
    var trem = L.kind === "trem";
    var ride = Math.max(dist / ((trem ? 42 : 34) * 1000 / 60), stops * (trem ? 3 : 2));
    var wait = first ? (trem ? 8 : 5) : (trem ? 8 : 6);
    return { line: lineKey, L: L, from: a, to: b, coords: coords, stations: between, stops: stops, dist: dist, mins: Math.round(ride + wait), wait: wait };
  }
  // Trajeto completo: a pé até a primeira estação, linhas com baldeação, a pé até o destino.
  function transitTrip(prev, here, ride) {
    var segs = [];
    for (var i = 0; i < ride.length; i++) {
      var sg = rideSeg(ride[i][0], ride[i][1], ride[i][2], i === 0);
      if (!sg) return null;
      segs.push(sg);
    }
    var s0 = segs[0].from, sN = segs[segs.length - 1].to;
    return { segs: segs, walkIn: { a: prev, b: { lat: s0.lat, lng: s0.lng } }, walkOut: { a: { lat: sN.lat, lng: sN.lng }, b: here } };
  }

  // Pares de paradas com lugar no mapa, na ordem do dia (com trem/metrô, as duas caminhadas).
  function pairsOf(day) {
    var out = [], prev = null;
    activeStops(day).forEach(function (s) {
      if (!s.p) return;
      var here = ll(s.p);
      if (prev && (prev.lat !== here.lat || prev.lng !== here.lng)) {
        var trip = s.ride && transitTrip(prev, here, s.ride);
        if (trip) {
          out.push({ a: trip.walkIn.a, b: trip.walkIn.b, mode: "foot", stop: s, walk: true });
          out.push({ a: trip.walkOut.a, b: trip.walkOut.b, mode: "foot", stop: s, walk: true });
        } else out.push({ a: prev, b: here, mode: s.via || day.mode, stop: s });
      }
      prev = here;
    });
    return out;
  }
  function walkMins(a, b) {
    var leg = state.legs[legKey(a, b, "foot")];
    var secs = leg ? leg.secs : straight(a, b, "foot").secs;
    return { mins: Math.max(2, Math.round(secs / 60)), dist: leg ? leg.dist : null, loading: !leg };
  }

  // ---------- horários ----------
  function plan(day) {
    var stops = activeStops(day);
    var t = toMin(activeStart(day));
    var prev = null, n = 0, rows = [];
    stops.forEach(function (s) {
      var travel = null;
      if (s.p) {
        var here = ll(s.p);
        var trip = prev && s.ride && (prev.lat !== here.lat || prev.lng !== here.lng) && transitTrip(prev, here, s.ride);
        if (trip) {
          var wi = walkMins(trip.walkIn.a, trip.walkIn.b), wo = walkMins(trip.walkOut.a, trip.walkOut.b);
          var total = wi.mins + wo.mins;
          trip.segs.forEach(function (sg) { total += sg.mins; });
          total = Math.ceil(total / 5) * 5;
          travel = { mode: "transit", trip: trip, walkIn: wi, walkOut: wo, mins: total, loading: wi.loading || wo.loading };
          t += total;
        } else if (prev && (prev.lat !== here.lat || prev.lng !== here.lng)) {
          var mode = s.via || day.mode;
          var leg = state.legs[legKey(prev, here, mode)];
          var mins;
          if (s.min != null) mins = s.min;
          else if (leg) mins = Math.ceil(leg.secs / 60 / 5) * 5 + MODES[mode].buffer;
          else mins = Math.ceil(straight(prev, here, mode).secs / 60 / 5) * 5 + MODES[mode].buffer;
          mins = Math.max(mins, 3);
          travel = { mode: mode, mins: mins, dist: leg ? leg.dist : null, approx: !leg || leg.approx, loading: !leg && s.min == null && MODES[mode].profile };
          t += mins;
        }
        prev = here;
        n++;
      } else if (s.travel) {
        travel = { mode: null, mins: s.travel };
        t += s.travel;
      }
      var wait = 0;
      if (s.open && t < toMin(s.open)) { wait = toMin(s.open) - t; t = toMin(s.open); }
      var arrive = t;
      var depart = s.dur == null ? null : t + s.dur;
      var late = s.by && arrive > toMin(s.by) ? arrive - toMin(s.by) : 0;
      var early = s.by && !late ? toMin(s.by) - arrive : 0;
      rows.push({ s: s, n: s.p ? n : null, travel: travel, wait: wait, arrive: arrive, depart: depart, late: late, early: early });
      if (depart != null) t = depart;
    });
    return rows;
  }

  // ---------- mapa ----------
  var map = new maplibregl.Map({
    container: "map",
    style: "https://tiles.openfreemap.org/styles/liberty",
    center: [-46.66, -23.57],
    zoom: 9.6,
    pitch: 45,
    bearing: -12,
    maxPitch: 80,
    attributionControl: { compact: true }
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  window.__map = map;
  var mapReady = false;
  var popup = new maplibregl.Popup({ offset: 20, closeButton: false, maxWidth: "260px" });

  function pad() {
    var mobile = window.innerWidth <= 760;
    return mobile
      ? { top: 50, bottom: Math.round(window.innerHeight * 0.54) + 30, left: 30, right: 30 }
      : { top: 70, bottom: 70, left: panel.offsetWidth + 60, right: 70 };
  }

  function onStyle() {
    if (mapReady) return;
    var layers = map.getStyle().layers;
    var firstSymbol = (layers.find(function (l) { return l.type === "symbol"; }) || {}).id;
    var demTiles = ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"];
    try {
      // Só sombreado de relevo: a elevação real do terreno (setTerrain) deixava a câmera "dentro" do chão
      // ao aproximar e desalinhava os marcadores. Os prédios continuam em 3D.
      map.addSource("dem-shade", { type: "raster-dem", tiles: demTiles, encoding: "terrarium", tileSize: 256, maxzoom: 14 });
      map.addLayer({ id: "relevo", type: "hillshade", source: "dem-shade",
        paint: { "hillshade-exaggeration": 0.35, "hillshade-shadow-color": "#5e4f3f", "hillshade-highlight-color": "#fffaf0" } }, firstSymbol);
    } catch (e) { console.warn("relevo indisponível", e); }

    if (!layers.some(function (l) { return l.type === "fill-extrusion"; })) {
      var srcs = map.getStyle().sources;
      var vec = Object.keys(srcs).find(function (k) { return srcs[k].type === "vector"; });
      if (vec) map.addLayer({ id: "predios-3d", type: "fill-extrusion", source: vec, "source-layer": "building", minzoom: 13.5,
        paint: { "fill-extrusion-color": "#e3d8c8", "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.88 } }, firstSymbol);
    }
    try {
      map.setSky({ "sky-color": "#a9cbe8", "horizon-color": "#f4ebdf", "fog-color": "#f4ebdf",
        "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.4, "atmosphere-blend": 0.6 });
    } catch (e) { /* versão sem céu */ }

    map.addSource("rota", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: "rota-borda", type: "line", source: "rota", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 5, 16, 12], "line-opacity": 0.9 } });
    map.addLayer({ id: "rota-linha", type: "line", source: "rota", filter: ["all", ["==", ["get", "solid"], true], ["!=", ["get", "walk"], true]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3, 16, 7] } });
    map.addLayer({ id: "rota-a-pe", type: "line", source: "rota", filter: ["==", ["get", "walk"], true],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#3a3f46", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 2, 16, 4.5], "line-dasharray": [0.1, 1.8] } });
    map.addLayer({ id: "rota-tracejada", type: "line", source: "rota", filter: ["==", ["get", "solid"], false],
      layout: { "line-join": "round" },
      paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3, 16, 6], "line-dasharray": [1.2, 1.4] } });

    // Trem e metrô: trilhos na cor de cada linha, estações com nome.
    map.addSource("trilhos", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addSource("estacoes", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: "trilhos-borda", type: "line", source: "trilhos", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 6, 16, 13] } }, "rota-borda");
    map.addLayer({ id: "trilhos-linha", type: "line", source: "trilhos", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3.5, 16, 8] } }, "rota-borda");
    map.addLayer({ id: "estacoes-ponto", type: "circle", source: "estacoes",
      paint: { "circle-color": "#ffffff", "circle-stroke-color": ["get", "color"],
        "circle-stroke-width": ["case", ["get", "end"], 3.5, 2.5], "circle-radius": ["case", ["get", "end"], 6.5, 4.5] } });
    map.addLayer({ id: "estacoes-nome", type: "symbol", source: "estacoes", minzoom: 10.5,
      layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": ["case", ["get", "end"], 13, 11.5],
        "text-offset": [0.9, 0], "text-anchor": "left", "text-optional": true },
      paint: { "text-color": "#1f2328", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } });

    mapReady = true;
    route();
  }
  // style.load chega antes do primeiro desenho; load é o plano B.
  map.on("style.load", onStyle);
  map.on("load", onStyle);

  // O MapLibre posiciona o elemento do marcador com transform: o estilo visual fica num filho.
  function markerEl(cls) {
    var wrap = document.createElement("div");
    var el = document.createElement("div");
    el.className = cls;
    wrap.appendChild(el);
    return { wrap: wrap, el: el };
  }
  function clearMarkers() { state.markers.forEach(function (m) { m.marker.remove(); }); state.markers = []; popup.remove(); }

  function setRoute(features) {
    var src = mapReady && map.getSource("rota");
    if (src) src.setData({ type: "FeatureCollection", features: features });
  }

  // O painel cobre parte do mapa: o padding fica fixo no mapa e toda câmera o respeita.
  function applyPad() { map.setPadding(pad()); }
  applyPad();
  window.addEventListener("resize", function () { map.resize(); applyPad(); });

  function fly(opts) {
    opts.essential = true;
    map.flyTo(opts);
    return new Promise(function (res) { map.once("moveend", res); });
  }

  function frame(points, opts) {
    if (!points.length) return Promise.resolve();
    var b = new maplibregl.LngLatBounds();
    points.forEach(function (p) { b.extend([p.lng, p.lat]); });
    var cam = map.cameraForBounds(b, { maxZoom: 15.4 });
    var zoom = cam ? cam.zoom - 0.2 : 12;
    return fly({ center: b.getCenter(), zoom: Math.max(zoom, 3), pitch: (opts && opts.pitch) || 52, bearing: (opts && opts.bearing) || -18, duration: 1800 });
  }

  // ---------- visão geral ----------
  function renderHome() {
    state.day = null; state.gen++; state.touring = false;
    document.documentElement.style.setProperty("--c", "#e0552f");
    var h = '<div class="home"><div class="pad"><div class="kicker">Roteiro · base em Santo André</div>' +
      "<h1>São Paulo<br>21–30 de dezembro</h1>" +
      '<p class="lede">Clique em um dia para ver o mapa 3D com a rota e os horários sugeridos. Em cada dia, use ✎ Editar para mudar a ordem, as durações e as paradas.</p></div>' +
      '<div class="legend"><span><i></i>lugar</span><span><i class="meet"></i>amigos ou parentes</span>' +
      '<span><i class="maybe"></i>talvez</span><span><i class="opt"></i>fora do roteiro</span><span><i class="limited"></i>dia com horário limitado</span></div>' +
      '<ul class="days">';
    DAYS.forEach(function (d) {
      var st = activeStops(d);
      var places = st.filter(function (s) { return s.p && s.kind !== "home" && s.kind !== "hub" && s.kind !== "meal" && s.kind !== "meet"; }).length;
      var stars = st.filter(function (s) { return s.star; }).map(function (s) { return "★ " + s.name; });
      var sub = d.region + " · " + (places ? places + (places > 1 ? " paradas" : " parada") + " · " : "") + (d.modeLabel || MODES[d.mode].label);
      h += '<li><button class="day-card' + (d.limited ? " limited" : "") + '" style="--c:' + d.color + '" data-day="' + d.id + '">' +
        '<div class="datebox"><b>' + d.id + '</b><small>' + d.wd + "</small></div>" +
        '<div><div class="t">' + esc(d.title) + (stars.length ? ' <span style="color:#d98a1c">' + esc(stars.join(" · ")) + "</span>" : "") + "</div>" +
        '<div class="s">' + esc(sub) + (isEdited(d) ? ' · <b class="edited">editado</b>' : "") + "</div></div>" +
        '<div class="go">›</div></button></li>';
    });
    h += "</ul>" + optionsHtml() + footHtml() + "</div>";
    panel.innerHTML = h;
    wireOptions();
    panel.scrollTop = 0;
    panel.querySelectorAll("[data-day]").forEach(function (b) {
      b.addEventListener("click", function () { location.hash = "#dia-" + b.dataset.day; });
    });

    if (!mapReady) return;
    clearMarkers();
    setRoute([]);
    ["trilhos", "estacoes"].forEach(function (id) { var src = map.getSource(id); if (src) src.setData({ type: "FeatureCollection", features: [] }); });
    var pts = [];
    DAYS.forEach(function (d) {
      var seen = {};
      activeStops(d).forEach(function (s) {
        if (!s.p || s.kind === "home" || seen[s.p]) return;
        seen[s.p] = 1;
        var c = ll(s.p); pts.push(c);
        var me = markerEl("mk dot"), el = me.el;
        el.style.background = d.color;
        el.title = d.wd + " " + d.date + " · " + s.name;
        el.addEventListener("click", function (ev) { ev.stopPropagation(); location.hash = "#dia-" + d.id; });
        el.addEventListener("mouseenter", function () {
          popup.setLngLat([c.lng, c.lat]).setHTML('<div class="pop"><b>' + esc(s.name) + "</b><span>" + d.wd + " " + d.date + " · clique para abrir o dia</span></div>").addTo(map);
        });
        el.addEventListener("mouseleave", function () { popup.remove(); });
        state.markers.push({ marker: new maplibregl.Marker({ element: me.wrap }).setLngLat([c.lng, c.lat]).addTo(map) });
      });
    });
    optionMarkers(null);
    var sp = pts.filter(function (p) { return p.lat < -23.3; }); // a cidade; Campinas fica fora do enquadramento inicial
    frame(sp, { pitch: 48, bearing: -12 });
  }

  // ---------- opções fora do roteiro ----------
  function freeOptions() {
    var used = usedPlaces();
    return OPTIONS.filter(function (o) { return !o.p || !used[o.p]; });
  }
  function optionsHtml() {
    var list = freeOptions();
    var groups = {}, order = [];
    list.forEach(function (o) { if (!groups[o.region]) { groups[o.region] = []; order.push(o.region); } groups[o.region].push(o); });
    var h = '<section class="opts"><h3>Fora do roteiro <small>' + list.length + " lugares</small></h3>" +
      '<p class="hint">Os pontos brancos no mapa. Clique em um para ver onde fica e puxá-lo para um dia.</p>';
    order.forEach(function (r) {
      h += '<div class="optgroup"><div class="kicker">' + esc(r) + "</div><ul>";
      groups[r].forEach(function (o) {
        h += '<li><button class="optitem" data-opt="' + OPTIONS.indexOf(o) + '"><span class="odot' + (o.p ? "" : " noloc") + '"></span>' +
          '<span><b>' + esc(o.name) + "</b>" + (o.note ? "<small>" + esc(o.note) + "</small>" : "") + "</span></button></li>";
      });
      h += "</ul></div>";
    });
    return h + "</section>";
  }
  function wireOptions() {
    panel.querySelectorAll("[data-opt]").forEach(function (b) {
      b.addEventListener("click", function () { showOption(OPTIONS[+b.dataset.opt], true); });
    });
  }
  function dayOptionsHtml(o) {
    return DAYS.map(function (d) { return '<option value="' + d.id + '">' + d.wd + " " + d.date + " · " + esc(d.title) + "</option>"; }).join("");
  }
  // Popup de uma opção: no dia aberto, adiciona a ele; na visão geral, deixa escolher o dia.
  function showOption(o, flyTo) {
    if (!o.p) {
      if (state.day) { addStop(state.day, stopFromOption(o)); openDay(state.day, false); }
      else { var d0 = prompt("Em qual dia (21 a 30)?"); var dd = DAYS.find(function (d) { return d.id === (d0 || "").trim(); }); if (dd) { addStop(dd, stopFromOption(o)); location.hash = "#dia-" + dd.id; } }
      return;
    }
    var c = ll(o.p);
    var html = '<div class="pop"><b>' + esc(o.name) + "</b><span>" + esc(o.region) + (o.note ? " · " + esc(o.note) : "") + "</span>" +
      (state.day ? '<button class="btn primary sm" data-add>+ Adicionar a este dia</button>'
        : '<div class="addday"><select>' + dayOptionsHtml(o) + '</select><button class="btn primary sm" data-add>Adicionar</button></div>') + "</div>";
    popup.setLngLat([c.lng, c.lat]).setHTML(html).addTo(map);
    var el = popup.getElement();
    var btn = el && el.querySelector("[data-add]");
    if (btn) btn.addEventListener("click", function () {
      var day = state.day || DAYS.find(function (d) { return d.id === el.querySelector("select").value; });
      addStop(day, stopFromOption(o));
      popup.remove();
      if (state.day) { state.editing = true; openDay(day, false); }
      else { state.editing = true; state.keepEdit = true; location.hash = "#dia-" + day.id; }
    });
    if (flyTo) fly({ center: [c.lng, c.lat], zoom: Math.max(map.getZoom(), 13.5), pitch: 55, duration: 1600 });
  }
  // Marcadores brancos das opções: na visão geral, todas; num dia, as que ficam perto das paradas dele.
  function optionMarkers(day, rows) {
    var near = null;
    if (day) near = rows.filter(function (r) { return r.s.p; }).map(function (r) { return ll(r.s.p); });
    var radius = day && day.mode === "car" ? 5000 : 2500;
    freeOptions().forEach(function (o) {
      if (!o.p) return;
      var c = ll(o.p);
      if (near && !near.some(function (p) { return haversine(p, c) < radius; })) return;
      var me = markerEl("mk opt");
      me.el.title = o.name + " · fora do roteiro";
      me.el.addEventListener("click", function (ev) { ev.stopPropagation(); showOption(o, false); });
      state.markers.push({ marker: new maplibregl.Marker({ element: me.wrap }).setLngLat([c.lng, c.lat]).addTo(map) });
    });
  }

  function footHtml() {
    return '<p class="foot">Horários estimados a partir das rotas do OpenStreetMap (a pé ou de carro, sem trânsito). ' +
      "Confiram os horários de fim de ano de cada lugar antes de ir.</p>";
  }

  // ---------- dia ----------
  function renderDay(day, keepCamera) {
    var gen = state.gen;
    state.day = day;
    document.documentElement.style.setProperty("--c", day.color);
    var rows = plan(day);
    state.rows = rows;
    var idx = DAYS.indexOf(day);
    var prev = DAYS[idx - 1], next = DAYS[idx + 1];
    var located = rows.filter(function (r) { return r.s.p; });
    var placeCount = rows.filter(function (r) { return r.s.p && r.s.kind !== "home" && r.s.kind !== "hub"; }).length;
    var walk = 0, drive = 0, ride = 0;
    rows.forEach(function (r) {
      if (!r.travel || !r.travel.mode) return;
      if (r.travel.mode === "foot") walk += r.travel.dist || 0;
      else if (r.travel.mode === "transit") ride += r.travel.mins;
      else drive += r.travel.dist || 0;
    });
    var last = rows[rows.length - 1];
    var endT = last.depart != null ? last.depart : last.arrive;
    var anyLate = rows.some(function (r) { return r.late; });
    var loading = rows.some(function (r) { return r.travel && r.travel.loading; });

    var h = '<div class="topbar"><button class="btn" id="back">← Todos os dias</button>' +
      '<div class="navarrows"><button class="btn" id="prev" ' + (prev ? "" : "disabled") + ' aria-label="Dia anterior">‹</button>' +
      '<button class="btn" id="next" ' + (next ? "" : "disabled") + ' aria-label="Próximo dia">›</button></div></div>';
    h += '<div class="dayhead"><div class="kicker">' + day.wd + " · " + day.date + (day.limited ? " · horário limitado" : "") + "</div>" +
      "<h2>" + esc(day.title) + "</h2>" +
      '<div class="meta" style="color:var(--muted)">' + esc(day.region) + "</div>" +
      '<div class="chips"><span class="chip">' + hhmm(toMin(activeStart(day))) + "–" + hhmm(endT) + "</span>" +
      (placeCount ? '<span class="chip">' + placeCount + (placeCount > 1 ? " paradas" : " parada") + "</span>" : "") +
      (walk > 300 ? '<span class="chip">🚶 ' + dist(walk) + "</span>" : "") +
      (ride ? '<span class="chip">🚆 ' + dur(ride) + "</span>" : "") +
      (drive > 300 ? '<span class="chip">🚗 ' + dist(drive) + "</span>" : "") +
      (anyLate ? '<span class="chip warn">horário apertado</span>' : "") +
      (loading ? '<span class="chip">calculando rotas…</span>' : "") + "</div></div>";
    if (day.toggle) {
      var on = toggleOn(day);
      h += '<div class="toggle" role="group" aria-label="' + esc(day.toggle.label) + '">' +
        '<button data-tg="1" class="' + (on ? "on" : "") + '">' + esc(day.toggle.label) + "</button>" +
        '<button data-tg="0" class="' + (on ? "" : "on") + '">' + esc(day.toggle.off) + "</button></div>";
    }
    if (day.howto) h += '<div class="howto">' + esc(day.howto) + "</div>";
    h += '<div class="actions"><button class="btn primary" id="tour">' + (state.touring ? "■ Parar passeio" : "▶ Passeio 3D") + "</button>" +
      '<button class="btn" id="whole">Ver o dia inteiro</button>' +
      '<button class="btn' + (state.editing ? " on" : "") + '" id="edit">' + (state.editing ? "✓ Concluir edição" : "✎ Editar dia") + "</button></div>";
    if (state.editing) {
      h += '<div class="editbar"><label>Início <input type="time" id="startt" value="' + activeStart(day) + '"></label>' +
        '<select id="addsel"><option value="">+ Adicionar parada…</option>' + addOptionsHtml(day) + "</select>" +
        (isEdited(day) ? '<button class="btn sm" id="reset">Desfazer mudanças do dia</button>' : "") +
        '<p class="hint">A parada nova entra depois da selecionada. As mudanças ficam salvas neste navegador.</p></div>';
    }

    h += '<ol class="timeline">';
    rows.forEach(function (r, i) {
      var s = r.s;
      if (r.travel) {
        var tv = r.travel;
        if (tv.trip) {
          var parts = [];
          var first = tv.trip.segs[0], last = tv.trip.segs[tv.trip.segs.length - 1];
          parts.push('<div class="tp walk">🚶 ' + dur(tv.walkIn.mins) + (tv.walkIn.dist ? " · " + dist(tv.walkIn.dist) : "") + " até a estação " + esc(shortName(first.from)) + "</div>");
          tv.trip.segs.forEach(function (sg, k) {
            var mid = sg.stations.slice(1, -1).map(function (x) { return esc(shortName(x)); });
            parts.push('<div class="tp ride" style="--lc:' + sg.L.color + '"><b>' + (sg.L.kind === "trem" ? "🚆" : "🚇") + " " + esc(sg.L.short) + "</b> " +
              esc(shortName(sg.from)) + " → " + esc(shortName(sg.to)) + " · " + sg.stops + (sg.stops === 1 ? " parada" : " paradas") + " · " + dur(sg.mins) +
              (k > 0 ? " (com baldeação)" : "") +
              (mid.length ? '<small>passa por ' + mid.join(", ") + "</small>" : "") + "</div>");
          });
          parts.push('<div class="tp walk">🚶 ' + dur(tv.walkOut.mins) + (tv.walkOut.dist ? " · " + dist(tv.walkOut.dist) : "") + " da estação " + esc(shortName(last.to)) + " até o destino</div>");
          h += '<li class="leg transit"><span></span><span class="rail"><i></i></span><span class="txt"><div class="tphead">🚆 ' + dur(tv.mins) + " de trem e metrô, porta a porta" + (tv.loading ? " (calculando…)" : "") + "</div>" + parts.join("") + "</span></li>";
        } else if (tv.mode) {
          var m = MODES[tv.mode];
          h += '<li class="leg' + (tv.mode === "transit" ? " transit" : "") + (tv.approx && tv.mode !== "transit" ? " approx" : "") + '"><span></span><span class="rail"><i></i></span>' +
            '<span class="txt">' + m.icon + " " + (tv.approx && s.min == null ? "≈ " : "") + dur(tv.mins) +
            (tv.dist && tv.mode !== "transit" ? " · " + dist(tv.dist) : "") + " · " + m.label + (tv.loading ? " (calculando…)" : "") + "</span></li>";
        } else {
          h += '<li class="leg approx"><span></span><span class="rail"><i></i></span><span class="txt">≈ ' + dur(tv.mins) + " de deslocamento</span></li>";
        }
      }
      if (r.wait >= 10) {
        h += '<li class="leg"><span></span><span class="rail"><i></i></span><span class="txt wait">⏳ ' + dur(r.wait) + " livres antes da próxima parada</span></li>";
      }
      var kind = s.kind || "place";
      var numCls = "num " + (s.p ? (s.maybe ? "maybe" : kind) : "noloc");
      var numTxt = s.p ? r.n : (KIND_ICON[kind] || "•");
      var timeHtml = s.dur === 0 ? "<b>" + hhmm(r.arrive) + "</b>" :
        "<b>" + hhmm(r.arrive) + "</b>" + (r.depart != null ? "<span>" + hhmm(r.depart) + "</span>" : "<span>em diante</span>");
      var flags = "";
      if (s.maybe) flags += '<span class="flag maybe">talvez</span>';
      if (kind === "meet") flags += '<span class="flag meet">encontro</span>';
      if (r.late) flags += '<span class="flag late">' + dur(r.late) + " de atraso</span>";
      var meta = [];
      if (s.dur) meta.push(dur(s.dur));
      if (s.open && r.wait > 0) meta.push("a partir das " + s.open);
      if (s.by) meta.push(r.late ? "era para chegar até " + s.by : "chegar até " + s.by + (r.early ? " · folga de " + dur(r.early) : ""));
      if (!s.p) meta.push("sem local no mapa");
      if (kind === "meal") flags += '<span class="flag meal">' + (r.arrive >= 17 * 60 ? "jantar" : "almoço") + "</span>";
      var ctl = "";
      if (state.editing) {
        ctl = '<div class="ctl">' +
          '<button data-act="up" title="Subir"' + (i === 0 ? " disabled" : "") + ">↑</button>" +
          '<button data-act="down" title="Descer"' + (i === rows.length - 1 ? " disabled" : "") + ">↓</button>" +
          (s.dur ? '<button data-act="minus" title="15 min a menos">−15</button><button data-act="plus" title="15 min a mais">+15</button>' : "") +
          '<button data-act="del" title="Remover" class="del">✕</button></div>';
      }
      h += '<li class="stop' + (i === state.sel ? " sel" : "") + (kind === "meal" ? " meal" : "") + '" data-i="' + i + '" tabindex="0">' +
        '<div class="time">' + timeHtml + "</div>" +
        '<div class="' + numCls + '">' + esc(numTxt) + "</div>" +
        '<div class="body"><div class="name">' + (s.star ? '<span class="star">★</span> ' : "") + esc(s.name) + flags + "</div>" +
        (meta.length ? '<div class="meta">' + esc(meta.join(" · ")) + "</div>" : "") +
        (s.note ? '<div class="note">' + esc(s.note) + "</div>" : "") +
        (s.p ? '<div class="links"><a href="https://www.google.com/maps/search/?api=1&query=' + P[s.p][0] + "," + P[s.p][1] + '" target="_blank" rel="noopener">Abrir no Google Maps ↗</a></div>' : "") +
        ctl + "</div></li>";
    });
    h += "</ol>";
    var nearOpts = freeOptions().filter(function (o) {
      if (!o.p) return false;
      var c = ll(o.p), radius = day.mode === "car" ? 5000 : 2500;
      return rows.some(function (r) { return r.s.p && haversine(ll(r.s.p), c) < radius; });
    });
    if (nearOpts.length) {
      h += '<div class="nearby"><div class="kicker">Por perto, fora do roteiro</div>' + nearOpts.map(function (o) {
        return '<button class="chip optchip" data-opt="' + OPTIONS.indexOf(o) + '">+ ' + esc(o.name) + "</button>";
      }).join("") + "</div>";
    }
    if (day.notes && day.notes.length) {
      h += '<div class="notes">' + day.notes.map(function (n) { return "<p>" + esc(n) + "</p>"; }).join("") + "</div>";
    }
    h += footHtml();
    var scroll = panel.scrollTop;
    panel.innerHTML = h;
    if (keepCamera) panel.scrollTop = scroll; else panel.scrollTop = 0;

    document.getElementById("back").onclick = function () { location.hash = ""; };
    if (prev) document.getElementById("prev").onclick = function () { location.hash = "#dia-" + prev.id; };
    if (next) document.getElementById("next").onclick = function () { location.hash = "#dia-" + next.id; };
    document.getElementById("tour").onclick = function () { state.touring ? stopTour() : tour(); };
    document.getElementById("whole").onclick = function () { stopTour(); selectStop(-1); frameDay(); };
    panel.querySelectorAll("[data-tg]").forEach(function (b) {
      b.onclick = function () {
        localStorage.setItem("toggle:" + day.toggle.key, b.dataset.tg);
        stopTour(); state.sel = -1; openDay(day, false);
      };
    });
    document.getElementById("edit").onclick = function () { state.editing = !state.editing; renderDay(day, true); };
    wireOptions();
    if (state.editing) wireEdit(day);
    panel.querySelectorAll(".stop").forEach(function (li) {
      var go = function () { stopTour(); selectStop(+li.dataset.i, true); };
      li.addEventListener("click", function (ev) { if (ev.target.closest("a,button")) return; go(); });
      li.addEventListener("keydown", function (ev) { if (ev.key === "Enter") go(); });
    });

    if (mapReady && gen === state.gen) drawDay(day, rows);
  }

  function addOptionsHtml(day) {
    var h = '<optgroup label="Pausas"><option value="x:almoco">Almoço (sem local fixo)</option><option value="x:livre">Tempo livre (1h)</option></optgroup>';
    var free = freeOptions(), groups = {}, order = [];
    free.forEach(function (o) { if (!groups[o.region]) { groups[o.region] = []; order.push(o.region); } groups[o.region].push(o); });
    order.forEach(function (r) {
      h += '<optgroup label="Fora do roteiro · ' + esc(r) + '">' + groups[r].map(function (o) {
        return '<option value="o:' + OPTIONS.indexOf(o) + '">' + esc(o.name) + "</option>";
      }).join("") + "</optgroup>";
    });
    var inDays = Object.keys(PLACE_NAME).filter(function (k) { return !OPTIONS.some(function (o) { return o.p === k; }); })
      .sort(function (a, b) { return PLACE_NAME[a].localeCompare(PLACE_NAME[b]); });
    h += '<optgroup label="Lugares de outros dias">' + inDays.map(function (k) { return '<option value="p:' + k + '">' + esc(PLACE_NAME[k]) + "</option>"; }).join("") + "</optgroup>";
    h += '<optgroup label="Base"><option value="p:casa">Casa</option></optgroup>';
    return h;
  }
  function wireEdit(day) {
    function mutate(fn) { var st = clone(activeStops(day)); fn(st); saveStops(day, st); openDay(day, false); }
    panel.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var i = +b.closest(".stop").dataset.i, act = b.dataset.act;
        mutate(function (st) {
          if (act === "up" && i > 0) { st.splice(i - 1, 0, st.splice(i, 1)[0]); state.sel = i - 1; }
          if (act === "down" && i < st.length - 1) { st.splice(i + 1, 0, st.splice(i, 1)[0]); state.sel = i + 1; }
          if (act === "minus") st[i].dur = Math.max(15, st[i].dur - 15);
          if (act === "plus") st[i].dur += 15;
          if (act === "del") { st.splice(i, 1); state.sel = -1; }
        });
      });
    });
    var sel = document.getElementById("addsel");
    sel.addEventListener("change", function () {
      var v = sel.value, stop = null;
      if (v === "x:almoco") stop = { name: "Almoço", kind: "meal", dur: 60, travel: 15 };
      else if (v === "x:livre") stop = { name: "Tempo livre", dur: 60 };
      else if (v.indexOf("o:") === 0) stop = stopFromOption(OPTIONS[+v.slice(2)]);
      else if (v === "p:casa") stop = { p: "casa", name: "Passagem em casa", kind: "home", dur: 30 };
      else if (v.indexOf("p:") === 0) stop = { p: v.slice(2), name: PLACE_NAME[v.slice(2)], dur: 60 };
      if (stop) { addStop(day, stop); openDay(day, false); }
    });
    document.getElementById("startt").addEventListener("change", function (ev) {
      if (ev.target.value) { localStorage.setItem(startKey(day), ev.target.value); openDay(day, false); }
    });
    var reset = document.getElementById("reset");
    if (reset) reset.onclick = function () {
      if (!confirm("Voltar este dia ao roteiro original?")) return;
      localStorage.removeItem(editKey(day)); localStorage.removeItem(startKey(day)); state.sel = -1; openDay(day, false);
    };
  }

  function drawDay(day, rows) {
    clearMarkers();
    var feats = [];
    pairsOf(day).forEach(function (pr) {
      var leg = state.legs[legKey(pr.a, pr.b, pr.mode)] || straight(pr.a, pr.b, pr.mode);
      feats.push({ type: "Feature", properties: { color: day.color, solid: pr.mode !== "transit" && !leg.approx, walk: !!pr.walk },
        geometry: { type: "LineString", coordinates: leg.geom } });
    });
    var rails = [], sts = [], seen = {};
    rows.forEach(function (r) {
      if (!r.travel || !r.travel.trip) return;
      r.travel.trip.segs.forEach(function (sg, k) {
        rails.push({ type: "Feature", properties: { color: sg.L.color }, geometry: { type: "LineString", coordinates: sg.coords } });
        sg.stations.forEach(function (st, j) {
          var key = sg.line + st.name;
          var end = j === 0 || j === sg.stations.length - 1;
          if (seen[key]) { if (end) seen[key].properties.end = true; return; }
          seen[key] = { type: "Feature", properties: { color: sg.L.color, name: shortName(st), end: end }, geometry: { type: "Point", coordinates: [st.lng, st.lat] } };
          sts.push(seen[key]);
        });
      });
    });
    setRoute(feats);
    var rs = map.getSource("trilhos"); if (rs) rs.setData({ type: "FeatureCollection", features: rails });
    var ss = map.getSource("estacoes"); if (ss) ss.setData({ type: "FeatureCollection", features: sts });
    var placed = {};
    rows.forEach(function (r, i) {
      if (!r.s.p) return;
      var c = ll(r.s.p);
      var k = r.s.p;
      if (placed[k]) { placed[k].nums.push(r.n); placed[k].el.textContent = placed[k].nums.join("·"); state.markers.push({ marker: placed[k].marker, i: i, el: placed[k].el }); return; }
      var kind = r.s.kind || "place";
      var me = markerEl("mk " + (r.s.maybe ? "maybe" : kind) + (i === state.sel ? " sel" : "")), el = me.el;
      el.style.background = r.s.maybe ? "#fff" : (kind === "place" || kind === "meal" ? day.color : "");
      el.textContent = r.n;
      el.addEventListener("click", function (ev) { ev.stopPropagation(); stopTour(); selectStop(i, true); });
      var marker = new maplibregl.Marker({ element: me.wrap }).setLngLat([c.lng, c.lat]).addTo(map);
      placed[k] = { el: el, marker: marker, nums: [r.n] };
      state.markers.push({ marker: marker, i: i, el: el });
    });
    optionMarkers(day, rows);
  }

  function frameDay() {
    var pts = state.rows.filter(function (r) { return r.s.p; }).map(function (r) { return ll(r.s.p); });
    state.rows.forEach(function (r) {
      if (r.travel && r.travel.trip) r.travel.trip.segs.forEach(function (sg) { sg.stations.forEach(function (st) { pts.push({ lat: st.lat, lng: st.lng }); }); });
    });
    return frame(pts);
  }

  function selectStop(i, flyTo) {
    state.sel = i;
    panel.querySelectorAll(".stop").forEach(function (li) { li.classList.toggle("sel", +li.dataset.i === i); });
    state.markers.forEach(function (m) { if (m.el) m.el.classList.toggle("sel", m.i === i); });
    popup.remove();
    if (i < 0) return Promise.resolve();
    var li = panel.querySelector('.stop[data-i="' + i + '"]');
    if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" });
    var r = state.rows[i];
    if (!r || !r.s.p) return Promise.resolve();
    var c = ll(r.s.p);
    var when = r.s.dur === 0 ? hhmm(r.arrive) : hhmm(r.arrive) + (r.depart != null ? "–" + hhmm(r.depart) : " em diante");
    popup.setLngLat([c.lng, c.lat]).setHTML('<div class="pop"><b>' + esc(r.s.name) + "</b><span>" + when + "</span></div>").addTo(map);
    if (!flyTo) return Promise.resolve();
    var far = r.s.kind === "home" || r.s.kind === "hub" || state.day.id === "24" || state.day.id === "25";
    return fly({ center: [c.lng, c.lat], zoom: far ? 13.5 : 16.4, pitch: 66, bearing: (map.getBearing() + 35) % 360, duration: 2600 });
  }

  // ---------- passeio 3D ----------
  async function tour() {
    state.touring = true;
    var gen = state.gen;
    var btn = document.getElementById("tour");
    if (btn) btn.textContent = "■ Parar passeio";
    var idxs = state.rows.map(function (r, i) { return r.s.p ? i : -1; }).filter(function (i) { return i >= 0; });
    for (var k = 0; k < idxs.length; k++) {
      if (!state.touring || gen !== state.gen) return;
      await selectStop(idxs[k], true);
      if (!state.touring || gen !== state.gen) return;
      map.easeTo({ bearing: map.getBearing() + 40, duration: 2400, easing: function (x) { return x; } });
      await sleep(2500);
    }
    stopTour();
    selectStop(-1);
    frameDay();
  }
  function stopTour() {
    state.touring = false;
    var btn = document.getElementById("tour");
    if (btn) btn.textContent = "▶ Passeio 3D";
  }

  // ---------- abrir dia: desenha logo, refina quando as rotas chegam ----------
  function openDay(day, fresh) {
    state.gen++;
    var gen = state.gen;
    if (fresh) state.sel = -1;
    var pairs = pairsOf(day);
    pairs.forEach(function (pr) {
      var k = legKey(pr.a, pr.b, pr.mode);
      if (!state.legs[k] && mem[k]) state.legs[k] = mem[k];
    });
    renderDay(day, !fresh);
    if (fresh && mapReady) frameDay();
    var pending = pairs.filter(function (pr) { return !state.legs[legKey(pr.a, pr.b, pr.mode)]; });
    if (!pending.length) { showStatus(""); return; }
    showStatus("Calculando rotas do dia " + day.id + "…");
    var q = pending.slice(), active = 0, done = 0, redraw = null;
    return new Promise(function (resolve) {
      function next() {
        if (gen !== state.gen) { showStatus(""); return resolve(); }
        if (!q.length && active === 0) { showStatus(""); renderDay(day, true); return resolve(); }
        while (active < 3 && q.length) {
          var pr = q.shift(); active++;
          fetchLeg(pr.a, pr.b, pr.mode).then(function (pr2) {
            return function (leg) {
              state.legs[legKey(pr2.a, pr2.b, pr2.mode)] = leg;
              active--; done++;
              if (gen === state.gen) {
                showStatus("Calculando rotas… " + done + "/" + pending.length);
                clearTimeout(redraw);
                redraw = setTimeout(function () { if (gen === state.gen) renderDay(day, true); }, 250);
              }
              next();
            };
          }(pr));
        }
      }
      next();
    });
  }

  // ---------- rotas por hash ----------
  function route() {
    var m = /^#dia-(\d+)/.exec(location.hash);
    var day = m && DAYS.find(function (d) { return d.id === m[1]; });
    stopTour();
    if (state.keepEdit) state.keepEdit = false;
    else if (!day || day !== state.day) state.editing = false;
    if (day) openDay(day, true);
    else renderHome();
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("keydown", function (ev) {
    if (!state.day || ev.target.closest("input,textarea,select")) return;
    var i = DAYS.indexOf(state.day);
    if (ev.key === "ArrowRight" && DAYS[i + 1]) location.hash = "#dia-" + DAYS[i + 1].id;
    if (ev.key === "ArrowLeft" && DAYS[i - 1]) location.hash = "#dia-" + DAYS[i - 1].id;
    if (ev.key === "Escape") location.hash = "";
  });
  route();
})();
