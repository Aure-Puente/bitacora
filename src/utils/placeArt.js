// Dibujitos de fondo según el lugar de cada momento del diario: si dice "pizzería", pizzas; si es
// una cervecería, chops; si es una dirección, edificios. Lógica pura (se prueba con node).

// Cada tema: tres íconos (MaterialCommunityIcons) que se reparten alrededor de la parada.
export const THEMES = {
  pizza: ['pizza', 'silverware-fork-knife', 'pizza'],
  cerveza: ['glass-mug-variant', 'hops', 'glass-mug-variant'],
  bar: ['glass-cocktail', 'music-note', 'glass-cocktail'],
  boliche: ['music', 'speaker', 'music-note'],
  vino: ['glass-wine', 'fruit-grapes', 'bottle-wine'],
  parrilla: ['grill', 'food-steak', 'fire'],
  hamburguesa: ['hamburger', 'food', 'hamburger'],
  sushi: ['fish', 'silverware-fork-knife', 'fish'],
  dulce: ['candy', 'cupcake', 'candy'],
  helado: ['ice-cream', 'ice-pop', 'ice-cream'],
  panaderia: ['baguette', 'food-croissant', 'bread-slice'],
  cafe: ['coffee', 'food-croissant', 'coffee-outline'],
  restaurante: ['silverware-fork-knife', 'food', 'chef-hat'],
  cine: ['movie-open', 'popcorn', 'filmstrip'],
  teatro: ['drama-masks', 'ticket', 'drama-masks'],
  musica: ['music', 'guitar-electric', 'microphone-variant'],
  casino: ['cards-playing', 'dice-5', 'poker-chip'],
  hotel: ['bed', 'key', 'office-building'],
  depto: ['home', 'key', 'sofa'],
  cabana: ['home-variant', 'pine-tree', 'fireplace'],
  camping: ['tent', 'campfire', 'pine-tree'],
  nafta: ['gas-station', 'car-side', 'coffee'],
  estacionamiento: ['parking', 'car', 'parking'],
  ruta: ['road-variant', 'car-side', 'sign-direction'],
  termas: ['hot-tub', 'waves', 'spa'],
  nieve: ['ski', 'snowflake', 'image-filter-hdr'],
  montana: ['image-filter-hdr', 'pine-tree', 'hiking'],
  mirador: ['binoculars', 'image-filter-hdr', 'camera-outline'],
  avion: ['airplane', 'airplane-takeoff', 'bag-suitcase'],
  micro: ['bus', 'bag-suitcase', 'ticket'],
  tren: ['train', 'ticket', 'train'],
  subte: ['subway-variant', 'ticket', 'subway-variant'],
  barco: ['ferry', 'anchor', 'waves'],
  playa: ['beach', 'waves', 'white-balance-sunny'],
  cascada: ['waterfall', 'water', 'waves'],
  lago: ['waves', 'fish', 'sail-boat'],
  diversiones: ['ferris-wheel', 'balloon', 'ferris-wheel'],
  parque: ['tree', 'flower', 'pine-tree'],
  zoo: ['paw', 'elephant', 'fish'],
  museo: ['bank', 'palette', 'image-frame'],
  monumento: ['pillar', 'flag-variant', 'camera-outline'],
  iglesia: ['church', 'candle', 'bell-outline'],
  castillo: ['castle', 'flag-variant', 'castle'],
  estadio: ['stadium-variant', 'soccer', 'trophy-outline'],
  pileta: ['pool', 'swim', 'waves'],
  golf: ['golf', 'golf-tee', 'flag-variant'],
  gimnasio: ['dumbbell', 'run', 'dumbbell'],
  bici: ['bike', 'map-outline', 'bike'],
  caballo: ['horse', 'barn', 'horse'],
  compras: ['shopping-outline', 'tag-outline', 'shopping-outline'],
  mercado: ['storefront-outline', 'basket-outline', 'fruit-cherries'],
  super: ['cart-outline', 'basket-outline', 'food-apple-outline'],
  salud: ['hospital-box-outline', 'pill', 'medical-bag'],
  estudio: ['school-outline', 'book-open-variant', 'bookshelf'],
  centro: ['city-variant-outline', 'office-building-outline', 'storefront-outline'],
  ciudad: ['home-city-outline', 'office-building-outline', 'home-outline'],
};

// Sin coincidencias: íconos de viaje, siempre los mismos para la misma entrada.
export const TRAVEL = [
  ['camera-outline', 'map-outline', 'compass-outline'],
  ['star-four-points-outline', 'heart-outline', 'camera-outline'],
  ['map-marker-outline', 'compass-outline', 'star-four-points-outline'],
  ['bag-suitcase-outline', 'map-outline', 'heart-outline'],
];

// Palabras clave en orden: gana la primera que aparece (lo más específico va antes, por eso
// "estación de servicio" está antes que "estación" y "parque de diversiones" antes que "parque").
// "pizz*" = palabra que empieza así (pizza, pizzería); sin asterisco = palabra entera.
const RULES = [
  ['pizza', 'pizz*'],
  ['cerveza', 'cervec* cerveza* birr* antares growler* chopp* pub pubs biergarten brewpub'],
  ['vino', 'vino vinos vinoteca* bodega* vined* vinedo* winery enoteca*'],
  ['boliche', 'boliche* discoteca* club_nocturno fiesta*'],
  ['bar', 'bar bares cocteler* tragos drinks barra'],
  ['parrilla', 'parrill* asado* asador* churrasquer* bodegon* choripan*'],
  ['hamburguesa', 'hambur* burger* mcdonald* mostaza bk'],
  ['sushi', 'sushi* ramen* chino* japones*'],
  ['dulce', 'chocolat* alfajor* bomboner* dulcer* golosin* candy'],
  ['helado', 'helad* gelat* freddo grido'],
  ['panaderia', 'panader* medialun* facturas confiter* pasteler* bakery'],
  ['cafe', 'cafe cafes cafeter* coffee starbucks havanna merienda* desayuno*'],
  ['restaurante', 'restaur* restor* resto cantina* comedor* bistro* trattoria* empanad* almuerzo* cena tenedor* bodegon'],
  ['cine', 'cine cines cinema* hoyts cinemark imax'],
  ['teatro', 'teatro* obra_de_teatro'],
  ['musica', 'recital* concierto* show shows peña* pena milonga* tango'],
  ['casino', 'casino*'],
  ['diversiones', 'parque_de_diversiones parque_tematico juegos calesita* kermes* italpark temaikén temaiken'],
  ['hotel', 'hotel* hostel* hostal* hospedaje* posada* apart* motel* resort*'],
  ['depto', 'depto* dpto* departamento* airbnb casa casas alojamiento* quinta* chacra*'],
  ['cabana', 'caban* bungalow* refugio*'],
  ['camping', 'camping* acamp* carpa* campamento*'],
  ['nafta', 'estacion_de_servicio estaciones_de_servicio ypf shell axion puma nafta* combustible* gasolin*'],
  ['estacionamiento', 'estacionamiento* cochera* parking garage'],
  ['ruta', 'ruta rutas autopista* peaje* km kilometro* panamericana autovia*'],
  ['termas', 'termas termal* spa aguas_termales'],
  ['nieve', 'nieve ski esqui* snowboard aerosilla* telesilla* pista_de_ski'],
  ['mirador', 'mirador* balcon* vista_panoramica'],
  ['montana', 'montan* cerro* sierra* volcan* trekking trek* glaciar* quebrada* cordillera* cumbre* andes valle valles'],
  ['avion', 'aeropuerto* aeroparque ezeiza vuelo* avion* aerolinea* airport'],
  ['micro', 'terminal* omnibus micro micros colectivo* bondi'],
  ['subte', 'subte* metro'],
  ['tren', 'tren trenes estacion ferrocarril* ffcc'],
  ['barco', 'puerto* ferry buquebus barco* catamaran* lancha* muelle* navega* crucero* velero*'],
  ['playa', 'playa* balneario* parador* costa costas rambla* costanera* surf*'],
  ['cascada', 'cascada* catarata* salto saltos'],
  ['lago', 'lago* laguna* rio arroyo* dique* represa* embalse* delta isla*'],
  ['zoo', 'zoo* acuario* bioparque* granja* ecoparque* oceanario* mundo_marino'],
  ['parque', 'parque* plaza* plazoleta* jardin* bosque* reserva* botanic* rosedal* arboretum'],
  ['museo', 'museo* galeria_de_arte exposicion* muestra pinacoteca* centro_cultural'],
  ['monumento', 'monumento* obelisco estatua* memorial busto* homenaje*'],
  ['iglesia', 'iglesia* catedral* basilica* capilla* templo* parroquia* santuario* abadia* mezquita* sinagoga*'],
  ['castillo', 'castillo* fuerte fortaleza* ruinas* palacio*'],
  ['estadio', 'estadio* cancha* futbol* partido monumental bombonera'],
  ['pileta', 'pileta* piscina* natatorio*'],
  ['golf', 'golf*'],
  ['gimnasio', 'gimnasio* gym crossfit'],
  ['bici', 'bici* bicicleta* ciclovia*'],
  ['caballo', 'caballo* cabalgata* estancia* haras hipodromo*'],
  ['compras', 'shopping* mall outlet* tienda* compras galerias'],
  ['mercado', 'feria* mercado* mercadito*'],
  ['super', 'supermercado* super almacen* kiosco* carrefour coto jumbo disco chango* autoservicio*'],
  ['salud', 'hospital* clinica* farmacia* guardia sanatorio* medico*'],
  ['estudio', 'universidad* facultad* escuela* colegio* biblioteca* libreria*'],
  ['centro', 'centro microcentro peatonal* downtown casco_historico casco_viejo'],
  ['ciudad', 'barrio* calle calles avenida* av diagonal pasaje esquina boulevard bv bulevar*'],
].map(([theme, words]) => [
  theme,
  words.split(' ').map((w) => ({ text: normalizePlace(w).trim(), prefix: w.endsWith('*') })),
]);

// Tipo de lugar de OpenStreetMap ('clave:valor') -> tema, por si el nombre no dice nada (ej. "Antares").
const KIND_THEMES = {
  'amenity:pub': 'cerveza',
  'amenity:biergarten': 'cerveza',
  'craft:brewery': 'cerveza',
  'amenity:bar': 'bar',
  'amenity:nightclub': 'boliche',
  'amenity:restaurant': 'restaurante',
  'amenity:fast_food': 'hamburguesa',
  'amenity:cafe': 'cafe',
  'amenity:ice_cream': 'helado',
  'amenity:cinema': 'cine',
  'amenity:theatre': 'teatro',
  'amenity:arts_centre': 'museo',
  'amenity:casino': 'casino',
  'amenity:marketplace': 'mercado',
  'amenity:place_of_worship': 'iglesia',
  'amenity:fuel': 'nafta',
  'amenity:parking': 'estacionamiento',
  'amenity:bus_station': 'micro',
  'amenity:ferry_terminal': 'barco',
  'amenity:hospital': 'salud',
  'amenity:clinic': 'salud',
  'amenity:pharmacy': 'salud',
  'amenity:university': 'estudio',
  'amenity:library': 'estudio',
  'tourism:museum': 'museo',
  'tourism:gallery': 'museo',
  'tourism:viewpoint': 'mirador',
  'tourism:hotel': 'hotel',
  'tourism:hostel': 'hotel',
  'tourism:guest_house': 'hotel',
  'tourism:motel': 'hotel',
  'tourism:apartment': 'depto',
  'tourism:chalet': 'cabana',
  'tourism:camp_site': 'camping',
  'tourism:zoo': 'zoo',
  'tourism:aquarium': 'zoo',
  'tourism:theme_park': 'diversiones',
  'tourism:winery': 'vino',
  'leisure:park': 'parque',
  'leisure:garden': 'parque',
  'leisure:nature_reserve': 'parque',
  'leisure:beach_resort': 'playa',
  'leisure:stadium': 'estadio',
  'leisure:pitch': 'estadio',
  'leisure:swimming_pool': 'pileta',
  'leisure:water_park': 'pileta',
  'leisure:golf_course': 'golf',
  'leisure:fitness_centre': 'gimnasio',
  'leisure:amusement_arcade': 'diversiones',
  'natural:beach': 'playa',
  'natural:peak': 'montana',
  'natural:volcano': 'montana',
  'natural:glacier': 'nieve',
  'natural:waterfall': 'cascada',
  'natural:water': 'lago',
  'waterway:waterfall': 'cascada',
  'historic:monument': 'monumento',
  'historic:memorial': 'monumento',
  'historic:castle': 'castillo',
  'historic:fort': 'castillo',
  'historic:ruins': 'castillo',
  'place:square': 'parque',
  'place:neighbourhood': 'ciudad',
  'place:suburb': 'ciudad',
  'place:city': 'centro',
  'place:town': 'centro',
  'shop:mall': 'compras',
  'shop:clothes': 'compras',
  'shop:wine': 'vino',
  'shop:bakery': 'panaderia',
  'shop:pastry': 'panaderia',
  'shop:chocolate': 'dulce',
  'shop:confectionery': 'dulce',
  'shop:supermarket': 'super',
  'shop:convenience': 'super',
  'aeroway:aerodrome': 'avion',
  'aeroway:terminal': 'avion',
  'railway:station': 'tren',
  'railway:subway_entrance': 'subte',
  'highway:bus_stop': 'micro',
};

// Minúsculas, sin tildes y con espacios entre palabras: "Pizzería Güerrín!" -> " pizzeria guerrin ".
export function normalizePlace(text) {
  const plain = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return plain ? ` ${plain} ` : '';
}

// Tema por palabras clave (o null).
export function themeOfText(text) {
  const norm = normalizePlace(text);
  if (!norm) return null;
  for (const [theme, words] of RULES) {
    if (words.some((w) => norm.includes(w.prefix ? ` ${w.text}` : ` ${w.text} `))) return theme;
  }
  return null;
}

// Parece una dirección: tiene un número de calle ("Colón 1200", "San Martín 450").
function looksLikeAddress(text) {
  return /[a-z] \d{2,5}( |$)/.test(normalizePlace(text).trim());
}

function hash(text) {
  let h = 0;
  for (const ch of String(text || '')) h = (h * 31 + ch.charCodeAt(0)) % 100003;
  return h;
}

// Los íconos de fondo para un momento: { theme, icons: [3 íconos] }, o null si no tiene lugar.
// seed: algo fijo de la entrada (su id), para que el "al azar" no cambie en cada render.
export function placeArt(place, placeKind, seed) {
  if (!String(place || '').trim()) return null;
  const theme = themeOfText(place) || KIND_THEMES[placeKind] || (looksLikeAddress(place) ? 'ciudad' : null);
  if (theme) return { theme, icons: THEMES[theme] };
  return { theme: 'viaje', icons: TRAVEL[hash(seed || place) % TRAVEL.length] };
}
