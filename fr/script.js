mapboxgl.accessToken = "pk.eyJ1Ijoiam1vb3Job3VzZSIsImEiOiJjbW13YWVoenYydXQ1MnJwbGVlemRxdzdtIn0.6TPYi4u6gPKJmjUrXj4Orw";

// Independent French map. Only reads the published English data; never writes it.
const scriptUrl = document.currentScript.src;
const sharedPointsUrl = new URL("../data/tour-points.geojson", scriptUrl).href;
const translationsUrl = new URL("data/translations.json", scriptUrl).href;
const provinces = { BC: "Colombie-Britannique", AB: "Alberta", SK: "Saskatchewan", MB: "Manitoba", ON: "Ontario", QC: "Québec", NB: "Nouveau-Brunswick", NS: "Nouvelle-Écosse", PE: "Île-du-Prince-Édouard", PEI: "Île-du-Prince-Édouard", NL: "Terre-Neuve-et-Labrador", YT: "Yukon", YK: "Yukon", NT: "Territoires du Nord-Ouest", NU: "Nunavut" };
// Standard Canadian French labels, independent of Mapbox's translated wording.
const provinceLabelNames = [
  [["British Columbia", "Colombie-Britannique", "Province de la Colombie-Britannique"], "BC"],
  [["Alberta", "Province d'Alberta", "Province d’Alberta", "Province de l'Alberta", "Province de l’Alberta"], "AB"],
  [["Saskatchewan", "Province de la Saskatchewan"], "SK"],
  [["Manitoba", "Province du Manitoba"], "MB"],
  [["Ontario", "Province de l'Ontario", "Province de l’Ontario"], "ON"],
  [["Quebec", "Québec", "Province de Québec", "Province du Québec"], "QC"],
  [["New Brunswick", "Nouveau-Brunswick", "Province du Nouveau-Brunswick"], "NB"],
  [["Nova Scotia", "Nouvelle-Écosse", "Province de la Nouvelle-Écosse"], "NS"],
  [["Prince Edward Island", "Île-du-Prince-Édouard", "Île du Prince Édouard", "Province de l'Île-du-Prince-Édouard", "Province de l’Île-du-Prince-Édouard"], "PEI"],
  [["Newfoundland and Labrador", "Newfoundland & Labrador", "Terre-Neuve-et-Labrador", "Province de Terre-Neuve-et-Labrador"], "NL"],
  [["Yukon", "Yukon Territory", "Territoire du Yukon"], "YT"],
  [["Northwest Territories", "Territoires du Nord-Ouest"], "NT"],
  [["Nunavut", "Territoire du Nunavut"], "NU"]
];
const provinceLabelPairs = provinceLabelNames.flatMap(([aliases, code]) => [aliases, provinces[code]]);
const defaultFrenchPlaceName = ["coalesce", ["get", "name_fr"], ["get", "name"], ""];
const canadianProvinceLabel = [
  "match", ["get", "iso_3166_2"],
  "CA-AB", "Alberta",
  "CA-BC", "Colombie-Britannique",
  "CA-SK", "Saskatchewan",
  "CA-MB", "Manitoba",
  "CA-ON", "Ontario",
  "CA-QC", "Québec",
  "CA-NB", "Nouveau-Brunswick",
  "CA-NS", "Nouvelle-Écosse",
  "CA-PE", "Île-du-Prince-Édouard",
  "CA-NL", "Terre-Neuve-et-Labrador",
  "CA-YT", "Yukon",
  "CA-NT", "Territoires du Nord-Ouest",
  "CA-NU", "Nunavut",
  ["get", "name"]
];
// Also normalize dedicated province/state labels inherited from the base style.
function normalizeBaseProvinceLabels(map) {
  for (const layer of map.getStyle().layers || []) {
    if (layer.type !== "symbol" || layer["source-layer"] !== "place_label" ||
        !/(^|[-_])(state|province|territory)([-_]|$)/i.test(layer.id)) continue;
    const original = map.getLayoutProperty(layer.id, "text-field");
    if (original == null) continue;
    const fallback = typeof original === "string" && original.includes("{") ? defaultFrenchPlaceName : original;
    try {
      map.setLayoutProperty(layer.id, "text-field", ["case",
        ["all", ["==", ["get", "iso_3166_1"], "CA"], ["==", ["get", "class"], "state"]],
        canadianProvinceLabel, fallback]);
    } catch (error) {
      console.warn("Province label override unavailable for", layer.id, error);
    }
  }
}

const statuses = { visited: "Site visité", planned: "Site planifié" };
const text = value => typeof value === "string" ? value.trim() : "";
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
function safeUrl(value) {
  try { const u = new URL(text(value)); return ["http:", "https:"].includes(u.protocol) ? u.href : ""; }
  catch { return ""; }
}
async function readJson(url) {
  const response = await fetch(url, {cache: "no-cache"});
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.json();
}
function applyCanadaSetup(map) {
  map.addSource("country-mask", {
    type: "vector",
    url: "mapbox://mapbox.country-boundaries-v1"
  });

  map.addLayer({
    id: "country-mask-fill",
    type: "fill",
    source: "country-mask",
    "source-layer": "country_boundaries",
    filter: ["!=", ["get", "iso_3166_1_alpha_3"], "CAN"],
    paint: {
      "fill-color": "#ffffff",
      "fill-opacity": 0.5
    }
  });
}

function addCanadaReferenceLayers(map) {
  map.addSource("mapbox-reference", {
    type: "vector",
    url: "mapbox://mapbox.mapbox-streets-v8"
  });

  // Canada national border (dark charcoal)
  map.addLayer({
    id: "canada-country-border",
    type: "line",
    source: "mapbox-reference",
    "source-layer": "admin",
    filter: [
      "all",
      ["==", ["get", "admin_level"], 0],
      [
        "any",
        ["==", ["get", "iso_3166_1"], "CA"],
        ["==", ["get", "iso_3166_1"], "CA-US"]
      ]
    ],
    paint: {
      "line-color": "#B8B8B8",
      "line-width": 1,
      "line-opacity": 0.6
    }
  });

  // Canada province boundaries
  map.addLayer({
    id: "canada-province-boundaries",
    type: "line",
    source: "mapbox-reference",
    "source-layer": "admin",
    filter: [
      "all",
      ["==", ["get", "iso_3166_1"], "CA"],
      ["==", ["get", "admin_level"], 1]
    ],
    paint: {
      "line-color": "#B5B5B5",
      "line-width": 0.8,
      "line-opacity": 0.7
    }
  });

  // Canada label
  map.addLayer({
    id: "canada-country-label",
    type: "symbol",
    source: "mapbox-reference",
    "source-layer": "place_label",
    filter: [
      "all",
      ["==", ["get", "iso_3166_1"], "CA"],
      ["==", ["get", "class"], "country"]
    ],
    layout: {
      "text-field": ["coalesce", ["get", "name_fr"], ["get", "name"]],
      "text-size": 20,
      "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"]
    },
    paint: {
      "text-color": "#444444",
      "text-halo-color": "#ffffff",
      "text-halo-width": 1
    }
  });

  // Province labels
  map.addLayer({
    id: "canada-province-labels",
    type: "symbol",
    source: "mapbox-reference",
    "source-layer": "place_label",
    filter: [
      "all",
      ["==", ["get", "iso_3166_1"], "CA"],
      ["==", ["get", "class"], "state"]
    ],
    layout: {
      "text-field": canadianProvinceLabel,
      "text-size": 14,
      "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"]
    },
    paint: {
      "text-color": "#777777",
      "text-halo-color": "#ffffff",
      "text-halo-width": 1
    }
  });

  // City labels (optional — remove if too busy)
  map.addLayer({
    id: "canada-city-labels",
    type: "symbol",
    source: "mapbox-reference",
    "source-layer": "place_label",
    filter: [
      "all",
      ["==", ["get", "iso_3166_1"], "CA"],
      ["==", ["get", "class"], "settlement"]
    ],
    layout: {
      "text-field": ["coalesce", ["get", "name_fr"], ["get", "name"]],
      "text-size": [
        "interpolate",
        ["linear"],
        ["zoom"],
        3, 10,
        6, 12
      ],
      "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"]
    },
    paint: {
      "text-color": "#555555",
      "text-halo-color": "#ffffff",
      "text-halo-width": 1
    }
  });
}

const canadaBounds = [
  [-141.0, 41.0],
  [-52.0, 70.5]
];

const map = new mapboxgl.Map({
  container: "map",
  language: "fr",
  locale: {
    "NavigationControl.ZoomIn": "Zoom avant",
    "NavigationControl.ZoomOut": "Zoom arrière",
    "NavigationControl.ResetBearing": "Réorienter vers le nord",
    "Popup.Close": "Fermer",
    "Map.Title": "Carte"
  },
  style: "mapbox://styles/jmoorhouse/cmnymfb57001101scek64hfrl",
  bounds: canadaBounds,
  fitBoundsOptions: {
    padding: 30
  },
  maxBounds: canadaBounds
});

map.addControl(new mapboxgl.NavigationControl(), "top-right");

map.on("load", async () => {
  try {
  normalizeBaseProvinceLabels(map);
  applyCanadaSetup(map);
  addCanadaReferenceLayers(map);

  // Merge French-only fields by the stable site ID, in memory, not on disk.
  const [points, translations] = await Promise.all([readJson(sharedPointsUrl), readJson(translationsUrl)]);
  if (points.type !== "FeatureCollection" || !Array.isArray(points.features)) throw new Error("Invalid GeoJSON");
  for (const feature of points.features) {
    const props = feature.properties || (feature.properties = {});
    const translation = translations[String(props.id)];
    if (translation) for (const key of ["name_fr", "province_fr", "summary_fr", "story_url_fr", "photo_url_fr"]) {
      if (typeof translation[key] === "string") props[key] = translation[key];
    }
  }
  map.addSource("tour-points", { type: "geojson", data: points });

  map.addSource("tour-route", {
    type: "geojson",
    data: "https://raw.githubusercontent.com/jeremymoorhouse2-dev/Tour_Map/main/data/tour-route.geojson"
  });

  map.addLayer({
    id: "route-completed",
    type: "line",
    source: "tour-route",
    filter: ["==", ["get", "status"], "completed"],
    layout: {
      "line-join": "round",
      "line-cap": "round"
    },
    paint: {
      "line-color": "#D52B1E",
      "line-width": 2
    }
  });

  map.addLayer({
    id: "route-planned",
    type: "line",
    source: "tour-route",
    filter: ["==", ["get", "status"], "planned"],
    layout: {
      "line-join": "round",
      "line-cap": "round"
    },
    paint: {
      "line-color": "#2B2B2B",
      "line-width": 2,
      "line-dasharray": [3, 2]
    }
  });

  map.addLayer({
    id: "visited-points",
    type: "circle",
    source: "tour-points",
    filter: ["==", ["get", "status"], "visited"],
    paint: {
      "circle-radius": 7,
      "circle-color": "#D52B1E",
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 1.5
    }
  });

  map.addLayer({
    id: "planned-points",
    type: "circle",
    source: "tour-points",
    filter: ["==", ["get", "status"], "planned"],
    paint: {
      "circle-radius": 6,
      "circle-color": "#8C8C8C",
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 1.5
    }
  });

  const popupLayers = ["visited-points", "planned-points"];

  popupLayers.forEach((layerId) => {
    map.on("click", layerId, (e) => {
      const feature = e.features && e.features[0];
      if (!feature) return;

      const props = feature.properties || {};
      const coordinates = feature.geometry.coordinates.slice();

      const name = text(props.name_fr) || text(props.name) || "Site sans nom";
      const province = text(props.province_fr) || provinces[props.province] || text(props.province);
      const status = statuses[props.status] || "";
      const summary = text(props.summary_fr);
      const frenchStory = safeUrl(props.story_url_fr);
      const storyUrl = frenchStory || safeUrl(props.story_url);
      const storyLabel = frenchStory ? "Lire l’article" : "Article (en anglais)";
      const photoUrl = safeUrl(props.photo_url_fr) || safeUrl(props.photo_url);
      const coverImageUrl = safeUrl(props.cover_image_url);
      const imageHtml = coverImageUrl
        ? `<img src="${esc(coverImageUrl)}" alt="${esc(name)}" class="popup-image">` : "";
      const links = [];
      if (storyUrl) links.push(`<a href="${esc(storyUrl)}" target="_blank" rel="noopener noreferrer">${storyLabel}</a>`);
      if (photoUrl) links.push(`<a href="${esc(photoUrl)}" target="_blank" rel="noopener noreferrer">Voir les photos</a>`);
      const linksHtml = links.length ? `<p class="popup-links">${links.join(" · ")}</p>` : "";
      const html = `
        <div>
          ${imageHtml}
          <h3 class="popup-title">${esc(name)}</h3>
          <p class="popup-meta">${[province, status].filter(Boolean).map(esc).join(" · ")}</p>
          ${summary ? `<p class="popup-summary">${esc(summary)}</p>` : ""}
          ${linksHtml}
        </div>
      `;

      new mapboxgl.Popup({ offset: 12 })
        .setLngLat(coordinates)
        .setHTML(html)
        .addTo(map);
    });

    map.on("mouseenter", layerId, () => {
      map.getCanvas().style.cursor = "pointer";
    });

    map.on("mouseleave", layerId, () => {
      map.getCanvas().style.cursor = "";
    });
  });
  } catch (error) {
    console.error("Erreur de chargement de la carte", error);
    const message = document.getElementById("map-error");
    if (message) { message.textContent = "Impossible de charger les données de la carte. Veuillez actualiser la page."; message.hidden = false; }
  }
});
