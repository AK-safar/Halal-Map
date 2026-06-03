'use strict';

const LANG = (document.documentElement.lang || 'de').slice(0, 2);
var allBusinesses = [];

function escHtml(str) {
  if (!str) return '';
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

var selectedLocation = null;
var RADIUS_KM = 20;

function getDistance(lat1, lon1, lat2, lon2) {
  var R = 6371;
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLon = (lon2 - lon1) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getSelectedCoords() {
  if (selectedLocation && selectedLocation.lat && selectedLocation.lng) {
    return { lat: selectedLocation.lat, lng: selectedLocation.lng };
  }
  var cityVal = document.getElementById('city-filter')?.value;
  if (cityVal && cityVal !== 'all' && CITY_COORDS[cityVal]) {
    return { lat: CITY_COORDS[cityVal][1], lng: CITY_COORDS[cityVal][0] };
  }
  return null;
}

function findNearestCity(lat, lng) {
  var nearest = null;
  var minDist = Infinity;
  Object.keys(CITY_COORDS).forEach(function(name) {
    var coords = CITY_COORDS[name];
    var d = getDistance(lat, lng, coords[1], coords[0]);
    if (d < minDist) { minDist = d; nearest = name; }
  });
  return nearest;
}

const CONFIG = {
  center: [9.7320, 52.3759],
  zoom: 13.5,
  pitch: 45,
  bearing: 0,
  styles: {
    light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
  }
};

const GERMAN_STATES = [
  { name: 'Niedersachsen', cities: ['Hannover', 'Braunschweig', 'Wolfsburg', 'Osnabrück', 'Oldenburg', 'Göttingen', 'Hildesheim', 'Salzgitter', 'Celle', 'Lüneburg'] },
  { name: 'Nordrhein-Westfalen', cities: ['Köln', 'Düsseldorf', 'Dortmund', 'Essen', 'Bonn', 'Bielefeld', 'Münster', 'Bochum', 'Wuppertal', 'Aachen'] },
  { name: 'Bayern', cities: ['München', 'Nürnberg', 'Augsburg', 'Regensburg', 'Würzburg', 'Ingolstadt', 'Fürth', 'Erlangen'] },
  { name: 'Baden-Württemberg', cities: ['Stuttgart', 'Karlsruhe', 'Mannheim', 'Freiburg', 'Heidelberg', 'Ulm', 'Heilbronn', 'Pforzheim'] },
  { name: 'Berlin', cities: ['Berlin'] },
  { name: 'Hamburg', cities: ['Hamburg'] },
  { name: 'Hessen', cities: ['Frankfurt am Main', 'Wiesbaden', 'Kassel', 'Darmstadt', 'Offenbach'] },
  { name: 'Brandenburg', cities: ['Potsdam', 'Cottbus', 'Brandenburg an der Havel', 'Frankfurt (Oder)'] },
  { name: 'Schleswig-Holstein', cities: ['Kiel', 'Lübeck', 'Flensburg', 'Neumünster'] },
  { name: 'Mecklenburg-Vorpommern', cities: ['Rostock', 'Schwerin', 'Neubrandenburg', 'Stralsund'] },
  { name: 'Sachsen', cities: ['Leipzig', 'Dresden', 'Chemnitz', 'Zwickau'] },
  { name: 'Sachsen-Anhalt', cities: ['Magdeburg', 'Halle (Saale)', 'Dessau-Roßlau'] },
  { name: 'Thüringen', cities: ['Erfurt', 'Jena', 'Gera', 'Weimar'] },
  { name: 'Rheinland-Pfalz', cities: ['Mainz', 'Ludwigshafen', 'Koblenz', 'Trier', 'Kaiserslautern'] },
  { name: 'Saarland', cities: ['Saarbrücken', 'Saarlouis', 'Homburg'] },
  { name: 'Bremen', cities: ['Bremen', 'Bremerhaven'] }
];

const CITY_COORDS = {
  'Hannover': [9.7320, 52.3759], 'Braunschweig': [10.5267, 52.2689], 'Wolfsburg': [10.7885, 52.4227], 'Osnabrück': [8.0472, 52.2799], 'Oldenburg': [8.2147, 53.1435], 'Göttingen': [9.9351, 51.5328], 'Hildesheim': [9.9512, 52.1508], 'Salzgitter': [10.3269, 52.1506], 'Celle': [10.0805, 52.6244], 'Lüneburg': [10.4143, 53.2469],
  'Köln': [6.9603, 50.9375], 'Düsseldorf': [6.7828, 51.2277], 'Dortmund': [7.4686, 51.5136], 'Essen': [7.0123, 51.4556], 'Bonn': [7.1002, 50.7374], 'Bielefeld': [8.5332, 52.0302], 'Münster': [7.6283, 51.9607], 'Bochum': [7.2165, 51.4818], 'Wuppertal': [7.1864, 51.2562], 'Aachen': [6.0839, 50.7753],
  'München': [11.5820, 48.1351], 'Nürnberg': [11.0778, 49.4498], 'Augsburg': [10.8978, 48.3705], 'Regensburg': [12.0991, 49.0134], 'Würzburg': [9.9382, 49.7913], 'Ingolstadt': [11.4247, 48.7651], 'Fürth': [10.9886, 49.4771], 'Erlangen': [11.0069, 49.5897],
  'Stuttgart': [9.1759, 48.7758], 'Karlsruhe': [8.4037, 49.0069], 'Mannheim': [8.4660, 49.4875], 'Freiburg': [7.8490, 47.9990], 'Heidelberg': [8.6904, 49.4067], 'Ulm': [9.9934, 48.4011], 'Heilbronn': [9.2204, 49.1403], 'Pforzheim': [8.6949, 48.8922],
  'Berlin': [13.4050, 52.5200],
  'Hamburg': [9.9937, 53.5511],
  'Frankfurt am Main': [8.6821, 50.1109], 'Wiesbaden': [8.2398, 50.0782], 'Kassel': [9.4978, 51.3127], 'Darmstadt': [8.6514, 49.8728], 'Offenbach': [8.7668, 50.1006],
  'Potsdam': [13.0659, 52.3906], 'Cottbus': [14.3293, 51.7563], 'Brandenburg an der Havel': [12.5505, 52.4112], 'Frankfurt (Oder)': [14.5506, 52.3471],
  'Kiel': [10.1228, 54.3233], 'Lübeck': [10.6866, 53.8655], 'Flensburg': [9.4370, 54.7849], 'Neumünster': [9.9814, 54.0749],
  'Rostock': [12.1407, 54.0886], 'Schwerin': [11.4133, 53.6355], 'Neubrandenburg': [13.2643, 53.5576], 'Stralsund': [13.0897, 54.3091],
  'Leipzig': [12.3731, 51.3397], 'Dresden': [13.7383, 51.0504], 'Chemnitz': [12.9200, 50.8278], 'Zwickau': [12.4882, 50.7185],
  'Magdeburg': [11.6292, 52.1205], 'Halle (Saale)': [11.9702, 51.4828], 'Dessau-Roßlau': [12.2460, 51.8386],
  'Erfurt': [11.0299, 50.9787], 'Jena': [11.5887, 50.9272], 'Gera': [12.0813, 50.8772], 'Weimar': [11.3291, 50.9787],
  'Mainz': [8.2737, 49.9929], 'Ludwigshafen': [8.4465, 49.4812], 'Koblenz': [7.5886, 50.3569], 'Trier': [6.6398, 49.7596], 'Kaiserslautern': [7.7711, 49.4400],
  'Saarbrücken': [6.9966, 49.2402], 'Saarlouis': [6.7515, 49.3138], 'Homburg': [7.3385, 49.3262],
  'Bremen': [8.8017, 53.0793], 'Bremerhaven': [8.5764, 53.5465]
};

const CATEGORIES = [
  { id: 'food_beverage', color: '#f97316', icon: '<i data-lucide="utensils" width="14" height="14" style="color:#f97316;vertical-align:middle;"></i>', i18nKey: 'cat_food_beverage', subcategories: ['Restaurants', 'Cafés', 'Coffee Shops', 'Bakeries', 'Supermarkets', 'Butchers', 'Dessert Shops', 'Catering'] },
  { id: 'islamic_orgs', color: '#22c55e', icon: '<i data-lucide="landmark" width="14" height="14" style="color:#22c55e;vertical-align:middle;"></i>', i18nKey: 'cat_islamic_orgs', subcategories: ['Mosques', 'Islamic Centers', 'Quran Schools', 'Educational Institutes', 'Charities', 'Event Organizers'] },
  { id: 'education', color: '#3b82f6', icon: '<i data-lucide="book" width="14" height="14" style="color:#3b82f6;vertical-align:middle;"></i>', i18nKey: 'cat_education', subcategories: ['Schools', 'Tutors', 'Training Centers', 'Language Institutes'] },
  { id: 'media_marketing', color: '#a855f7', icon: '<i data-lucide="film" width="14" height="14" style="color:#a855f7;vertical-align:middle;"></i>', i18nKey: 'cat_media_marketing', subcategories: ['Videography', 'Photography', 'Graphic Design', 'Marketing Agencies', 'Social Media Management', 'Web Development'] },
  { id: 'automotive', color: '#ef4444', icon: '<i data-lucide="car" width="14" height="14" style="color:#ef4444;vertical-align:middle;"></i>', i18nKey: 'cat_automotive', subcategories: ['Car Garages', 'Mechanics', 'Car Wash', 'Tire Services', 'Auto Parts'] },
  { id: 'health_wellness', color: '#06b6d4', icon: '<i data-lucide="heart" width="14" height="14" style="color:#06b6d4;vertical-align:middle;"></i>', i18nKey: 'cat_health_wellness', subcategories: ['Doctors', 'Dentists', 'Pharmacies', 'Fitness Centers', 'Nutritionists'] },
  { id: 'retail_shopping', color: '#ec4899', icon: '<i data-lucide="shopping-bag" width="14" height="14" style="color:#ec4899;vertical-align:middle;"></i>', i18nKey: 'cat_retail_shopping', subcategories: ['Clothing Stores', 'Bookstores', 'Electronics', 'Gift Shops'] },
  { id: 'professional_services', color: '#64748b', icon: '<i data-lucide="briefcase" width="14" height="14" style="color:#64748b;vertical-align:middle;"></i>', i18nKey: 'cat_professional_services', subcategories: ['Lawyers', 'Accountants', 'Consultants', 'Insurance'] },
  { id: 'home_services', color: '#14b8a6', icon: '<i data-lucide="wrench" width="14" height="14" style="color:#14b8a6;vertical-align:middle;"></i>', i18nKey: 'cat_home_services', subcategories: ['Cleaning', 'Plumbing', 'Electrical', 'Renovation'] },
  { id: 'technology', color: '#6366f1', icon: '<i data-lucide="monitor" width="14" height="14" style="color:#6366f1;vertical-align:middle;"></i>', i18nKey: 'cat_technology', subcategories: ['IT Services', 'Software Development', 'Computer Repair'] },
  { id: 'travel_transport', color: '#f59e0b', icon: '<i data-lucide="plane" width="14" height="14" style="color:#f59e0b;vertical-align:middle;"></i>', i18nKey: 'cat_travel_transport', subcategories: ['Travel Agencies', 'Taxi Services', 'Car Rental'] },
  { id: 'real_estate', color: '#8b5cf6', icon: '<i data-lucide="home" width="14" height="14" style="color:#8b5cf6;vertical-align:middle;"></i>', i18nKey: 'cat_real_estate', subcategories: ['Agents', 'Property Management'] },
  { id: 'events_entertainment', color: '#f43f5e', icon: '<i data-lucide="sparkles" width="14" height="14" style="color:#f43f5e;vertical-align:middle;"></i>', i18nKey: 'cat_events_entertainment', subcategories: ['Event Planners', 'Decorators', 'Audio/Video Services'] },
  { id: 'beauty_personal_care', color: '#e879f9', icon: '<i data-lucide="scissors" width="14" height="14" style="color:#e879f9;vertical-align:middle;"></i>', i18nKey: 'cat_beauty_personal_care', subcategories: ['Barbers', 'Salons', 'Cosmetic Services'] },
  { id: 'nonprofit_community', color: '#10b981', icon: '<i data-lucide="users" width="14" height="14" style="color:#10b981;vertical-align:middle;"></i>', i18nKey: 'cat_nonprofit_community', subcategories: ['Community Centers', 'Volunteer Organizations'] }
];

const CAT_COLORS = {};
const CAT_ICONS = {};
const CAT_SUBCATS = {};
CATEGORIES.forEach(c => { CAT_COLORS[c.id] = c.color; CAT_ICONS[c.id] = c.icon; CAT_SUBCATS[c.id] = c.subcategories; });

function getCategoryInfo(id) {
  var custom = window._customCategories;
  if (Array.isArray(custom) && custom.length > 0) {
    var c = custom.find(function(x) { return x.id === id; });
    if (c) return c;
  }
  return CATEGORIES.find(c => c.id === id) || null;
}

function getCategoryColor(id) {
  var info = getCategoryInfo(id);
  return info ? info.color : '#64748b';
}

function getCategoryIcon(id) {
  var info = getCategoryInfo(id);
  if (!info) return '';
  var icon = info.icon;
  if (icon && icon.indexOf('<') === -1 && icon.indexOf('>') === -1) {
    return '<i data-lucide="' + icon.replace(/["<>]/g, '') + '" width="14" height="14" style="color:' + (info.color || '#64748b') + ';vertical-align:middle;"></i>';
  }
  return icon || '';
}

function normalizeCategoryIcon(icon, color) {
  if (!icon) return '';
  if (icon.indexOf('<') === -1 && icon.indexOf('>') === -1) {
    return '<i data-lucide="' + icon.replace(/["<>]/g, '') + '" width="14" height="14" style="color:' + (color || '#64748b') + ';vertical-align:middle;"></i>';
  }
  return icon;
}

async function loadCustomCategories() {
  try {
    var r = await fetch('api/categories.php');
    var cats = await r.json();
    if (Array.isArray(cats) && cats.length > 0) {
      cats.forEach(function(c) { c.icon = normalizeCategoryIcon(c.icon, c.color); });
      window._customCategories = cats;
    }
  } catch (e) {
    // silently fall back to hardcoded CATEGORIES
  }
}

const OSRM_BASE = 'https://router.project-osrm.org/route/v1';

const I18N = {
  de: {
    cat_food_beverage: 'Essen & Trinken', cat_islamic_orgs: 'Islamische Organisationen',
    cat_education: 'Bildung', cat_media_marketing: 'Medien & Marketing',
    cat_automotive: 'Auto & Mechanik', cat_health_wellness: 'Gesundheit & Wellness',
    cat_retail_shopping: 'Einzelhandel', cat_professional_services: 'Dienstleistungen',
    cat_home_services: 'Haushalt', cat_technology: 'Technologie',
    cat_travel_transport: 'Reisen & Transport', cat_real_estate: 'Immobilien',
    cat_events_entertainment: 'Events & Unterhaltung', cat_beauty_personal_care: 'Schönheit & Pflege',
    cat_nonprofit_community: 'Gemeinnützig & Gemeinschaft',
    cat_all: 'Alle Kategorien', subcat_all: 'Alle Unterkategorien', search_all: 'Alle Kategorien',
    mode_walk: 'Zu Fuß', mode_bicycle: 'Fahrrad', mode_scooter: 'Roller',
    mode_taxi: 'Taxi/Uber', mode_bus: 'Bus', mode_train: 'Öffis',
    search_placeholder: 'Suche nach Namen oder Ort...',
    origin_title: 'Startpunkt', origin_placeholder: 'Adresse oder Ort eingeben...',
    origin_set: 'Setzen', origin_mine: 'Mein Standort',
    origin_detecting: 'Standort wird ermittelt...', origin_unknown: 'Standort unbekannt',
    origin_updated: 'Standort aktualisiert. Wähle eine Fortbewegungsart.',
    geo_unsupported: 'Geolokalisierung wird nicht unterstützt.',
    geo_failed: 'Konnte Standort nicht ermitteln.',
    geo_not_found: 'Adresse nicht gefunden. Bitte genauer eingeben.',
    directions_title: 'Anfahrt',
    distance_calculating: 'Berechne...',
    distance_train_unavailable: 'ÖPNV-Daten nicht verfügbar',
    distance_not_found: 'Route nicht gefunden', distance_error: 'Fehler bei der Routenberechnung',
    video_none: 'Kein Video vorhanden', route_show: 'Route anzeigen',
    start_journey: 'Route starten', end_journey: 'Route beenden',
    mosque_category: 'Moschee', prayer_times: 'Gebetszeiten',
    redirect_title: 'Externe Navigation',
    redirect_message: 'Live-Navigation für öffentliche Verkehrsmittel oder Taxi wird für die beste Echtzeit-Erfahrung über Google Maps bereitgestellt. Möchtest du fortfahren?',
    redirect_accept: 'Google Maps öffnen', redirect_cancel: 'Weiter mit uns',
    hplus_verified: 'H+ Verified — Dieses Unternehmen hat erfolgreich gehobene Halal-Qualitäts- und Vertrauensstandards erfüllt.',
    halal_compliance: 'Halal-Konformität',
    nav_stop: 'Navigation beenden', nav_mute: 'Stumm', nav_unmute: 'Laut',
    nav_current_step: 'Aktuelle Anweisung', nav_eta: 'Ankunft',
    nav_distance_remaining: 'Verbleibend', nav_arrived: 'Sie sind angekommen!',
    nav_arrived_at: 'Sie sind an Ihrem Ziel angekommen:',
    nav_recalculating: 'Route wird neu berechnet...',
    nav_off_route: 'Sie haben die Route verlassen',
    voice_head: 'Fahren Sie Richtung', voice_turn_left: 'Biegen Sie links ab',
    voice_turn_right: 'Biegen Sie rechts ab', voice_continue: 'Fahren Sie geradeaus',
    voice_merge: 'Fahren Sie auf die',
    voice_roundabout: 'Fahren Sie in den Kreisverkehr',
    voice_exit_roundabout: 'Verlassen Sie den Kreisverkehr',
    voice_arrive: 'Sie haben Ihr Ziel erreicht',
    voice_then: 'dann',
    voice_onto: 'auf',
    voice_in: 'in',
    voice_km: 'Kilometer', voice_meters: 'Metern',
    voice_arrive_right: 'Ihr Ziel befindet sich auf der rechten Seite',
    voice_arrive_left: 'Ihr Ziel befindet sich auf der linken Seite',
    events_title: 'Veranstaltungen', events_btn: 'Event',
    events_empty: 'Keine Veranstaltungen verfügbar',
    events_no_results: 'Keine Veranstaltungen gefunden',
    events_details: 'Details', events_date: 'Datum',
    events_time: 'Uhrzeit', events_organizer: 'Veranstalter',
    events_featured: 'Hervorgehoben',
    events_free: 'Kostenlos',
    evt_status_active: 'Aktiv', evt_status_expired: 'Abgelaufen',
    evt_status_draft: 'Entwurf', evt_status_cancelled: 'Abgesagt',
  },
  en: {
    cat_food_beverage: 'Food & Beverage', cat_islamic_orgs: 'Islamic Organizations',
    cat_education: 'Education', cat_media_marketing: 'Media & Marketing',
    cat_automotive: 'Automotive & Mechanical', cat_health_wellness: 'Health & Wellness',
    cat_retail_shopping: 'Retail & Shopping', cat_professional_services: 'Professional Services',
    cat_home_services: 'Home Services', cat_technology: 'Technology',
    cat_travel_transport: 'Travel & Transportation', cat_real_estate: 'Real Estate',
    cat_events_entertainment: 'Events & Entertainment', cat_beauty_personal_care: 'Beauty & Personal Care',
    cat_nonprofit_community: 'Nonprofit & Community',
    cat_all: 'All Categories', subcat_all: 'All Subcategories', search_all: 'All Categories',
    mode_walk: 'Walking', mode_bicycle: 'Bicycle', mode_scooter: 'Scooter',
    mode_taxi: 'Taxi/Uber', mode_bus: 'Bus', mode_train: 'Transit',
    search_placeholder: 'Search by name or place...',
    origin_title: 'Starting Point', origin_placeholder: 'Enter address or place...',
    origin_set: 'Set', origin_mine: 'My Location',
    origin_detecting: 'Getting location...', origin_unknown: 'Location unknown',
    origin_updated: 'Location updated. Choose a travel mode.',
    geo_unsupported: 'Geolocation is not supported.',
    geo_failed: 'Could not determine location.',
    geo_not_found: 'Address not found. Please be more specific.',
    directions_title: 'Directions',
    distance_calculating: 'Calculating...',
    distance_train_unavailable: 'Public transit data unavailable',
    distance_not_found: 'Route not found', distance_error: 'Error calculating route',
    video_none: 'No video available', route_show: 'Show route',
    start_journey: 'Start Journey', end_journey: 'End Journey',
    mosque_category: 'Mosque', prayer_times: 'Prayer Times',
    redirect_title: 'External Navigation',
    redirect_message: 'Live public transport or taxi navigation is currently handled through Google Maps for the best real-time experience. Would you like to continue?',
    redirect_accept: 'Open Google Maps', redirect_cancel: 'Continue with us',
    hplus_verified: 'H+ Verified — This business has successfully met advanced halal quality and trust standards.',
    halal_compliance: 'Halal Compliance',
    nav_stop: 'Stop Navigation', nav_mute: 'Mute', nav_unmute: 'Unmute',
    nav_current_step: 'Current Instruction', nav_eta: 'ETA',
    nav_distance_remaining: 'Remaining', nav_arrived: 'You have arrived!',
    nav_arrived_at: 'You have arrived at:',
    nav_recalculating: 'Recalculating route...',
    nav_off_route: 'You are off route',
    voice_head: 'Head', voice_turn_left: 'Turn left',
    voice_turn_right: 'Turn right', voice_continue: 'Continue straight',
    voice_merge: 'Merge onto', voice_roundabout: 'Enter the roundabout',
    voice_exit_roundabout: 'Exit the roundabout',
    voice_arrive: 'You have arrived at your destination',
    voice_then: 'then', voice_onto: 'onto',
    voice_in: 'in', voice_km: 'kilometers', voice_meters: 'meters',
    voice_arrive_right: 'Your destination is on the right',
    voice_arrive_left: 'Your destination is on the left',
    events_title: 'Events', events_btn: 'Event',
    events_empty: 'No events available',
    events_no_results: 'No events found',
    events_details: 'Details', events_date: 'Date',
    events_time: 'Time', events_organizer: 'Organizer',
    events_featured: 'Featured',
    events_free: 'Free',
    evt_status_active: 'Active', evt_status_expired: 'Expired',
    evt_status_draft: 'Draft', evt_status_cancelled: 'Cancelled',
  }
};

function __(key) { return (I18N[LANG] || I18N.de)[key] || key; }

const CAT_LABELS = {};
CATEGORIES.forEach(c => { CAT_LABELS[c.id] = __(c.i18nKey); });

const MODES = [
  { id: 'walk', label: __('mode_walk'), icon: 'person-standing', osrm: 'walking' },
  { id: 'bicycle', label: __('mode_bicycle'), icon: 'bike', osrm: 'cycling' },
  { id: 'scooter', label: __('mode_scooter'), icon: 'zap', osrm: 'driving' },
  { id: 'taxi', label: __('mode_taxi'), icon: 'car', osrm: 'driving' },
  { id: 'bus', label: __('mode_bus'), icon: 'bus', osrm: 'driving' },
  { id: 'train', label: __('mode_train'), icon: 'train', osrm: 'driving' }
];

var map, markers = [], activeBusinessId = null, eventMarkers = [];
let businessStories = {};
let eventStories = {};

function clearRouteLine() {
  if (map && map.getSource('route-line')) {
    map.getSource('route-line').setData({ type: 'FeatureCollection', features: [] });
  }
}
let currentStoryData = null;
let currentStoryIndex = 0;
let currentStoryBizId = null;
let storyTimer = null;
let storyTouchStartY = 0;
let storyTouchStartX = 0;
let userLocation = null, userLocationWatched = false;
let originLocation = null;
let userLocationMarker = null;
let lastActiveBusiness = null;
let locationAttempted = false;
let currentDestName = '';

let mosqueData = [], mosqueMarkers = [], mosqueToggleActive = false;
let adData = [];

let journeyActive = false;
let journeyMode = null;
let journeyDestination = null;
let journeyDestName = '';
let journeyDistKm = 0;
let journeyDurationMin = 0;
let destinationMarker = null;
let navRouteData = null;
let navSteps = [];
let navStepIndex = 0;
let navTotalDist = 0;
let navTotalDuration = 0;
let navRemainingDist = 0;
let navRemainingDuration = 0;
let navIsSpeaking = false;
let navVoiceMuted = false;
let navPanel = null;
let navArrowMarker = null;
let navSegmentProgress = 0;

var _pendingDrawerAction = null;

window.CITY_COORDS = CITY_COORDS;
window.GERMAN_STATES = GERMAN_STATES;
