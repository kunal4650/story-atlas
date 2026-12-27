(function () {
  "use strict";

  const DESKTOP_BREAKPOINT = 768;
  const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

  // Around the World in Eighty Days (Jules Verne, 1872)
  // Unwrapped eastward longitudes past 180° so Yokohama -> San Francisco crosses the Pacific.
  const EIGHTY_DAYS_ROUTE = [
    { name: "London", label: "1. London (start)", lat: 51.5074, lng: -0.1278, stop: "1", endpoint: true },
    { name: "Suez", label: "2. Suez", lat: 29.9668, lng: 32.5498, stop: "2" },
    { name: "Bombay", label: "3. Bombay", lat: 19.076, lng: 72.8777, stop: "3" },
    { name: "Calcutta", label: "4. Calcutta", lat: 22.5726, lng: 88.3639, stop: "4" },
    { name: "Hong Kong", label: "5. Hong Kong", lat: 22.3193, lng: 114.1694, stop: "5" },
    { name: "Yokohama", label: "6. Yokohama", lat: 35.4437, lng: 139.638, stop: "6" },
    { name: "San Francisco", label: "7. San Francisco", lat: 37.7749, lng: 237.5806, stop: "7" },
    { name: "New York", label: "8. New York", lat: 40.7128, lng: 285.994, stop: "8" },
    { name: "London", label: "9. London (finish)", lat: 51.5074, lng: 359.8722, stop: "9", endpoint: true },
  ];

  const YEAR_BUCKETS = [
    { id: "before-1800", label: "Before 1800", test: (y) => y < 1800 },
    { id: "1800-1899", label: "1800–1899", test: (y) => y >= 1800 && y <= 1899 },
    { id: "1900-1949", label: "1900–1949", test: (y) => y >= 1900 && y <= 1949 },
    { id: "1950-1999", label: "1950–1999", test: (y) => y >= 1950 && y <= 1999 },
    { id: "2000-plus", label: "2000 and later", test: (y) => y >= 2000 },
  ];

  const PAGE_SIZE = 25;

  const state = {
    manifest: null,
    chunkCache: new Map(),
    chunkPromises: new Map(),
    books: [],
    filteredIndices: [],
    markersByBookIndex: [],
    slugByBookIndex: [],
    bookIndexBySlug: new Map(),
    selectedBookIndex: -1,
    clusterGroup: null,
    routeLayer: null,
    glLayer: null,
    rasterLayer: null,
    basemapTileErrors: 0,
    basemapTileLoaded: false,
    lastTriggerEl: null,
    routeVisible: false,
    wholeWorldMode: false,
    viewMode: "map",
    listPage: 1,
    listSort: { field: "title", dir: "asc" },
    pendingMapFit: false,
    searchDebounceTimer: null,
    copyStatusTimer: null,
    map: null,
    filters: {
      query: "",
      type: "",
      continent: "",
      language: "",
      state: "",
      year: "",
      readable: false,
      author: "",
    },
  };

  function normalizeType(rawType) {
    const t = String(rawType || "").trim().toLowerCase();
    if (
      t === "novel" ||
      t === "novella" ||
      t === "short story" ||
      t === "memoir" ||
      t === "play" ||
      t === "poem" ||
      t === "essay"
    ) {
      return t;
    }
    return "other";
  }

  function formatSourceLabel(url) {
    try {
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
      const labels = [
        ["wikidata.org", "Wikidata"],
        ["en.wikipedia.org", "Wikipedia"],
        ["wikipedia.org", "Wikipedia"],
        ["openlibrary.org", "Open Library"],
        ["sahitya-akademi.gov.in", "Sahitya Akademi"],
        ["penguin.co.in", "Penguin India"],
        ["penguin.co.uk", "Penguin"],
        ["penguinrandomhouse.com", "Penguin Random House"],
        ["harpercollins.co.in", "HarperCollins India"],
        ["harpercollins.com", "HarperCollins"],
        ["global.oup.com", "Oxford University Press"],
        ["oup.com", "Oxford University Press"],
        ["britannica.com", "Britannica"],
        ["standardebooks.org", "Standard Ebooks"],
        ["gutenberg.org", "Project Gutenberg"],
        ["poetryfoundation.org", "Poetry Foundation"],
        ["poets.org", "Poets.org"],
        ["shakespeare.org.uk", "Shakespeare Birthplace Trust"],
        ["rsc.org.uk", "Royal Shakespeare Company"],
        ["newworldencyclopedia.org", "New World Encyclopedia"],
        ["literarymate.pages.dev", "Literary Mate"],
        ["archive.org", "Internet Archive"],
        ["loc.gov", "Library of Congress"],
        ["bl.uk", "British Library"],
        ["worldcat.org", "WorldCat"],
        ["nobelprize.org", "Nobel Prize"],
        ["nationalbook.org", "National Book Foundation"],
        ["nyrb.com", "NYRB"],
        ["ndbooks.com", "New Directions"],
        ["fitzcarraldoeditions.com", "Fitzcarraldo Editions"],
        ["faber.co.uk", "Faber"],
        ["granta.com", "Granta"],
        ["panmacmillan.co.in", "Pan Macmillan India"],
        ["panmacmillan.com", "Pan Macmillan"],
        ["speakingtigerbooks.com", "Speaking Tiger"],
        ["alephbookcompany.com", "Aleph"],
        ["tiltedaxispress.com", "Tilted Axis Press"],
        ["zubaanbooks.com", "Zubaan"],
        ["orientblackswan.com", "Orient BlackSwan"],
        ["juggernaut.in", "Juggernaut"],
        ["harvard.edu", "Harvard University"],
        ["hup.harvard.edu", "Harvard University Press"],
        ["press.uchicago.edu", "University of Chicago Press"],
        ["cup.columbia.edu", "Columbia University Press"],
        ["yalebooks.yale.edu", "Yale University Press"],
        ["simonandschuster.com", "Simon & Schuster"],
        ["macmillan.com", "Macmillan"],
        ["hachette.co.uk", "Hachette UK"],
        ["bloomsbury.com", "Bloomsbury"],
        ["groveatlantic.com", "Grove Atlantic"],
        ["theguardian.com", "The Guardian"],
        ["thehindu.com", "The Hindu"],
        ["cambridge.org", "Cambridge University Press"],
        ["ucpress.edu", "University of California Press"],
        ["educationaboutasia.org", "Education About Asia"],
        ["europaeditions.com", "Europa Editions"],
        ["hachettebookgroup.com", "Hachette Book Group"],
        ["seagullbooks.org", "Seagull Books"],
        ["waveland.com", "Waveland Press"],
        ["zerodegreepublishing.com", "Zero Degree Publishing"],
        ["hrdc.gujaratuniversity.ac.in", "Gujarat University"],
        ["marxists.org", "Marxists Internet Archive"],
        ["bhartiyaheritage.org", "Bhartiya Heritage"],
        ["complete-review.com", "Complete Review"],
        ["themodernnovel.org", "The Modern Novel"],
        ["pshares.org", "Ploughshares"],
        ["parabaas.com", "Parabaas"],
        ["readingindia.net", "Reading India"],
        ["ojs.library.dal.ca", "Dalhousie Review"],
        ["englishjournals.com", "International Journal of English Research"],
        ["englishjournal.net", "International Journal of English Literature"],
        ["mozhispaces.in", "Mozhi Spaces"],
        ["livehistoryindia.com", "Live History India"],
        ["universitiespress.com", "Universities Press"],
        ["rajdhanicollege.ac.in", "Rajdhani College"],
        ["myvedant.com", "MyVedant"],
        ["ucd.ie", "University College Dublin"],
        ["narasinhaduttcollege.edu.in", "Narasinha Dutt College"],
        ["ijnrd.org", "IJNRD"],
        ["sinicapodcast.com", "Sinica Podcast"],
        ["nippon.com", "Nippon.com"],
        ["thinkindiaquarterly.org", "Think India Quarterly"],
        ["tezu.ernet.in", "Tezpur University"],
        ["eco.cofutures.org", "EcoFutures"],
        ["fac.flinders.edu.au", "Flinders University"],
        ["interlocutor.co.in", "Interlocutor Journal"],
        ["goa.fflch.usp.br", "University of São Paulo"],
        ["anubooks.com", "Anu Books"],
        ["hetapandit.com", "Heta Pandit"],
        ["asianreviewofbooks.com", "Asian Review of Books"],
        ["purplepencilproject.com", "Purple Pencil Project"],
        ["the-criterion.com", "The Criterion"],
        ["arcjournals.org", "ARC Journals"],
        ["scroll.in", "Scroll.in"],
        ["indianexpress.com", "The Indian Express"],
        ["deccanherald.com", "Deccan Herald"],
        ["telegraphindia.com", "The Telegraph"],
        ["livemint.com", "Mint"],
        ["digital.library.unt.edu", "UNT Digital Library"],
        ["imasi.org", "Imasi Foundation"],
        ["mzu.edu.in", "Mizoram University"],
        ["egyankosh.ac.in", "eGyanKosh"],
        ["deepvellum.org", "Deep Vellum"],
        ["charcopress.com", "Charco Press"],
        ["pushkinpress.com", "Pushkin Press"],
        ["archipelagobooks.org", "Archipelago Books"],
        ["twolinespress.com", "Two Lines Press"],
        ["andotherstories.org", "And Other Stories"],
        ["peirenepress.com", "Peirene Press"],
      ];
      for (const [domain, label] of labels) {
        if (host === domain || host.endsWith("." + domain)) {
          return label;
        }
      }
      return host;
    } catch (_) {
      return "Source";
    }
  }

  function toSentenceCase(value) {
    const str = String(value || "").trim();
    if (!str) return "—";
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function formatPrecisionSentence(rawPrecision) {
    const p = String(rawPrecision || "").trim().toLowerCase();
    if (p === "exact") return "Exact location";
    if (p === "approximate") return "Approximate location";
    if (p === "fictional") return "Fictional location";
    if (!p) return "Approximate location";
    return `${toSentenceCase(p)} location`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Bookmark-ribbon SVGs, distinct per type and scaled up cleanly.
   */
  function getBookmarkSvg(type, size = "pin", precision = "approximate") {
    const normalized = normalizeType(type);
    const isFictional = String(precision || "").toLowerCase() === "fictional";
    const dash = size === "pin" && isFictional ? ' stroke-dasharray="2.8 2"' : "";

    if (normalized === "novel") {
      const dims = size === "mini" ? 'width="12" height="16"' : 'width="26" height="36"';
      return (
        `<svg ${dims} viewBox="0 0 22 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 1.5H20V28L11 21.5L2 28V1.5Z" fill="#1D4E89" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<line x1="6.5" y1="8" x2="15.5" y2="8" stroke="#FFFFFF" stroke-width="1.6"/>` +
        `<line x1="6.5" y1="12.5" x2="13" y2="12.5" stroke="#FFFFFF" stroke-width="1.6"/>` +
        `</svg>`
      );
    }

    if (normalized === "novella") {
      const dims = size === "mini" ? 'width="11" height="15"' : 'width="23" height="32"';
      return (
        `<svg ${dims} viewBox="0 0 19 26" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 1.5H17V24L2 18V1.5Z" fill="#111111" stroke="#111111" stroke-width="1.6" stroke-linejoin="miter"${dash}/>` +
        `<path d="M5 4.5H14V19.6L5 16V4.5Z" fill="none" stroke="#FFFFFF" stroke-width="1.2"/>` +
        `<rect x="8.1" y="8.6" width="2.8" height="2.8" fill="#FFFFFF"/>` +
        `</svg>`
      );
    }

    if (normalized === "short story") {
      const dims = size === "mini" ? 'width="13" height="14"' : 'width="26" height="27"';
      return (
        `<svg ${dims} viewBox="0 0 22 23" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 2H20V21L15.5 16.5H2V2Z" fill="#FFE14D" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<line x1="6" y1="7.5" x2="16" y2="7.5" stroke="#111111" stroke-width="1.6"/>` +
        `<line x1="6" y1="11.5" x2="12.5" y2="11.5" stroke="#111111" stroke-width="1.6"/>` +
        `</svg>`
      );
    }

    if (normalized === "memoir") {
      const dims = size === "mini" ? 'width="12" height="15"' : 'width="24" height="31"';
      return (
        `<svg ${dims} viewBox="0 0 22 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 2H16L20 6V26H2V2Z" fill="#FFFFFF" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<rect x="2.8" y="2.8" width="13.2" height="4.4" fill="#1D4E89"/>` +
        `<path d="M16 2V6H20" fill="#FFE14D" stroke="#111111" stroke-width="1.4" stroke-linejoin="miter"/>` +
        `<path d="M2 2H16L20 6V26H2V2Z" fill="none" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<line x1="6" y1="12.5" x2="16" y2="12.5" stroke="#111111" stroke-width="1.4"/>` +
        `<line x1="6" y1="16.5" x2="14" y2="16.5" stroke="#111111" stroke-width="1.4"/>` +
        `<line x1="6" y1="20.5" x2="12" y2="20.5" stroke="#1D4E89" stroke-width="1.4"/>` +
        `</svg>`
      );
    }

    if (normalized === "play") {
      const dims = size === "mini" ? 'width="12" height="15"' : 'width="24" height="31"';
      return (
        `<svg ${dims} viewBox="0 0 22 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 2H20V11L17.5 13.5L20 16V26H2V16L4.5 13.5L2 11V2Z" fill="#FFFFFF" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<polygon points="11,7 15,13.5 11,20 7,13.5" fill="#1D4E89" stroke="#111111" stroke-width="1.2"/>` +
        `</svg>`
      );
    }

    if (normalized === "poem") {
      const dims = size === "mini" ? 'width="12" height="16"' : 'width="24" height="32"';
      return (
        `<svg ${dims} viewBox="0 0 22 29" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 2H20V20L11 27L2 20V2Z" fill="#1D4E89" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<line x1="6" y1="6.5" x2="6" y2="18.5" stroke="#FFE14D" stroke-width="1.8"/>` +
        `<line x1="9" y1="8.5" x2="16" y2="8.5" stroke="#FFFFFF" stroke-width="1.5"/>` +
        `<line x1="9" y1="12.5" x2="14" y2="12.5" stroke="#FFFFFF" stroke-width="1.5"/>` +
        `<line x1="9" y1="16.5" x2="15.5" y2="16.5" stroke="#FFFFFF" stroke-width="1.5"/>` +
        `</svg>`
      );
    }

    if (normalized === "essay") {
      const dims = size === "mini" ? 'width="13" height="14"' : 'width="25" height="27"';
      return (
        `<svg ${dims} viewBox="0 0 22 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
        `<path d="M2 2H20V22H2V2Z" fill="#FFE14D" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
        `<rect x="2.8" y="2.8" width="16.4" height="4.5" fill="#1D4E89"/>` +
        `<line x1="6" y1="12" x2="16" y2="12" stroke="#111111" stroke-width="1.5"/>` +
        `<line x1="6" y1="16.5" x2="13.5" y2="16.5" stroke="#111111" stroke-width="1.5"/>` +
        `</svg>`
      );
    }

    const dims = size === "mini" ? 'width="12" height="15"' : 'width="24" height="31"';
    return (
      `<svg ${dims} viewBox="0 0 20 26" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      `<path d="M2 1.5H18V24L10 19L2 24V1.5Z" fill="#FFFFFF" stroke="#111111" stroke-width="1.8" stroke-linejoin="miter"${dash}/>` +
      `<circle cx="10" cy="10" r="2.2" fill="#111111"/>` +
      `</svg>`
    );
  }

  /**
   * Every bookmark pin guarantees at least a 44×44px clickable/tappable area.
   */
  function createPinIcon(book, isSelected) {
    const type = normalizeType(book.type);
    const sizes = {
      novel: { icon: [44, 46], anchor: [22, 42] },
      novella: { icon: [44, 44], anchor: [22, 39] },
      "short story": { icon: [44, 44], anchor: [22, 36] },
      memoir: { icon: [44, 44], anchor: [22, 40] },
      play: { icon: [44, 44], anchor: [22, 40] },
      poem: { icon: [44, 44], anchor: [22, 41] },
      essay: { icon: [44, 44], anchor: [22, 36] },
      other: { icon: [44, 44], anchor: [22, 39] },
    };
    const spec = sizes[type] || sizes.other;
    const selectedClass = isSelected ? " is-selected" : "";

    return L.divIcon({
      className: "bookmark-div-icon",
      html:
        `<div class="bookmark-pin${selectedClass}" data-type="${escapeHtml(type)}">` +
        `<span class="bookmark-svg-wrap">${getBookmarkSvg(type, "pin", book.precision)}</span>` +
        `</div>`,
      iconSize: spec.icon,
      iconAnchor: spec.anchor,
    });
  }

  function createClusterIcon(cluster) {
    const count = cluster.getChildCount();
    let tierClass = "cluster-stamp--small";
    let size = 44;

    if (count >= 10) {
      tierClass = "cluster-stamp--large";
      size = 48;
    } else if (count >= 5) {
      tierClass = "cluster-stamp--medium";
      size = 46;
    }

    return L.divIcon({
      className: "cluster-div-icon",
      html: `<div class="cluster-stamp ${tierClass}" aria-label="${count} books in this cluster">${count}</div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });
  }

  function populateStaticIcons() {
    const brandMark = document.querySelector(".masthead-mark");
    if (brandMark) {
      brandMark.innerHTML = getBookmarkSvg("novel", "mini");
    }
    document.querySelectorAll(".key-icon[data-type]").forEach((el) => {
      el.innerHTML = getBookmarkSvg(el.getAttribute("data-type"), "mini");
    });
  }

  /**
   * Customize OpenFreeMap's Positron vector style into our annotated paperback palette:
   * clearly blue sea, crisp white land, ink hairlines, and sea-blue ocean labels.
   */
  function restylePositronForAtlas(styleJson) {
    const style = JSON.parse(JSON.stringify(styleJson));
    if (!Array.isArray(style.layers)) return style;

    style.layers.forEach((layer) => {
      const id = layer.id || "";
      const paint = (layer.paint = layer.paint || {});

      if (id === "background") {
        paint["background-color"] = "#FFFFFF";
      } else if (id === "water") {
        paint["fill-color"] = "#B2D2EA";
        paint["fill-outline-color"] = "#B2D2EA";
      } else if (id === "waterway") {
        paint["line-color"] = "#95BDD9";
      } else if (
        id === "park" ||
        id === "landcover_wood" ||
        id === "landcover_ice_shelf" ||
        id === "landcover_glacier"
      ) {
        paint["fill-color"] = "#F7F7F5";
      } else if (id === "landuse_residential" || id === "building") {
        paint["fill-color"] = "#F1F1EE";
      } else if (id === "boundary_2") {
        paint["line-color"] = "#667078";
        paint["line-opacity"] = 0.85;
      } else if (id === "boundary_3" || id === "boundary_disputed") {
        paint["line-color"] = "#B9BFC4";
      } else if (id.startsWith("highway_")) {
        if (layer.type === "line") {
          paint["line-color"] = id.includes("casing") ? "#DCDCD7" : "#EBEBE7";
        }
      } else if (id.startsWith("railway")) {
        if (layer.type === "line") {
          paint["line-color"] = "#D5D5D0";
        }
      } else if (id.startsWith("water_name") || id === "waterway_line_label") {
        paint["text-color"] = "#1D4E89";
        paint["text-halo-color"] = "#EBF4FB";
        paint["text-halo-width"] = 1.2;
      } else if (id.startsWith("label_country")) {
        paint["text-color"] = "#111111";
        paint["text-halo-color"] = "#FFFFFF";
        paint["text-halo-width"] = 1.4;
      } else if (
        id === "label_city_capital" ||
        id === "label_city" ||
        id === "label_town" ||
        id === "label_village" ||
        id === "label_state"
      ) {
        paint["text-color"] = "#2C2C2C";
        paint["text-halo-color"] = "#FFFFFF";
        paint["text-halo-width"] = 1.2;
      }

      // Show map labels in English only (suppress stacked bilingual non-Latin text).
      if (
        layer.type === "symbol" &&
        layer.layout &&
        "text-field" in layer.layout &&
        !id.includes("shield")
      ) {
        layer.layout["text-field"] = [
          "coalesce",
          ["get", "name:en"],
          ["get", "name_en"],
          ["get", "name:latin"],
          ["get", "name"],
        ];
      }
    });

    return style;
  }

  function isTouchOrNarrow() {
    return (
      window.innerWidth < DESKTOP_BREAKPOINT ||
      Boolean(window.matchMedia && window.matchMedia("(hover: none)").matches)
    );
  }

  function closeAllTooltips() {
    state.markersByBookIndex.forEach((m) => {
      if (m && typeof m.closeTooltip === "function") m.closeTooltip();
    });
    if (state.routeLayer && typeof state.routeLayer.eachLayer === "function") {
      state.routeLayer.eachLayer((l) => {
        if (l && typeof l.closeTooltip === "function") l.closeTooltip();
      });
    }
  }

  function hasWebGL() {
    try {
      const canvas = document.createElement("canvas");
      return Boolean(
        window.WebGLRenderingContext &&
          (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
      );
    } catch (_) {
      return false;
    }
  }

  const NORMAL_MAX_BOUNDS = [
    [-80, -180],
    [82, 180],
  ];
  const ROUTE_MAX_BOUNDS = [
    [-80, -240],
    [82, 420],
  ];
  const PHONE_OPENING_CENTER = [20, 30];
  const PHONE_OPENING_ZOOM = 2;

  function mercatorYFraction(lat) {
    const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
    const rad = (clamped * Math.PI) / 180;
    return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
  }

  const NORMAL_LAT_FRACTION =
    mercatorYFraction(NORMAL_MAX_BOUNDS[0][0]) - mercatorYFraction(NORMAL_MAX_BOUNDS[1][0]);

  /**
   * Compute minimum zoom so a single world copy fills the map height (and width
   * without sideways repetition) with no empty bands above, below, or beside it.
   */
  function computeNormalMinZoom(map) {
    const size = map.getSize();
    const minForHeight =
      size.y > 0 ? Math.log2(size.y / (256 * NORMAL_LAT_FRACTION)) : 1;
    const minForWidth = size.x > 0 ? Math.log2(size.x / 256) : 1;
    return Math.min(4, Math.ceil(Math.max(minForHeight, minForWidth) * 10) / 10);
  }

  function applyMapBoundsMode(routeMode) {
    const map = state.map;
    if (!map) return;

    if (routeMode) {
      map.options.maxBoundsViscosity = 0.7;
      map.setMaxBounds(ROUTE_MAX_BOUNDS);
      map.setMinZoom(0);
    } else {
      map.options.maxBoundsViscosity = 1.0;
      map.setMaxBounds(NORMAL_MAX_BOUNDS);
      map.setMinZoom(computeNormalMinZoom(map));
    }

    if (state.rasterLayer) {
      state.rasterLayer.options.noWrap = !routeMode;
      if (typeof state.rasterLayer.redraw === "function") {
        state.rasterLayer.redraw();
      }
    }
  }

  function normalizeLng(lng) {
    return ((((lng + 180) % 360) + 360) % 360) - 180;
  }

  function setPhoneOpeningView() {
    if (!state.map) return;
    const minZ = computeNormalMinZoom(state.map);
    state.map.setMinZoom(minZ);
    state.map.setView(PHONE_OPENING_CENTER, Math.max(PHONE_OPENING_ZOOM, minZ), {
      animate: false,
    });
  }

  function setMapWarningVisible(visible) {
    const el = document.getElementById("map-load-warning");
    if (el) el.hidden = !visible;
  }

  function clearBasemapLayers() {
    if (!state.map) return;
    if (state.glLayer && state.map.hasLayer(state.glLayer)) {
      state.map.removeLayer(state.glLayer);
    }
    state.glLayer = null;
    state.glMap = null;
    if (state.rasterLayer && state.map.hasLayer(state.rasterLayer)) {
      state.map.removeLayer(state.rasterLayer);
    }
    state.rasterLayer = null;
    state.basemapTileErrors = 0;
    state.basemapTileLoaded = false;
  }

  function addRasterFallback(map) {
    state.basemapTileErrors = 0;
    state.basemapTileLoaded = false;
    // OpenStreetMap DE renders blue sea and light land without a grayscale filter.
    const layer = L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
      noWrap: !state.routeVisible,
      bounds: state.routeVisible ? undefined : NORMAL_MAX_BOUNDS,
    });
    layer.on("tileload", () => {
      state.basemapTileLoaded = true;
      state.basemapTileErrors = 0;
      setMapWarningVisible(false);
    });
    layer.on("tileerror", () => {
      state.basemapTileErrors += 1;
      if (!state.basemapTileLoaded && state.basemapTileErrors >= 3) {
        setMapWarningVisible(true);
      }
    });
    layer.addTo(map);
    state.rasterLayer = layer;
  }

  async function initBasemap(map) {
    clearBasemapLayers();
    setMapWarningVisible(false);
    if (typeof L.maplibreGL === "function" && hasWebGL()) {
      try {
        const res = await fetch(OPENFREEMAP_STYLE_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rawStyle = await res.json();
        const customStyle = restylePositronForAtlas(rawStyle);

        // Keep renderWorldCopies: true so MapLibre's 1.2x padded camera never
        // clamps separately from Leaflet (Leaflet maxBounds + minZoom prevent
        // repeating worlds and empty bands in normal browsing).
        const glLayer = L.maplibreGL({
          style: customStyle,
          preserveDrawingBuffer: true,
          fadeDuration: 0,
          renderWorldCopies: true,
          attribution:
            '&copy; <a href="https://openfreemap.org/">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> &middot; Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);
        state.glLayer = glLayer;
        state.glMap = typeof glLayer.getMaplibreMap === "function" ? glLayer.getMaplibreMap() : null;
        if (state.glMap && typeof state.glMap.on === "function") {
          let glErrors = 0;
          state.glMap.on("load", () => setMapWarningVisible(false));
          state.glMap.on("error", () => {
            glErrors += 1;
            if (glErrors >= 3 && !state.basemapTileLoaded) {
              setMapWarningVisible(true);
            }
          });
        }
        return;
      } catch (_) {
        // Fall through to free raster OpenStreetMap tiles
      }
    }
    addRasterFallback(map);
  }

  function initMap() {
    const map = L.map("map", {
      zoomControl: true,
      minZoom: 1,
      maxZoom: 18,
      zoomSnap: 0.1,
      worldCopyJump: false,
      maxBounds: NORMAL_MAX_BOUNDS,
      maxBoundsViscosity: 1.0,
    });

    // Dedicated panes: route lines sit under book pins; stop numbers sit above book pins.
    const routeLinePane = map.createPane("routeLinePane");
    routeLinePane.style.zIndex = 380;
    const routeBadgePane = map.createPane("routeBadgePane");
    routeBadgePane.style.zIndex = 650;
    const tooltipPane = map.getPane("tooltipPane");
    if (tooltipPane) tooltipPane.style.zIndex = 680;

    map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>');

    map.on("click", () => {
      if (state.selectedBookIndex !== -1) {
        closePanel();
      }
    });

    map.on("resize", () => {
      if (!state.routeVisible && !state.wholeWorldMode) {
        const minZ = computeNormalMinZoom(map);
        map.setMinZoom(minZ);
        if (map.getZoom() < minZ) {
          map.setZoom(minZ, { animate: false });
        }
      }
    });

    map.on("zoomend", () => {
      if (state.wholeWorldMode && !state.routeVisible) {
        const minZ = computeNormalMinZoom(map);
        if (map.getZoom() >= minZ) {
          state.wholeWorldMode = false;
          applyMapBoundsMode(false);
        }
      }
    });

    state.clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      removeOutsideVisibleBounds: false,
      maxClusterRadius: (zoom) =>
        zoom <= 2.7 ? 124 : zoom <= 3.5 ? 102 : zoom <= 4.5 ? 78 : 60,
      spiderfyDistanceMultiplier: 1.8,
      iconCreateFunction: createClusterIcon,
      spiderLegPolylineOptions: {
        weight: 1.25,
        color: "#111111",
        dashArray: "3 3",
        opacity: 1,
      },
    });

    map.addLayer(state.clusterGroup);
    state.map = map;
    applyMapBoundsMode(false);
    if (window.innerWidth < DESKTOP_BREAKPOINT) {
      setPhoneOpeningView();
    } else {
      map.setView([22, 12], Math.max(2, computeNormalMinZoom(map)), { animate: false });
    }

    buildRouteLayer();
    initBasemap(map);
  }

  /**
   * Build Around the World in Eighty Days (Verne, 1872) approximate city-to-city route.
   * Stops 1–9 run continuously eastward from London around the Pacific back to London.
   */
  function buildRouteLayer() {
    const layer = L.featureGroup();
    const latLngs = EIGHTY_DAYS_ROUTE.map((s) => [s.lat, s.lng]);

    L.polyline(latLngs, {
      pane: "routeLinePane",
      color: "#FFFFFF",
      weight: 6,
      opacity: 0.92,
      interactive: false,
    }).addTo(layer);

    L.polyline(latLngs, {
      pane: "routeLinePane",
      color: "#1D4E89",
      weight: 3,
      dashArray: "7 6",
      opacity: 1,
      interactive: false,
    }).addTo(layer);

    EIGHTY_DAYS_ROUTE.forEach((stop) => {
      const marker = L.marker([stop.lat, stop.lng], {
        pane: "routeBadgePane",
        zIndexOffset: 2000,
        icon: L.divIcon({
          className: "route-stop-div-icon",
          html: `<div class="route-stop-badge${stop.endpoint ? " is-endpoint" : ""}" data-stop="${escapeHtml(stop.stop)}">${escapeHtml(stop.stop)}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
      });

      marker.bindTooltip(
        `<span class="atlas-tooltip-title">${escapeHtml(stop.label)}</span>` +
          `<span class="atlas-tooltip-meta">Approximate route stop</span>`,
        {
          className: "atlas-tooltip",
          direction: "top",
          offset: [0, -14],
          opacity: 1,
        }
      );

      marker.on("tooltipopen", () => {
        if (isTouchOrNarrow()) marker.closeTooltip();
      });

      marker.addTo(layer);
    });

    state.routeLayer = layer;
    populateRouteStopsList();
  }

  function populateRouteStopsList() {
    const list = document.getElementById("route-stops-list");
    if (!list) return;
    list.innerHTML = "";

    EIGHTY_DAYS_ROUTE.forEach((stop) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "route-stop-chip";
      btn.textContent = `${stop.stop}. ${stop.name}`;
      btn.addEventListener("click", () => {
        if (!state.map) return;
        state.map.setView([stop.lat, stop.lng], 4, { animate: true, duration: 0.4 });
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function setRouteVisible(visible) {
    if (visible && state.viewMode === "list") {
      setViewMode("map", { fit: false });
    }
    state.routeVisible = visible;
    const btn = document.getElementById("route-btn");
    const legend = document.getElementById("route-legend");
    const mapKey = document.getElementById("map-key");
    const workspace = document.querySelector(".workspace");

    if (btn) btn.setAttribute("aria-pressed", String(visible));

    if (!state.map || !state.routeLayer) return;

    if (visible) {
      // Always close the book panel and exit whole-world mode before framing the route.
      if (state.selectedBookIndex !== -1) {
        closePanel();
      }
      state.wholeWorldMode = false;
      closeAllTooltips();

      // Hide book pins, clusters, and the pin legend while route view is open.
      if (state.clusterGroup && state.map.hasLayer(state.clusterGroup)) {
        state.map.removeLayer(state.clusterGroup);
      }
      if (mapKey) mapKey.hidden = true;
      if (workspace) workspace.classList.add("is-route-open");

      applyMapBoundsMode(true);

      if (legend) legend.hidden = false;
      if (!state.map.hasLayer(state.routeLayer)) {
        state.routeLayer.addTo(state.map);
      }

      syncMapSize();

      const routeBounds = L.latLngBounds(
        EIGHTY_DAYS_ROUTE.map((s) => [s.lat, s.lng])
      );
      const isPhone = window.innerWidth < DESKTOP_BREAKPOINT;
      const legendHeight = legend ? legend.offsetHeight : 96;
      const sidePad = isPhone ? 16 : 28;
      const topPad = isPhone ? 16 : 36;
      // On phones, route card sits at bottom: 48px (pin key is hidden), so reserve
      // its exact occupied space to center all 9 stops between controls and route card.
      const bottomPad = isPhone ? legendHeight + 48 + 16 : legendHeight + 64;

      state.map.fitBounds(routeBounds, {
        paddingTopLeft: [sidePad, topPad],
        paddingBottomRight: [sidePad, bottomPad],
        animate: false,
      });
      syncMapSize();
    } else {
      state.map.stop();
      const center = state.map.getCenter();
      const safeLng = normalizeLng(center.lng);

      if (legend) legend.hidden = true;
      if (state.map.hasLayer(state.routeLayer)) {
        state.map.removeLayer(state.routeLayer);
      }
      if (workspace) workspace.classList.remove("is-route-open");
      if (mapKey && state.viewMode === "map") mapKey.hidden = false;

      // Clear bounds first so moving from route longitudes (e.g., 237°) back into
      // [-180, 180] lands directly on the same city without premature clamping.
      state.map.setMaxBounds(null);
      const targetZoom = Math.max(state.map.getZoom(), computeNormalMinZoom(state.map));
      state.map.setView([center.lat, safeLng], targetZoom, { animate: false });
      applyMapBoundsMode(false);
      state.map.panInsideBounds(NORMAL_MAX_BOUNDS, { animate: false });

      // Re-attach and rebuild markerCluster from scratch so no markers stay stuck
      // in a stale zoom grid after detaching during route mode.
      if (state.clusterGroup && !state.map.hasLayer(state.clusterGroup)) {
        state.map.addLayer(state.clusterGroup);
      }
      applyFilters({ fit: false, resetPage: false });
      syncMapSize();
    }
  }

  function makeSlugBase(book) {
    const raw = `${book.title || "book"} ${book.author || ""}`.trim();
    const folded = raw
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return folded || "book";
  }

  function buildSlugIndex() {
    state.slugByBookIndex = [];
    state.bookIndexBySlug = new Map();

    state.books.forEach((book, idx) => {
      const base = book._slug ? String(book._slug).trim() : makeSlugBase(book);
      let candidate = base || "book";
      let counter = 2;
      while (state.bookIndexBySlug.has(candidate)) {
        candidate = `${base || "book"}-${counter}`;
        counter += 1;
      }
      state.slugByBookIndex[idx] = candidate;
      state.bookIndexBySlug.set(candidate, idx);
    });
  }

  function readBookSlugFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = (params.get("book") || "").trim();
      if (fromQuery) return fromQuery;

      const hash = window.location.hash || "";
      if (hash.startsWith("#book=")) {
        return decodeURIComponent(hash.slice(6)).trim();
      }
    } catch (_) {
      return "";
    }
    return "";
  }

  function syncUrlWithBook(bookIndex) {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    try {
      const url = new URL(window.location.href);
      if (bookIndex >= 0 && state.slugByBookIndex[bookIndex]) {
        url.searchParams.set("book", state.slugByBookIndex[bookIndex]);
      } else {
        url.searchParams.delete("book");
      }
      if (url.hash && url.hash.startsWith("#book=")) {
        url.hash = "";
      }
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) {
      // Ignore history API issues on restricted origins
    }
  }

  function populateFilterOptions() {
    const types = new Set();
    const continents = new Set();
    const languages = new Set();
    const states = new Set();
    const years = [];

    state.books.forEach((book) => {
      if (book.type) types.add(String(book.type).trim());
      if (book.continent) continents.add(String(book.continent).trim());
      if (book.language) languages.add(String(book.language).trim());
      if (book.state) states.add(String(book.state).trim());
      const y = Number(book.year);
      if (Number.isFinite(y)) years.push(y);
    });

    fillSelect(
      "filter-type",
      "All types",
      Array.from(types).sort((a, b) => a.localeCompare(b)),
      (v) => ({ value: v, label: toSentenceCase(v) })
    );

    fillSelect(
      "filter-continent",
      "All continents",
      Array.from(continents).sort((a, b) => a.localeCompare(b)),
      (v) => ({ value: v, label: v })
    );

    fillSelect(
      "filter-language",
      "All languages",
      Array.from(languages).sort((a, b) => a.localeCompare(b)),
      (v) => ({ value: v, label: v })
    );

    fillSelect(
      "filter-state",
      "All states",
      Array.from(states).sort((a, b) => a.localeCompare(b)),
      (v) => ({ value: v, label: v })
    );

    const activeBuckets = YEAR_BUCKETS.filter((b) => years.some((y) => b.test(y)));
    fillSelect("filter-year", "All years", activeBuckets, (b) => ({
      value: b.id,
      label: b.label,
    }));
  }

  function fillSelect(id, defaultLabel, items, mapFn) {
    const select = document.getElementById(id);
    if (!select) return;
    select.innerHTML = "";

    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = defaultLabel;
    select.appendChild(defaultOpt);

    items.forEach((item) => {
      const { value, label } = mapFn(item);
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      select.appendChild(opt);
    });
  }

  function buildMarkers() {
    state.markersByBookIndex = state.books.map((book, index) => {
      const lat = Number(book.lat);
      const lng = Number(book.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const marker = L.marker([lat, lng], {
        icon: createPinIcon(book, false),
        title: `${book.title} — ${book.author}`,
        alt: `${book.title} by ${book.author}, set in ${book.place}`,
        keyboard: true,
      });

      marker.bindTooltip(
        `<span class="atlas-tooltip-title">${escapeHtml(book.title)}</span>` +
          `<span class="atlas-tooltip-meta">${escapeHtml(book.author)} · ${escapeHtml(book.place)}</span>`,
        {
          className: "atlas-tooltip",
          direction: "top",
          offset: [0, -34],
          opacity: 1,
        }
      );

      marker.on("tooltipopen", () => {
        if (isTouchOrNarrow()) marker.closeTooltip();
      });

      marker.on("click", (evt) => {
        L.DomEvent.stopPropagation(evt);
        marker.closeTooltip();
        selectBook(index, { pan: true });
      });

      return marker;
    });
  }

  function bookMatchesFilters(book) {
    const { query, type, continent, language, state: stateFilter, year, readable, author } = state.filters;

    if (query) {
      const haystack = `${book.title || ""} ${book.originalTitle || ""} ${book.author || ""} ${book.place || ""}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (type && String(book.type || "").trim() !== type) return false;
    if (continent && String(book.continent || "").trim() !== continent) return false;
    if (language && String(book.language || "").trim() !== language) return false;
    if (stateFilter && String(book.state || "").trim() !== stateFilter) return false;
    if (author && String(book.author || "").trim() !== author) return false;
    if (readable && !book.readable && !book.readUrl) return false;

    if (year) {
      const bucket = YEAR_BUCKETS.find((b) => b.id === year);
      const y = Number(book.year);
      if (!bucket || !Number.isFinite(y) || !bucket.test(y)) return false;
    }

    return true;
  }

  function countActiveDropdownFilters() {
    const { type, continent, language, state: stateFilter, year, readable } = state.filters;
    return [type, continent, language, stateFilter, year, readable].filter(Boolean).length;
  }

  function getSortedFilteredIndices() {
    const { field, dir } = state.listSort;
    const mult = dir === "desc" ? -1 : 1;

    return [...state.filteredIndices].sort((aIdx, bIdx) => {
      const a = state.books[aIdx] || {};
      const b = state.books[bIdx] || {};

      let cmp = 0;
      if (field === "year") {
        const ay = Number(a.year);
        const by = Number(b.year);
        const aOk = Number.isFinite(ay);
        const bOk = Number.isFinite(by);
        if (aOk && bOk) cmp = ay - by;
        else if (aOk) cmp = -1;
        else if (bOk) cmp = 1;
      } else if (field === "author") {
        cmp = String(a.author || "").localeCompare(String(b.author || ""), "en", {
          sensitivity: "base",
        });
      } else {
        cmp = String(a.title || "").localeCompare(String(b.title || ""), "en", {
          sensitivity: "base",
          numeric: true,
        });
      }

      if (cmp === 0) {
        cmp = String(a.title || "").localeCompare(String(b.title || ""), "en", {
          sensitivity: "base",
          numeric: true,
        });
        return cmp;
      }
      return cmp * mult;
    });
  }

  function renderListView() {
    const tbody = document.getElementById("list-tbody");
    const summaryEl = document.getElementById("list-summary");
    const statusEl = document.getElementById("list-page-status");
    const prevBtn = document.getElementById("list-prev-btn");
    const nextBtn = document.getElementById("list-next-btn");
    const tableEl = document.getElementById("list-table");
    const emptyEl = document.getElementById("list-empty");
    const pagerEl = document.getElementById("list-pager");
    const sortSelect = document.getElementById("list-sort-select");

    if (!tbody) return;

    ["title", "author", "year"].forEach((col) => {
      const th = document.getElementById(`sort-th-${col}`);
      if (!th) return;
      const indicator = th.querySelector(".sort-indicator");
      if (state.listSort.field === col) {
        th.setAttribute("aria-sort", state.listSort.dir === "asc" ? "ascending" : "descending");
        if (indicator) indicator.textContent = state.listSort.dir === "asc" ? "↑" : "↓";
      } else {
        th.setAttribute("aria-sort", "none");
        if (indicator) indicator.textContent = "";
      }
    });

    if (sortSelect) {
      const value = `${state.listSort.field}:${state.listSort.dir}`;
      if (sortSelect.value !== value) sortSelect.value = value;
    }

    const sorted = getSortedFilteredIndices();
    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.listPage > totalPages) state.listPage = totalPages;
    if (state.listPage < 1) state.listPage = 1;

    tbody.innerHTML = "";

    if (total === 0) {
      if (tableEl) tableEl.hidden = true;
      if (pagerEl) pagerEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      if (summaryEl) summaryEl.textContent = "0 books";
      return;
    }

    if (tableEl) tableEl.hidden = false;
    if (pagerEl) pagerEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;

    const start = (state.listPage - 1) * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, total);
    const pageIndices = sorted.slice(start, end);

    if (summaryEl) {
      summaryEl.textContent = `Showing ${start + 1}–${end} of ${total} ${total === 1 ? "book" : "books"}`;
    }
    if (statusEl) {
      statusEl.textContent = `Page ${state.listPage} of ${totalPages} (${total} ${total === 1 ? "book" : "books"})`;
    }
    if (prevBtn) prevBtn.disabled = state.listPage <= 1;
    if (nextBtn) nextBtn.disabled = state.listPage >= totalPages;

    const frag = document.createDocumentFragment();
    pageIndices.forEach((idx) => {
      const book = state.books[idx];
      const tr = document.createElement("tr");
      if (idx === state.selectedBookIndex) {
        tr.classList.add("is-selected");
      }

      const tdTitle = document.createElement("td");
      tdTitle.className = "cell-title";
      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "list-title-btn";
      titleBtn.textContent = book.title || "Untitled";
      titleBtn.addEventListener("click", () => selectBook(idx, { pan: false }));
      tdTitle.appendChild(titleBtn);

      if (book.readable || book.readUrl) {
        const readBadge = document.createElement("span");
        readBadge.className = "list-readable-badge";
        readBadge.textContent = "Readable";
        tdTitle.appendChild(readBadge);
      }

      const origTitle = typeof book.originalTitle === "string" ? book.originalTitle.trim() : "";
      if (origTitle && origTitle.toLowerCase() !== String(book.title || "").trim().toLowerCase()) {
        const origSpan = document.createElement("span");
        origSpan.className = "list-original-title";
        origSpan.textContent = origTitle;
        tdTitle.appendChild(origSpan);
      }

      const tdAuthor = document.createElement("td");
      tdAuthor.className = "cell-author";
      const authorBtn = document.createElement("button");
      authorBtn.type = "button";
      authorBtn.className = "author-link-btn";
      authorBtn.textContent = book.author || "Unknown author";
      authorBtn.addEventListener("click", () => filterByAuthor(book.author, { keepSelection: false }));
      tdAuthor.appendChild(authorBtn);

      const tdYear = document.createElement("td");
      tdYear.className = "cell-year tabular";
      tdYear.textContent = book.year !== undefined && book.year !== null ? String(book.year) : "—";

      const tdPlace = document.createElement("td");
      tdPlace.className = "cell-place";
      const placeStr = String(book.place || "").trim();
      const countryStr = String(book.country || "").trim();
      const pLow = placeStr.toLowerCase();
      const cLow = countryStr.toLowerCase();
      if (!placeStr) {
        tdPlace.textContent = countryStr || "—";
      } else if (!countryStr || pLow === cLow || pLow.endsWith(`, ${cLow}`)) {
        tdPlace.textContent = placeStr;
      } else {
        tdPlace.textContent = `${placeStr}, ${countryStr}`;
      }

      const tdLang = document.createElement("td");
      tdLang.className = "cell-language";
      tdLang.textContent = book.language || "—";

      const tdType = document.createElement("td");
      tdType.className = "cell-type";
      const typeSpan = document.createElement("span");
      typeSpan.className = "list-meta-type";
      typeSpan.innerHTML = getBookmarkSvg(book.type, "mini", book.precision);
      const typeText = document.createElement("span");
      typeText.textContent = toSentenceCase(book.type);
      typeSpan.appendChild(typeText);
      tdType.appendChild(typeSpan);

      tr.appendChild(tdTitle);
      tr.appendChild(tdAuthor);
      tr.appendChild(tdYear);
      tr.appendChild(tdPlace);
      tr.appendChild(tdLang);
      tr.appendChild(tdType);
      frag.appendChild(tr);
    });
    tbody.appendChild(frag);
  }

  function fitMapToBounds(bounds, isFiltered) {
    if (!state.map || bounds.length === 0 || state.routeVisible) return;
    const isPhone = window.innerWidth < DESKTOP_BREAKPOINT;

    if (!isFiltered) {
      state.wholeWorldMode = false;
      applyMapBoundsMode(false);
      if (isPhone) {
        setPhoneOpeningView();
      } else {
        state.map.setView([22, 12], Math.max(2, computeNormalMinZoom(state.map)), {
          animate: false,
        });
      }
      return;
    }

    const panel = document.getElementById("book-panel");
    const desktopPanelPad = !isPhone && panel && !panel.hidden ? panel.offsetWidth + 32 : 48;

    state.map.fitBounds(L.latLngBounds(bounds), {
      paddingTopLeft: isPhone ? [44, 56] : [48, 56],
      paddingBottomRight: isPhone ? [44, 88] : [desktopPanelPad, 56],
      maxZoom: 5,
    });
  }

  function applyFilters(options = {}) {
    state.filteredIndices = [];
    state.clusterGroup.clearLayers();

    const bounds = [];

    state.books.forEach((book, index) => {
      if (!bookMatchesFilters(book)) return;
      state.filteredIndices.push(index);
      const marker = state.markersByBookIndex[index];
      if (marker) {
        state.clusterGroup.addLayer(marker);
        bounds.push(marker.getLatLng());
      }
    });

    if (options.resetPage !== false) {
      state.listPage = 1;
    }

    const total = state.books.length;
    const shown = state.filteredIndices.length;
    const activeDrops = countActiveDropdownFilters();
    const isFiltered = Boolean(
      state.filters.query || activeDrops > 0 || state.filters.author
    );

    const countEl = document.getElementById("book-count");
    if (countEl) {
      if (isFiltered) {
        countEl.textContent = `${shown} of ${total} ${total === 1 ? "book" : "books"}`;
      } else {
        countEl.textContent = `${total} ${total === 1 ? "book" : "books"}`;
      }
    }

    const activeBadge = document.getElementById("filters-active-count");
    if (activeBadge) {
      activeBadge.textContent = String(activeDrops);
      activeBadge.hidden = activeDrops === 0;
    }

    const authorChip = document.getElementById("author-filter-chip");
    const authorChipLabel = document.getElementById("author-filter-chip-label");
    if (authorChip && authorChipLabel) {
      if (state.filters.author) {
        authorChipLabel.textContent = `Author: ${state.filters.author}`;
        authorChip.hidden = false;
      } else {
        authorChipLabel.textContent = "";
        authorChip.hidden = true;
      }
    }

    const clearBtn = document.getElementById("clear-filters-btn");
    if (clearBtn) clearBtn.hidden = !isFiltered;

    const surpriseBtn = document.getElementById("surprise-btn");
    if (surpriseBtn) surpriseBtn.disabled = shown === 0;

    const wholeWorldBtn = document.getElementById("whole-world-btn");
    if (wholeWorldBtn) wholeWorldBtn.hidden = shown === 0;

    const emptyState = document.getElementById("empty-state");
    if (emptyState) emptyState.hidden = shown > 0 || state.viewMode === "list";

    if (
      state.selectedBookIndex !== -1 &&
      !state.filteredIndices.includes(state.selectedBookIndex)
    ) {
      closePanel();
    } else if (state.selectedBookIndex !== -1) {
      updatePanelIndex();
    }

    renderListView();

    if (options.fit && !state.routeVisible) {
      if (state.viewMode === "list") {
        state.pendingMapFit = true;
      } else if (bounds.length > 0) {
        state.pendingMapFit = false;
        fitMapToBounds(bounds, isFiltered);
      }
    }
  }

  function clearFilterInputs() {
    if (state.searchDebounceTimer) {
      window.clearTimeout(state.searchDebounceTimer);
      state.searchDebounceTimer = null;
    }
    state.filters = {
      query: "",
      type: "",
      continent: "",
      language: "",
      state: "",
      year: "",
      readable: false,
      author: "",
    };

    const ids = [
      "search-input",
      "filter-type",
      "filter-continent",
      "filter-language",
      "filter-state",
      "filter-year",
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const readableEl = document.getElementById("filter-readable");
    if (readableEl) readableEl.checked = false;
  }

  function clearAllFilters() {
    if (state.routeVisible) setRouteVisible(false);
    state.wholeWorldMode = false;
    clearFilterInputs();
    applyMapBoundsMode(false);
    applyFilters({ fit: true });
  }

  function filterByAuthor(rawAuthor, options = {}) {
    const author = String(rawAuthor || "").trim();
    if (!author) return;
    if (state.routeVisible) setRouteVisible(false);
    state.wholeWorldMode = false;
    clearFilterInputs();
    state.filters.author = author;
    applyFilters({ fit: true, resetPage: true });
    if (state.viewMode === "list") {
      const listScroll = document.getElementById("list-scroll");
      if (listScroll) listScroll.scrollTop = 0;
    }
    if (options.keepSelection && state.selectedBookIndex !== -1) {
      updatePanelIndex();
    }
  }

  function clearAuthorFilter() {
    state.filters.author = "";
    applyFilters({ fit: true });
  }

  function setViewMode(mode, options = {}) {
    const next = mode === "list" ? "list" : "map";
    state.viewMode = next;

    const mapBtn = document.getElementById("view-map-btn");
    const listBtn = document.getElementById("view-list-btn");
    const listView = document.getElementById("list-view");
    const mapKey = document.getElementById("map-key");
    const workspace = document.querySelector(".workspace");
    const showMapBtn = document.getElementById("panel-show-map");
    const emptyState = document.getElementById("empty-state");

    if (mapBtn) mapBtn.setAttribute("aria-pressed", String(next === "map"));
    if (listBtn) listBtn.setAttribute("aria-pressed", String(next === "list"));

    if (next === "list") {
      if (state.routeVisible) setRouteVisible(false);
      closeAllTooltips();
      if (workspace) workspace.classList.add("is-list-view");
      if (listView) listView.hidden = false;
      if (mapKey) mapKey.hidden = true;
      if (emptyState) emptyState.hidden = true;
      if (showMapBtn) showMapBtn.hidden = false;
      renderListView();
    } else {
      if (workspace) workspace.classList.remove("is-list-view");
      if (listView) listView.hidden = true;
      if (mapKey && !state.routeVisible) mapKey.hidden = false;
      if (emptyState) emptyState.hidden = state.filteredIndices.length > 0;
      if (showMapBtn) showMapBtn.hidden = true;
      syncMapSize();

      if (options.fit !== false) {
        if (options.focusSelected && state.selectedBookIndex !== -1) {
          state.pendingMapFit = false;
          focusMarkerInVisibleArea(state.markersByBookIndex[state.selectedBookIndex]);
        } else if (state.pendingMapFit) {
          state.pendingMapFit = false;
          const bounds = [];
          state.filteredIndices.forEach((idx) => {
            const m = state.markersByBookIndex[idx];
            if (m) bounds.push(m.getLatLng());
          });
          const isFiltered = Boolean(
            state.filters.query || countActiveDropdownFilters() > 0 || state.filters.author
          );
          if (bounds.length > 0) fitMapToBounds(bounds, isFiltered);
        }
      }
    }
  }

  function refreshMarkerStyles() {
    state.markersByBookIndex.forEach((marker, idx) => {
      if (!marker) return;
      const isSelected = idx === state.selectedBookIndex;
      marker.setIcon(createPinIcon(state.books[idx], isSelected));
      marker.setZIndexOffset(isSelected ? 1000 : 0);
    });
  }

  function recenterPhonePin(marker, zoom) {
    if (!marker || !state.map) return;
    const targetZoom = Number.isFinite(zoom) ? zoom : state.map.getZoom();
    const point = state.map.project(marker.getLatLng(), targetZoom);
    // Bookmark pin anchors at bottom tip (42px below top), so shift map center
    // ~19px north to center the full ribbon visually inside the upper map pane.
    const visualCenter = state.map.unproject(
      L.point(point.x, point.y - 19),
      targetZoom
    );
    state.map.setView(visualCenter, targetZoom, { animate: false });
    syncMapSize();
  }

  function focusMarkerInVisibleArea(marker) {
    if (!marker || !state.map) return;

    const panel = document.getElementById("book-panel");
    const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
    const minNormalZoom = computeNormalMinZoom(state.map);
    const targetZoom = Math.max(state.map.getZoom(), 3, minNormalZoom);
    const latLng = marker.getLatLng();

    if (state.wholeWorldMode) {
      state.wholeWorldMode = false;
      applyMapBoundsMode(false);
    }

    const applyPan = () => {
      const activeZoom = Math.max(state.map.getZoom(), 3, computeNormalMinZoom(state.map));
      if (!isDesktop) {
        recenterPhonePin(marker, activeZoom);
        window.requestAnimationFrame(() => recenterPhonePin(marker, activeZoom));
        return;
      }

      const point = state.map.project(latLng, activeZoom);
      const offsetX = panel && !panel.hidden ? panel.offsetWidth / 2 : 0;
      const targetCenter = state.map.unproject(
        L.point(point.x + offsetX, point.y),
        activeZoom
      );
      state.map.setView(targetCenter, activeZoom, { animate: true, duration: 0.35 });
    };

    state.clusterGroup.zoomToShowLayer(marker, applyPan);
  }

  function updatePanelIndex() {
    const idxEl = document.getElementById("panel-index");
    if (idxEl) {
      const pos = state.filteredIndices.indexOf(state.selectedBookIndex);
      idxEl.textContent =
        pos !== -1 ? `${pos + 1} of ${state.filteredIndices.length}` : "";
    }
    const multi = state.filteredIndices.length > 1;
    const prevBtn = document.getElementById("panel-prev");
    const nextBtn = document.getElementById("panel-next");
    if (prevBtn) prevBtn.disabled = !multi;
    if (nextBtn) nextBtn.disabled = !multi;
  }

  function getSharedPlaceIndices(bookIndex) {
    const target = state.books[bookIndex];
    if (!target) return [];
    const tLat = Number(target.lat);
    const tLng = Number(target.lng);
    const tPlaceKey = `${String(target.place || "").trim().toLowerCase()}|${String(target.country || "").trim().toLowerCase()}`;

    const matches = [];
    state.books.forEach((other, idx) => {
      const oLat = Number(other.lat);
      const oLng = Number(other.lng);
      const sameCoords =
        Number.isFinite(tLat) &&
        Number.isFinite(tLng) &&
        Number.isFinite(oLat) &&
        Number.isFinite(oLng) &&
        Math.abs(oLat - tLat) < 0.001 &&
        Math.abs(oLng - tLng) < 0.001;
      const oPlaceKey = `${String(other.place || "").trim().toLowerCase()}|${String(other.country || "").trim().toLowerCase()}`;
      const samePlace = Boolean(target.place) && oPlaceKey === tPlaceKey;
      if (sameCoords || samePlace) {
        matches.push(idx);
      }
    });

    return matches.sort((aIdx, bIdx) => {
      const a = state.books[aIdx];
      const b = state.books[bIdx];
      const dy = (Number(a.year) || 0) - (Number(b.year) || 0);
      if (dy !== 0) return dy;
      return String(a.title || "").localeCompare(String(b.title || ""), "en", {
        sensitivity: "base",
      });
    });
  }

  function getAuthorBookIndices(rawAuthor) {
    const author = String(rawAuthor || "").trim();
    if (!author) return [];
    const matches = [];
    state.books.forEach((book, idx) => {
      if (String(book.author || "").trim() === author) {
        matches.push(idx);
      }
    });
    return matches.sort((aIdx, bIdx) => {
      const a = state.books[aIdx];
      const b = state.books[bIdx];
      const dy = (Number(a.year) || 0) - (Number(b.year) || 0);
      if (dy !== 0) return dy;
      return String(a.title || "").localeCompare(String(b.title || ""), "en", {
        sensitivity: "base",
      });
    });
  }

  function renderRelatedSection(sectionId, headingId, listId, headingText, indices, activeBookIndex, mode) {
    const section = document.getElementById(sectionId);
    const heading = document.getElementById(headingId);
    const list = document.getElementById(listId);
    if (!section || !heading || !list) return;

    if (indices.length < 2) {
      section.hidden = true;
      list.innerHTML = "";
      return;
    }

    heading.textContent = headingText;
    list.innerHTML = "";
    indices.forEach((idx) => {
      const book = state.books[idx];
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "related-item-btn";
      if (idx === activeBookIndex) {
        btn.setAttribute("aria-current", "true");
      }

      const titleSpan = document.createElement("span");
      titleSpan.className = "related-item-title";
      titleSpan.textContent = book.title || "Untitled";

      const metaSpan = document.createElement("span");
      metaSpan.className = "related-item-meta tabular";
      metaSpan.textContent =
        mode === "author"
          ? `${book.year ?? "—"} · ${book.place || "—"}`
          : `${book.year ?? "—"} · ${book.author || "Unknown author"}`;

      btn.appendChild(titleSpan);
      btn.appendChild(metaSpan);
      btn.addEventListener("click", () => {
        if (!state.filteredIndices.includes(idx)) {
          clearFilterInputs();
          applyFilters({ fit: false });
        }
        selectBook(idx, { pan: state.viewMode === "map" });
      });

      li.appendChild(btn);
      list.appendChild(li);
    });

    section.hidden = false;
  }

  function syncMapSize() {
    if (state.map) {
      state.map.invalidateSize({ animate: false });
    }
    if (state.glMap) {
      if (typeof state.glMap.resize === "function") state.glMap.resize();
      if (typeof state.glMap.triggerRepaint === "function") state.glMap.triggerRepaint();
    }
  }

  function setCopyStatus(message) {
    const status = document.getElementById("panel-copy-status");
    if (!status) return;
    if (state.copyStatusTimer) {
      window.clearTimeout(state.copyStatusTimer);
      state.copyStatusTimer = null;
    }
    if (!message) {
      status.textContent = "";
      status.hidden = true;
      return;
    }
    status.textContent = message;
    status.hidden = false;
    state.copyStatusTimer = window.setTimeout(() => {
      status.textContent = "";
      status.hidden = true;
      state.copyStatusTimer = null;
    }, 2400);
  }

  function copyCurrentBookLink() {
    if (state.selectedBookIndex < 0) return;
    const slug = state.slugByBookIndex[state.selectedBookIndex];
    if (!slug) return;
    const url = new URL(window.location.href);
    url.searchParams.set("book", slug);
    url.hash = "";
    const shareUrl = url.toString();

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(shareUrl).then(
        () => setCopyStatus("Link copied."),
        () => {
          window.prompt("Copy this link:", shareUrl);
        }
      );
    } else {
      window.prompt("Copy this link:", shareUrl);
    }
  }

  function applySourceLink(rowId, linkId, rawValue) {
    const row = document.getElementById(rowId);
    const link = document.getElementById(linkId);
    const rawUrl = typeof rawValue === "string" ? rawValue.trim() : "";
    let safeUrl = "";
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          safeUrl = parsed.href;
        }
      } catch (_) {
        safeUrl = "";
      }
    }
    if (row && link) {
      if (safeUrl) {
        link.href = safeUrl;
        link.textContent = formatSourceLabel(safeUrl);
        row.hidden = false;
      } else {
        link.removeAttribute("href");
        link.textContent = "";
        row.hidden = true;
      }
    }
  }

  function applyReadLink(rawUrlValue, rawLabelValue, rawNoteValue) {
    const wrap = document.getElementById("panel-read-wrap");
    const link = document.getElementById("panel-read-link");
    const noteEl = document.getElementById("panel-read-note");
    if (!wrap || !link) return;
    const rawUrl = typeof rawUrlValue === "string" ? rawUrlValue.trim() : "";
    let safeUrl = "";
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          safeUrl = parsed.href;
        }
      } catch (_) {
        safeUrl = "";
      }
    }
    if (safeUrl) {
      const customLabel = typeof rawLabelValue === "string" ? rawLabelValue.trim() : "";
      const noteText = typeof rawNoteValue === "string" ? rawNoteValue.trim() : "";
      link.href = safeUrl;
      link.textContent = customLabel || "Read now";
      if (noteEl) {
        if (noteText) {
          noteEl.textContent = noteText;
          noteEl.hidden = false;
        } else {
          noteEl.textContent = "";
          noteEl.hidden = true;
        }
      }
      wrap.hidden = false;
    } else {
      link.removeAttribute("href");
      link.textContent = "Read now";
      if (noteEl) {
        noteEl.textContent = "";
        noteEl.hidden = true;
      }
      wrap.hidden = true;
    }
  }

  function renderBookDetails(book, isLoading, failed) {
    const verifiedStamp = document.getElementById("panel-verified");
    const descEl = document.getElementById("panel-description");
    const detailErrEl = document.getElementById("panel-detail-error");
    const translatorRow = document.getElementById("row-translator");
    const translatorEl = document.getElementById("panel-translator");
    const noteSection = document.getElementById("note-section");
    const noteEl = document.getElementById("panel-note");

    if (isLoading) {
      if (verifiedStamp) verifiedStamp.hidden = true;
      if (detailErrEl) detailErrEl.hidden = true;
      applyReadLink("", "", "");
      if (descEl) {
        descEl.textContent = "Loading details…";
        descEl.hidden = false;
      }
      if (translatorRow && translatorEl) {
        translatorEl.textContent = "";
        translatorRow.hidden = true;
      }
      applySourceLink("row-source", "panel-source-link", "");
      applySourceLink("row-translation-source", "panel-translation-source-link", "");
      if (noteEl && noteSection) {
        noteEl.textContent = "";
        noteSection.hidden = true;
      }
      return;
    }

    if (failed) {
      if (verifiedStamp) {
        verifiedStamp.textContent = "Unverified";
        verifiedStamp.hidden = false;
      }
      applyReadLink("", "", "");
      if (descEl) {
        descEl.textContent = "";
        descEl.hidden = true;
      }
      if (detailErrEl) detailErrEl.hidden = false;
      return;
    }

    if (detailErrEl) detailErrEl.hidden = true;
    if (descEl) descEl.hidden = false;

    applyReadLink(book.readUrl, book.readLabel, book.readNote);

    const precisionNoteEl = document.getElementById("panel-precision-note");
    if (precisionNoteEl) {
      precisionNoteEl.hidden = !Boolean(book.illustrative);
    }

    if (verifiedStamp) {
      if (book.verified) {
        verifiedStamp.hidden = true;
      } else {
        verifiedStamp.textContent = "Unverified";
        verifiedStamp.hidden = false;
      }
    }

    if (descEl) descEl.textContent = book.description || "";

    const translatorText = typeof book.translator === "string" ? book.translator.trim() : "";
    if (translatorRow && translatorEl) {
      if (translatorText) {
        translatorEl.textContent = translatorText;
        translatorRow.hidden = false;
      } else {
        translatorEl.textContent = "";
        translatorRow.hidden = true;
      }
    }

    applySourceLink("row-source", "panel-source-link", book.sourceUrl);
    applySourceLink("row-translation-source", "panel-translation-source-link", book.translationSourceUrl);

    const noteText = typeof book.myNote === "string" ? book.myNote.trim() : "";
    if (noteSection && noteEl) {
      if (noteText) {
        noteEl.textContent = noteText;
        noteSection.hidden = false;
      } else {
        noteEl.textContent = "";
        noteSection.hidden = true;
      }
    }
  }

  function loadChunk(chunkIndex) {
    if (state.chunkCache.has(chunkIndex)) {
      return Promise.resolve(state.chunkCache.get(chunkIndex));
    }
    if (state.chunkPromises.has(chunkIndex)) {
      return state.chunkPromises.get(chunkIndex);
    }
    const chunks = state.manifest && Array.isArray(state.manifest.chunks) ? state.manifest.chunks : [];
    const chunkUrl = chunks[chunkIndex];
    if (!chunkUrl) {
      return Promise.reject(new Error(`Missing chunk ${chunkIndex}.`));
    }
    const promise = fetch(chunkUrl, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} while loading ${chunkUrl}.`);
        return res.json();
      })
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error(`${chunkUrl} must contain a JSON array.`);
        state.chunkCache.set(chunkIndex, rows);
        state.chunkPromises.delete(chunkIndex);
        return rows;
      })
      .catch((err) => {
        state.chunkPromises.delete(chunkIndex);
        throw err;
      });
    state.chunkPromises.set(chunkIndex, promise);
    return promise;
  }

  function ensureBookDetails(bookIndex) {
    const book = state.books[bookIndex];
    if (!book) return Promise.reject(new Error("Unknown book index."));
    if (book._loaded) return Promise.resolve(book);
    return loadChunk(book._chunk).then((rows) => {
      const full = rows[book._itemIndex];
      if (!full || typeof full !== "object") {
        throw new Error(`Missing record ${book._itemIndex} in chunk ${book._chunk}.`);
      }
      Object.assign(book, full, {
        _slug: book._slug,
        _chunk: book._chunk,
        _itemIndex: book._itemIndex,
        _loaded: true,
      });
      return book;
    });
  }

  function selectBook(bookIndex, options = {}) {
    if (bookIndex < 0 || bookIndex >= state.books.length) return;
    if (state.selectedBookIndex === -1 && document.activeElement && document.activeElement !== document.body) {
      state.lastTriggerEl = document.activeElement;
    }
    if (state.routeVisible) {
      setRouteVisible(false);
    }

    const brokenNotice = document.getElementById("broken-link-notice");
    if (brokenNotice) brokenNotice.hidden = true;

    state.selectedBookIndex = bookIndex;
    const book = state.books[bookIndex];

    const panel = document.getElementById("book-panel");
    const workspace = document.querySelector(".workspace");
    const scrollArea = document.getElementById("panel-scroll");

    document.getElementById("panel-type-icon").innerHTML = getBookmarkSvg(
      book.type,
      "mini",
      book.precision
    );
    document.getElementById("panel-type").textContent = toSentenceCase(book.type);

    const titleText = String(book.title || "Untitled").trim();
    document.getElementById("panel-title").textContent = titleText;

    const origTitleEl = document.getElementById("panel-original-title");
    const origTitleText = typeof book.originalTitle === "string" ? book.originalTitle.trim() : "";
    if (origTitleEl) {
      if (origTitleText && origTitleText.toLowerCase() !== titleText.toLowerCase()) {
        origTitleEl.textContent = origTitleText;
        origTitleEl.hidden = false;
      } else {
        origTitleEl.textContent = "";
        origTitleEl.hidden = true;
      }
    }

    const authorEl = document.getElementById("panel-author");
    authorEl.textContent = book.author || "Unknown author";
    authorEl.title = `Show all books by ${book.author || "this author"}`;

    document.getElementById("panel-year").textContent =
      book.year !== undefined && book.year !== null ? String(book.year) : "—";
    document.getElementById("panel-language").textContent = book.language || "—";
    document.getElementById("panel-continent").textContent = book.continent || "—";

    const countryRow = document.getElementById("row-country");
    const countryEl = document.getElementById("panel-country");
    const countryText = typeof book.country === "string" ? book.country.trim() : "";
    if (countryRow && countryEl) {
      if (countryText) {
        countryEl.textContent = countryText;
        countryRow.hidden = false;
      } else {
        countryEl.textContent = "";
        countryRow.hidden = true;
      }
    }

    const stateRow = document.getElementById("row-state");
    const stateEl = document.getElementById("panel-state");
    const stateText = typeof book.state === "string" ? book.state.trim() : "";
    if (stateRow && stateEl) {
      if (stateText) {
        stateEl.textContent = stateText;
        stateRow.hidden = false;
      } else {
        stateEl.textContent = "";
        stateRow.hidden = true;
      }
    }

    document.getElementById("panel-place").textContent = book.place || "—";

    const precisionEl = document.getElementById("panel-precision");
    const precisionVal = String(book.precision || "approximate").trim().toLowerCase();
    precisionEl.textContent = formatPrecisionSentence(precisionVal);
    precisionEl.setAttribute("data-precision", precisionVal);

    const precisionNoteEl = document.getElementById("panel-precision-note");
    if (precisionNoteEl) {
      precisionNoteEl.hidden = !Boolean(book.illustrative);
    }

    if (book._loaded) {
      renderBookDetails(book, false, false);
    } else {
      renderBookDetails(book, true, false);
      ensureBookDetails(bookIndex).then(
        (loadedBook) => {
          if (state.selectedBookIndex !== bookIndex) return;
          renderBookDetails(loadedBook, false, false);
        },
        () => {
          if (state.selectedBookIndex !== bookIndex) return;
          renderBookDetails(book, false, true);
        }
      );
    }

    const sharedIndices = getSharedPlaceIndices(bookIndex);
    renderRelatedSection(
      "shared-place-section",
      "shared-place-heading",
      "shared-place-list",
      `Books set in this place (${sharedIndices.length})`,
      sharedIndices,
      bookIndex,
      "place"
    );

    const authorIndices = getAuthorBookIndices(book.author);
    renderRelatedSection(
      "author-books-section",
      "author-books-heading",
      "author-books-list",
      `All books by ${book.author} (${authorIndices.length})`,
      authorIndices,
      bookIndex,
      "author"
    );

    const showMapBtn = document.getElementById("panel-show-map");
    if (showMapBtn) showMapBtn.hidden = state.viewMode !== "list";
    setCopyStatus("");

    updatePanelIndex();
    syncUrlWithBook(bookIndex);

    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");
    workspace.classList.add("is-panel-open");
    if (scrollArea) scrollArea.scrollTop = 0;

    refreshMarkerStyles();
    if (state.viewMode === "list") {
      renderListView();
    }
    if (isTouchOrNarrow()) closeAllTooltips();
    syncMapSize();

    if (options.pan !== false && state.viewMode === "map") {
      focusMarkerInVisibleArea(state.markersByBookIndex[bookIndex]);
    }
  }

  function closePanel() {
    const panel = document.getElementById("book-panel");
    const workspace = document.querySelector(".workspace");
    panel.hidden = true;
    panel.setAttribute("aria-hidden", "true");
    panel.classList.remove("is-expanded");
    const handle = document.getElementById("panel-handle");
    if (handle) handle.setAttribute("aria-expanded", "false");
    const handleLabel = document.getElementById("panel-handle-label");
    if (handleLabel) handleLabel.textContent = "Expand";
    workspace.classList.remove("is-panel-open");
    state.selectedBookIndex = -1;
    setCopyStatus("");
    syncUrlWithBook(-1);
    refreshMarkerStyles();
    if (state.viewMode === "list") {
      renderListView();
    }
    if (isTouchOrNarrow()) closeAllTooltips();
    syncMapSize();

    if (state.lastTriggerEl && state.lastTriggerEl.isConnected && typeof state.lastTriggerEl.focus === "function") {
      try {
        state.lastTriggerEl.focus();
      } catch (_) {
        // Ignore if element is no longer focusable
      }
    }
    state.lastTriggerEl = null;
  }

  function stepSelection(delta) {
    const pool = state.viewMode === "list" ? getSortedFilteredIndices() : state.filteredIndices;
    const len = pool.length;
    if (len === 0) return;
    const currentPos = pool.indexOf(state.selectedBookIndex);
    const nextPos = currentPos === -1 ? 0 : (currentPos + delta + len) % len;
    selectBook(pool[nextPos], { pan: state.viewMode === "map" });
  }

  function surpriseMe() {
    const pool = state.filteredIndices;
    if (pool.length === 0) return;
    let candidates = pool;
    if (pool.length > 1 && state.selectedBookIndex !== -1) {
      candidates = pool.filter((idx) => idx !== state.selectedBookIndex);
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    if (state.viewMode === "list") {
      setViewMode("map", { fit: false });
    }
    selectBook(chosen, { pan: true });
  }

  function showWholeWorld() {
    if (!state.map || state.filteredIndices.length === 0) return;
    if (state.routeVisible) setRouteVisible(false);
    if (state.selectedBookIndex !== -1) closePanel();

    const bounds = [];
    state.filteredIndices.forEach((idx) => {
      const marker = state.markersByBookIndex[idx];
      if (marker) bounds.push(marker.getLatLng());
    });
    if (bounds.length === 0) return;

    state.wholeWorldMode = true;
    state.map.setMinZoom(0);
    state.map.setMaxBounds([
      [-85, -180],
      [85, 180],
    ]);
    state.map.options.maxBoundsViscosity = 0.9;
    syncMapSize();
    state.map.fitBounds(L.latLngBounds(bounds), {
      paddingTopLeft: [44, 56],
      paddingBottomRight: [44, 88],
      maxZoom: 5,
      animate: false,
    });
    syncMapSize();
  }

  function bindEvents() {
    const searchInput = document.getElementById("search-input");
    searchInput.addEventListener("input", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.query = evt.target.value.trim().toLowerCase();
      if (state.searchDebounceTimer) {
        window.clearTimeout(state.searchDebounceTimer);
      }
      state.searchDebounceTimer = window.setTimeout(() => {
        state.searchDebounceTimer = null;
        applyFilters({ fit: true });
      }, 180);
    });

    searchInput.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter") {
        if (state.searchDebounceTimer) {
          window.clearTimeout(state.searchDebounceTimer);
          state.searchDebounceTimer = null;
        }
        state.filters.query = evt.target.value.trim().toLowerCase();
        applyFilters({ fit: true });
      }
    });

    document.getElementById("filter-type").addEventListener("change", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.type = evt.target.value;
      applyFilters({ fit: true });
    });

    document.getElementById("filter-continent").addEventListener("change", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.continent = evt.target.value;
      applyFilters({ fit: true });
    });

    document.getElementById("filter-language").addEventListener("change", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.language = evt.target.value;
      applyFilters({ fit: true });
    });

    document.getElementById("filter-state").addEventListener("change", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.state = evt.target.value;
      applyFilters({ fit: true });
    });

    document.getElementById("filter-year").addEventListener("change", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.year = evt.target.value;
      applyFilters({ fit: true });
    });

    document.getElementById("filter-readable").addEventListener("change", (evt) => {
      if (state.routeVisible) setRouteVisible(false);
      state.filters.readable = Boolean(evt.target.checked);
      applyFilters({ fit: true });
    });

    document.getElementById("author-filter-clear").addEventListener("click", clearAuthorFilter);

    document.getElementById("view-map-btn").addEventListener("click", () => {
      setViewMode("map", { fit: true });
    });
    document.getElementById("view-list-btn").addEventListener("click", () => {
      setViewMode("list");
    });

    document.getElementById("clear-filters-btn").addEventListener("click", clearAllFilters);
    document.getElementById("empty-clear-btn").addEventListener("click", clearAllFilters);
    document.getElementById("list-empty-clear-btn").addEventListener("click", clearAllFilters);

    document.getElementById("surprise-btn").addEventListener("click", surpriseMe);
    document.getElementById("whole-world-btn").addEventListener("click", showWholeWorld);

    document.getElementById("route-btn").addEventListener("click", () => {
      setRouteVisible(!state.routeVisible);
    });
    document.getElementById("route-hide-btn").addEventListener("click", () => {
      setRouteVisible(false);
    });

    const filtersToggle = document.getElementById("filters-toggle");
    const filtersDrawer = document.getElementById("filters-drawer");
    filtersToggle.addEventListener("click", () => {
      const open = filtersDrawer.classList.toggle("is-open");
      filtersToggle.setAttribute("aria-expanded", String(open));
      window.setTimeout(syncMapSize, 60);
    });

    document.querySelectorAll(".sort-btn[data-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const field = btn.getAttribute("data-sort");
        if (state.listSort.field === field) {
          state.listSort.dir = state.listSort.dir === "asc" ? "desc" : "asc";
        } else {
          state.listSort = { field, dir: "asc" };
        }
        state.listPage = 1;
        renderListView();
      });
    });

    document.getElementById("list-sort-select").addEventListener("change", (evt) => {
      const [field, dir] = String(evt.target.value || "title:asc").split(":");
      state.listSort = {
        field: field === "author" || field === "year" ? field : "title",
        dir: dir === "desc" ? "desc" : "asc",
      };
      state.listPage = 1;
      renderListView();
    });

    document.getElementById("list-prev-btn").addEventListener("click", () => {
      if (state.listPage > 1) {
        state.listPage -= 1;
        renderListView();
        const scroll = document.getElementById("list-scroll");
        if (scroll) scroll.scrollTop = 0;
      }
    });

    document.getElementById("list-next-btn").addEventListener("click", () => {
      const totalPages = Math.max(1, Math.ceil(state.filteredIndices.length / PAGE_SIZE));
      if (state.listPage < totalPages) {
        state.listPage += 1;
        renderListView();
        const scroll = document.getElementById("list-scroll");
        if (scroll) scroll.scrollTop = 0;
      }
    });

    document.getElementById("panel-author").addEventListener("click", () => {
      if (state.selectedBookIndex >= 0 && state.books[state.selectedBookIndex]) {
        filterByAuthor(state.books[state.selectedBookIndex].author, { keepSelection: true });
      }
    });

    document.getElementById("panel-copy-link").addEventListener("click", copyCurrentBookLink);
    document.getElementById("panel-show-map").addEventListener("click", () => {
      setViewMode("map", { fit: true, focusSelected: true });
    });

    document.getElementById("panel-close").addEventListener("click", closePanel);
    document.getElementById("panel-prev").addEventListener("click", () => stepSelection(-1));
    document.getElementById("panel-next").addEventListener("click", () => stepSelection(1));

    const handleBtn = document.getElementById("panel-handle");
    const handleLabel = document.getElementById("panel-handle-label");
    const panel = document.getElementById("book-panel");
    handleBtn.addEventListener("click", () => {
      const expanded = panel.classList.toggle("is-expanded");
      handleBtn.setAttribute("aria-expanded", String(expanded));
      if (handleLabel) handleLabel.textContent = expanded ? "Collapse" : "Expand";
      syncMapSize();
      if (state.selectedBookIndex !== -1 && window.innerWidth < DESKTOP_BREAKPOINT) {
        const marker = state.markersByBookIndex[state.selectedBookIndex];
        if (marker && state.map && state.viewMode === "map") {
          recenterPhonePin(marker, state.map.getZoom());
          window.requestAnimationFrame(() => recenterPhonePin(marker, state.map.getZoom()));
        }
      }
    });

    const loadRetryBtn = document.getElementById("load-retry-btn");
    if (loadRetryBtn) {
      loadRetryBtn.addEventListener("click", () => {
        hideLoadError();
        const countEl = document.getElementById("book-count");
        if (countEl) countEl.textContent = "Loading…";
        loadBooks();
      });
    }

    const mapRetryBtn = document.getElementById("map-retry-btn");
    if (mapRetryBtn) {
      mapRetryBtn.addEventListener("click", () => {
        if (state.map) initBasemap(state.map);
      });
    }

    const brokenLinkHomeBtn = document.getElementById("broken-link-home");
    if (brokenLinkHomeBtn) {
      brokenLinkHomeBtn.addEventListener("click", () => {
        const notice = document.getElementById("broken-link-notice");
        if (notice) notice.hidden = true;
        syncUrlWithBook(-1);
        applyFilters({ fit: true });
      });
    }

    const detailRetryBtn = document.getElementById("panel-detail-retry");
    if (detailRetryBtn) {
      detailRetryBtn.addEventListener("click", () => {
        const idx = state.selectedBookIndex;
        if (idx < 0 || idx >= state.books.length) return;
        const book = state.books[idx];
        renderBookDetails(book, true, false);
        ensureBookDetails(idx).then(
          (loadedBook) => {
            if (state.selectedBookIndex !== idx) return;
            renderBookDetails(loadedBook, false, false);
          },
          () => {
            if (state.selectedBookIndex !== idx) return;
            renderBookDetails(book, false, true);
          }
        );
      });
    }

    document.addEventListener("keydown", (evt) => {
      const activeTag = document.activeElement ? document.activeElement.tagName : "";
      const isTyping = activeTag === "INPUT" || activeTag === "SELECT";

      if (evt.key === "Escape") {
        const filtersDrawer = document.getElementById("filters-drawer");
        const filtersToggle = document.getElementById("filters-toggle");
        if (state.selectedBookIndex !== -1) {
          closePanel();
        } else if (state.routeVisible) {
          setRouteVisible(false);
          const routeBtn = document.getElementById("route-btn");
          if (routeBtn) routeBtn.focus();
        } else if (filtersDrawer && filtersDrawer.classList.contains("is-open")) {
          filtersDrawer.classList.remove("is-open");
          if (filtersToggle) {
            filtersToggle.setAttribute("aria-expanded", "false");
            filtersToggle.focus();
          }
          window.setTimeout(syncMapSize, 60);
        }
      } else if (!isTyping && state.selectedBookIndex !== -1) {
        if (evt.key === "ArrowLeft") stepSelection(-1);
        else if (evt.key === "ArrowRight") stepSelection(1);
      }
    });
  }

  function hideLoadError() {
    const box = document.getElementById("load-error");
    if (box) box.hidden = true;
  }

  function showLoadError(message) {
    const box = document.getElementById("load-error");
    const detail = document.getElementById("load-error-detail");
    const countEl = document.getElementById("book-count");
    if (countEl) countEl.textContent = "Unavailable";
    if (detail) detail.textContent = message;
    if (box) box.hidden = false;
  }

  async function loadBooks() {
    hideLoadError();
    try {
      const manifestRes = await fetch("data/manifest.json", { cache: "no-store" });
      if (!manifestRes.ok) {
        throw new Error(`HTTP ${manifestRes.status} while loading data/manifest.json.`);
      }
      const manifest = await manifestRes.json();
      if (
        !manifest ||
        typeof manifest !== "object" ||
        !manifest.indexUrl ||
        !Array.isArray(manifest.chunks)
      ) {
        throw new Error("data/manifest.json is missing indexUrl or chunks.");
      }
      state.manifest = manifest;

      const indexRes = await fetch(manifest.indexUrl, { cache: "no-store" });
      if (!indexRes.ok) {
        throw new Error(`HTTP ${indexRes.status} while loading ${manifest.indexUrl}.`);
      }
      const indexRows = await indexRes.json();
      if (!Array.isArray(indexRows)) {
        throw new Error(`${manifest.indexUrl} must contain a JSON array.`);
      }

      state.books = indexRows.map((row) => ({
        _slug: String(row.s || ""),
        _chunk: Number.isInteger(row.ch) ? row.ch : 0,
        _itemIndex: Number.isInteger(row.i) ? row.i : 0,
        _loaded: false,
        title: row.t || "",
        originalTitle: row.o || "",
        author: row.a || "",
        translator: "",
        year: row.y,
        type: row.ty || "",
        language: row.l || "",
        continent: row.c || "",
        country: row.co || "",
        state: row.st || "",
        place: row.p || "",
        lat: row.lat,
        lng: row.lng,
        precision: row.pr || "approximate",
        illustrative: Boolean(row.il),
        readable: Boolean(row.r),
        description: "",
        sourceUrl: "",
        translationSourceUrl: "",
        readUrl: "",
        readLabel: "",
        readNote: "",
        verified: false,
        myNote: "",
      }));

      buildSlugIndex();
      populateFilterOptions();
      buildMarkers();

      const requestedSlug = readBookSlugFromUrl();
      const brokenNotice = document.getElementById("broken-link-notice");
      if (requestedSlug && state.bookIndexBySlug.has(requestedSlug)) {
        if (brokenNotice) brokenNotice.hidden = true;
        applyFilters({ fit: false });
        selectBook(state.bookIndexBySlug.get(requestedSlug), { pan: true });
      } else {
        applyFilters({ fit: true });
        if (brokenNotice) {
          brokenNotice.hidden = !requestedSlug;
        }
      }
    } catch (err) {
      showLoadError(
        err instanceof Error
          ? `${err.message} Check that the atlas data files are available over HTTP.`
          : "Check that the atlas data files are available over HTTP."
      );
    }
  }

  function init() {
    populateStaticIcons();
    initMap();
    bindEvents();
    loadBooks();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
