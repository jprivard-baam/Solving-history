import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const errors = [];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === ".git") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

const files = walk(root).filter((f) => {
  if (f.includes("/scripts/")) return false;
  return /\.(ts|tsx|js|css)$/.test(f);
});
const blob = files.map((f) => readFileSync(f, "utf8")).join("\n");

const forbidden = [
  /Jean-Philippe/i,
  /\bRivard\b/,
  /TITSacademy/i,
  /google\.com\/maps/i,
  /maps\.googleapis/i,
  /mapbox/i,
  /maplibre/i,
  /openfreemap/i,
  /basemaps\.cartocdn\.com/i,
];

for (const re of forbidden) {
  if (re.test(blob)) {
    errors.push(`Forbidden pattern found: ${re}`);
  }
}

if (!blob.includes("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png")) {
  errors.push("Missing OSM raster URL");
}
if (!blob.includes("filter: invert(1)")) {
  errors.push("Atlas must keep the dark CSS filter on OSM tiles");
}

const atlasMap = readFileSync(join(root, "components/AtlasMap.tsx"), "utf8");
if (atlasMap.includes("Popup") || atlasMap.includes("leaflet-popup-tip")) {
  errors.push("Summary card must not be a Leaflet balloon above the pin");
}
if (!atlasMap.includes("latLngToContainerPoint") || !atlasMap.includes("createPortal")) {
  errors.push("Summary card must be laid on the map at the clicked lat-lng");
}
if (!atlasMap.includes("atlas-summary-lede") || !atlasMap.includes("openLabel")) {
  errors.push("Laid card must be the summary teaser, not a title+link stub");
}
if (!atlasMap.includes("iconAnchor: [16, 16]") || !atlasMap.includes("<circle")) {
  errors.push("Atlas pins must be the gold circumpunct with iconAnchor [16, 16]");
}
if (atlasMap.includes("iconAnchor: [16, 12]")) {
  errors.push("Pin anchor must be the circumpunct centre [16, 16], not [16, 12]");
}
if (atlasMap.includes("CircleMarker") || atlasMap.includes("teardrop")) {
  errors.push("Atlas pins must not be CircleMarker or teardrop");
}
if (!atlasMap.includes("circumpunct")) {
  errors.push("Atlas pin comment must name the circumpunct");
}

const header = readFileSync(join(root, "components/SiteHeader.tsx"), "utf8");
if (!header.includes("/wordmark.svg")) {
  errors.push("Header must be wordmark SVG only");
}
if (header.includes("mark-pin") || header.includes("mark-borne") || header.includes("favicon")) {
  errors.push("Header must not carry the pin glyph or favicon");
}
if (
  !(header.includes("z-[2000]") || header.includes("z-[1100]")) ||
  !header.includes("bg-paper")
) {
  errors.push("Header must sit above Leaflet with a solid paper background");
}
if (header.includes("bg-paper/85") || header.includes("backdrop-blur")) {
  errors.push("Header must not be translucent over the map");
}

const pinSvg = readFileSync(join(root, "public/mark-pin.svg"), "utf8");
if (
  !pinSvg.includes("<circle") ||
  !pinSvg.includes("circumpunct") ||
  !pinSvg.includes("#c9a44a") ||
  !pinSvg.includes("[16,16]")
) {
  errors.push("mark-pin.svg must be the gold circumpunct anchored at [16,16]");
}
if (pinSvg.includes('d="M8 12 H24')) {
  errors.push("Encoche glyph must stay off the map pin");
}

const nextConfig = readFileSync(join(root, "next.config.ts"), "utf8");
if (/unoptimized\s*:\s*true/.test(nextConfig)) {
  errors.push("next/image must stay optimized so atlas list cards do not load full JPGs");
}
if (!nextConfig.includes("416") || !nextConfig.includes("832")) {
  errors.push("next/image imageSizes must include 416 and 832 so list 1x/2x stay off deviceSizes 3840");
}

const atlasWorkspace = readFileSync(join(root, "components/AtlasWorkspace.tsx"), "utf8");
if (atlasWorkspace.includes("absolute bottom-3") || atlasWorkspace.includes("z-[800]")) {
  errors.push("Summary card must not float in a page corner");
}
const listImage = atlasWorkspace.includes("AtlasVirtualRow")
  ? atlasWorkspace.slice(atlasWorkspace.indexOf("function AtlasVirtualRow"))
  : atlasWorkspace.split("cards.map")[1]?.split("</ol>")[0] ?? "";
if (listImage.includes("fill")) {
  errors.push("Atlas list Image must not use fill (src fallback becomes w=3840)");
}
if (!listImage.includes("width={416}") || !listImage.includes("height={234}")) {
  errors.push("Atlas list Image must be 416x234 so srcset stays in imageSizes");
}
if (/sizes=/.test(listImage)) {
  errors.push("Atlas list Image must omit sizes (sizes without vw emits all deviceSizes including 3840)");
}
const virtualList = readFileSync(join(root, "lib/atlas-virtual-list.ts"), "utf8");
if (
  !virtualList.includes("ATLAS_LIST_OVERSCAN") ||
  !atlasWorkspace.includes("useAtlasVirtualList") ||
  !atlasWorkspace.includes("windowCards")
) {
  errors.push("Atlas list must virtualize so only a window of rows mount");
}
if (atlasWorkspace.includes("{kicker}")) {
  errors.push("Atlas bandeau must not render the kicker");
}
if (!atlasWorkspace.includes("kicker")) {
  errors.push("Atlas kicker prop must stay wired even though the bandeau does not render it");
}
if (!atlasWorkspace.includes("selectFromList") || !atlasWorkspace.includes("setFlashId")) {
  errors.push("List click must zoom and flash, without opening the pin card");
}
if (!atlasWorkspace.includes("setCardId(null)") || !atlasWorkspace.includes("togglePin")) {
  errors.push("Pin click must open the pin card; list click must not");
}
if (atlasWorkspace.includes("atlasPinId")) {
  errors.push("List id must equal pin id — no Baalbek pin alias");
}
if (!atlasWorkspace.includes("setFlashId(id)") || !atlasWorkspace.includes("flashId={flashId}")) {
  errors.push("List click must flash the marker whose id matches the row");
}
const css = readFileSync(join(root, "app/globals.css"), "utf8");
if (!css.includes(".atlas-list-row") || !css.includes("content-visibility: auto")) {
  errors.push("Atlas list rows must use content-visibility: auto");
}
if (!css.includes("@keyframes atlas-pin-flash") || !css.includes(".atlas-pin-flash")) {
  errors.push("Pin red flash keyframes must stay");
}
if (
  !atlasWorkspace.includes("atlas-pin-sheet") ||
  !atlasWorkspace.includes("atlas-pin-sheet-actions") ||
  !css.includes(".atlas-pin-sheet") ||
  !css.includes("@media (max-width: 1023px)")
) {
  errors.push("Mobile pin detail must be a bottom sheet with pinned actions");
}

const remappedHooks = {
  en: [
    "Three blocks of ~800 t, still in the wall",
    "41.75 m — still in the bed",
    "Carbon dates the plaster, not the T-pillars",
    "Bias −3.9′. Granite of ~50 t at 43 m",
    "Thirty gears. One surviving example",
  ],
  fr: [
    "Trois blocs d’environ 800 t, encore dans le mur",
    "41,75 m — encore dans le banc",
    "Le carbone date le plâtre, pas les piliers en T",
    "Biais −3,9′. Granite d’environ 50 t à 43 m",
    "Trente engrenages. Un seul exemplaire",
  ],
};
const enCopy = readFileSync(join(root, "lib/copy/dossiers-en.ts"), "utf8");
const frCopy = readFileSync(join(root, "lib/copy/dossiers-fr.ts"), "utf8");
for (const hook of remappedHooks.en) {
  if (!enCopy.includes(hook)) errors.push(`Missing EN cardHook: ${hook}`);
}
for (const hook of remappedHooks.fr) {
  if (!frCopy.includes(hook)) errors.push(`Missing FR cardHook: ${hook}`);
}

const listBlurbs = {
  en: {
    baalbek: "Three stones in the wall, each about as heavy as twenty full trucks. We’re told period cranes set them. Those cranes lifted about as much as one elephant.",
    "us-01": "A hill of earth as tall as a seven-storey building, raised in ninety days. We’re told it took five centuries.",
    "us-06": "A hill of earth as tall as a ten-storey building, made in less than twenty years. We’re told fourteen stages, over centuries.",
    "gobekli-tepe": "T-stones about as tall as a giraffe, raised by people who still hunted. We’re told: fields first, then monuments.",
    "us-07": "Eleven hills of earth in a ring, made by hunters. We’re told big hills come after the fields.",
    "antikythera-mechanism": "A bronze machine with about thirty wheels, like a clock, pulled from the sea. We have only this one. We’re told the Greeks had ideas, not machines.",
    "khufu-great-pyramid": "Granite as heavy as a truck, lifted as high as a fourteen-storey building. We’re told slaves with rocks.",
    "aswan-unfinished-obelisk": "A stone needle as long as a thirteen-storey building, still stuck in the mountain. We’re told the world’s largest obelisk. It never stood up.",
    "serapeum-saqqara": "Twenty-four stone boxes under the ground, each about as heavy as a truck. We’re told a much older age. They date from around 550.",
    pumapunku: "H-blocks, each about the weight of a piano. We’re told hundreds of tonnes, and fifteen thousand years.",
    kalasasaya: "A whole doorway from one stone, about as heavy as two elephants. We’re told fifteen thousand years. The courtyard you see was rebuilt not that long ago.",
    sacsayhuaman: "Zigzag walls, stones as heavy as three or four trucks. We’re told volcanic rock hauled from far away. It’s the hill itself.",
    stonehenge: "A ring of stones fitted like wood. One stone on the ground travelled about seven hundred kilometres. We’re told druids, and local stone.",
    "us-02": "Two hundred thousand trees carried on foot to a dry canyon. They don’t grow here. We’re told impossible beams: a dry beam weighs about as much as one or two people.",
    "igbo-ukwu": "Bronze insects, cast one by one, still shining. We’re told that skill starts later, in other kingdoms.",
    "tichitt-walata": "A stone town on the cliff, hundreds of houses. We’re told medieval caravans. It was already there two thousand years before.",
    "jerwan-aqueduct": "A stone road for water, almost three football fields long, standing on arches. We’re told the Romans invented that. It was already up five centuries too soon.",
    "aguada-fenix": "A table of earth longer than fourteen football fields. No king’s pyramid. We’re told: villages first, then kings.",
    "us-08": "Earth hills here, a century before the famous ones nearby. We’re told this is a copy. It’s the other way around.",
    "nabta-playa": "A ring of stones smaller than a bedroom, in the desert. We’re told the world’s oldest observatory. It’s too small to aim at the sky.",
    "ca-07": "A hill of earth for someone young, laid with care in a box of stone. More than seven thousand years old. We’re told monuments start much later.",
    "ca-12": "A wooden village on an island: ten houses, thirty-two poles still standing in the wind. We’re told wood doesn’t last. They’re still there.",
  },
  fr: {
    baalbek: "Trois pierres dans le mur, chacune aussi lourde qu’une vingtaine de camions remplis. On nous dit que des grues de l’époque les ont mises là. Ces grues-là levaient à peu près un éléphant.",
    "us-01": "Une colline de terre haute comme un immeuble de sept étages, levée en quatre-vingt-dix jours. On nous dit que ça a pris cinq siècles.",
    "us-06": "Une colline de terre haute comme un immeuble de dix étages, faite en moins de vingt ans. On nous dit quatorze étages, pendant des siècles.",
    "gobekli-tepe": "Des pierres en T hautes comme une girafe, dressées par des gens qui chassaient encore. On nous dit : d’abord les champs, ensuite les monuments.",
    "us-07": "Onze collines de terre en rond, faites par des chasseurs. On nous dit que les grandes collines viennent après les champs.",
    "antikythera-mechanism": "Une machine de bronze avec une trentaine de roues, comme une horloge, sortie de la mer. On n’en a qu’une. On nous dit que les Grecs avaient les idées, pas les machines.",
    "khufu-great-pyramid": "Du granite aussi lourd qu’un camion, hissé à la hauteur d’un immeuble de quatorze étages. On nous raconte des esclaves avec des cailloux.",
    "aswan-unfinished-obelisk": "Une aiguille de pierre longue comme un immeuble de treize étages, encore collée à la montagne. On nous dit le plus grand obélisque du monde. Elle ne s’est jamais levée.",
    "serapeum-saqqara": "Vingt-quatre caisses de pierre sous terre, chacune aussi lourde qu’un camion. On nous dit une époque bien plus vieille. Elles datent d’environ cinq cent cinquante.",
    pumapunku: "Des blocs en H, chacun à peu près le poids d’un piano. On nous dit des centaines de tonnes, et quinze mille ans.",
    kalasasaya: "Une porte d’une seule pierre, aussi lourde que deux éléphants. On nous dit quinze mille ans. La cour qu’on voit a été remontée il n’y a pas si longtemps.",
    sacsayhuaman: "Des murs qui zigzaguent, des pierres aussi lourdes que trois ou quatre camions. On nous dit de la pierre volcanique amenée de très loin. C’est la colline elle-même.",
    stonehenge: "Un rond de pierres emboîtées comme du bois. Une pierre au sol a voyagé environ sept cents kilomètres. On nous dit des druides, et des pierres du coin.",
    "us-02": "Deux cent mille arbres portés à pied jusqu’à un canyon sec. Ça ne pousse pas ici. On nous dit des poutres impossibles : une poutre sèche pèse comme une ou deux personnes.",
    "igbo-ukwu": "Des insectes en bronze, coulés un par un, qui brillent encore. On nous dit que ce savoir-là commence plus tard, dans d’autres royaumes.",
    "tichitt-walata": "Une ville de pierre sur la falaise, des centaines de maisons. On nous dit les caravanes du Moyen Âge. Elle était déjà là deux mille ans avant.",
    "jerwan-aqueduct": "Une route de pierre pour l’eau, presque trois terrains de foot de long, posée sur des arches. On nous dit que les Romains ont inventé ça. C’était déjà debout cinq siècles trop tôt.",
    "aguada-fenix": "Une table de terre plus longue que quatorze terrains de foot. Pas de pyramide de roi. On nous dit : d’abord les villages, ensuite les rois.",
    "us-08": "Des collines de terre ici, un siècle avant celles qu’on met dans les livres. On nous dit que c’est une copie. C’est l’inverse.",
    "nabta-playa": "Un rond de pierres plus petit qu’une chambre, dans le désert. On nous dit le plus vieil observatoire du monde. Il est trop petit pour viser le ciel.",
    "ca-07": "Une colline de terre pour quelqu’un de jeune, déposé avec soin dans une caisse de pierre. Plus de sept mille ans. On nous dit que les monuments commencent beaucoup plus tard.",
    "ca-12": "Un village de bois sur une île : dix maisons, trente-deux poteaux encore debout dans le vent. On pense que le bois disparaît. Ils sont encore là.",
  },
};
for (const [id, line] of Object.entries(listBlurbs.en)) {
  if (!enCopy.includes(line)) errors.push(`Missing EN listBlurb for ${id}`);
}
for (const [id, line] of Object.entries(listBlurbs.fr)) {
  if (!frCopy.includes(line)) errors.push(`Missing FR listBlurb for ${id}`);
}

if (!atlasMap.includes("pin.hook")) {
  errors.push("Atlas overlay H2 must read cardHook, not the site name");
}
if (!atlasWorkspace.includes("card.title") && !atlasWorkspace.includes("{card.title}")) {
  errors.push("Atlas list rows must keep the site name");
}
if (!atlasWorkspace.includes("card.listBlurb")) {
  errors.push("Atlas list rows must render listBlurb under the name");
}

if (!blob.includes("Why it does not make sense") || !blob.includes("Pourquoi ça ne tient pas")) {
  errors.push("Missing Layer 4 titles");
}

const uiEn = readFileSync(join(root, "lib/copy/ui-en.ts"), "utf8");
const uiFr = readFileSync(join(root, "lib/copy/ui-fr.ts"), "utf8");
if (!uiEn.includes('kicker: "Twenty-two open files"')) {
  errors.push("EN atlas kicker must be Twenty-two open files");
}
if (!uiFr.includes('kicker: "Vingt-deux dossiers ouverts"')) {
  errors.push("FR atlas kicker must be Vingt-deux dossiers ouverts");
}
if (uiEn.includes("eight files") || uiFr.includes("huit dossiers")) {
  errors.push("Mission still says eight/huit");
}

const removed = [
  "great-pyramid-khufu",
  "unfinished-obelisk-aswan",
  "baalbek-trilithon",
  "baalbek-2014-block",
  "baalbek-hajjar-al-hibla",
];
const live = [
  readFileSync(join(root, "lib/dossiers.ts"), "utf8"),
  readFileSync(join(root, "lib/copy/fr-payload.ts"), "utf8"),
  readFileSync(join(root, "lib/copy/dossiers-fr.ts"), "utf8"),
  enCopy,
].join("\n");
for (const id of removed) {
  if (new RegExp(String.raw`id:\s*"${id}"`).test(live) || live.includes(`| "${id}"`)) {
    errors.push(`Removed dossier still wired: ${id}`);
  }
}

const ids = [
  "baalbek",
  "us-01",
  "us-06",
  "gobekli-tepe",
  "us-07",
  "antikythera-mechanism",
  "khufu-great-pyramid",
  "aswan-unfinished-obelisk",
  "serapeum-saqqara",
  "pumapunku",
  "kalasasaya",
  "sacsayhuaman",
  "stonehenge",
  "us-02",
  "igbo-ukwu",
  "tichitt-walata",
  "jerwan-aqueduct",
  "aguada-fenix",
  "us-08",
  "nabta-playa",
  "ca-07",
  "ca-12",
];
const data = readFileSync(join(root, "lib/dossiers.ts"), "utf8");
for (const id of ids) {
  if (!data.includes(`id: "${id}"`)) errors.push(`Missing dossier id ${id}`);
}
const order = ids
  .map((id) => data.indexOf(`id: "${id}"`))
  .filter((i) => i >= 0);
if (order.length !== 22 || order.join() !== [...order].sort((a, b) => a - b).join()) {
  errors.push("Atlas list order must be the locked twenty-two-place order");
}
if ((data.match(/id: "/g) || []).length !== 22) {
  errors.push("Atlas must have exactly twenty-two place pins");
}

const coords = [
  ["34.00682", "36.20338"],
  ["32.63694", "-91.40639"],
  ["38.659", "-90.061"],
  ["37.2233", "38.9224"],
  ["32.36842", "-92.13139"],
  ["35.8886", "23.3053"],
  ["29.9792", "31.1342"],
  ["24.0764", "32.8953"],
  ["29.87611", "31.21028"],
  ["-16.56169", "-68.67959"],
  ["-16.555", "-68.673"],
  ["-13.50678", "-71.98024"],
  ["51.179", "-1.825"],
  ["36.06066", "-107.96160"],
  ["6.017", "7.017"],
  ["18.44167", "-9.49167"],
  ["36.66972", "43.39361"],
  ["17.800", "-91.150"],
  ["33.237095", "-90.487026"],
  ["22.507967", "30.725600"],
  ["51.480403", "-56.868388"],
  ["52.09889", "-131.21667"],
];
for (const [lat, lng] of coords) {
  if (!data.includes(lat) || !data.includes(lng)) {
    errors.push(`Missing sourced pin ${lat}, ${lng}`);
  }
}

if (/\b(pantheon)\b/i.test(blob)) {
  errors.push("Forbidden extra site present");
}

const publicUi = [
  "components/MethodLayers.tsx",
  "components/FrResearchExtras.tsx",
  "app/[locale]/dossier/[id]/page.tsx",
]
  .map((f) => readFileSync(join(root, f), "utf8"))
  .join("\n");
for (const key of ["hearsay", "jsonFields"]) {
  if (publicUi.includes(key)) {
    errors.push(`Public dossier UI must not render schema key ${key}`);
  }
}

if (!blob.includes("/help") || !blob.includes("/shop")) {
  errors.push("Shop redirect wiring missing");
}

const dossierPage = readFileSync(
  join(root, "app/[locale]/dossier/[id]/page.tsx"),
  "utf8",
);
if (!dossierPage.includes("/ 22")) {
  errors.push("Dossier chrome must count twenty-two files");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log("invariants ok");
