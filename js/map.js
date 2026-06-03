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

(function() {

const CONFIG = {
  center: [9.7320, 52.3759],
  zoom: 13.5,
  pitch: 45,
  bearing: 0,
  styles: {
    light: 'https://api.maptiler.com/maps/streets-v2/style.json?key=3paQsUpW2vsiQUXZH2VC',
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
    search_placeholder: 'Suche nach Namen oder Ort...', search_all: 'Alle Kategorien',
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
    redirect_accept: 'Weiter', redirect_cancel: 'Abbrechen',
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
    search_placeholder: 'Search by name or place...', search_all: 'All Categories',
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
    redirect_accept: 'Continue', redirect_cancel: 'Cancel',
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
let activeStories = {};
let currentStoryData = null;
let currentStoryIndex = 0;
let currentStoryBizId = null;
let storyTimer = null;
let storyAdvancing = false;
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

function getAutoTheme() {
  const saved = localStorage.getItem('halal_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  const h = new Date().getHours();
  return (h >= 6 && h < 20) ? 'light' : 'dark';
}

function formatAddress(b) {
  const parts = [];
  if (b.street && b.house_number) parts.push(`${b.street} ${b.house_number}`);
  else if (b.street) parts.push(b.street);
  if (b.postal_code && b.city) parts.push(`${b.postal_code} ${b.city}`);
  else if (b.city) parts.push(b.city);
  return parts.length ? parts.join(', ') : (b.address || '');
}

document.addEventListener('DOMContentLoaded', () => {
  const theme = getAutoTheme();
  document.documentElement.setAttribute('data-theme', theme);
  initMap(theme);
  window.map = map;
  loadBusinesses();
  loadMosques();
  loadAds();
  loadActiveStories();
  setupSearch();
  setupBackdrop();
  setupVideoPopup();
  setupThemeToggle();
  setupMosqueToggle();
  fetchPrayerTimes();
  setupJourneyFAB();
  setupDiscoveryDrawer();
  setupListDrawer();
  setupJobsDrawer();
  setupEventsDrawer();
  updateEventBtnLabel();
  updateEventsDrawerLabels();
  setupMobileSearchBar();
  renderBusinessList();
  loadEvents();
});

function initMap(theme) {
  map = new maplibregl.Map({
    container: 'map',
    style: CONFIG.styles[theme],
    center: CONFIG.center,
    zoom: CONFIG.zoom,
    pitch: CONFIG.pitch,
    bearing: CONFIG.bearing,
    attributionControl: false,
    dragRotate: true,
    touchZoomRotate: true
  });

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

  map.on('load', () => {
    if (!map.getSource('route-line')) {
      map.addSource('route-line', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
      map.addLayer({
        id: 'route-line-layer',
        type: 'line',
        source: 'route-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#3b82f6',
          'line-width': 4,
          'line-opacity': 0.85
        }
      });
    }
  });


  map.once('click', () => {
    if (!userLocation) locateUser();
  });

  updateLocationUI('idle');
}

function onLocationFound(pos) {
  const lat = pos.coords.latitude;
  const lng = pos.coords.longitude;
  userLocation = [lng, lat];
  originLocation = { coords: [lng, lat], label: __('origin_mine') };
  selectedLocation = { lat: lat, lng: lng, source: 'gps' };
  addUserLocationMarker(lat, lng);
  updateLocationUI('active');
  // Auto-center map on GPS location
  if (map) map.flyTo({ center: [lng, lat], zoom: 13, duration: 1500 });
  reverseGeocode(lat, lng).then(addr => {
    if (addr) {
      originLocation.label = addr;
      updateLocationUI('active', addr);
      window._tracker?.updatePreciseLocation(lat, lng, addr, "Deutschland");
    }
    // Try to set city filter from reverse geocode
    var nearest = findNearestCity(lat, lng);
    if (nearest && selectedLocation) {
      selectedLocation.city = nearest;
      var cityFilter = document.getElementById('city-filter');
      if (cityFilter) {
        // Check if the city exists in the dropdown
        var exists = false;
        for (var i = 0; i < cityFilter.options.length; i++) {
          if (cityFilter.options[i].value === nearest) { exists = true; break; }
        }
        if (exists) {
          cityFilter.value = nearest;
          cityFilter.dispatchEvent(new Event('change'));
        }
      }
    }
  });
  if (!userLocationWatched) {
    userLocationWatched = true;
    startWatching();
  }
}

function locateUser() {
  if (!navigator.geolocation) {
    updateLocationUI('unsupported');
    return;
  }
  updateLocationUI('loading');
  let finished = false;
  const done = (pos) => {
    if (finished) return;
    finished = true;
    if (pos) { onLocationFound(pos); return; }
    updateLocationUI('failed');
    userLocation = CONFIG.center;
    if (!originLocation) originLocation = { coords: CONFIG.center, label: __('origin_unknown') };
  };
  const timeout = setTimeout(() => done(null), 20000);
  const tryPos = (highAcc) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => { clearTimeout(timeout); done(p); },
        () => {
          if (finished) return;
          clearTimeout(timeout);
          if (!highAcc) {
            tryPos(true);
          } else {
            done(null);
          }
        },
        { enableHighAccuracy: highAcc, timeout: highAcc ? 15000 : 8000, maximumAge: highAcc ? 60000 : 180000 }
      );
    } catch {
      if (!highAcc) { tryPos(true); }
      else done(null);
    }
  };
  tryPos(false);
}

function startWatching() {
  try {
    navigator.geolocation.watchPosition(
      (p) => {
        const lat2 = p.coords.latitude;
        const lng2 = p.coords.longitude;
        const heading = p.coords.heading || 0;
        userLocation = [lng2, lat2];
        if (originLocation && originLocation.coords) {
          originLocation.coords = [lng2, lat2];
        }
        updateUserLocationMarker(lat2, lng2);
        if (journeyActive && navSteps.length > 0) {
          updateNavProgress(lng2, lat2, heading);
        }
      },
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  } catch (e) {}
}

function updateLocationUI(state, address) {
  const btn = document.getElementById('location-btn');
  if (!btn) return;
  btn.className = '';
  btn.onclick = null;
  const iconHtml = '<i data-lucide="crosshair" style="width:16px;height:16px;"></i>';
  if (state === 'idle') {
    btn.innerHTML = iconHtml;
    btn.title = __('origin_mine');
    btn.onclick = (e) => { e.stopPropagation(); if (!navigator.geolocation) { updateLocationUI('unsupported'); return; } locateUser(); };
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'loading') {
    btn.classList.add('loading');
    btn.innerHTML = '<i data-lucide="loader" style="width:16px;height:16px;animation:spin 1s linear infinite;"></i>';
    btn.title = __('origin_detecting');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'active') {
    btn.classList.add('active');
    btn.title = address ? address.split(',')[0] : __('origin_mine');
    btn.innerHTML = iconHtml;
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'failed') {
    btn.classList.add('failed');
    btn.innerHTML = iconHtml;
    btn.title = __('geo_failed');
    btn.onclick = (e) => { e.stopPropagation(); locateUser(); };
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'unsupported') {
    btn.innerHTML = iconHtml;
    btn.title = __('geo_unsupported');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

function addUserLocationMarker(lat, lng) {
  if (userLocationMarker) {
    userLocationMarker.setLngLat([lng, lat]);
    return;
  }
  const el = document.createElement('div');
  el.style.cssText = 'cursor:default;pointer-events:none;width:24px;height:24px;';
  el.innerHTML = `<div style="width:24px;height:24px;background:#4285f4;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 4px rgba(66,133,244,0.3);"></div>`;
  const style = document.createElement('style');
  style.textContent = `@keyframes pulse-blue{0%{box-shadow:0 0 0 0 rgba(66,133,244,0.5)}70%{box-shadow:0 0 0 18px rgba(66,133,244,0)}100%{box-shadow:0 0 0 0 rgba(66,133,244,0)}}`;
  document.head.appendChild(style);
  const inner = el.firstElementChild;
  if (inner) inner.style.cssText = 'width:24px;height:24px;background:#4285f4;border:3px solid #fff;border-radius:50%;animation:pulse-blue 2s infinite;';
  userLocationMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
    .setLngLat([lng, lat])
    .addTo(map);
}

function updateUserLocationMarker(lat, lng) {
  if (userLocationMarker) {
    userLocationMarker.setLngLat([lng, lat]);
  } else {
    addUserLocationMarker(lat, lng);
  }
}

function renderRewardIcons(count) {
  count = Math.min(Math.max(parseInt(count) || 0, 0), 5);
  if (count === 0) return '';
  const icon = '<div class="icon-award"><svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="6" r="4.5" fill="#fbbf24"/><path d="M5.5 9.5l1 3.2 1.5-1.3 1.5 1.3 1-3.2" fill="#fbbf24"/></svg></div>';
  let html = '';
  for (let i = 0; i < count; i++) html += icon;
  return html;
}

function renderHalalBadge(score, badge) {
  var key, label;
  if (badge && badge.key) { key = badge.key; label = badge.label; }
  else if (score !== undefined && score !== null) { key = score >= 5.0 ? 'fully_halal' : score >= 3.5 ? 'mostly_halal' : score >= 1.0 ? 'partial' : 'non_compliant'; label = score >= 5.0 ? 'Fully Halal Certified' : score >= 3.5 ? 'Mostly Halal Compliant' : score >= 1.0 ? 'Partial Compliance' : 'Non-Compliant'; }
  else return '';
  return '<span class="hc-badge hc-badge-sm hc-badge-' + key + '">' + label + ' <span style="opacity:0.85;">\u2022 ' + score.toFixed(1).replace(/\.0$/, '') + '/5</span></span>';
}

async function loadBusinesses() {
  try {
    const res = await fetch('api/businesses.php');
    if (!res.ok) throw new Error('API failed');
    allBusinesses = await res.json();
  } catch {
    try {
      const res = await fetch('data/businesses.json');
      allBusinesses = await res.json();
    } catch (err) { console.error('Failed to load businesses:', err); }
  }
  if (!Array.isArray(allBusinesses)) allBusinesses = [];
  allBusinesses = allBusinesses.filter(b => b.approved !== false);
  allBusinesses.forEach(b => {
    if (!b.address && (b.street || b.city)) b.address = formatAddress(b);
  });
  // Fetch compliance reward counts
  try {
    const cr = await fetch('api/compliance.php?action=all-scores');
    const scores = await cr.json();
    if (Array.isArray(scores)) {
      const scoreMap = {};
      scores.forEach(s => {
        scoreMap[s.business_id] = {
          reward_count: s.reward_count || 0,
          total_score: s.total_score || 0,
          halal_badge: s.halal_badge || { key: 'non_compliant', label: 'Non-Compliant', color: 'red' },
        };
      });
      allBusinesses.forEach(b => {
        const d = scoreMap[b.id];
        if (d) {
          b.reward_count = d.reward_count || 0;
          b.halal_score = d.total_score;
          b.halal_badge = d.halal_badge || null;
        } else {
          b.reward_count = 0;
        }
      });
    }
  } catch {}
  addMarkers(allBusinesses);
  populateCategoryFilter();
  populateSubcategoryFilter();
  populateStateFilter();
  populateCityFilter();
  renderSponsoredCards();
  renderBusinessList();
  fetchWeather();
}

async function loadMosques() {
  try {
    const res = await fetch('api/mosques.php');
    if (!res.ok) throw new Error('Failed to load mosques');
    mosqueData = await res.json();
  } catch {
    try {
      const res = await fetch('data/mosques.json');
      mosqueData = await res.json();
    } catch (err) { console.error('Failed to load mosques:', err); }
  }
  if (!Array.isArray(mosqueData)) mosqueData = [];
}

async function loadAds() {
  try {
    const res = await fetch('data/ads.json');
    if (!res.ok) throw new Error('Failed to load ads');
    adData = await res.json();
  } catch (err) { console.error('Failed to load ads:', err); }
  if (!Array.isArray(adData)) adData = [];
  adData = adData.filter(a => a.status === 'active');
  renderSponsoredCards();
  renderBusinessList();
}

async function loadActiveStories() {
  try {
    const res = await fetch('api/stories.php');
    const stories = await res.json();
    if (Array.isArray(stories)) {
      activeStories = {};
      stories.forEach(s => {
        if (s.is_active && s.media_urls && s.media_urls.length > 0 && !activeStories[s.business_id]) activeStories[s.business_id] = s;
      });
    }
  } catch (err) { console.warn('Failed to load stories:', err); }
  // Re-render markers with story indicators
  if (markers.length > 0) addMarkers(allBusinesses);
  if (eventsLoaded) refreshEventMarkers();
}
// Refresh stories every 30s so expired/hidden stories disappear in real time
setInterval(loadActiveStories, 30000);

function createMosqueMarker(mosque) {
  const el = document.createElement('div');
  el.className = 'mosque-marker';
  el.dataset.mosqueId = mosque.id;
  el.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><path d="M18.5 2.5a5.2 5.2 0 010 10.4 5.2 5.2 0 01-5-3.4A5.2 5.2 0 0018.5 2.5z" fill="#22d3ee"/><circle cx="8" cy="5" r="0.8" fill="#22d3ee" opacity="0.45"/><circle cx="11" cy="2.5" r="0.5" fill="#22d3ee" opacity="0.3"/><path d="M13 11l-3.5 3.5h7L13 11z" fill="#22d3ee"/><rect x="4" y="14.5" width="18" height="9" rx="1.5" fill="#22d3ee"/><path d="M11.5 23.5v-3.8a1.5 1.5 0 013 0v3.8" fill="#06b6d4"/><rect x="6.5" y="11.5" width="1.8" height="12" rx="0.7" fill="#22d3ee"/><circle cx="7.4" cy="11" r="1.4" fill="#22d3ee"/><rect x="17.7" y="11.5" width="1.8" height="12" rx="0.7" fill="#22d3ee"/><circle cx="18.6" cy="11" r="1.4" fill="#22d3ee"/><path d="M8 17.5a5 5 0 0110 0" stroke="#06b6d4" stroke-width="0.6" fill="none" opacity="0.35"/></svg>';
  el.title = mosque.name;
  el.addEventListener('click', () => {
    endJourney();
    closeSidebar();
    closeVideoPopup();
    clearRouteLine();
    document.querySelectorAll('.mosque-marker.active').forEach(m => m.classList.remove('active'));
    el.classList.add('active');
    openMosqueSidebar(mosque);
  });
  return el;
}

function addMosqueMarkers() {
  removeMosqueMarkers();
  mosqueData.forEach(m => {
    if (!m.longitude || !m.latitude) return;
    const el = createMosqueMarker(m);
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([m.longitude, m.latitude])
      .addTo(map);
    marker._mosqueId = m.id;
    mosqueMarkers.push(marker);
  });
}

function removeMosqueMarkers() {
  mosqueMarkers.forEach(m => m.remove());
  mosqueMarkers = [];
}

function toggleMosques() {
  mosqueToggleActive = !mosqueToggleActive;
  const btn = document.getElementById('mosque-toggle');
  if (btn) btn.classList.toggle('active', mosqueToggleActive);
  if (mosqueToggleActive) {
    addMosqueMarkers();
    if (map) map.flyTo({ center: [9.7320, 52.3759], zoom: 11, duration: 1000 });
  } else {
    removeMosqueMarkers();
  }
}

function renderMosquePromotions(mosque) {
  const promotions = mosque.promotions || [];
  if (promotions.length === 0) return '';

  const promoIcons = {
    charity: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
    volunteer: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>',
    community: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 00-4-4H9a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    educational: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>'
  };

  const promoLabels = {
    charity: LANG === 'de' ? 'Spendenaktion' : 'Charity',
    volunteer: LANG === 'de' ? 'Freiwilligenarbeit' : 'Volunteer',
    community: LANG === 'de' ? 'Gemeinschaft' : 'Community',
    educational: LANG === 'de' ? 'Bildung' : 'Educational'
  };

  const promoColors = {
    charity: '#f59e0b',
    volunteer: '#22c55e',
    community: '#3b82f6',
    educational: '#a855f7'
  };

  let html = '<div style="border-top:1px solid var(--glass-border);margin:16px 0 14px;"></div>';
  html += `<div class="halal-sb-section-title">${LANG === 'de' ? 'Ankündigungen' : 'Announcements'}</div>`;

  promotions.forEach(p => {
    const icon = promoIcons[p.type] || '';
    const label = promoLabels[p.type] || p.type;
    const color = promoColors[p.type] || 'var(--accent)';
    html += `<div style="padding:12px;background:var(--input-bg);border-radius:12px;margin-bottom:10px;border:1px solid var(--glass-border);">`;
    html += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;"><span style="color:${color};">${icon}</span><span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${color};">${label}</span></div>`;
    html += `<div style="font-weight:600;font-size:13px;color:var(--text-primary);">${escHtml(p.title)}</div>`;
    if (p.description) html += `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;line-height:1.5;">${escHtml(p.description)}</div>`;
    if (p.url) html += `<a href="${escHtml(p.url)}" target="_blank" style="font-size:12px;color:var(--accent);display:inline-block;margin-top:6px;">${LANG === 'de' ? 'Mehr erfahren' : 'Learn more'} →</a>`;
    html += `</div>`;
  });

  return html;
}

function openMosqueSidebar(mosque) {
  const sidebar = document.getElementById('sidebar');
  const content = document.getElementById('sidebar-content');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar || !content) return;

  currentDestName = mosque.name;
  const addrHtml = mosque.address || '';

  content.innerHTML = `
    <button id="sidebar-close-btn" class="halal-sb-close" aria-label="Close"><i data-lucide="x" style="width:18px;height:18px;"></i></button>
    <div class="halal-sb-category" style="color:var(--accent);">
      <svg class="moon-icon-svg" viewBox="0 0 20 20" width="14" height="14" style="margin-right:4px;"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
      ${__('mosque_category')}
    </div>
    <h2 class="halal-sb-name">${escHtml(mosque.name)}</h2>
    <div class="halal-sb-address">${escHtml(addrHtml)}</div>
    ${mosque.description ? `<p class="halal-sb-desc">${escHtml(mosque.description)}</p>` : ''}
    ${mosque.website ? `<a href="${mosque.website}" target="_blank" class="halal-sb-link">${mosque.website}</a>` : ''}
    ${renderMosquePromotions(mosque)}
    <div style="border-top:1px solid var(--glass-border);margin:16px 0 14px;"></div>
    <div class="mosque-prayer-title">
      <svg class="moon-icon-svg" viewBox="0 0 20 20" width="16" height="16"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
      ${__('prayer_times')}
    </div>
    <div id="mosque-prayer-times" class="mosque-prayer-times"></div>
    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('origin_title')}</div>
      <div class="halal-sb-origin">
        <div class="halal-sb-origin-row">
          <input type="text" id="origin-input" class="halal-sb-origin-input" placeholder="${__('origin_placeholder')}" />
          <button id="origin-set-btn" class="halal-sb-origin-btn">${__('origin_set')}</button>
          <button id="origin-locate-btn" class="halal-sb-origin-btn icon-btn" title="${__('origin_mine')}"><i data-lucide="map-pin" style="width:14px;height:14px;"></i></button>
        </div>
        <div id="origin-current" class="halal-sb-origin-current"><span class="halal-sb-origin-dot"></span>${__('origin_detecting')}</div>
      </div>
    </div>
    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('directions_title')}</div>
      <div class="halal-sb-modes">
        ${MODES.map(m => `
          <button class="halal-mode-btn" data-mode="${m.id}">
            <i data-lucide="${m.icon}" class="mode-icon" style="width:16px;height:16px;"></i>
            ${m.label}
          </button>
        `).join('')}
      </div>
      <div id="distance-result"></div>
    </div>
  `;
  if (typeof lucide !== 'undefined') lucide.createIcons();

  const closeBtn = document.getElementById('sidebar-close-btn');
  if (closeBtn) closeBtn.onclick = closeSidebar;

  wireOriginInputs(mosque.latitude, mosque.longitude);
  wireModeButtons(mosque.latitude, mosque.longitude);
  renderMosquePrayerTimes();

  sidebar.style.zIndex = '28';
  sidebar.classList.add('open');
  document.body.classList.add('sidebar-open');
  if (backdrop) backdrop.classList.add('show');

  const searchBar = document.getElementById('search-bar');
  if (searchBar && window.innerWidth <= 640) searchBar.style.zIndex = '1';

  if (map) map.flyTo({ center: [mosque.longitude, mosque.latitude], zoom: 15, duration: 1200 });
}

function setupMosqueToggle() {
  const btn = document.getElementById('mosque-toggle');
  if (!btn) return;
  btn.addEventListener('click', toggleMosques);
}

function getMosquePromotions() {
  return mosqueData.filter(m => m.promotion && m.promotion.type);
}

function getContextualMosqueAds() {
  const promotions = getMosquePromotions();
  if (promotions.length === 0) return [];
  const stateFilter = document.getElementById('state-filter')?.value || 'all';
  const cityFilter = document.getElementById('city-filter')?.value || 'all';
  return promotions.filter(m => {
    if (cityFilter !== 'all' && m.city !== cityFilter) return false;
    if (stateFilter !== 'all') {
      const state = GERMAN_STATES.find(s => s.cities.includes(m.city));
      if (state && state.name !== stateFilter) return false;
    }
    return true;
  });
}

function getYouTubeId(url) {
  if (!url) return null;
  const patterns = [
    /youtube\.com\/watch\?v=([^&]+)/,
    /youtu\.be\/([^?]+)/,
    /youtube\.com\/embed\/([^?]+)/,
    /youtube\.com\/shorts\/([^?]+)/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

function createMarkerElement(business) {
  const el = document.createElement('div');
  el.className = 'biz-marker';
  el.dataset.businessId = business.id;
  const hasStory = activeStories[business.id] && activeStories[business.id].is_active;

  const logoUrl = business.logo || '';
  const hasLogo = !!logoUrl;
  const bodyContent = hasLogo
    ? `<img src="${escHtml(logoUrl)}" alt="${escHtml(business.name)}" class="biz-marker-img" />`
    : '';

  const badgeHtml = ''; // H+ shown only in popup/sidebar

  const storyRingHtml = hasStory
    ? '<div class="story-ring"><div class="ring-pulse"></div><div class="ring-pulse"></div><div class="ring-pulse"></div></div>'
    : '';

  el.innerHTML = `
    <div class="biz-marker-label"><span class="biz-marker-name">${escHtml(business.name)}</span>${badgeHtml}</div>
    <div class="biz-marker-body${hasStory ? ' story-active' : ''}">${storyRingHtml}${bodyContent}</div>
  `;
  if (!hasLogo) el.classList.add('no-logo');

  el.title = business.name;

  let longPressTimer = null;
  el.addEventListener('touchstart', () => {
    longPressTimer = setTimeout(() => {
      el.classList.add('long-press');
      longPressTimer = null;
    }, 500);
  }, { passive: true });
  el.addEventListener('touchmove', () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    el.classList.remove('long-press');
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    } else {
      e.preventDefault();
      setTimeout(() => el.classList.remove('long-press'), 2000);
    }
  });

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    endJourney();
    closeSidebar();
    closeVideoPopup();
    clearRouteLine();
    document.querySelectorAll('.biz-marker.active, .flip-marker.active').forEach(m => m.classList.remove('active'));
    el.classList.add('active');
    if (hasStory) {
      openStoryViewer(business.id);
    } else {
      openVideoPopup(business);
    }
  });

  return el;
}

function openVideoPopup(business) {
  if (window.innerWidth <= 640) {
    const bar = document.getElementById('search-bar');
    if (bar) { bar.classList.remove('sb-expanded'); bar.classList.add('sb-collapsed'); bar.style.transform = ''; bar.style.transition = ''; }
  }
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay || !content) return;

  const catInfo = getCategoryInfo(business.category);
  const color = catInfo?.color || '#6366f1';
  const label = CAT_LABELS[business.category] || business.category;
  const subLabel = business.subcategory ? ` · ${business.subcategory}` : '';
  const videoId = getYouTubeId(business.video_url);

  let videoHtml = '';
  if (videoId) {
    videoHtml = `<div class="vp-video-wrap"><iframe src="https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0" allow="autoplay; encrypted-media" allowfullscreen></iframe></div>`;
  } else {
    videoHtml = `<div class="vp-video-placeholder">${__('video_none')}</div>`;
  }

  const hasStory = activeStories[business.id] && activeStories[business.id].is_active;
  const logoUrl = business.logo || '';
  const storyRingHtml = hasStory
    ? '<div class="story-ring-static"></div>'
    : '';
  const headerHtml = logoUrl
    ? '<div class="vp-header" style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">'
      + '<div class="vp-logo-wrap" style="position:relative;width:64px;height:64px;flex-shrink:0;">'
      + storyRingHtml
      + '<img src="' + escHtml(logoUrl) + '" alt="' + escHtml(business.name) + '" style="width:64px;height:64px;border-radius:50%;object-fit:contain;padding:10px;box-sizing:border-box;border:2px solid var(--glass-border);background:var(--input-bg);position:absolute;top:0;left:0;" />'
      + '</div>'
      + '<div style="flex:1;min-width:0;">'
      + '<div class="vp-cat" style="color:' + color + ';">' + label + subLabel + ' ' + (catInfo?.icon || '') + '</div>'
      + '<div class="vp-name" style="font-size:16px;"><span class="ls-dot' + (activeStories[business.id] ? ' ls-live' : '') + '"></span> ' + business.name + '</div>'
      + '<div class="vp-address" style="font-size:12px;">' + displayAddress(business) + '</div>'
      + '</div>'
      + '</div>'
    : '<div class="vp-cat" style="color:' + color + ';">' + label + subLabel + ' ' + (catInfo?.icon || '') + '</div>'
      + '<div class="vp-name"><span class="ls-dot' + (activeStories[business.id] ? ' ls-live' : '') + '"></span> ' + business.name + '</div>'
      + '<div class="vp-address">' + displayAddress(business) + '</div>';

  content.innerHTML = `
    ${headerHtml}
    ${videoHtml}
    <div id="vp-meta" class="vp-meta">${business.halal_score > 0 ? renderHalalBadge(business.halal_score, business.halal_badge) : ''}</div>
    ${business.description ? `<div class="vp-desc">${business.description}</div>` : ''}
    ${business.halal_reason ? `<div class="vp-halal-reason"><span class="vp-halal-label">${LANG === 'de' ? 'Warum wir Halal sind?' : 'Why We Are Halal?'}</span><p>${escHtml(business.halal_reason)}</p></div>` : ''}
    ${business.business_legal_type ? `<div class="vp-meta" style="margin-top:6px;"><span class="vp-legal-type">${escHtml(business.business_legal_type)}${business.business_legal_type_custom ? ' (' + escHtml(business.business_legal_type_custom) + ')' : ''}</span></div>` : ''}
    ${business.halal_score > 0 ? `<div class="halal-verified-note">${__('halal_compliance')} · ${business.halal_score.toFixed(1)}/5.0</div>` : ''}
    <button class="vp-route-btn" id="popup-route-btn">
      <i data-lucide="map-pin" style="width:16px;height:16px;"></i>
      ${__('route_show')}
    </button>
  `;

  if (typeof lucide !== 'undefined') lucide.createIcons();
  overlay.classList.add('show');
  loadPopupRating(business);

  // Logo click → story viewer
  if (hasStory) {
    const logoWrap = content.querySelector('.vp-logo-wrap');
    if (logoWrap) {
      logoWrap.style.cursor = 'pointer';
      logoWrap.addEventListener('click', (e) => {
        e.stopPropagation();
        closeVideoPopup();
        openStoryViewer(business.id);
      });
    }
  }

  const routeBtn = document.getElementById('popup-route-btn');
  if (routeBtn) {
    routeBtn.onclick = () => {
      closeVideoPopup();
      openSidebar(business);
    };
  }
}

function closeVideoPopup() {
  const overlay = document.getElementById('video-popup-overlay');
  if (overlay) overlay.classList.remove('show');
  const content = document.getElementById('video-popup-content');
  if (content) content.innerHTML = '';
  document.querySelectorAll('.halal-marker.active').forEach(m => m.classList.remove('active'));
}

async function loadPopupRating(business) {
  const metaEl = document.getElementById('vp-meta');
  if (!metaEl) return;
  try {
    const res = await fetch(`api/business-feedback.php?business_id=${business.id}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      let starsHtml = '';
      if (data.length > 0) {
        const avg = (data.reduce((s, f) => s + (f.rating || 3), 0) / data.length);
        const rounded = Math.round(avg);
        for (let i = 1; i <= 5; i++) {
          starsHtml += `<span class="vp-star ${i <= rounded ? 'filled' : ''}">★</span>`;
        }
      }
      const badgeHtml = business.halal_score > 0
        ? renderHalalBadge(business.halal_score, business.halal_badge)
        : '';
      metaEl.innerHTML = starsHtml + badgeHtml;
    }
  } catch {}
}

function addMarkers(businesses) {
  markers.forEach(m => m.remove());
  markers = [];

  businesses.forEach(b => {
    if (!b.longitude || !b.latitude) return;
    const el = createMarkerElement(b);
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([b.longitude, b.latitude])
      .addTo(map);
    marker._businessId = b.id;
    markers.push(marker);
  });
}

function setupSearch() {
  const input = document.getElementById('search-input');
  const filter = document.getElementById('category-filter');
  const subFilter = document.getElementById('subcategory-filter');
  const stateFilter = document.getElementById('state-filter');
  const cityFilter = document.getElementById('city-filter');
  if (input) {
    input.placeholder = __('search_placeholder');
    input.addEventListener('input', filterMarkers);
  }
  if (filter) {
    if (filter.options[0]) filter.options[0].textContent = __('search_all');
    filter.addEventListener('change', () => {
      populateSubcategoryFilter();
      filterMarkers();
    });
  }
  if (subFilter) {
    subFilter.addEventListener('change', filterMarkers);
  }
  if (stateFilter) {
    stateFilter.addEventListener('change', () => {
      populateCityFilter();
      filterMarkers();
    });
  }
  if (cityFilter) {
    cityFilter.addEventListener('change', () => {
      var cfVal = cityFilter.value;
      if (cfVal && cfVal !== 'all' && CITY_COORDS[cfVal]) {
        selectedLocation = { lat: CITY_COORDS[cfVal][1], lng: CITY_COORDS[cfVal][0], city: cfVal, source: 'manual' };
      } else if (!cfVal || cfVal === 'all') {
        selectedLocation = null;
      }
      filterMarkers();
      fetchWeather();
      flyToSelectedCity();
      if (cfVal && cfVal !== 'all') openListDrawer();
      retryPendingDrawer();
      if (eventsLoaded) {
        refreshEventMarkers();
        if (eventsDrawerOpen) renderEvents();
      }
    });
  }
}

function flyToSelectedCity() {
  const cityFilter = document.getElementById('city-filter');
  const city = cityFilter?.value;
  if (!city || city === 'all') return;
  const coords = CITY_COORDS[city];
  if (coords && map) {
    map.flyTo({ center: coords, zoom: 11, duration: 1500 });
  } else if (!coords) {
    console.warn('flyToSelectedCity: no coordinates found for city "' + city + '"');
  }
}

function populateStateFilter() {
  const sel = document.getElementById('state-filter');
  if (!sel) return;
  GERMAN_STATES.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.name; opt.textContent = s.name;
    sel.appendChild(opt);
  });
}

function populateCityFilter() {
  const stateSel = document.getElementById('state-filter');
  const citySel = document.getElementById('city-filter');
  if (!citySel) return;
  const stateName = stateSel?.value || 'all';
  citySel.innerHTML = '<option value="all">Stadt</option>';
  if (stateName === 'all') { citySel.disabled = true; return; }
  const found = GERMAN_STATES.find(s => s.name === stateName);
  if (!found) { citySel.disabled = true; return; }
  citySel.disabled = false;
  found.cities.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    citySel.appendChild(opt);
  });
}

function populateCategoryFilter() {
  const filter = document.getElementById('category-filter');
  if (!filter) return;
  CATEGORIES.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = CAT_LABELS[c.id] || c.id;
    filter.appendChild(opt);
  });
}

function populateSubcategoryFilter() {
  const filter = document.getElementById('category-filter');
  const subFilter = document.getElementById('subcategory-filter');
  if (!subFilter) return;
  const catId = filter?.value || 'all';
  subFilter.innerHTML = `<option value="all">${__('subcat_all')}</option>`;
  if (catId === 'all') { subFilter.disabled = true; return; }
  const subs = CAT_SUBCATS[catId] || [];
  if (subs.length === 0) { subFilter.disabled = true; return; }
  subFilter.disabled = false;
  subs.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s;
    subFilter.appendChild(opt);
  });
}

function filterMarkers() {
  drawerDismissed = false;
  const input = document.getElementById('search-input');
  const filter = document.getElementById('category-filter');
  const subFilter = document.getElementById('subcategory-filter');
  const stateFilter = document.getElementById('state-filter');
  const cityFilter = document.getElementById('city-filter');
  const q = (input?.value || '').toLowerCase().trim();
  const cat = filter?.value || 'all';
  const sub = subFilter?.value || 'all';
  const state = stateFilter?.value || 'all';
  const city = cityFilter?.value || 'all';

  const selCoords = getSelectedCoords();

  markers.forEach(m => {
    const biz = allBusinesses.find(b => b.id === m._businessId);
    if (!biz) { m.getElement().style.display = 'none'; return; }

    const searchStr = [
      biz.name, biz.street, biz.house_number, biz.postal_code,
      biz.city, biz.address, biz.shop_name, biz.description, biz.subcategory
    ].filter(Boolean).join(' ').toLowerCase();

    const matchSearch = !q || searchStr.includes(q);
    const matchCat = cat === 'all' || biz.category === cat;
    const matchSub = sub === 'all' || biz.subcategory === sub;
    const matchState = state === 'all' || (biz.state || '') === state;
    var matchCity = city === 'all';
    if (!matchCity) {
      // Exact city name match
      if ((biz.city || '') === city) matchCity = true;
      // Radius-based fallback
      else if (selCoords && biz.latitude && biz.longitude) {
        var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(biz.latitude), parseFloat(biz.longitude));
        if (d <= RADIUS_KM) matchCity = true;
      }
    }
    m.getElement().style.display = (matchSearch && matchCat && matchSub && matchState && matchCity) ? '' : 'none';
  });
  if (eventsLoaded) refreshEventMarkers();
  renderSponsoredCards();
  renderBusinessList();
}

function setupBackdrop() {
  const backdrop = document.getElementById('sidebar-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', closeSidebar);
  }
}

function setupThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const current = getAutoTheme();
  btn.innerHTML = current === 'dark' ? '<i data-lucide="sun" style="width:16px;height:16px;"></i>' : '<i data-lucide="moon" style="width:16px;height:16px;"></i>';
  if (typeof lucide !== 'undefined') lucide.createIcons();
  btn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('halal_theme', newTheme);
    btn.innerHTML = newTheme === 'dark' ? '<i data-lucide="sun" style="width:16px;height:16px;"></i>' : '<i data-lucide="moon" style="width:16px;height:16px;"></i>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
    if (map) {
      map.setStyle(CONFIG.styles[newTheme]);
    }
  });
}

function setupVideoPopup() {
  const overlay = document.getElementById('video-popup-overlay');
  const closeBtn = document.getElementById('video-popup-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeVideoPopup);
  }
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeVideoPopup();
    });
  }
}

function displayAddress(business) {
  const parts = [];
  if (business.shop_name && business.shop_name !== business.name) parts.push(business.shop_name);
  const addr = formatAddress(business);
  if (addr) parts.push(addr);
  return parts.join('<br>') || (business.address || '');
}

async function geocodeAddress(query) {
  if (!query.trim()) return null;
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&countrycodes=de`;
  try {
    const res = await fetch(url, { headers: { 'Accept-Language': 'de' } });
    const data = await res.json();
    if (data && data[0]) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        label: data[0].display_name.split(',')[0]
      };
    }
  } catch {}
  return null;
}

async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;
  try {
    const res = await fetch(url, { headers: { 'Accept-Language': 'de' } });
    const data = await res.json();
    if (data && data.display_name) {
      const parts = data.display_name.split(',');
      const street = [parts[0], parts[1]].filter(Boolean).map(s => s.trim()).join(', ');
      return street || data.display_name;
    }
  } catch {}
  return null;
}

function clearRouteLine() {
  if (map && map.getSource('route-line')) {
    map.getSource('route-line').setData({ type: 'FeatureCollection', features: [] });
  }
}

function openSidebar(business) {
  endJourney();
  activeBusinessId = business.id;
  lastActiveBusiness = business;
  currentDestName = business.name;
  const sidebar = document.getElementById('sidebar');
  const content = document.getElementById('sidebar-content');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar || !content) return;

  const isMosque = business.subcategory === 'Mosques';
  const catInfo = getCategoryInfo(business.category);
  const color = catInfo?.color || '#6366f1';
  const catLabel = CAT_LABELS[business.category] || business.category;
  const subLabel = business.subcategory ? `<span class="halal-sb-subcategory">${business.subcategory}</span>` : '';
  const addrHtml = displayAddress(business);

  if (!originLocation) originLocation = { coords: CONFIG.center, label: __('origin_detecting') };
  const originLabel = originLocation.label;

  const catIconHtml = isMosque
    ? '<svg class="moon-icon-svg" viewBox="0 0 20 20" width="14" height="14" style="margin-right:4px;"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>'
    : '';
  const catDisplay = isMosque ? __('mosque_category') : `${catLabel}${subLabel}`;

  const prayerSection = isMosque ? `
    <div style="border-top:1px solid var(--glass-border);margin:16px 0 14px;"></div>
    <div class="mosque-prayer-title">
      <svg class="moon-icon-svg" viewBox="0 0 20 20" width="16" height="16"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
      ${__('prayer_times')}
    </div>
    <div id="mosque-prayer-times" class="mosque-prayer-times"></div>
  ` : '';

  content.innerHTML = `
    <button id="sidebar-close-btn" class="halal-sb-close" aria-label="Close"><i data-lucide="x" style="width:18px;height:18px;"></i></button>
    <div class="halal-sb-cover${!business.thumbnail_image_url ? ' halal-sb-cover-placeholder' : ''}">
      ${business.thumbnail_image_url
        ? `<img src="${business.thumbnail_image_url}" alt="" class="halal-sb-cover-img" />`
        : '<div class="halal-sb-cover-placeholder-icon"><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="var(--text-muted)" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>'}
      ${business.logo
        ? `<div class="halal-sb-cover-logo${activeStories[business.id] ? ' has-story' : ''}" id="sb-cover-logo">
            ${activeStories[business.id] ? '<div class="story-ring-static" style="border-radius:10px;"></div>' : ''}
            <img src="${business.logo}" alt="" class="halal-sb-cover-logo-img" />
          </div>`
        : ''}
    </div>
    <div class="halal-sb-category" style="color:${isMosque ? 'var(--accent)' : color};display:flex;align-items:center;gap:4px;">${catIconHtml}${catDisplay}</div>
    <h2 class="halal-sb-name"><span class="ls-dot${activeStories[business.id] ? ' ls-live' : ''}"></span>${business.name}</h2>
    <div class="halal-sb-address">${addrHtml}</div>
    ${business.halal_score > 0 ? '<div style="margin:0 0 8px;">' + renderHalalBadge(business.halal_score, business.halal_badge) + '</div>' : ''}
    ${business.description ? `<p class="halal-sb-desc">${business.description}</p>` : ''}
    ${business.website ? `<a href="${business.website}" target="_blank" class="halal-sb-link">${business.website}</a>` : ''}
    ${business.halal_reason ? `<div class="halal-sb-halal"><span class="halal-sb-halal-label">${LANG === 'de' ? 'Warum wir Halal sind?' : 'Why We Are Halal?'}</span><p>${escHtml(business.halal_reason)}</p></div>` : ''}
    ${prayerSection}

    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('origin_title')}</div>
      <div class="halal-sb-origin">
        <div class="halal-sb-origin-row">
          <input type="text" id="origin-input" class="halal-sb-origin-input" placeholder="${__('origin_placeholder')}" value="${originLabel !== __('origin_mine') ? originLabel : ''}" />
          <button id="origin-set-btn" class="halal-sb-origin-btn">${__('origin_set')}</button>
          <button id="origin-locate-btn" class="halal-sb-origin-btn icon-btn" title="${__('origin_mine')}"><i data-lucide="map-pin" style="width:14px;height:14px;"></i></button>
        </div>
        <div id="origin-current" class="halal-sb-origin-current"><span class="halal-sb-origin-dot"></span>${originLabel}</div>
      </div>
    </div>

    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('directions_title')}</div>
      <div class="halal-sb-modes">
        ${MODES.map(m => `
          <button class="halal-mode-btn" data-mode="${m.id}">
            <i data-lucide="${m.icon}" class="mode-icon" style="width:16px;height:16px;"></i>
            ${m.label}
          </button>
        `).join('')}
      </div>
      <div id="distance-result"></div>
    </div>

    <div class="halal-sb-section">
      <div id="halal-photo-section" class="halal-photo-section"></div>
    </div>

    <div class="halal-sb-section">
      <div id="halal-feedback-section" class="halal-feedback-section"></div>
    </div>
  `;
  if (typeof lucide !== 'undefined') lucide.createIcons();

  const closeBtn = document.getElementById('sidebar-close-btn');
  if (closeBtn) closeBtn.onclick = closeSidebar;

  // Sidebar logo click → story viewer
  if (activeStories[business.id]) {
    const coverLogo = document.getElementById('sb-cover-logo');
    if (coverLogo) {
      coverLogo.addEventListener('click', (e) => {
        e.stopPropagation();
        closeSidebar();
        setListState('collapsed');
        openStoryViewer(business.id);
      });
    }
  }

  wireOriginInputs(business.latitude, business.longitude);
  wireModeButtons(business.latitude, business.longitude);

  if (isMosque) renderMosquePrayerTimes();

  if (!originLocation) {
    const dr = document.getElementById('distance-result');
    if (dr) dr.innerHTML = `<div class="halal-sb-loading">${__('origin_detecting')}</div>`;
  } else {
    const invalidLabels = [__('origin_unknown'), __('origin_detecting'), __('geo_unsupported'), __('geo_failed')];
    if (!invalidLabels.includes(originLocation.label)) {
      const firstMode = document.querySelector('.halal-mode-btn');
      if (firstMode) {
        firstMode.classList.add('active');
        calculateDistance(firstMode.dataset.mode, business.latitude, business.longitude);
      }
    }
  }

  sidebar.style.zIndex = '28';
  sidebar.classList.add('open');
  document.body.classList.add('sidebar-open');
  if (backdrop) backdrop.classList.add('show');

  const searchBar = document.getElementById('search-bar');
  if (searchBar && window.innerWidth <= 640) searchBar.style.zIndex = '1';

  map.flyTo({ center: [business.longitude, business.latitude], zoom: 15, duration: 1200 });

  renderPhotoCarousel(business);
  renderFeedbackSection(business);
}

function wireOriginInputs(destLat, destLng) {
  const input = document.getElementById('origin-input');
  const setBtn = document.getElementById('origin-set-btn');
  const locateBtn = document.getElementById('origin-locate-btn');

  const setOriginLabel = (label) => {
    const el = document.getElementById('origin-current');
    if (el) el.innerHTML = `<span class="halal-sb-origin-dot"></span>${label}`;
  };

  const recalcIfActive = () => {
    const active = document.querySelector('.halal-mode-btn.active');
    if (active) {
      calculateDistance(active.dataset.mode, destLat, destLng);
    } else {
      const dr = document.getElementById('distance-result');
      if (dr) dr.innerHTML = `<div class="halal-sb-loading">${__('origin_updated')}</div>`;
    }
  };

  if (locateBtn) {
    const sidebarDoLocate = () => {
      if (!navigator.geolocation) { alert(__('geo_unsupported')); return; }
      locateBtn.disabled = true;
      locateBtn.innerHTML = '<i data-lucide="loader" style="width:14px;height:14px;animation:spin 1s linear infinite;"></i>';
      if (typeof lucide !== 'undefined') lucide.createIcons();
      updateLocationUI('loading');
      let finished = false;
      const done = (pos) => {
        if (finished) return;
        finished = true;
        if (!pos) {
          updateLocationUI('failed');
          alert(__('geo_failed'));
          locateBtn.disabled = false;
          locateBtn.innerHTML = '<i data-lucide="map-pin" style="width:14px;height:14px;"></i>';
          if (typeof lucide !== 'undefined') lucide.createIcons();
          return;
        }
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        originLocation = { coords: [lng, lat], label: __('origin_mine') };
        userLocation = [lng, lat];
        updateUserLocationMarker(lat, lng);
        if (input) input.value = '';
        updateLocationUI('active');
        reverseGeocode(lat, lng).then(addr => {
          if (addr) {
            originLocation.label = addr;
            const currentEl = document.getElementById('origin-current');
            if (currentEl) currentEl.innerHTML = `<span class="halal-sb-origin-dot"></span>${addr}`;
            updateLocationUI('active', addr);
          }
        });
        setOriginLabel(__('origin_mine'));
        locateBtn.disabled = false;
        locateBtn.innerHTML = '<i data-lucide="map-pin" style="width:14px;height:14px;"></i>';
        if (typeof lucide !== 'undefined') lucide.createIcons();
        recalcIfActive();
      };
      let sbTimedOut = false;
      const hbTimer = setTimeout(() => { sbTimedOut = true; locateGPS_fallback(); }, 10000);
      const trySBWiFi = () => {
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => { clearTimeout(hbTimer); done(pos); },
            () => { if (!sbTimedOut) { clearTimeout(hbTimer); locateGPS_fallback(); } },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 180000 }
          );
        } catch (e) { if (!sbTimedOut) { clearTimeout(hbTimer); locateGPS_fallback(); } }
      };
      const locateGPS_fallback = () => {
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => { done(pos); },
            () => { done(null); },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
          );
        } catch (e) { done(null); }
      };
      trySBWiFi();
    };
    locateBtn.onclick = sidebarDoLocate;
  }

  const doGeocode = async () => {
    if (!input || !input.value.trim()) return;
    setBtn.disabled = true;
    setBtn.innerHTML = '<i data-lucide="loader" style="width:12px;height:12px;animation:spin 1s linear infinite;"></i>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
    const result = await geocodeAddress(input.value);
    setBtn.disabled = false;
    setBtn.textContent = __('origin_set');
    if (result) {
      originLocation = { coords: [result.lng, result.lat], label: result.label };
      setOriginLabel(result.label);
      recalcIfActive();
    } else {
      alert(__('geo_not_found'));
    }
  };

  if (setBtn) setBtn.onclick = doGeocode;
  if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doGeocode(); });
}

function wireModeButtons(destLat, destLng) {
  document.querySelectorAll('.halal-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.halal-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      calculateDistance(btn.dataset.mode, destLat, destLng);
    });
  });
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) { sidebar.classList.remove('open'); sidebar.style.zIndex = ''; }
  document.body.classList.remove('sidebar-open');
  if (backdrop) backdrop.classList.remove('show');
  document.querySelectorAll('.halal-marker.active').forEach(m => m.classList.remove('active'));
  document.querySelectorAll('.mosque-marker.active').forEach(m => m.classList.remove('active'));

  const searchBar = document.getElementById('search-bar');
  if (searchBar) searchBar.style.zIndex = '30';
}

function renderMosquePrayerTimes() {
  const container = document.getElementById('mosque-prayer-times');
  if (!container) return;
  if (!prayerData) {
    container.innerHTML = `<div style="color:var(--text-secondary);font-size:12px;">${LANG === 'de' ? 'Wird geladen...' : 'Loading...'}</div>`;
    return;
  }
  const labels = [
    { key: 'Fajr', label: 'Fajr' },
    { key: 'Sunrise', label: LANG === 'de' ? 'Sonnenaufgang' : 'Sunrise' },
    { key: 'Dhuhr', label: 'Dhuhr' },
    { key: 'Asr', label: 'Asr' },
    { key: 'Maghrib', label: 'Maghrib' },
    { key: 'Isha', label: 'Isha' },
  ];
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  let nextIdx = -1;
  labels.forEach((p, i) => {
    if (nextIdx >= 0) return;
    const timeStr = prayerData[p.key];
    if (!timeStr) return;
    const [h, m] = timeStr.split(':').map(Number);
    const d = new Date(today);
    d.setHours(h, m, 0, 0);
    if (d > now) nextIdx = i;
  });

  let html = '';
  labels.forEach((p, i) => {
    const time = prayerData[p.key] ? prayerData[p.key].slice(0, 5) : '--:--';
    const cls = i === nextIdx ? 'prayer-row current-prayer' : 'prayer-row';
    html += `<div class="${cls}"><span>${p.label}</span><span>${time}</span></div>`;
  });
  container.innerHTML = html;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSidebar();
    closeVideoPopup();
    closePhotoViewer();
    document.getElementById('nav-redirect-overlay')?.classList.remove('show');
  }
});

const AVG_SPEEDS = {
  walk: 5,
  bicycle: 15,
  scooter: 25,
  taxi: 30,
  bus: 20,
  train: 40,
};

async function calculateDistance(modeId, destLat, destLng) {
  const resultEl = document.getElementById('distance-result');
  if (!resultEl) return;

  const mode = MODES.find(m => m.id === modeId);
  if (!mode) return;

  if (!originLocation) {
    resultEl.innerHTML = `<div class="halal-sb-loading">${__('origin_detecting')}</div>`;
    return;
  }

  const origin = originLocation.coords;
  const dest = [destLng, destLat];

  // Train & bus: estimate distance via OSRM driving, then show journey button
  const useOsrm = mode.osrm;
  if (!useOsrm) {
    resultEl.innerHTML = `<div class="halal-sb-loading">${__('distance_calculating')}</div>`;
    return;
  }

  const url = `${OSRM_BASE}/${useOsrm}/${origin[0]},${origin[1]};${dest[0]},${dest[1]}?overview=full&geometries=geojson&steps=true`;

  resultEl.innerHTML = `<div class="halal-sb-loading">${__('distance_calculating')}</div>`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes || !data.routes[0]) {
      resultEl.innerHTML = `<div class="halal-sb-error">${__('distance_not_found')}</div>`;
      return;
    }

    const route = data.routes[0];
    navRouteData = route;
    const steps = route.legs?.[0]?.steps || [];
    const hasSteps = steps.length > 0;
    const distKm = (route.distance / 1000).toFixed(1);
    const speed = AVG_SPEEDS[modeId] || 15;
    const durationMin = Math.round((route.distance / 1000) / speed * 60);

    if (map) {
      if (!map.getSource('route-line')) {
        try {
          map.addSource('route-line', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'route-line-layer',
            type: 'line',
            source: 'route-line',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '#3b82f6',
              'line-width': 4,
              'line-opacity': 0.85
            }
          });
        } catch (e) {}
      }
      if (map.getSource('route-line')) {
        map.getSource('route-line').setData({
          type: 'Feature',
          properties: {},
          geometry: route.geometry
        });
        const bounds = new maplibregl.LngLatBounds();
        bounds.extend(origin);
        bounds.extend(dest);
        map.fitBounds(bounds, { padding: 100, duration: 1000 });
      }
    }

    const isJourneyActive = journeyActive && journeyMode === modeId;

    resultEl.innerHTML = `
      <div class="halal-sb-success">
        <i data-lucide="${mode.icon}" width="14" height="14" style="vertical-align:middle;"></i>
        <strong>${mode.label}:</strong> ${distKm} km · ${durationMin} min
      </div>
      ${isJourneyActive
        ? `<button class="journey-btn journey-end-btn" id="journey-end-btn">
            <i data-lucide="x-circle" style="width:16px;height:16px;"></i>
            ${__('end_journey')}
          </button>`
        : `<button class="journey-btn journey-start-btn" id="journey-start-btn">
            <i data-lucide="navigation" style="width:16px;height:16px;"></i>
            ${__('start_journey')}
          </button>`
      }
    `;
    if (typeof lucide !== 'undefined') lucide.createIcons();

    const startBtn = document.getElementById('journey-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        startJourney(modeId, destLat, destLng, currentDestName);
      });
    }
    const endBtn = document.getElementById('journey-end-btn');
    if (endBtn) {
      endBtn.addEventListener('click', endJourney);
    }
  } catch {
    resultEl.innerHTML = `<div class="halal-sb-error">${__('distance_error')}</div>`;
  }
}

function startJourney(modeId, destLat, destLng, destName) {
  if (!originLocation) return;

  const isTransit = modeId === 'taxi' || modeId === 'bus' || modeId === 'train';

  if (isTransit) {
    showNavRedirectPopup(modeId, destLat, destLng);
    return;
  }

  journeyActive = true;
  journeyMode = modeId;
  journeyDestination = [destLng, destLat];
  journeyDestName = destName || currentDestName || '';

  const resultEl = document.getElementById('distance-result');

  const distSuccess = document.querySelector('#distance-result .halal-sb-success');
  if (distSuccess) {
    const txt = distSuccess.textContent || '';
    const kmMatch = txt.match(/([\d.]+)\s*km/);
    journeyDistKm = kmMatch ? parseFloat(kmMatch[1]) : 0;
    const minMatch = txt.match(/(\d+)\s*min/);
    journeyDurationMin = minMatch ? parseInt(minMatch[1]) : 0;
  }

  // Init nav state from OSRM route data
  if (navRouteData && navRouteData.legs?.[0]?.steps) {
    navSteps = navRouteData.legs[0].steps;
    navStepIndex = 0;
    navTotalDist = navRouteData.distance || 0;
    navTotalDuration = navRouteData.duration || 0;
    navRemainingDist = navRouteData.distance || 0;
    navRemainingDuration = navRouteData.duration || 0;
    navSegmentProgress = 0;
  } else {
    navSteps = [];
    navStepIndex = 0;
    navTotalDist = 0;
    navTotalDuration = 0;
    navRemainingDist = 0;
    navRemainingDuration = 0;
  }

  addDestinationMarker(destLat, destLng);
  createNavPanel(modeId);
  showJourneyFAB();

  if (!userLocationWatched) {
    locateUser();
  }
}

function showJourneyInfo(modeId) {
  // Overridden by nav panel - kept as no-op for compatibility
}

function endJourney() {
  journeyActive = false;
  journeyMode = null;
  journeyDestination = null;
  journeyDestName = '';
  journeyDistKm = 0;
  journeyDurationMin = 0;

  navRouteData = null;
  navSteps = [];
  navStepIndex = 0;
  navTotalDist = 0;
  navTotalDuration = 0;
  navRemainingDist = 0;
  navRemainingDuration = 0;
  navSegmentProgress = 0;
  navIsSpeaking = false;

  clearRouteLine();
  removeDestinationMarker();
  hideJourneyFAB();
  destroyNavPanel();
  removeArrowMarker();

  const resultEl = document.getElementById('distance-result');
  if (resultEl) resultEl.innerHTML = '';

  document.querySelectorAll('.halal-mode-btn').forEach(b => b.classList.remove('active'));
}

function showJourneyFAB() {
  const fab = document.getElementById('journey-cancel-fab');
  if (fab) fab.style.display = '';
}

function hideJourneyFAB() {
  const fab = document.getElementById('journey-cancel-fab');
  if (fab) fab.style.display = 'none';
}

function setupJourneyFAB() {
  const fab = document.getElementById('journey-cancel-fab');
  if (fab) {
    fab.addEventListener('click', () => {
      endJourney();
      const sidebar = document.getElementById('sidebar');
      if (sidebar && sidebar.classList.contains('open')) {
        closeSidebar();
      }
    });
  }
}

function addDestinationMarker(lat, lng) {
  removeDestinationMarker();
  const el = document.createElement('div');
  el.innerHTML = '<svg width="34" height="34" viewBox="0 0 34 34" fill="none"><path d="M17 2C10.9 2 6 6.9 6 13c0 9 11 19 11 19s11-10 11-19c0-6.1-4.9-11-11-11z" fill="#ef4444"/><circle cx="17" cy="13" r="5.5" fill="#fff"/><circle cx="17" cy="13" r="2.5" fill="#ef4444"/></svg>';
  el.style.cssText = 'cursor:pointer;';
  destinationMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
    .setLngLat([lng, lat])
    .addTo(map);
}

function removeDestinationMarker() {
  if (destinationMarker) {
    destinationMarker.remove();
    destinationMarker = null;
  }
}

function showNavRedirectPopup(modeId, destLat, destLng) {
  const overlay = document.getElementById('nav-redirect-overlay');
  if (!overlay) return;

  const titleEl = document.getElementById('nav-redirect-title');
  const msgEl = document.getElementById('nav-redirect-message');
  const acceptBtn = document.getElementById('nav-redirect-accept');
  const cancelBtn = document.getElementById('nav-redirect-cancel');
  if (titleEl) titleEl.textContent = __('redirect_title');
  if (msgEl) msgEl.textContent = __('redirect_message');
  if (acceptBtn) acceptBtn.textContent = __('redirect_accept');
  if (cancelBtn) cancelBtn.textContent = __('redirect_cancel');

  if (typeof lucide !== 'undefined') lucide.createIcons();
  overlay.classList.add('show');

  const cleanup = () => {
    overlay.classList.remove('show');
    acceptBtn.removeEventListener('click', onAccept);
    cancelBtn.removeEventListener('click', onCancel);
  };

  const onAccept = () => {
    cleanup();
    if (!originLocation) return;
    const origin = originLocation.coords;
    let travelMode = 'driving';
    if (modeId === 'bus' || modeId === 'train') travelMode = 'transit';
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin[1]},${origin[0]}&destination=${destLat},${destLng}&travelmode=${travelMode}`;
    window.open(url, '_blank');
  };

  const onCancel = () => {
    cleanup();
  };

  acceptBtn.addEventListener('click', onAccept);
  cancelBtn.addEventListener('click', onCancel);
}

// === Full Turn-by-Turn Navigation ===

function createNavPanel(modeId) {
  destroyNavPanel();
  const el = document.createElement('div');
  el.id = 'nav-panel';
  el.className = 'nav-panel';
  el.innerHTML = `
    <div class="nav-panel-header">
      <div class="nav-panel-dest">${escHtml(journeyDestName)}</div>
      <div class="nav-panel-mode" id="nav-panel-mode"></div>
    </div>
    <div class="nav-panel-instruction" id="nav-panel-instruction">
      <div class="nav-panel-step-text">${LANG === 'de' ? 'Route berechnet' : 'Route calculated'}</div>
      <div class="nav-panel-step-dist" id="nav-panel-step-dist"></div>
    </div>
    <div class="nav-panel-progress" id="nav-panel-progress">
      <div class="nav-panel-progress-bar" id="nav-panel-progress-bar"></div>
    </div>
    <div class="nav-panel-stats">
      <div class="nav-panel-stat">
        <span class="nav-panel-stat-label">${__('nav_distance_remaining')}</span>
        <span class="nav-panel-stat-value" id="nav-panel-dist-remaining">--</span>
      </div>
      <div class="nav-panel-stat">
        <span class="nav-panel-stat-label">${__('nav_eta')}</span>
        <span class="nav-panel-stat-value" id="nav-panel-eta">--</span>
      </div>
    </div>
    <div class="nav-panel-controls">
      <button class="nav-panel-btn" id="nav-mute-btn" title="${__('nav_mute')}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
      </button>
      <button class="nav-panel-btn nav-panel-stop" id="nav-stop-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/></svg>
        ${__('nav_stop')}
      </button>
    </div>
  `;
  document.body.appendChild(el);

  const mode = MODES.find(m => m.id === modeId);
  const modeLabel = mode ? mode.label : modeId;
  const modeIcon = mode ? mode.icon : 'navigation';
  document.getElementById('nav-panel-mode').innerHTML =
    `<i data-lucide="${modeIcon}" style="width:14px;height:14px;"></i> ${modeLabel}`;
  if (typeof lucide !== 'undefined') lucide.createIcons();

  document.getElementById('nav-stop-btn').onclick = endJourney;
  const muteBtn = document.getElementById('nav-mute-btn');
  muteBtn.onclick = () => {
    navVoiceMuted = !navVoiceMuted;
    muteBtn.innerHTML = navVoiceMuted
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    muteBtn.title = navVoiceMuted ? __('nav_unmute') : __('nav_mute');
  };

  updateNavPanel();
  if (navSteps.length > 0) {
    speakStep(0);
  }
}

function destroyNavPanel() {
  if (navPanel) {
    navPanel.remove();
    navPanel = null;
  }
  const existing = document.getElementById('nav-panel');
  if (existing) existing.remove();
  removeArrowMarker();
}

function updateNavPanel() {
  const instructionEl = document.getElementById('nav-panel-instruction');
  const stepDistEl = document.getElementById('nav-panel-step-dist');
  const distRemainingEl = document.getElementById('nav-panel-dist-remaining');
  const etaEl = document.getElementById('nav-panel-eta');
  const progressBar = document.getElementById('nav-panel-progress-bar');

  if (!instructionEl) return;

  // Current step instruction
  if (navSteps.length > 0 && navStepIndex < navSteps.length) {
    const step = navSteps[navStepIndex];
    const stepText = getStepText(step, navStepIndex);
    instructionEl.querySelector('.nav-panel-step-text').textContent = stepText;
    const stepDist = step.distance || 0;
    const stepDistText = stepDist >= 1000
      ? (stepDist / 1000).toFixed(1) + ' km'
      : Math.round(stepDist) + ' m';
    if (stepDistEl) stepDistEl.textContent = stepDistText;
  }

  // Remaining distance
  if (distRemainingEl) {
    const distKm = (navRemainingDist / 1000);
    distRemainingEl.textContent = distKm >= 1 ? distKm.toFixed(1) + ' km' : Math.round(navRemainingDist) + ' m';
  }

  // ETA
  if (etaEl) {
    const now = new Date();
    const speed = AVG_SPEEDS[journeyMode] || 15;
    const remainingMin = speed > 0 ? Math.round((navRemainingDist / 1000) / speed * 60) : 0;
    const eta = new Date(now.getTime() + remainingMin * 60000);
    etaEl.textContent = eta.toLocaleTimeString(LANG === 'de' ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  }

  // Progress bar
  if (progressBar && navTotalDist > 0) {
    const pct = Math.max(0, Math.min(100, ((navTotalDist - navRemainingDist) / navTotalDist) * 100));
    progressBar.style.width = pct + '%';
  }
}

function getStepText(step, index) {
  const t = step.maneuver?.type || 'unknown';
  const m = step.maneuver?.modifier || '';
  const name = step.name || '';
  const isDe = LANG === 'de';

  if (t === 'depart') {
    const dir = getBearingName(step.maneuver?.bearing_after || 0);
    return isDe
      ? (dir ? `Richtung ${dir} ${name ? `auf ${name}` : ''}` : `${name ? `Auf ${name} starten` : 'Starten'}`)
      : (dir ? `Head ${dir}${name ? ` on ${name}` : ''}` : `Start${name ? ` on ${name}` : ''}`);
  }
  if (t === 'arrive') {
    const side = m === 'right' ? (isDe ? '(rechte Seite)' : '(right side)')
      : m === 'left' ? (isDe ? '(linke Seite)' : '(left side)') : '';
    return isDe ? `Angekommen${side ? ' ' + side : ''}` : `Arrived${side ? ' ' + side : ''}`;
  }
  if (t === 'turn' || t === 'end of road') {
    const dir = m === 'left' ? (isDe ? 'Links' : 'Left')
      : m === 'right' ? (isDe ? 'Rechts' : 'Right')
      : m === 'straight' ? (isDe ? 'Geradeaus' : 'Straight')
      : m === 'sharp left' ? (isDe ? 'Scharf links' : 'Sharp left')
      : m === 'sharp right' ? (isDe ? 'Scharf rechts' : 'Sharp right')
      : m === 'slight left' ? (isDe ? 'Leicht links' : 'Slight left')
      : m === 'slight right' ? (isDe ? 'Leicht rechts' : 'Slight right')
      : m === 'uturn' ? (isDe ? 'Wenden' : 'U-turn')
      : m;
    return isDe
      ? `${dir} abbiegen${name ? ` auf ${name}` : ''}`
      : `Turn ${dir.toLowerCase()}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'continue' || t === 'new name') {
    return isDe
      ? `Geradeaus${name ? ` auf ${name}` : ''}`
      : `Continue straight${name ? ` on ${name}` : ''}`;
  }
  if (t === 'roundabout' || t === 'rotary') {
    const exit = step.maneuver?.exit || 1;
    return isDe
      ? `In den Kreisverkehr, ${exit}. Ausfahrt${name ? ` auf ${name}` : ''}`
      : `Enter roundabout, exit ${exit}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'fork') {
    const dir = m === 'left' ? (isDe ? 'links' : 'left') : (isDe ? 'rechts' : 'right');
    return isDe
      ? `Links halten${name ? ` auf ${name}` : ''}`
      : `Keep ${dir}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'merge') {
    return isDe
      ? `Einfädeln${name ? ` auf ${name}` : ''}`
      : `Merge${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'ramp') {
    const dir = m === 'left' ? (isDe ? 'links' : 'left') : (isDe ? 'rechts' : 'right');
    return isDe
      ? `Auffahrt ${dir}s nehmen${name ? ` auf ${name}` : ''}`
      : `Take the ramp ${dir}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'notification') {
    return name || (isDe ? 'Hinweis' : 'Note');
  }
  return name || (isDe ? 'Weiter' : 'Continue');
}

function getBearingName(degrees) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(degrees / 45) % 8;
  const names = {
    de: ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'],
    en: ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest']
  };
  return (names[LANG] || names.en)[idx];
}

function speakStep(stepIndex) {
  if (navVoiceMuted || navIsSpeaking || stepIndex >= navSteps.length) return;

  const step = navSteps[stepIndex];
  if (!step) return;
  if (stepIndex === navSteps.length - 1 && step.maneuver?.type === 'arrive') {
    speak(__('voice_arrive'));
    return;
  }

  const t = step.maneuver?.type || 'unknown';
  const m = step.maneuver?.modifier || '';
  const name = step.name || '';
  const dist = step.distance || 0;
  const isDe = LANG === 'de';

  // For first step (depart), just say direction
  if (t === 'depart') {
    const dir = getBearingName(step.maneuver?.bearing_after || 0);
    const text = isDe
      ? `${__('voice_head')} ${dir}${name ? ` ${__('voice_onto')} ${name}` : ''}`
      : `${__('voice_head')} ${dir}${name ? ` ${__('voice_onto')} ${name}` : ''}`;
    speak(text);
    return;
  }

  // Build instruction from step ahead
  const distText = dist >= 1000
    ? `${(dist / 1000).toFixed(1)} ${__('voice_km')}`
    : `${Math.round(dist)} ${__('voice_meters')}`;

  let dirText = '';
  if (t === 'turn' || t === 'end of road') {
    if (m === 'left') dirText = __('voice_turn_left');
    else if (m === 'right') dirText = __('voice_turn_right');
    else if (m === 'straight') dirText = __('voice_continue');
    else if (m === 'sharp left') dirText = isDe ? 'Scharf links abbiegen' : 'Turn sharp left';
    else if (m === 'sharp right') dirText = isDe ? 'Scharf rechts abbiegen' : 'Turn sharp right';
    else if (m === 'slight left') dirText = isDe ? 'Leicht links abbiegen' : 'Turn slight left';
    else if (m === 'slight right') dirText = isDe ? 'Leicht rechts abbiegen' : 'Turn slight right';
    else if (m === 'uturn') dirText = isDe ? 'Wenden Sie' : 'Make a U-turn';
    else dirText = __('voice_turn_left');
  } else if (t === 'continue' || t === 'new name') {
    dirText = __('voice_continue');
  } else if (t === 'roundabout' || t === 'rotary') {
    const exit = step.maneuver?.exit || 1;
    dirText = isDe
      ? `${__('voice_roundabout')}, ${exit}. Ausfahrt`
      : `${__('voice_roundabout')}, exit ${exit}`;
  } else if (t === 'fork') {
    dirText = isDe
      ? (m === 'left' ? 'Links halten' : 'Rechts halten')
      : (m === 'left' ? 'Keep left' : 'Keep right');
  } else {
    dirText = __('voice_continue');
  }

  const fullText = isDe
    ? `${dirText} ${__('voice_in')} ${distText}${name ? ` ${__('voice_onto')} ${name}` : ''}`
    : `${dirText} ${__('voice_in')} ${distText}${name ? ` ${__('voice_onto')} ${name}` : ''}`;

  speak(fullText);
}

function speak(text) {
  if (navVoiceMuted || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LANG === 'de' ? 'de-DE' : 'en-US';
  utterance.rate = 0.9;
  utterance.pitch = 1.0;
  navIsSpeaking = true;
  utterance.onend = () => { navIsSpeaking = false; };
  utterance.onerror = () => { navIsSpeaking = false; };
  speechSynthesis.speak(utterance);
}

function updateNavProgress(lng, lat, heading) {
  if (!journeyActive || !navRouteData || navSteps.length === 0) return;

  const dest = journeyDestination;
  if (!dest) return;

  // Check arrival
  const distToDest = haversineDistance(lat, lng, dest[1], dest[0]);
  if (distToDest < 30) {
    navRemainingDist = 0;
    navRemainingDuration = 0;
    updateNavPanel();
    if (!navIsSpeaking) {
      speak(__('voice_arrive'));
    }
    createArrowMarker(lng, lat, heading);
    return;
  }

  // Update arrow marker
  createArrowMarker(lng, lat, heading);

  // Update remaining distance
  const destCoords = [dest[0], dest[1]];
  const routeCoords = navRouteData.geometry?.coordinates || [];
  navRemainingDist = 0;
  let closestStepIdx = navStepIndex;

  // Find closest point on route
  if (routeCoords.length > 0) {
    let minDist = Infinity;
    let minIdx = 0;
    for (let i = 0; i < routeCoords.length; i++) {
      const d = haversineDistance(lat, lng, routeCoords[i][1], routeCoords[i][0]);
      if (d < minDist) { minDist = d; minIdx = i; }
    }

    // Check if off route (>50m from route)
    if (minDist > 50) {
      maybeRecalculate(lng, lat);
      return;
    }

    // Calculate remaining distance along route from closest point
    for (let i = minIdx; i < routeCoords.length - 1; i++) {
      const c1 = routeCoords[i];
      const c2 = routeCoords[i + 1];
      navRemainingDist += haversineDistance(c1[1], c1[0], c2[1], c2[0]);
    }
  }

  // Update ETA
  const speed = AVG_SPEEDS[journeyMode] || 15;
  navRemainingDuration = speed > 0 ? (navRemainingDist / 1000) / speed * 3600 : 0;

  // Determine current step
  let newStepIdx = 0;
  let stepDistAccum = 0;
  const steps = navSteps;
  for (let i = 0; i < steps.length; i++) {
    stepDistAccum += steps[i].distance || 0;
    if (navTotalDist - navRemainingDist <= stepDistAccum) {
      newStepIdx = i;
      break;
    }
    if (i >= steps.length - 1) newStepIdx = steps.length - 1;
  }

  // If step changed, speak new instruction
  if (newStepIdx !== navStepIndex && newStepIdx < steps.length) {
    navStepIndex = newStepIdx;
    speakStep(navStepIndex);
  }

  updateNavPanel();
}

function maybeRecalculate(lng, lat) {
  const resultEl = document.getElementById('distance-result');
  if (!journeyActive || !journeyDestination) return;

  // Show recalculating message
  if (resultEl) {
    resultEl.innerHTML = `<div class="halal-sb-loading">${__('nav_recalculating')}</div>`;
  }

  const origin = [lng, lat];
  const dest = journeyDestination;
  const mode = MODES.find(m => m.id === journeyMode);
  if (!mode) return;

  const url = `${OSRM_BASE}/${mode.osrm}/${origin[0]},${origin[1]};${dest[0]},${dest[1]}?overview=full&geometries=geojson&steps=true`;

  fetch(url).then(res => res.json()).then(data => {
    if (data.code === 'Ok' && data.routes?.[0]) {
      const route = data.routes[0];
      navRouteData = route;
      navSteps = route.legs?.[0]?.steps || [];
      navStepIndex = 0;
      navTotalDist = route.distance || 0;
      navTotalDuration = route.duration || 0;
      navRemainingDist = route.distance || 0;
      navRemainingDuration = route.duration || 0;

      // Update route line
      if (map && map.getSource('route-line')) {
        map.getSource('route-line').setData({
          type: 'Feature',
          properties: {},
          geometry: route.geometry
        });
      }

      updateNavPanel();
      if (navSteps.length > 0) {
        setTimeout(() => speakStep(0), 500);
      }

      if (resultEl) {
        resultEl.innerHTML = `<div class="halal-sb-loading" style="color:var(--text-muted);font-size:11px;">${__('nav_recalculating')} ${(route.distance / 1000).toFixed(1)} km</div>`;
        setTimeout(() => {
          if (resultEl) resultEl.innerHTML = '';
        }, 4000);
      }
    }
  }).catch(() => {});
}

function createArrowMarker(lng, lat, heading) {
  if (!map) return;
  if (navArrowMarker) {
    navArrowMarker.setLngLat([lng, lat]);
    const el = navArrowMarker.getElement();
    const inner = el.querySelector('.nav-arrow-inner');
    if (inner) inner.style.transform = `rotate(${heading}deg)`;
    return;
  }
  const el = document.createElement('div');
  el.className = 'nav-arrow-marker';
  el.innerHTML = `<div class="nav-arrow-inner" style="transform:rotate(${heading}deg)">
    <svg width="28" height="28" viewBox="0 0 24 24" fill="#3b82f6" stroke="#fff" stroke-width="1.5">
      <path d="M12 2L4 12h5v10h6V12h5z"/>
    </svg>
  </div>`;
  navArrowMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
    .setLngLat([lng, lat])
    .addTo(map);
}

function removeArrowMarker() {
  if (navArrowMarker) {
    navArrowMarker.remove();
    navArrowMarker = null;
  }
}

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function renderPhotoCarousel(business) {
  const section = document.getElementById('halal-photo-section');
  if (!section) return;
  const photos = business.photos;
  if (!photos || photos.length === 0) {
    section.innerHTML = `
      <div class="halal-photo-label">${LANG === 'de' ? 'Fotogalerie' : 'Photo Gallery'}</div>
      <div class="halal-photo-empty">${LANG === 'de' ? 'Keine Fotos vorhanden' : 'No photos yet'}</div>
    `;
    return;
  }
  let items = photos.map(p => {
    const src = p.startsWith('http') ? p : p;
    return `<div class="halal-photo-item" onclick="openPhotoViewer('${src.replace(/'/g, "\\'")}')"><img src="${src}" alt="" loading="lazy" /></div>`;
  }).join('');
  section.innerHTML = `
    <div class="halal-photo-label">${LANG === 'de' ? 'Fotogalerie' : 'Photo Gallery'}</div>
    <div class="halal-photo-carousel">${items}</div>
  `;
}

window.openPhotoViewer = function(src) {
  let viewer = document.getElementById('photo-viewer');
  if (!viewer) {
    viewer = document.createElement('div');
    viewer.id = 'photo-viewer';
    viewer.className = 'halal-photo-viewer';
    viewer.innerHTML = `
      <button class="halal-photo-viewer-close" onclick="closePhotoViewer()"><i data-lucide="x" style="width:20px;height:20px;"></i></button>
      <img src="" alt="" />
    `;
    document.body.appendChild(viewer);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    viewer.addEventListener('click', (e) => { if (e.target === viewer) closePhotoViewer(); });
  }
  viewer.querySelector('img').src = src;
  viewer.classList.add('show');
};

window.closePhotoViewer = function() {
  const viewer = document.getElementById('photo-viewer');
  if (viewer) viewer.classList.remove('show');
};

function renderStars(rating) {
  const r = Math.max(0, Math.min(5, rating || 0));
  if (r === 0) return '';
  const val = r % 1 === 0 ? r.toFixed(0) : r.toFixed(1);
  return '<span class="halal-stars"><svg class="star" viewBox="0 0 12 12" style="width:12px;height:12px;display:inline-block;vertical-align:middle;"><polygon points="6,0 7.5,4.5 12,4.5 8.5,7.5 10,12 6,9 2,12 3.5,7.5 0,4.5 4.5,4.5" fill="#fbbf24"/></svg><span style="font-size:13px;font-weight:600;vertical-align:middle;margin-left:2px;color:var(--text-primary)">' + val + '</span></span>';
}

async function renderFeedbackSection(business) {
  const section = document.getElementById('halal-feedback-section');
  if (!section) return;

  const feedbackHtml = `
    <div class="halal-feedback-title">${LANG === 'de' ? 'Bewertungen' : 'Reviews'}</div>
    <div id="halal-feedback-list"></div>
    <div style="border-top:1px solid var(--glass-border);margin:14px 0 12px;"></div>
    <div class="halal-feedback-title" style="font-size:11px;">${LANG === 'de' ? 'Bewertung schreiben' : 'Write a Review'}</div>
    <div class="halal-feedback-form">
      ${isUserLoggedIn ? `
      <div class="halal-feedback-stars" id="feedback-star-select">
        <span class="star-input" data-val="5">★</span>
        <span class="star-input" data-val="4">★</span>
        <span class="star-input" data-val="3">★</span>
        <span class="star-input" data-val="2">★</span>
        <span class="star-input" data-val="1">★</span>
      </div>
      <div class="halal-feedback-name-row">
        <input type="text" id="feedback-name" class="halal-feedback-name-input" placeholder="${LANG === 'de' ? 'Dein Name' : 'Your Name'}" maxlength="50" />
        <button id="feedback-submit-btn" class="halal-feedback-submit" disabled>${LANG === 'de' ? 'Senden' : 'Submit'}</button>
      </div>
      <textarea id="feedback-comment" class="halal-feedback-input" placeholder="${LANG === 'de' ? 'Deine Meinung...' : 'Your thoughts...'}" rows="2"></textarea>
      <div id="feedback-success-msg" style="display:none;"></div>
      ` : `
      <div style="font-size:13px;color:var(--text-muted);text-align:center;padding:8px 0;">
        <a href="access.php" style="color:var(--accent);text-decoration:none;font-weight:500;">${LANG === 'de' ? 'Bitte einloggen' : 'Please login'}</a>
        ${LANG === 'de' ? ' um eine Bewertung zu schreiben.' : ' to write a review.'}
      </div>
      `}
    </div>
  `;
  section.innerHTML = feedbackHtml;

  let selectedRating = 0;
  const stars = section.querySelectorAll('.star-input');
  stars.forEach(s => {
    s.addEventListener('click', () => {
      selectedRating = parseInt(s.dataset.val);
      stars.forEach(st => st.classList.toggle('active', parseInt(st.dataset.val) <= selectedRating));
      document.getElementById('feedback-submit-btn').disabled = false;
    });
  });

  const nameInput = document.getElementById('feedback-name');
  const commentInput = document.getElementById('feedback-comment');
  const submitBtn = document.getElementById('feedback-submit-btn');

  const checkForm = () => {
    submitBtn.disabled = !(selectedRating > 0 && nameInput.value.trim().length >= 2);
  };
  nameInput.addEventListener('input', checkForm);
  commentInput.addEventListener('input', checkForm);

  submitBtn.addEventListener('click', async () => {
    const name = nameInput.value.trim();
    if (!name || selectedRating < 1) return;
    submitBtn.disabled = true;
    submitBtn.textContent = '...';
    try {
      const res = await fetch('api/business-feedback.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: business.id,
          user_name: name,
          rating: selectedRating,
          comment: commentInput.value.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        const msg = document.getElementById('feedback-success-msg');
        msg.style.display = 'block';
        msg.className = 'halal-feedback-success';
        msg.textContent = LANG === 'de' ? 'Danke! Deine Bewertung wird nach Prüfung veröffentlicht.' : 'Thanks! Your review will be published after review.';
        nameInput.value = '';
        commentInput.value = '';
        selectedRating = 0;
        stars.forEach(st => st.classList.remove('active'));
        submitBtn.disabled = true;
        loadFeedbackList(business.id);
      }
    } catch {
      alert(LANG === 'de' ? 'Fehler beim Senden' : 'Error submitting');
    }
    submitBtn.textContent = LANG === 'de' ? 'Senden' : 'Submit';
  });

  loadFeedbackList(business.id);
}

async function loadFeedbackList(businessId) {
  const list = document.getElementById('halal-feedback-list');
  if (!list) return;
  try {
    const res = await fetch(`api/business-feedback.php?business_id=${businessId}`);
    const data = await res.json();
    if (!Array.isArray(data)) { list.innerHTML = ''; return; }

    if (data.length === 0) {
      list.innerHTML = `<div style="text-align:center;padding:16px;color:var(--text-secondary);font-size:12px;">${LANG === 'de' ? 'Noch keine Bewertungen' : 'No reviews yet'}</div>`;
      return;
    }

    const avg = (data.reduce((s, f) => s + (f.rating || 3), 0) / data.length).toFixed(1);

    list.innerHTML = `
      <div class="halal-rating-display">
        <span class="halal-rating-avg">${avg}</span>
        ${renderStars(Math.round(parseFloat(avg)))}
        <span class="halal-rating-count">(${data.length})</span>
      </div>
      ${data.map(f => `
        <div class="halal-feedback-item">
          <div class="halal-feedback-item-name">${escHtml(f.user_name || 'Anonymous')} ${renderStars(f.rating || 3)}</div>
          <div class="halal-feedback-item-date">${formatDate(f.created_at)}</div>
          ${f.comment ? `<div class="halal-feedback-item-comment">${escHtml(f.comment)}</div>` : ''}
        </div>
      `).join('')}
    `;
  } catch {
    list.innerHTML = '';
  }
}

/* ====== Prayer Times ====== */
let prayerData = null;
let prayerTimer = null;

function fetchPrayerTimes() {
  const city = 'Hannover';
  const country = 'Germany';
  const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=3`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      if (data.code === 200 && data.data && data.data.timings) {
        prayerData = data.data.timings;
        updatePrayerWidget();
      }
    })
    .catch(() => {});
}

function updatePrayerWidget() {
  if (!prayerData) return;

  const prayers = [
    { key: 'Fajr', id: 'prayer-fajr' },
    { key: 'Sunrise', id: 'prayer-sunrise' },
    { key: 'Dhuhr', id: 'prayer-dhuhr' },
    { key: 'Asr', id: 'prayer-asr' },
    { key: 'Maghrib', id: 'prayer-maghrib' },
    { key: 'Isha', id: 'prayer-isha' },
  ];

  prayers.forEach(p => {
    const el = document.getElementById(p.id);
    if (el && prayerData[p.key]) el.textContent = prayerData[p.key].slice(0, 5);
  });

  updateNextPrayer();
  if (prayerTimer) clearInterval(prayerTimer);
  prayerTimer = setInterval(updateNextPrayer, 60000);
}

function updateNextPrayer() {
  if (!prayerData) return;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const prayerOrder = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const prayerIds = ['prayer-fajr', 'prayer-sunrise', 'prayer-dhuhr', 'prayer-asr', 'prayer-maghrib', 'prayer-isha'];

  let nextIdx = -1;
  let nextPrayer = null;
  let nextTime = null;

  prayerOrder.forEach((name, i) => {
    if (nextPrayer) return;
    const timeStr = prayerData[name];
    if (!timeStr) return;
    const [h, m] = timeStr.split(':').map(Number);
    const prayerDate = new Date(today);
    prayerDate.setHours(h, m, 0, 0);

    if (prayerDate > now) {
      nextPrayer = name;
      nextIdx = i;
      nextTime = prayerDate;
    }
  });

  if (!nextPrayer) {
    nextPrayer = 'Fajr';
    nextIdx = 0;
    const [h, m] = (prayerData['Fajr'] || '00:00').split(':').map(Number);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(h, m, 0, 0);
    nextTime = tomorrow;
  }

  const nameEl = document.getElementById('prayer-next-name');
  const timeEl = document.getElementById('prayer-next-time');
  const remainingEl = document.getElementById('prayer-remaining');

  if (nameEl) nameEl.textContent = nextPrayer;
  if (timeEl) timeEl.textContent = prayerData[nextPrayer] ? prayerData[nextPrayer].slice(0, 5) : '--:--';
  if (remainingEl && nextTime) {
    const diff = nextTime.getTime() - now.getTime();
    if (diff > 0) {
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const remaining = h > 0 ? h + 'h ' + m + 'm' : m + 'm';
      remainingEl.textContent = remaining + ' ' + (LANG === 'de' ? 'bis' : 'left for') + ' ' + nextPrayer;
    } else {
      remainingEl.textContent = '';
    }
  }

  document.querySelectorAll('.prayer-row').forEach(r => r.classList.remove('current-prayer'));
  const rowToHighlight = document.querySelector(`#${prayerIds[nextIdx]}`)?.closest('.prayer-row');
  if (rowToHighlight) rowToHighlight.classList.add('current-prayer');
}

/* ====== Business List Drawer ====== */
let listDrawerState = 'collapsed';
let isDraggingList = false;
let listStartY = 0;
let listDragDistance = 0;

function setupListDrawer() {
  const handle = document.getElementById('ld-handle');
  const closeBtn = document.getElementById('ld-close');
  if (!handle) return;
  handle.addEventListener('pointerdown', onListPointerDown);
  handle.addEventListener('click', cycleListState);
  if (closeBtn) {
    closeBtn.addEventListener('click', e => {
      e.stopPropagation();
      setListState('collapsed');
      const drawer = document.getElementById('list-drawer');
      if (drawer) drawer.classList.add('ld-hidden');
    });
  }
}

function getListOffset(state) {
  const drawer = document.getElementById('list-drawer');
  const dh = drawer?.offsetHeight || 400;
  const vh = window.innerHeight;
  if (state === 'collapsed') return dh - 80;
  if (state === 'medium') return Math.max(dh - vh * 0.35, 0);
  return 0;
}

function setListState(state) {
  listDrawerState = state;
  const drawer = document.getElementById('list-drawer');
  if (drawer) {
    drawer.className = state;
    drawer.style.transform = '';
    drawer.style.transition = '';
  }
}

function cycleListState() {
  if (listDragDistance > 10) return;
  const states = ['collapsed', 'medium', 'full'];
  const idx = states.indexOf(listDrawerState);
  setListState(states[(idx + 1) % states.length]);
}

function onListPointerDown(e) {
  if (e.button !== 0) return;
  isDraggingList = true;
  listStartY = e.clientY;
  listDragDistance = 0;
  const handle = document.getElementById('ld-handle');
  if (handle) handle.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function openListDrawer() {
  const drawer = document.getElementById('list-drawer');
  if (drawer) drawer.classList.remove('ld-hidden');
  setListState('medium');
  renderBusinessList();
}

function toggleAdsDrawer() {
  const drawer = document.getElementById('discovery-drawer');
  if (!drawer) return;
  if (typeof hasLocationSelected === 'function' && !hasLocationSelected()) {
    _pendingDrawerAction = toggleAdsDrawer;
    showLocationPopup();
    return;
  }
  if (drawer.classList.contains('dd-hidden') || drawerDismissed) {
    drawer.classList.remove('dd-hidden');
    drawerDismissed = false;
    setDrawerState('medium');
    renderSponsoredCards();
  } else {
    dismissDrawer();
  }
}

function renderBusinessList() {
  const body = document.getElementById('ld-body');
  if (!body) return;

  const stateFilter = document.getElementById('state-filter')?.value || 'all';
  const cityFilter = document.getElementById('city-filter')?.value || 'all';
  const catFilter = document.getElementById('category-filter')?.value || 'all';
  const subFilter = document.getElementById('subcategory-filter')?.value || 'all';
  const searchInput = document.getElementById('search-input');
  const q = (searchInput?.value || '').toLowerCase().trim();

  let filtered = allBusinesses.filter(b => {
    if (stateFilter !== 'all' && (b.state || '') !== stateFilter) return false;
    if (cityFilter !== 'all' && (b.city || '') !== cityFilter) return false;
    if (catFilter !== 'all' && b.category !== catFilter) return false;
    if (subFilter !== 'all' && b.subcategory !== subFilter) return false;
    if (q) {
      const searchStr = [b.name, b.street, b.city, b.address, b.description, b.subcategory, b.shop_name].filter(Boolean).join(' ').toLowerCase();
      if (!searchStr.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    body.innerHTML = '<div class="dd-empty">' + (LANG === 'de' ? 'Keine Unternehmen gefunden' : 'No businesses found') + '</div>';
    return;
  }

  body.innerHTML = filtered.map(b => {
    const catInfo = getCategoryInfo(b.category);
    const catIcon = catInfo?.icon || '<i data-lucide="store" width="14" height="14" style="vertical-align:middle;"></i>';
    const label = b.category ? (CAT_LABELS[b.category] || b.category) : '';
    const coverImg = b.thumbnail_image_url || b.image || b.logo || '';
    const imgHtml = coverImg
      ? '<img class="dd-card-img" src="' + coverImg + '" alt="' + escHtml(b.name) + '" loading="lazy" />'
      : '<div class="dd-card-img" style="font-size:24px;">' + catIcon + '</div>';
    const logoUrl = b.logo || '';
    const logoHtml = logoUrl
      ? '<img class="dd-card-logo" src="' + logoUrl + '" alt="" loading="lazy" />'
      : '<div class="dd-card-logo" style="font-size:16px;line-height:1;">' + catIcon + '</div>';

    const websiteUrl = b.website || '';
    const websiteBtn = websiteUrl
      ? '<button class="dd-card-btn open-website" data-biz-id="' + b.id + '">'
        + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> '
        + (LANG === 'de' ? 'Webseite' : 'Website')
        + '</button>'
      : '';

    return '<div class="dd-card" data-biz-id="' + b.id + '">'
      + imgHtml
      + '<div class="dd-card-body">'
      + '<div class="dd-card-cat" style="color:' + (catInfo?.color || '#06b6d4') + ';display:flex;align-items:center;gap:4px;">' + catIcon + ' ' + label + (b.subcategory ? ' · ' + b.subcategory : '') + '</div>'
      + '<div class="dd-card-name-row">'
      + logoHtml
      + '<div style="flex:1;min-width:0;">'
      + '<div class="dd-card-name">' + escHtml(b.name) + '</div>'
      + '<div style="font-size:10px;color:var(--text-muted);">' + escHtml(b.city || '') + (b.state ? ', ' + escHtml(b.state) : '') + '</div>'
      + '</div>'
      + '</div>'
      + (b.description ? '<div class="dd-card-desc">' + escHtml(b.description) + '</div>' : '')
      + '<div class="dd-card-actions">'
      + '<button class="dd-card-btn list-status' + (activeStories[b.id] ? ' has-story' : '') + '" data-biz-id="' + b.id + '" title="' + (LANG === 'de' ? 'Status ansehen' : 'View Status') + '">'
        + '<span class="ls-dot' + (activeStories[b.id] ? ' ls-live' : '') + '"></span> '
        + (LANG === 'de' ? 'Status' : 'Status')
        + '</button>'
      + '<button class="dd-card-btn list-open-biz" data-biz-id="' + b.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> '
      + (LANG === 'de' ? 'Details' : 'Details')
      + '</button>'
      + '<button class="dd-card-btn list-directions" data-biz-id="' + b.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> '
      + (LANG === 'de' ? 'Route' : 'Directions')
      + '</button>'
      + '</div></div></div>';
  }).join('');

  body.querySelectorAll('.list-open-biz').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const biz = allBusinesses.find(x => x.id === btn.dataset.bizId);
      if (biz) { setListState('collapsed'); closeSidebar(); openVideoPopup(biz); }
    });
  });
  body.querySelectorAll('.list-directions').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const biz = allBusinesses.find(x => x.id === btn.dataset.bizId);
      if (biz) { setListState('collapsed'); openSidebar(biz); }
    });
  });
  body.querySelectorAll('.open-website').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const biz = allBusinesses.find(x => x.id === btn.dataset.bizId);
      if (biz && biz.website) {
        let url = biz.website;
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
        window.open(url, '_blank');
      }
    });
  });
  body.querySelectorAll('.list-status').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const bizId = btn.dataset.bizId;
      if (bizId && activeStories[bizId]) {
        setListState('collapsed');
        openStoryViewer(bizId);
      }
    });
  });
  if (typeof lucide !== 'undefined') lucide.createIcons();
}


/* ====== Sponsored Discovery Drawer ====== */
let drawerState = 'collapsed';
let isDraggingDrawer = false;
let drawerStartY = 0;
let drawerDismissed = false;
let lastAdCount = 0;

function getStateOffset(state) {
  const drawer = document.getElementById('discovery-drawer');
  const dh = drawer?.offsetHeight || 400;
  const vh = window.innerHeight;
  if (state === 'collapsed') return dh - 80;
  if (state === 'medium') return Math.max(dh - vh * 0.35, 0);
  return 0;
}

function setupDiscoveryDrawer() {
  const handle = document.getElementById('dd-handle');
  const closeBtn = document.getElementById('dd-close');
  const drawer = document.getElementById('discovery-drawer');
  if (!drawer || !handle) return;

  handle.addEventListener('pointerdown', onDrawerPointerDown);
  handle.addEventListener('click', cycleDrawerState);
  if (closeBtn) {
    closeBtn.addEventListener('click', e => {
      e.stopPropagation();
      dismissDrawer();
    });
  }
  document.documentElement.style.setProperty('--dd-handle-h', '4px');
}

function dismissDrawer() {
  setDrawerState('collapsed');
  const drawer = document.getElementById('discovery-drawer');
  if (drawer) drawer.classList.add('dd-hidden');
  drawerDismissed = true;
}

let drawerDragDistance = 0;

function onDrawerPointerDown(e) {
  if (e.button !== 0) return;
  isDraggingDrawer = true;
  drawerStartY = e.clientY;
  drawerDragDistance = 0;
  const handle = document.getElementById('dd-handle');
  handle.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function onDrawerPointerMove(e) {
  if (isDraggingList) {
    const drawer = document.getElementById('list-drawer');
    const delta = e.clientY - listStartY;
    listDragDistance = Math.abs(delta);
    const base = getListOffset(listDrawerState);
    const clamped = Math.max(0, base + delta);
    drawer.style.transform = 'translateY(' + clamped + 'px)';
    drawer.style.transition = 'none';
    return;
  }
  if (!isDraggingDrawer) return;
  const drawer = document.getElementById('discovery-drawer');
  const delta = e.clientY - drawerStartY;
  drawerDragDistance = Math.abs(delta);
  const base = getStateOffset(drawerState);
  const clamped = Math.max(0, base + delta);
  drawer.style.transform = 'translateY(' + clamped + 'px)';
  drawer.style.transition = 'none';
}

function onDrawerPointerUp(e) {
  if (isDraggingList) {
    isDraggingList = false;
    const drawer = document.getElementById('list-drawer');
    drawer.style.transition = '';
    drawer.style.transform = '';
    const delta = e.clientY - listStartY;
    const threshold = 80;

    if (listDrawerState === 'collapsed' && delta < -threshold) setListState('medium');
    else if (listDrawerState === 'medium' && delta < -threshold) setListState('full');
    else if (listDrawerState === 'medium' && delta > threshold) setListState('collapsed');
    else if (listDrawerState === 'full' && delta > threshold) setListState('medium');
    else setListState(listDrawerState);
    return;
  }
  if (!isDraggingDrawer) return;
  isDraggingDrawer = false;
  const drawer = document.getElementById('discovery-drawer');
  drawer.style.transition = '';
  drawer.style.transform = '';
  const delta = e.clientY - drawerStartY;
  const threshold = 80;

  if (drawerState === 'collapsed' && delta < -threshold) setDrawerState('medium');
  else if (drawerState === 'medium' && delta < -threshold) setDrawerState('full');
  else if (drawerState === 'medium' && delta > threshold) setDrawerState('collapsed');
  else if (drawerState === 'full' && delta > threshold) setDrawerState('medium');
  else setDrawerState(drawerState);
}

function cycleDrawerState() {
  if (drawerDragDistance > 10) return;
  const states = ['collapsed', 'medium', 'full'];
  const idx = states.indexOf(drawerState);
  setDrawerState(states[(idx + 1) % states.length]);
}

document.addEventListener('pointermove', onDrawerPointerMove);
document.addEventListener('pointerup', onDrawerPointerUp);

function setupJobsDrawer() {
  const closeBtn = document.getElementById('jd-close');
  const handle = document.getElementById('jd-handle');
  if (closeBtn) {
    closeBtn.addEventListener('click', e => { e.stopPropagation(); closeJobsDrawer(); });
  }
  if (handle) {
    handle.addEventListener('click', toggleJobsDrawer);
  }
}

function setDrawerState(state) {
  drawerState = state;
  const drawer = document.getElementById('discovery-drawer');
  if (drawer) {
    drawer.className = state;
    drawer.style.transform = '';
    drawer.style.transition = '';
  }
}

function isAdActive(ad) {
  if (ad.status === 'active') return true;
  if (ad.status === 'inactive') return false;
  const now = new Date();
  const start = ad.startDate ? new Date(ad.startDate) : null;
  const end = ad.endDate ? new Date(ad.endDate) : null;
  if (start && now < start) return false;
  if (end && now > end) return false;
  return true;
}

function getContextualAds() {
  const stateFilter = document.getElementById('state-filter')?.value || 'all';
  const cityFilter = document.getElementById('city-filter')?.value || 'all';
  const catFilter = document.getElementById('category-filter')?.value || 'all';
  const subFilter = document.getElementById('subcategory-filter')?.value || 'all';

  const noLocationFilter = cityFilter === 'all' && stateFilter === 'all';

  const now = new Date();

  const activeAds = adData.filter(a => isAdActive(a));

  const isCityInState = (city, state) => {
    if (!state || state === 'all') return false;
    const st = GERMAN_STATES.find(s => s.name === state);
    return st ? st.cities.includes(city) : false;
  };

  const matchCity = a => {
    if (cityFilter === 'all') return true;
    if (!a.targetCities || a.targetCities.length === 0) return true;
    if (a.targetCities.includes(cityFilter)) return true;
    // Radius fallback: check if any target city is within RADIUS_KM
    var selCoords = getSelectedCoords();
    if (selCoords) {
      for (var i = 0; i < a.targetCities.length; i++) {
        var tc = CITY_COORDS[a.targetCities[i]];
        if (tc) {
          var d = getDistance(selCoords.lat, selCoords.lng, tc[1], tc[0]);
          if (d <= RADIUS_KM) return true;
        }
      }
    }
    return false;
  };

  const matchState = a => {
    if (stateFilter === 'all') return true;
    if (!a.targetCities || a.targetCities.length === 0) return true;
    return a.targetCities.some(c => isCityInState(c, stateFilter));
  };

  const matchLoc = a => matchCity(a) && (cityFilter !== 'all' || matchState(a));

  const matchCat = a => {
    if (catFilter === 'all') return true;
    if (!a.targetCategories || a.targetCategories.length === 0) return true;
    return a.targetCategories.includes(catFilter);
  };

  const matchSub = a => {
    if (subFilter === 'all') return true;
    if (!a.targetSubcategories || a.targetSubcategories.length === 0) return true;
    return a.targetSubcategories.includes(subFilter);
  };

  const hasGeoOverlap = a => {
    if (cityFilter !== 'all') {
      if (a.targetCities?.includes(cityFilter)) return true;
      var selC = getSelectedCoords();
      if (selC && a.targetCities) {
        for (var i = 0; i < a.targetCities.length; i++) {
          var tc = CITY_COORDS[a.targetCities[i]];
          if (tc) { var dd = getDistance(selC.lat, selC.lng, tc[1], tc[0]); if (dd <= RADIUS_KM) return true; }
        }
      }
      return false;
    }
    if (stateFilter !== 'all') return a.targetCities?.some?.(c => isCityInState(c, stateFilter));
    return false;
  };

  const sortAds = (arr) => arr.sort((a, b) => {
    const pA = a.priority || 3;
    const pB = b.priority || 3;
    if (pA !== pB) return pA - pB;
    const sA = a.isSponsored ? 0 : 1;
    const sB = b.isSponsored ? 0 : 1;
    if (sA !== sB) return sA - sB;
    const dA = a.startDate ? new Date(a.startDate).getTime() : 0;
    const dB = b.startDate ? new Date(b.startDate).getTime() : 0;
    if (dA !== dB) return dB - dA;
    const gA = hasGeoOverlap(a) ? 0 : 1;
    const gB = hasGeoOverlap(b) ? 0 : 1;
    return gA - gB;
  });

  let filtered = activeAds.filter(a => matchLoc(a) && matchCat(a) && matchSub(a));
  if (filtered.length > 0) return sortAds(filtered);

  if (subFilter !== 'all') {
    filtered = activeAds.filter(a => matchLoc(a) && matchCat(a));
    if (filtered.length > 0) return sortAds(filtered);

    if (noLocationFilter) {
      filtered = activeAds.filter(a => matchCat(a));
      if (filtered.length > 0) return sortAds(filtered);
    }
  }

  if (catFilter !== 'all') {
    filtered = activeAds.filter(a => matchLoc(a) && matchCat(a));
    if (filtered.length > 0) return sortAds(filtered);
  }

  if (cityFilter !== 'all') {
    filtered = activeAds.filter(a => matchCity(a));
    if (filtered.length > 0) return sortAds(filtered);
  }
  if (stateFilter !== 'all') {
    filtered = activeAds.filter(a => matchState(a));
    if (filtered.length > 0) return sortAds(filtered);
  }

  if (catFilter !== 'all' && noLocationFilter) {
    filtered = activeAds.filter(a => matchCat(a));
    if (filtered.length > 0) return sortAds(filtered);
  }

  if (noLocationFilter && catFilter === 'all') {
    return sortAds([...activeAds]);
  }

  return [];
}

function renderSponsoredCards() {
  const body = document.getElementById('dd-body');
  const drawer = document.getElementById('discovery-drawer');
  if (!body) return;

  if (drawerDismissed) return;

  const ads = getContextualAds();
  if (ads.length === 0) {
    body.innerHTML = '';
    if (drawer) drawer.classList.add('dd-hidden');
    return;
  }

  body.innerHTML = ads.map(a => {
    const isAd = a.status && !a.hasOwnProperty('sponsored');
    const name = isAd ? (a.businessName || a.title) : a.name;
    const catId = isAd ? (a.category || (a.targetCategories && a.targetCategories[0]) || '') : a.category;
    const subcat = isAd ? (a.subcategory || (a.targetSubcategories && a.targetSubcategories[0]) || '') : a.subcategory;
    const desc = isAd ? (a.shortDescription || a.offerDetails || '') : a.description;
    let coverImg = isAd ? a.bannerImageUrl : (a.image || '');
    const matchedBiz = allBusinesses.find(b => {
      const bizName = isAd ? a.businessName : a.name;
      return b.name === bizName || bizName.startsWith(b.name) || bizName.includes(b.name);
    });
    if (isAd && !coverImg && matchedBiz) {
      coverImg = matchedBiz.thumbnail_image_url || matchedBiz.image || '';
    }
    const bizLogo = isAd ? (a.companyLogoUrl || (matchedBiz && matchedBiz.logo) || '') : (a.logo || '');
    const imgHtml = coverImg
      ? '<img class="dd-card-img" src="' + coverImg + '" alt="' + escHtml(name) + '" loading="lazy" />'
      : '<div class="dd-card-img"></div>';
    const catInfo = getCategoryInfo(catId);
    const catIcon = catInfo?.icon || '<i data-lucide="store" width="14" height="14" style="vertical-align:middle;"></i>';
    const catLabel = catId ? (CAT_LABELS[catId] || catId) : (LANG === 'de' ? 'Angebot' : 'Offer');

    const logoHtml = bizLogo
      ? '<img class="dd-card-logo" src="' + bizLogo + '" alt="" loading="lazy" />'
      : '<div class="dd-card-logo" style="font-size:16px;line-height:1;">' + catIcon + '</div>';

    const bizWebsite = isAd
      ? (a.website || a.ctaLink || (matchedBiz && matchedBiz.website) || '')
      : (a.website || (matchedBiz && matchedBiz.website) || '');

    const websiteBtn = bizWebsite
      ? '<button class="dd-card-btn website-click" data-id="' + a.id + '">'
        + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> '
        + (LANG === 'de' ? 'Webseite' : 'Website')
        + '</button>'
      : '';

    return '<div class="dd-card" data-ad-id="' + a.id + '">'
      + imgHtml
      + '<div class="dd-card-body">'
      + '<div class="dd-card-cat" style="color:' + (catInfo?.color || '#06b6d4') + ';display:flex;align-items:center;gap:4px;">' + catLabel + (subcat ? ' · ' + subcat : '') + ' ' + catIcon + '</div>'
      + '<div class="dd-sponsored-badge" style="margin:2px 0 4px;">' + (LANG === 'de' ? '⭐ Anzeige' : '⭐ Ad') + '</div>'
      + '<div class="dd-card-name-row">'
      + logoHtml
      + '<div style="flex:1;min-width:0;">'
      + '<div class="dd-card-name">' + escHtml(name) + '</div>'
      + '</div>'
      + '</div>'
      + (desc ? '<div class="dd-card-desc">' + escHtml(desc) + '</div>' : '')
      + '<div class="dd-card-actions">'
      + '<button class="dd-card-btn open-business" data-id="' + a.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> '
      + (LANG === 'de' ? 'Details' : 'Details')
      + '</button>'
      + '<button class="dd-card-btn get-directions" data-id="' + a.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> '
      + (LANG === 'de' ? 'Route' : 'Directions')
      + '</button>'
      + websiteBtn
      + '</div></div></div>';
  }).join('');

  body.querySelectorAll('.open-business').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      trackAdEvent(btn.dataset.id, 'open');
      const a = adData.find(x => x.id === btn.dataset.id);
      if (a) {
        const biz = allBusinesses.find(b => b.name === a.businessName);
        if (biz) { setDrawerState('collapsed'); closeSidebar(); openVideoPopup(biz); return; }
      }
      const biz = allBusinesses.find(b => b.id === btn.dataset.id);
      if (biz) { setDrawerState('collapsed'); closeSidebar(); openVideoPopup(biz); }
    });
  });
  body.querySelectorAll('.get-directions').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      trackAdEvent(btn.dataset.id, 'directions');
      const a = adData.find(x => x.id === btn.dataset.id);
      if (a) {
        const biz = allBusinesses.find(b => b.name === a.businessName);
        if (biz) { setDrawerState('collapsed'); openSidebar(biz); return; }
      }
      const biz = allBusinesses.find(b => b.id === btn.dataset.id);
      if (biz) { setDrawerState('collapsed'); openSidebar(biz); }
    });
  });
  body.querySelectorAll('.website-click').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const a = adData.find(x => x.id === btn.dataset.id);
      let url = '';
      if (a) {
        url = a.website || a.ctaLink || '';
        if (!url) {
          const biz = allBusinesses.find(b => b.name === a.businessName);
          if (biz) url = biz.website || '';
        }
      } else {
        const biz = allBusinesses.find(b => b.name === btn.dataset.id);
        if (biz) url = biz.website || '';
      }
      if (url) {
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
        window.open(url, '_blank');
      }
    });
  });

  setTimeout(() => { ads.forEach(a => trackAdEvent(a.id, 'impression')); }, 500);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function trackAdEvent(businessId, action) {
  try {
    const payload = { business_id: businessId, action, ts: new Date().toISOString(), page: 'map' };
    navigator.sendBeacon('api/track-ad.php', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  } catch (e) {}
}

function showAdDetails(ad) {
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay || !content) return;

  const catId = ad.category || (ad.targetCategories && ad.targetCategories[0]) || '';
  const catInfo = getCategoryInfo(catId);
  const catIcon = catInfo?.icon || '';
  const catLabel = catId ? (CAT_LABELS[catId] || catId) : '';

  content.innerHTML = ''
    + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">'
    + '<div style="flex:1">'
    + '<div class="halal-sb-category" style="color:' + (catInfo?.color || '#06b6d4') + ';display:flex;align-items:center;gap:4px;">' + catIcon + ' ' + catLabel + '</div>'
    + '<div class="vp-name">' + escHtml(ad.title || ad.businessName) + '</div>'
    + '</div>'
    + '</div>'
    + (ad.description ? '<div class="vp-desc">' + escHtml(ad.description) + '</div>' : '')
    + (ad.offerDetails ? '<div class="halal-sb-section" style="margin-bottom:16px;"><div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-secondary);margin-bottom:6px;">' + (LANG === 'de' ? 'Angebot' : 'Offer') + '</div><p style="margin:0;font-size:13px;line-height:1.6;color:var(--text-primary);">' + escHtml(ad.offerDetails) + '</p></div>' : '')
    + (ad.expirationDate ? '<div style="font-size:11px;color:var(--text-secondary);margin-bottom:16px;">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline-block;vertical-align:middle;margin-right:4px;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
      + (LANG === 'de' ? 'Gültig bis' : 'Valid until') + ' ' + new Date(ad.expirationDate).toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US')
      + '</div>' : '')
    + (ad.ctaText && ad.ctaLink ? '<button class="vp-route-btn" onclick="window.open(\'' + ad.ctaLink + '\',\'_blank\');">' + escHtml(ad.ctaText) + '</button>' : '')
    + (ad.website && !ad.ctaLink ? '<a href="' + ad.website + '" target="_blank" class="halal-sb-link" style="margin-top:12px;display:inline-block;">' + (LANG === 'de' ? 'Website besuchen' : 'Visit website') + '</a>' : '');

  overlay.classList.add('show');
  document.body.style.overflow = 'hidden';
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

async function fetchWeather() {
  const iconEls = document.querySelectorAll('.dd-weather-icon, .ld-weather-icon, .jd-weather-icon');
  const tempEls = document.querySelectorAll('.dd-weather-temp, .ld-weather-temp, .jd-weather-temp');
  const cityEls = document.querySelectorAll('#dd-w-city, #ld-w-city, #jd-w-city, #ed-w-city');
  if (!iconEls.length || !tempEls.length) return;

  const cityFilter = document.getElementById('city-filter');
  const city = cityFilter?.value && cityFilter.value !== 'all' ? cityFilter.value : 'Hannover';
  cityEls.forEach(el => el.textContent = city);

  try {
    const res = await fetch('https://wttr.in/' + encodeURIComponent(city) + '?format=j1');
    if (!res.ok) throw new Error('Weather fetch failed');
    const data = await res.json();
    const current = data.current_condition?.[0];
    if (current) {
      const temp = current.temp_C + '°';
      const label = getWeatherLabel(parseInt(current.weatherCode));
      tempEls.forEach(el => el.textContent = temp);
      iconEls.forEach(el => el.textContent = label);
    }
  } catch {
    tempEls.forEach(el => el.textContent = '--°');
    iconEls.forEach(el => el.textContent = '--');
  }
}

function getWeatherLabel(code) {
  if (code >= 200 && code < 300) return 'Gewitter';
  if (code >= 300 && code < 400) return 'Niesel';
  if (code >= 500 && code < 600) return 'Regen';
  if (code >= 600 && code < 700) return 'Schnee';
  if (code >= 700 && code < 800) return 'Nebel';
  if (code === 800) return 'Sonne';
  if (code <= 802) return 'Wolken';
  return 'Bedeckt';
}

/* ====== Mobile Search Bar Top Drawer ====== */
let isSbDragging = false;
let sbStartY = 0;
let sbDragDistance = 0;

function setupMobileSearchBar() {
  const handle = document.getElementById('sb-handle');
  const bar = document.getElementById('search-bar');
  if (!handle || !bar) return;
  if (window.innerWidth > 640) return;

  handle.addEventListener('pointerdown', onSbPointerDown);
  handle.addEventListener('click', onSbClick);
}

function onSbPointerDown(e) {
  if (e.button !== 0) return;
  isSbDragging = true;
  sbStartY = e.clientY;
  sbDragDistance = 0;
  const handle = document.getElementById('sb-handle');
  handle.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function getSbCollapsedOffset() {
  const bar = document.getElementById('search-bar');
  return -(bar.offsetHeight - 54);
}

function onSbPointerMove(e) {
  if (!isSbDragging) return;
  const delta = e.clientY - sbStartY;
  sbDragDistance = Math.abs(delta);
  const bar = document.getElementById('search-bar');
  const isCollapsed = bar.classList.contains('sb-collapsed');
  const base = isCollapsed ? getSbCollapsedOffset() : 0;
  const clamped = Math.min(0, Math.max(getSbCollapsedOffset(), base + delta));
  bar.style.transform = 'translateY(' + clamped + 'px)';
  bar.style.transition = 'none';
}

function onSbPointerUp(e) {
  if (!isSbDragging) return;
  isSbDragging = false;
  const bar = document.getElementById('search-bar');
  bar.style.transition = '';
  bar.style.transform = '';
  const delta = e.clientY - sbStartY;
  const threshold = 60;
  const isCollapsed = bar.classList.contains('sb-collapsed');

  if (isCollapsed && delta > threshold) {
    bar.classList.remove('sb-collapsed');
    bar.classList.add('sb-expanded');
  } else if (!isCollapsed && delta < -threshold) {
    bar.classList.remove('sb-expanded');
    bar.classList.add('sb-collapsed');
  }
}

function onSbClick() {
  if (sbDragDistance > 10) return;
  const bar = document.getElementById('search-bar');
  const isCollapsed = bar.classList.contains('sb-collapsed');
  bar.classList.remove('sb-collapsed', 'sb-expanded');
  bar.classList.add(isCollapsed ? 'sb-expanded' : 'sb-collapsed');
}

document.addEventListener('pointermove', onSbPointerMove);
document.addEventListener('pointerup', onSbPointerUp);

// Toggle prayer times expand
document.addEventListener('DOMContentLoaded', () => {
  const widget = document.getElementById('prayer-times-widget');
  if (widget) {
    widget.addEventListener('click', (e) => {
      if (e.target.closest('.prayer-all')) return;
      const all = document.getElementById('prayer-all');
      if (all) all.classList.toggle('hidden');
    });
  }
  initQuran();
});

// ====== Story Viewer ======
function openStoryViewer(businessId) {
  closeVideoPopup();
  const story = activeStories[businessId];
  if (!story) return;
  const overlay = document.getElementById('story-viewer-overlay');
  if (!overlay) return;

  // Inline story data (e.g. from events)
  if (story._inline) {
    currentStoryData = story;
    currentStoryIndex = 0;
    currentStoryBizId = businessId;
    document.getElementById('story-biz-logo').src = story.business_logo || '';
    document.getElementById('story-biz-logo').alt = story.business_name || '';
    document.getElementById('story-biz-name').innerHTML = '<span class="ls-dot ls-live" style="vertical-align:middle;margin-right:4px;"></span> ' + (story.business_name || '');
    document.getElementById('story-biz-time').textContent = story.time_ago || '';
    const ring = document.getElementById('story-logo-ring');
    if (ring) ring.style.display = 'none';
    overlay.classList.add('show');
    startStoryTimeline();
    // Hide review bar for inline stories
    const reviewBar = document.getElementById('story-review-bar');
    if (reviewBar) reviewBar.style.display = 'none';
    const loginEl = document.getElementById('story-review-bar-login');
    if (loginEl) loginEl.remove();
    return;
  }

  // Fetch fresh story data with media
  fetch('api/stories.php?action=business&business_id=' + encodeURIComponent(businessId))
    .then(r => r.json())
    .then(data => {
      if (!data || !data.media_urls || data.media_urls.length === 0) {
        console.warn('No story data found');
        return;
      }
      currentStoryData = data;
      currentStoryIndex = 0;
      currentStoryBizId = businessId;
      document.getElementById('story-biz-logo').src = data.business_logo || '';
      document.getElementById('story-biz-logo').alt = data.business_name || '';
      document.getElementById('story-biz-name').innerHTML = '<span class="ls-dot ls-live" style="vertical-align:middle;margin-right:4px;"></span> ' + (data.business_name || '');
      document.getElementById('story-biz-time').textContent = data.time_ago || '';
      // Show ring if story is active
      const ring = document.getElementById('story-logo-ring');
      if (ring) ring.style.display = '';
      overlay.classList.add('show');
      startStoryTimeline();
      // Initialize review bar
      initStoryReviewBar(businessId);
    })
    .catch(err => console.warn('Error loading story:', err));
}

function closeStoryViewer() {
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  const overlay = document.getElementById('story-viewer-overlay');
  if (overlay) overlay.classList.remove('show');
  const container = document.getElementById('story-media-container');
  if (container) {
    const existingMedia = container.querySelector('.story-media');
    if (existingMedia) existingMedia.remove();
  }
  currentStoryData = null;
  currentStoryIndex = 0;
  currentStoryBizId = null;
  storyAdvancing = false;
  // Clean up review bar
  const bar = document.getElementById('story-review-bar');
  if (bar) bar.style.display = 'none';
  const loginEl = document.getElementById('story-review-bar-login');
  if (loginEl) loginEl.remove();
  const msgEl = document.getElementById('story-review-msg');
  if (msgEl) msgEl.remove();
  // Hide story logo ring
  const ring = document.getElementById('story-logo-ring');
  if (ring) ring.style.display = 'none';
}

function initStoryReviewBar(businessId) {
  const bar = document.getElementById('story-review-bar');
  const loginMsg = document.getElementById('story-review-bar-login');
  const starContainer = document.getElementById('story-review-stars');
  const input = document.getElementById('story-review-input');
  const sendBtn = document.getElementById('story-review-send');
  if (!bar) return;

  // Remove old login/msg elements
  const oldLogin = document.getElementById('story-review-bar-login');
  if (oldLogin) oldLogin.remove();
  const oldMsg = document.getElementById('story-review-msg');
  if (oldMsg) oldMsg.remove();

  if (!isUserLoggedIn) {
    bar.style.display = 'none';
    const loginEl = document.createElement('div');
    loginEl.id = 'story-review-bar-login';
    loginEl.className = 'story-review-bar-login';
    loginEl.innerHTML = '<a href="access.php">' + (LANG === 'de' ? 'Bitte einloggen' : 'Please login') + '</a> ' + (LANG === 'de' ? 'um eine Bewertung zu schreiben.' : 'to write a review.');
    bar.parentElement.appendChild(loginEl);
    return;
  }

  bar.style.display = 'flex';
  let selectedRating = 0;

  // Reset stars
  if (starContainer) {
    const starEls = starContainer.querySelectorAll('.star-input');
    starEls.forEach(s => s.classList.remove('active'));
    starContainer._rating = 0;
    // Remove old listeners by cloning
    starContainer.querySelectorAll('.star-input').forEach(s => {
      s.onclick = (e) => {
        e.stopPropagation();
        const val = parseInt(s.dataset.val);
        selectedRating = val;
        starContainer._rating = val;
        starEls.forEach(st => st.classList.toggle('active', parseInt(st.dataset.val) <= val));
        sendBtn.disabled = false;
      };
    });
  }

  if (input) {
    input.value = '';
    input.style.display = '';
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendBtn.click(); } };
  }
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.style.display = '';
    sendBtn.onclick = async () => {
      const rating = selectedRating || starContainer?._rating || 0;
      const comment = input ? input.value.trim() : '';
      if (rating < 1) return;
      sendBtn.disabled = true;
      try {
        const res = await fetch('api/reviews.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': storyCsrfToken },
          body: JSON.stringify({ business_id: businessId, rating, comment })
        });
        const data = await res.json();
        if (data.success) {
          if (input) { input.value = ''; input.style.display = 'none'; }
          if (starContainer) {
            starContainer.querySelectorAll('.star-input').forEach(st => st.classList.remove('active'));
            starContainer._rating = 0;
            selectedRating = 0;
          }
          sendBtn.disabled = true;
          const msgEl = document.createElement('div');
          msgEl.id = 'story-review-msg';
          msgEl.className = 'story-review-msg done';
          msgEl.textContent = LANG === 'de' ? 'Danke für deine Bewertung!' : 'Thanks for your review!';
          bar.parentElement.appendChild(msgEl);
          setTimeout(() => { msgEl.remove(); if (input) input.style.display = ''; }, 2500);
        } else {
          const msgEl = document.createElement('div');
          msgEl.id = 'story-review-msg';
          msgEl.className = 'story-review-msg error';
          msgEl.textContent = data.error || (LANG === 'de' ? 'Fehler' : 'Error');
          bar.parentElement.appendChild(msgEl);
          setTimeout(() => msgEl.remove(), 3000);
        }
      } catch {
        const msgEl = document.createElement('div');
        msgEl.id = 'story-review-msg';
        msgEl.className = 'story-review-msg error';
        msgEl.textContent = LANG === 'de' ? 'Fehler beim Senden' : 'Error submitting';
        bar.parentElement.appendChild(msgEl);
        setTimeout(() => msgEl.remove(), 3000);
      }
      sendBtn.disabled = false;
    };
  }
}

function startStoryTimeline() {
  if (!currentStoryData || !currentStoryData.media_urls) return;
  const mediaUrls = currentStoryData.media_urls;
  const bar = document.getElementById('story-progress-bar');
  if (!bar) return;

  bar.innerHTML = mediaUrls.map((url, i) => {
    const cls = i === 0 ? 'sp-fill active' : 'sp-fill';
    return '<div class="story-progress-segment" data-index="' + i + '"><div class="' + cls + '"></div></div>';
  }).join('');

  showCurrentStoryMedia();
}

function showCurrentStoryMedia() {
  const container = document.getElementById('story-media-container');
  if (!container || !currentStoryData) return;
  const mediaUrls = currentStoryData.media_urls;
  if (currentStoryIndex >= mediaUrls.length) {
    closeStoryViewer();
    return;
  }

  const existingMedia = container.querySelector('.story-media');
  if (existingMedia) existingMedia.remove();

  const url = mediaUrls[currentStoryIndex];
  const isVideo = currentStoryData.media_types
    ? currentStoryData.media_types[currentStoryIndex] === 'video'
    : currentStoryData.story_type === 'video';
  const segments = container.querySelectorAll('.story-progress-segment');
  segments.forEach((seg, i) => {
    const fill = seg.querySelector('.sp-fill');
    if (fill) {
      fill.classList.remove('active', 'complete');
      if (i < currentStoryIndex) fill.classList.add('complete');
      if (i === currentStoryIndex) fill.classList.add('active');
    }
  });

  if (isVideo) {
    const video = document.createElement('video');
    video.className = 'story-media';
    video.src = url;
    video.autoplay = true;
    video.playsInline = true;
    video.muted = false;
    container.insertBefore(video, container.firstChild);
    video.addEventListener('loadedmetadata', () => {
      startStoryProgress(video.duration * 1000);
    });
    video.addEventListener('ended', () => advanceStory());
    video.addEventListener('error', () => advanceStory());
  } else {
    const img = document.createElement('img');
    img.className = 'story-media';
    img.src = url;
    img.alt = '';
    container.insertBefore(img, container.firstChild);
    startStoryProgress(5000);
  }
}

function startStoryProgress(duration) {
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  if (duration <= 0) { advanceStory(); return; }

  const segments = document.querySelectorAll('.story-progress-segment');
  const activeSeg = segments[currentStoryIndex];
  if (!activeSeg) { advanceStory(); return; }
  const fill = activeSeg.querySelector('.sp-fill');
  if (!fill) { advanceStory(); return; }

  const isVideo = currentStoryData && (currentStoryData.media_types
    ? currentStoryData.media_types[currentStoryIndex] === 'video'
    : currentStoryData.story_type === 'video');
  const videoEl = isVideo ? document.querySelector('.story-media') : null;
  const startTime = Date.now();
  let lastUpdate = 0;

  storyTimer = setInterval(() => {
    let elapsed;
    if (isVideo && videoEl && videoEl.duration) {
      elapsed = (videoEl.currentTime / videoEl.duration) * duration;
    } else {
      elapsed = Date.now() - startTime;
    }
    const pct = Math.min(100, (elapsed / duration) * 100);
    fill.style.width = pct + '%';
    if (pct >= 100) {
      clearInterval(storyTimer);
      storyTimer = null;
      advanceStory();
    }
  }, 50);
}

function advanceStory() {
  if (storyAdvancing) return;
  storyAdvancing = true;
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  if (!currentStoryData) { storyAdvancing = false; return; }
  const mediaUrls = currentStoryData.media_urls;
  if (currentStoryIndex < mediaUrls.length - 1) {
    currentStoryIndex++;
    showCurrentStoryMedia();
  } else {
    nextBusinessStory();
  }
  storyAdvancing = false;
}

function nextBusinessStory() {
  if (!currentStoryData || !allBusinesses.length) { closeStoryViewer(); return; }
  const currentBizId = currentStoryData.business_id;
  const idx = allBusinesses.findIndex(b => b.id === currentBizId);
  if (idx === -1) { closeStoryViewer(); return; }
  for (let i = idx + 1; i < allBusinesses.length; i++) {
    const bid = allBusinesses[i].id;
    if (activeStories[bid]) {
      openStoryViewer(bid);
      return;
    }
  }
  closeStoryViewer();
}

function restartCurrentStoryMedia() {
  if (!currentStoryData) return;
  const isVideo = currentStoryData.media_types
    ? currentStoryData.media_types[currentStoryIndex] === 'video'
    : currentStoryData.story_type === 'video';
  if (isVideo) {
    const video = document.querySelector('.story-media');
    if (video && video.tagName === 'VIDEO') {
      video.currentTime = 0;
      video.play();
    }
  }
  // restart progress timer for both photos and videos
  const mediaUrls = currentStoryData.media_urls;
  const url = mediaUrls[currentStoryIndex];
  const duration = isVideo
    ? (document.querySelector('.story-media')?.duration || 30) * 1000
    : 5000;
  // reset progress bar
  const segments = document.querySelectorAll('.story-progress-segment');
  const activeSeg = segments[currentStoryIndex];
  if (activeSeg) {
    const fill = activeSeg.querySelector('.sp-fill');
    if (fill) fill.style.width = '0%';
  }
  startStoryProgress(duration);
}

function goToPrevStoryMedia() {
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  if (!currentStoryData) return;
  if (currentStoryIndex > 0) {
    currentStoryIndex--;
    showCurrentStoryMedia();
  } else {
    prevBusinessStory();
  }
}

function prevBusinessStory() {
  if (!currentStoryData || !allBusinesses.length) { closeStoryViewer(); return; }
  const currentBizId = currentStoryData.business_id;
  const idx = allBusinesses.findIndex(b => b.id === currentBizId);
  if (idx === -1) { closeStoryViewer(); return; }
  for (let i = idx - 1; i >= 0; i--) {
    const bid = allBusinesses[i].id;
    if (activeStories[bid]) {
      openStoryViewer(bid);
      return;
    }
  }
  closeStoryViewer();
}

// Story viewer event listeners
document.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('story-viewer-overlay');
  if (!overlay) return;

  // Close button
  document.getElementById('story-viewer-close')?.addEventListener('click', closeStoryViewer);

  // Logo click — close story and open business popup
  document.getElementById('story-biz-logo')?.addEventListener('click', () => {
    const bizId = currentStoryBizId;
    closeStoryViewer();
    if (bizId) {
      const biz = allBusinesses.find(b => b.id === bizId);
      if (biz) { setListState('collapsed'); closeSidebar(); openVideoPopup(biz); }
    }
  });

  // Tap navigation
  document.getElementById('story-nav-prev')?.addEventListener('click', (e) => {
    if (wasSwipe) return;
    e.stopPropagation();
    restartCurrentStoryMedia();
  });
  document.getElementById('story-nav-next')?.addEventListener('click', (e) => {
    if (wasSwipe) return;
    e.stopPropagation();
    advanceStory();
  });

  // Swipe down to close, swipe left/right to navigate
  const container = document.getElementById('story-viewer-container');
  let wasSwipe = false;
  let isDragging = false;
  if (container) {
    // Touch
    container.addEventListener('touchstart', (e) => {
      storyTouchStartX = e.touches[0].clientX;
      storyTouchStartY = e.touches[0].clientY;
      wasSwipe = false;
      isDragging = true;
    }, { passive: true });
    container.addEventListener('touchmove', (e) => {
      if (!isDragging) return;
      const dx = e.touches[0].clientX - storyTouchStartX;
      const dy = e.touches[0].clientY - storyTouchStartY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) wasSwipe = true;
      if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
        container.style.transform = 'translateY(' + dy + 'px)';
      } else if (Math.abs(dx) > Math.abs(dy)) {
        container.style.transform = 'translateX(' + dx + 'px)';
      }
    }, { passive: true });
    container.addEventListener('touchend', (e) => {
      if (!isDragging) return;
      const dx = e.changedTouches[0].clientX - storyTouchStartX;
      const dy = e.changedTouches[0].clientY - storyTouchStartY;
      container.style.transform = '';
      if (dy > 80) { closeStoryViewer(); }
      else if (dx < -60) { advanceStory(); }
      else if (dx > 60) { goToPrevStoryMedia(); }
      storyTouchStartX = 0;
      storyTouchStartY = 0;
      isDragging = false;
    });
    // Mouse drag
    container.addEventListener('mousedown', (e) => {
      storyTouchStartX = e.clientX;
      storyTouchStartY = e.clientY;
      wasSwipe = false;
      isDragging = true;
      e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - storyTouchStartX;
      const dy = e.clientY - storyTouchStartY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) wasSwipe = true;
      if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
        container.style.transform = 'translateY(' + dy + 'px)';
      } else if (Math.abs(dx) > Math.abs(dy)) {
        container.style.transform = 'translateX(' + dx + 'px)';
      }
    });
    document.addEventListener('mouseup', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - storyTouchStartX;
      const dy = e.clientY - storyTouchStartY;
      container.style.transform = '';
      if (wasSwipe) {
        if (dy > 80) { closeStoryViewer(); }
        else if (dx < -60) { advanceStory(); }
        else if (dx > 60) { goToPrevStoryMedia(); }
      }
      storyTouchStartX = 0;
      storyTouchStartY = 0;
      wasSwipe = false;
      isDragging = false;
    });
  }

  // Keyboard support
  document.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('show')) return;
    if (e.key === 'Escape') closeStoryViewer();
    if (e.key === 'ArrowLeft') goToPrevStoryMedia();
    if (e.key === 'ArrowRight') advanceStory();
  });
});

window.activeStories = activeStories;
window.openStoryViewer = openStoryViewer;
window.toggleAdsDrawer = toggleAdsDrawer;
window.getCategoryInfo = getCategoryInfo;
window.openSidebar = openSidebar;
window.closeSidebar = closeSidebar;
window.closeVideoPopup = closeVideoPopup;
window.openVideoPopup = openVideoPopup;
window.startStoryTimeline = startStoryTimeline;
window.getYouTubeId = getYouTubeId;
window.locateUser = locateUser;
window.CITY_COORDS = CITY_COORDS;
window.GERMAN_STATES = GERMAN_STATES;
window.getHasLocation = function() {
  var cityVal = document.getElementById('city-filter')?.value;
  if (cityVal && cityVal !== 'all') return true;
  if (userLocation && Array.isArray(userLocation)) return true;
  return false;
};

window.populateEventStories = function(events) {
  if (!events) return;
  events.forEach(function(evt) {
    if (evt.stories && evt.stories.length && evt.stories.some(function(s) { return s.media_urls && s.media_urls.length; })) {
      var allMedia = [];
      evt.stories.forEach(function(s) {
        if (s.media_urls) {
          s.media_urls.forEach(function(url) {
            allMedia.push(url);
          });
        }
      });
      activeStories[evt.id] = {
        business_id: evt.id,
        media_urls: allMedia,
        story_type: evt.stories[0].type || 'photos',
        business_name: evt.title,
        business_logo: evt.logo || evt.thumbnail_image_url || '',
        time_ago: '',
        is_active: true,
        _inline: true
      };
    }
  });
};

// ====== Story Report System ======
const STORY_REPORT_REASONS = [
  { value: 'inappropriate_content', label: 'Inappropriate Content' },
  { value: 'non_halal', label: 'Non-Halal Content' },
  { value: 'offensive_language', label: 'Offensive Language' },
  { value: 'hate_speech', label: 'Hate Speech' },
  { value: 'spam_scam', label: 'Spam or Scam' },
  { value: 'misleading', label: 'Misleading Information' },
  { value: 'copyright_violation', label: 'Copyright Violation' },
  { value: 'violence', label: 'Violence' },
  { value: 'illegal_activity', label: 'Illegal Activity' },
  { value: 'other', label: 'Other' }
];

let isUserLoggedIn = false;
let currentUserId = null;
let currentUserName = '';
let reportStoryId = null;
let storyCsrfToken = '';

function checkStorySession() {
  fetch('api/users.php?action=check')
    .then(r => r.json())
    .then(d => {
      isUserLoggedIn = !!(d.authenticated);
      storyCsrfToken = d.csrf_token || '';
      if (d.user) {
        currentUserId = d.user.id;
        currentUserName = d.user.name;
      }
    })
    .catch(() => { isUserLoggedIn = false; });
}
checkStorySession();

document.addEventListener('DOMContentLoaded', function() {
  const reportBtn = document.getElementById('story-report-btn');
  const reportOverlay = document.getElementById('story-report-overlay');
  if (!reportBtn || !reportOverlay) return;

  // Open report modal
  reportBtn.addEventListener('click', function() {
    if (!isUserLoggedIn) {
      alert('Please log in to report this story.');
      return;
    }
    if (!currentStoryData) return;
    reportStoryId = currentStoryData.id;

    // Check if already reported
    fetch('api/story-reports.php?action=check-story&story_id=' + encodeURIComponent(reportStoryId))
      .then(r => r.json())
      .then(d => {
        if (d.reported) {
          alert('You have already reported this story.');
          return;
        }
        openStoryReportModal();
      })
      .catch(() => openStoryReportModal());
  });

  // Build reason list
  const reasonsContainer = document.getElementById('story-report-reasons');
  if (reasonsContainer) {
    reasonsContainer.innerHTML = STORY_REPORT_REASONS.map(r =>
      '<label><input type="radio" name="report-reason" value="' + r.value + '"> ' + r.label + '</label>'
    ).join('');
  }

  // Reason selection enables submit
  reasonsContainer.addEventListener('change', function(e) {
    if (e.target.name === 'report-reason') {
      document.getElementById('story-report-submit').disabled = false;
    }
  });

  // Character count
  const commentField = document.getElementById('story-report-comment');
  const charCount = document.getElementById('story-report-char-count');
  if (commentField && charCount) {
    commentField.addEventListener('input', function() {
      charCount.textContent = this.value.length + ' / 500';
    });
  }

  // Close handlers
  function closeReportModal() {
    reportOverlay.classList.remove('show');
    document.getElementById('story-report-error').style.display = 'none';
    document.getElementById('story-report-success').style.display = 'none';
    document.getElementById('story-report-submit').disabled = true;
    document.querySelector('input[name="report-reason"]:checked') && (document.querySelector('input[name="report-reason"]:checked').checked = false);
    document.getElementById('story-report-comment').value = '';
    document.getElementById('story-report-char-count').textContent = '0 / 500';
  }

  document.getElementById('story-report-close').addEventListener('click', closeReportModal);
  document.getElementById('story-report-cancel').addEventListener('click', closeReportModal);
  reportOverlay.addEventListener('click', function(e) {
    if (e.target === reportOverlay) closeReportModal();
  });

  // Submit report
  document.getElementById('story-report-submit').addEventListener('click', function() {
    const reason = document.querySelector('input[name="report-reason"]:checked');
    if (!reason) return;
    const comment = document.getElementById('story-report-comment').value.trim();
    const submitBtn = document.getElementById('story-report-submit');
    const errEl = document.getElementById('story-report-error');
    const successEl = document.getElementById('story-report-success');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    errEl.style.display = 'none';
    successEl.style.display = 'none';

    fetch('api/story-reports.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': storyCsrfToken },
      body: JSON.stringify({
        story_id: reportStoryId,
        reason: reason.value,
        comment: comment
      })
    })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        successEl.textContent = 'Report submitted. Thank you for helping keep HALAL MAP safe.';
        successEl.style.display = 'block';
        submitBtn.textContent = 'Reported';
      } else {
        errEl.textContent = d.error || 'Failed to submit report.';
        errEl.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Report';
      }
    })
    .catch(err => {
      errEl.textContent = 'Connection error: ' + (err.message || 'unknown');
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Report';
    });
  });
});

function openStoryReportModal() {
  document.getElementById('story-report-error').style.display = 'none';
  document.getElementById('story-report-success').style.display = 'none';
  document.getElementById('story-report-submit').disabled = true;
  document.getElementById('story-report-submit').textContent = 'Submit Report';
  document.getElementById('story-report-comment').value = '';
  document.getElementById('story-report-char-count').textContent = '0 / 500';
  var checked = document.querySelector('input[name="report-reason"]:checked');
  if (checked) checked.checked = false;
  document.getElementById('story-report-overlay').classList.add('show');
}

})();

// ====== Quran Player ======
const QURAN_SURAHS = [
[1,"Al-Faatiha","الفاتحة",7],[2,"Al-Baqara","البقرة",286],[3,"Aal-i-Imraan","آل عمران",200],[4,"An-Nisaa","النساء",176],[5,"Al-Maaida","المائدة",120],[6,"Al-An'aam","الأنعام",165],[7,"Al-A'raaf","الأعراف",206],[8,"Al-Anfaal","الأنفال",75],[9,"At-Tawba","التوبة",129],[10,"Yunus","يونس",109],[11,"Hud","هود",123],[12,"Yusuf","يوسف",111],[13,"Ar-Ra'd","الرعد",43],[14,"Ibraahiim","إبراهيم",52],[15,"Al-Hijr","الحجر",99],[16,"An-Nahl","النحل",128],[17,"Al-Israa","الإسراء",111],[18,"Al-Kahf","الكهف",110],[19,"Maryam","مريم",98],[20,"Taa-Haa","طه",135],[21,"Al-Anbiyaa","الأنبياء",112],[22,"Al-Hajj","الحج",78],[23,"Al-Muminoon","المؤمنون",118],[24,"An-Noor","النور",64],[25,"Al-Furqaan","الفرقان",77],[26,"Ash-Shu'araa","الشعراء",227],[27,"An-Naml","النمل",93],[28,"Al-Qasas","القصص",88],[29,"Al-Ankaboot","العنكبوت",69],[30,"Ar-Room","الروم",60],[31,"Luqmaan","لقمان",34],[32,"As-Sajda","السجدة",30],[33,"Al-Ahzaab","الأحزاب",73],[34,"Saba","سبأ",54],[35,"Faatir","فاطر",45],[36,"Yaseen","يس",83],[37,"As-Saaffaat","الصافات",182],[38,"Saad","ص",88],[39,"Az-Zumar","الزمر",75],[40,"Al-Ghaafir","غافر",85],[41,"Fussilat","فصلت",54],[42,"Ash-Shura","الشورى",53],[43,"Az-Zukhruf","الزخرف",89],[44,"Ad-Dukhaan","الدخان",59],[45,"Al-Jaathiya","الجاثية",37],[46,"Al-Ahqaf","الأحقاف",35],[47,"Muhammad","محمد",38],[48,"Al-Fath","الفتح",29],[49,"Al-Hujuraat","الحجرات",18],[50,"Qaaf","ق",45],[51,"Adh-Dhaariyat","الذاريات",60],[52,"At-Tur","الطور",49],[53,"An-Najm","النجم",62],[54,"Al-Qamar","القمر",55],[55,"Ar-Rahmaan","الرحمن",78],[56,"Al-Waaqia","الواقعة",96],[57,"Al-Hadid","الحديد",29],[58,"Al-Mujaadila","المجادلة",22],[59,"Al-Hashr","الحشر",24],[60,"Al-Mumtahana","الممتحنة",13],[61,"As-Saff","الصف",14],[62,"Al-Jumu'a","الجمعة",11],[63,"Al-Munaafiqoon","المنافقون",11],[64,"At-Taghaabun","التغابن",18],[65,"At-Talaaq","الطلاق",12],[66,"At-Tahrim","التحريم",12],[67,"Al-Mulk","الملك",30],[68,"Al-Qalam","القلم",52],[69,"Al-Haaqqa","الحاقة",52],[70,"Al-Ma'aarij","المعارج",44],[71,"Nuh","نوح",28],[72,"Al-Jinn","الجن",28],[73,"Al-Muzzammil","المزمل",20],[74,"Al-Muddaththir","المدثر",56],[75,"Al-Qiyaama","القيامة",40],[76,"Al-Insaan","الإنسان",31],[77,"Al-Mursalaat","المرسلات",50],[78,"An-Naba","النبأ",40],[79,"An-Naazi'aat","النازعات",46],[80,"Abasa","عبس",42],[81,"At-Takwir","التكوير",29],[82,"Al-Infitaar","الانفطار",19],[83,"Al-Mutaffifeen","المطففين",36],[84,"Al-Inshiqaaq","الانشقاق",25],[85,"Al-Burooj","البروج",22],[86,"At-Taariq","الطارق",17],[87,"Al-A'laa","الأعلى",19],[88,"Al-Ghaashiya","الغاشية",26],[89,"Al-Fajr","الفجر",30],[90,"Al-Balad","البلد",20],[91,"Ash-Shams","الشمس",15],[92,"Al-Layl","الليل",21],[93,"Ad-Duhaa","الضحى",11],[94,"Ash-Sharh","الشرح",8],[95,"At-Tin","التين",8],[96,"Al-Alaq","العلق",19],[97,"Al-Qadr","القدر",5],[98,"Al-Bayyina","البينة",8],[99,"Az-Zalzala","الزلزلة",8],[100,"Al-Aadiyaat","العاديات",11],[101,"Al-Qaari'a","القارعة",11],[102,"At-Takaathur","التكاثر",8],[103,"Al-Asr","العصر",3],[104,"Al-Humaza","الهمزة",9],[105,"Al-Fil","الفيل",5],[106,"Quraysh","قريش",4],[107,"Al-Maa'un","الماعون",7],[108,"Al-Kawthar","الكوثر",3],[109,"Al-Kaafiroon","الكافرون",6],[110,"An-Nasr","النصر",3],[111,"Al-Masad","المسد",5],[112,"Al-Ikhlaas","الإخلاص",4],[113,"Al-Falaq","الفلق",5],[114,"An-Naas","الناس",6]
];

const QURAN_RECITERS = [
  { id: 'ar.saadalghamdi', name: 'Saad Al-Ghamdi' },
  { id: 'ar.mahermuaiqly', name: 'Maher Al-Muaiqly' },
  { id: 'ar.hudhaify', name: 'Ali Al-Hudhaify' },
  { id: 'ar.abdulbasitmurattal', name: 'Abdul Basit' },
  { id: 'ar.khalidalqahtani', name: 'Khalid Al-Qahtani' },
  { id: 'ar.hanirifai', name: 'Hani Rifai' },
  { id: 'ar.faresabbad', name: 'Fares Abbad' },
  { id: 'ar.sadaqatali', name: 'Sadaqat Ali' },
  { id: 'ar.salahalbudair', name: 'Salah Al-Budair' },
  { id: 'ar.abdulmuhsinalqasim', name: 'AbdulMuhsin Al-Qasim' }
];

let quranAudio = null;
let quranIsPlaying = false;

function initQuran() {
  const reciterSel = document.getElementById('quran-reciter');
  const surahSel = document.getElementById('quran-surah');
  if (!reciterSel || !surahSel) return;

  reciterSel.innerHTML = QURAN_RECITERS.map(r => '<option value="' + r.id + '">' + r.name + '</option>').join('');
  surahSel.innerHTML = '<option value="">' + (LANG === 'de' ? 'Surah auswählen' : 'Select Surah') + '</option>'
    + QURAN_SURAHS.map(s => '<option value="' + s[0] + '">' + s[0] + '. ' + s[1] + '</option>').join('');
}

function toggleQuran() {
  const section = document.getElementById('quran-section');
  if (section) section.classList.toggle('collapsed');
}

function toggleQuranPlay() {
  if (quranIsPlaying) { stopQuran(); return; }
  const surahSel = document.getElementById('quran-surah');
  const surahNum = parseInt(surahSel.value);
  if (!surahNum) return;
  const reciterSel = document.getElementById('quran-reciter');
  const reciter = reciterSel ? reciterSel.value : 'ar.abdurrahmaansudais';
  playQuran(reciter, surahNum);
}

function playQuran(reciter, surahNum) {
  if (quranAudio) { quranAudio.pause(); quranAudio = null; }
  quranAudio = new Audio('https://cdn.islamic.app/quran/audio-surah/' + reciter + '/' + surahNum + '.mp3');
  quranAudio.play().then(() => {
    quranIsPlaying = true; updateQuranBtn();
    quranAudio.onended = () => { quranIsPlaying = false; updateQuranBtn(); };
  }).catch(() => { quranIsPlaying = false; updateQuranBtn(); });
}

function stopQuran() { if (quranAudio) { quranAudio.pause(); quranAudio = null; } quranIsPlaying = false; updateQuranBtn(); }

function playSurah(surahNum) {
  const surahSel = document.getElementById('quran-surah');
  if (!surahSel) return;
  surahSel.value = surahNum;
  const reciterSel = document.getElementById('quran-reciter');
  const reciter = reciterSel ? reciterSel.value : 'ar.abdurrahmaansudais';
  stopQuran();
  playQuran(reciter, surahNum);
}

function nextSurah() {
  const sel = document.getElementById('quran-surah');
  if (!sel) return;
  const current = parseInt(sel.value) || 0;
  const next = current < 114 ? current + 1 : 1;
  playSurah(next);
}

function prevSurah() {
  const sel = document.getElementById('quran-surah');
  if (!sel) return;
  const current = parseInt(sel.value) || 2;
  const prev = current > 1 ? current - 1 : 114;
  playSurah(prev);
}

// ====== Jobs Drawer ======
var allJobs = [];
let jobsDrawerOpen = false;
let jobsLoaded = false;

async function loadJobs() {
  try {
    const r = await fetch('data/jobs.json?_t=' + Date.now(), {cache: 'no-store'});
    allJobs = await r.json();
    if (!Array.isArray(allJobs)) allJobs = [];
    console.log('loadJobs: fetched', allJobs.length, 'jobs');
  } catch (e) { console.warn('loadJobs error:', e); allJobs = []; }
  jobsLoaded = true;
  renderJobs();
}

function toggleJobsDrawer() {
  const drawer = document.getElementById('jobs-drawer');
  if (!drawer) return;
  const wasOpen = drawer.classList.contains('jd-open');
  if (wasOpen) {
    drawer.classList.remove('jd-open');
    jobsDrawerOpen = false;
  } else {
    if (!hasLocationSelected()) {
      _pendingDrawerAction = toggleJobsDrawer;
      showLocationPopup();
      return;
    }
    drawer.classList.remove('jd-hidden');
    drawer.classList.add('jd-open');
    jobsDrawerOpen = true;
    // Always fetch fresh data when opening the drawer
    loadJobs();
  }
}

function closeJobsDrawer() {
  const drawer = document.getElementById('jobs-drawer');
  if (drawer) { drawer.classList.remove('jd-open'); }
  jobsDrawerOpen = false;
}

function filterJobs() {
  renderJobs();
}

// Preload jobs on page load
document.addEventListener('DOMContentLoaded', loadJobs);

function renderJobs() {
  const body = document.getElementById('jd-body');
  if (!body) { console.warn('renderJobs: jd-body not found'); return; }

  const q = (document.getElementById('jd-search')?.value || '').toLowerCase().trim();
  const typeFilter = document.getElementById('jd-type-filter')?.value || 'all';
  const timeFilter = document.getElementById('jd-sort-filter')?.value || 'all';

  if (!allJobs || !Array.isArray(allJobs) || allJobs.length === 0) {
    body.innerHTML = '<div class="jd-empty">' + (LANG === 'de' ? 'Keine Jobs verfügbar' : 'No jobs available') + '</div>';
    return;
  }

  const now = Date.now();
  const timeLimits = { day: 86400000, week: 604800000, month: 2592000000 };

  let filtered = allJobs.filter(j => {
    if (j.status !== 'active') return false;
    if (q) {
      const searchStr = [j.title, j.businessName, j.location, j.category, j.description].filter(Boolean).join(' ').toLowerCase();
      if (!searchStr.includes(q)) return false;
    }
    if (typeFilter !== 'all' && j.employmentType !== typeFilter) return false;
    if (timeFilter !== 'all') {
      const age = now - new Date(j.createdAt || 0).getTime();
      if (age > (timeLimits[timeFilter] || 0)) return false;
    }
    // City/location filter
    var cf = document.getElementById('city-filter');
    var selCity = cf ? cf.value : 'all';
    var selCoords = getSelectedCoords();
    if (selCity && selCity !== 'all') {
      if (j.location === selCity) return true;
      // Try radius-based via businessId
      var biz = allBusinesses.find(function(b) { return b.id === j.businessId; });
      if (biz && biz.latitude && biz.longitude && selCoords) {
        var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(biz.latitude), parseFloat(biz.longitude));
        if (d <= RADIUS_KM) return true;
      }
      return false;
    }
    if (selCoords) {
      var biz2 = allBusinesses.find(function(b) { return b.id === j.businessId; });
      if (biz2 && biz2.latitude && biz2.longitude) {
        var d2 = getDistance(selCoords.lat, selCoords.lng, parseFloat(biz2.latitude), parseFloat(biz2.longitude));
        if (d2 <= RADIUS_KM) return true;
      }
      if (j.location) {
        var cityCoords = CITY_COORDS[j.location];
        if (cityCoords) {
          var d3 = getDistance(selCoords.lat, selCoords.lng, cityCoords[1], cityCoords[0]);
          if (d3 <= RADIUS_KM) return true;
        }
      }
      return false;
    }
    return true;
  });

  // Sort newest first
  filtered.sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  if (filtered.length === 0) {
    body.innerHTML = '<div class="jd-empty">' + (LANG === 'de' ? 'Keine Jobs gefunden' : 'No jobs found') + '</div>';
    return;
  }

  const typeLabels = {
    'full-time': LANG === 'de' ? 'Vollzeit' : 'Full-Time',
    'part-time': LANG === 'de' ? 'Teilzeit' : 'Part-Time',
    'internship': LANG === 'de' ? 'Praktikum' : 'Internship',
    'minijob': 'Minijob',
    'freelance': 'Freelance',
    'volunteer': LANG === 'de' ? 'Ehrenamt' : 'Volunteer'
  };

  body.innerHTML = filtered.map(j => {
    const cat = j.category || '';

    const jBiz = allBusinesses.find(b => b.id === j.businessId);
    const jThumb = jBiz?.thumbnail_image_url || jBiz?.image || '';
    const jCatInfo = jBiz ? getCategoryInfo(jBiz.category) : null;
    const jCatIcon = jCatInfo?.icon || '💼';
    const jCardTop = jThumb
      ? '<div class="jd-card-top" style="background-image:url(' + jThumb + ');background-size:cover;background-position:center;"></div>'
      : '<div class="jd-card-top" style="font-size:28px;">' + jCatIcon + '</div>';
    return '<div class="jd-card" onclick="openJobDetails(\'' + j.id + '\')">'
      + jCardTop
      + '<div class="jd-card-body">'
      + '<div class="jd-card-cat" style="display:flex;align-items:center;justify-content:space-between;">' + '<span>' + escHtml(cat) + '</span>' + (j.featured ? '<span class="jd-featured-badge" style="font-size:10px;flex-shrink:0;">⭐ Featured</span>' : '') + '</div>'
      + '<div class="jd-card-title">' + escHtml(j.title) + '</div>'
      + '<div class="jd-card-company">' + escHtml(j.businessName) + '</div>'
      + '<div class="jd-card-meta">'
      + '<span>📍 ' + escHtml(j.location || '') + '</span>'
      + '<span>💼 ' + (typeLabels[j.employmentType] || j.employmentType) + '</span>'
      + '</div>'
      + (j.description ? '<div class="jd-card-desc">' + escHtml(j.description) + '</div>' : '')
      + '<div class="jd-card-actions">'
      + '<button class="jd-card-btn jd-apply-btn" onclick="event.stopPropagation();applyToJob(\'' + j.id + '\')">' + (LANG === 'de' ? 'Bewerben' : 'Apply') + '</button>'
      + '<button class="jd-card-btn" onclick="event.stopPropagation();openJobDetails(\'' + j.id + '\')">' + (LANG === 'de' ? 'Details' : 'Details') + '</button>'
      + '</div>'
      + '</div>'
      + '</div>';
  }).join('');
}

function openJobDetails(jobId) {
  console.log('openJobDetails called with:', jobId);
  try {
  const job = allJobs.find(j => j.id === jobId);
  if (!job) { console.warn('Job not found:', jobId, 'allJobs length:', allJobs ? allJobs.length : 'undefined'); return; }
  closeJobsDrawer();
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay) { console.warn('video-popup-overlay not found'); return; }
  if (!content) { console.warn('video-popup-content not found'); return; }

  const typeLabels = {
    'full-time': LANG === 'de' ? 'Vollzeit' : 'Full-Time',
    'part-time': LANG === 'de' ? 'Teilzeit' : 'Part-Time',
    'internship': LANG === 'de' ? 'Praktikum' : 'Internship',
    'minijob': 'Minijob',
    'freelance': 'Freelance',
    'volunteer': LANG === 'de' ? 'Ehrenamt' : 'Volunteer'
  };

  const jBiz2 = Array.isArray(allBusinesses) ? allBusinesses.find(b => b.id === job.businessId) : null;
  const bizLogo = jBiz2?.logo || '';
  const bizName = jBiz2?.name || job.businessName || '';
  const jCatInfo2 = jBiz2 ? (typeof getCategoryInfo === 'function' ? getCategoryInfo(jBiz2.category) : null) : null;
  const jCatIcon2 = jCatInfo2?.icon || '💼';
  const logoHtml = bizLogo
    ? '<img src="' + bizLogo + '" style="width:48px;height:48px;border-radius:10px;object-fit:contain;border:1px solid var(--glass-border);background:var(--input-bg);flex-shrink:0;" />'
    : '<div style="width:48px;height:48px;border-radius:10px;background:var(--input-bg);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">' + jCatIcon2 + '</div>';
  content.innerHTML = ''
    + '<button class="halal-sb-close" onclick="document.getElementById(\'video-popup-overlay\').classList.remove(\'show\')" style="position:absolute;top:18px;right:20px;"><i data-lucide="x" style="width:18px;height:18px;"></i></button>'
    + '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">'
    + logoHtml
    + '<div style="flex:1;min-width:0;">'
    + '<div class="vp-cat" style="color:var(--accent);">' + (job.featured ? '<span class="jd-featured-badge" style="margin-right:6px;">⭐ Featured</span>' : '') + escHtml(job.category || '') + '</div>'
    + '<div class="vp-name" style="font-size:18px;">' + escHtml(job.title) + '</div>'
    + '<div style="font-size:13px;color:var(--accent);font-weight:600;margin-top:1px;">' + escHtml(bizName) + '</div>'
    + '</div>'
    + '</div>'
    + '<div class="jd-card-meta" style="margin-bottom:14px;">'
    + '<span>📍 ' + escHtml(job.location || '') + '</span>'
    + '<span>💼 ' + (typeLabels[job.employmentType] || job.employmentType) + '</span>'
    + '</div>'
    + (job.description ? '<div class="vp-desc" style="white-space:pre-line;">' + escHtml(job.description) + '</div>' : '')
    + '<div style="border-top:1px solid var(--glass-border);margin:14px 0;"></div>'
    + '<div style="display:flex;gap:12px;flex-wrap:wrap;">'
    + '<button class="vp-route-btn" onclick="applyToJob(\'' + job.id + '\')">'
    + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg> '
    + (LANG === 'de' ? 'Bewerben' : 'Apply')
    + '</button>'
    + '</div>';

  if (typeof lucide !== 'undefined') lucide.createIcons();
  overlay.classList.add('show');
  console.log('openJobDetails: popup shown for', jobId);
  } catch (e) { console.error('openJobDetails error:', e); }
}

function applyToJob(jobId) {
  const job = allJobs.find(j => j.id === jobId);
  if (!job) return;
  showApplicationForm(job);
}

function closeApplicationForm() {
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (overlay) overlay.classList.remove('show');
  if (content) content.innerHTML = '';
}

function showApplicationForm(job) {
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay || !content) return;

  const isDe = LANG === 'de';

  content.innerHTML = '<div style="max-width:540px;margin:0 auto;">'
    + '<div style="font-size:18px;font-weight:700;margin-bottom:4px;display:flex;align-items:center;gap:8px;">'
    + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>'
    + escHtml(isDe ? 'Bewerbung' : 'Application') + '</div>'
    + '<div style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;">'
    + escHtml(job.title) + ' — ' + escHtml(job.businessName) + '</div>'
    + '<form id="application-form" style="display:flex;flex-direction:column;gap:10px;" onsubmit="submitApplication(event)">'
    + '<input type="hidden" name="jobId" value="' + escHtml(job.id) + '">'
    + '<input type="hidden" name="jobTitle" value="' + escHtml(job.title) + '">'
    + '<input type="hidden" name="businessId" value="' + escHtml(job.businessId || '') + '">'
    + '<input type="hidden" name="businessOwnerEmail" value="' + escHtml(job.businessOwnerEmail || '') + '">'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Vollständiger Name *' : 'Full Name *') + '</label><input type="text" name="applicantName" class="af-input" required placeholder="' + escHtml(isDe ? 'Max Mustermann' : 'John Doe') + '"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'E-Mail *' : 'Email *') + '</label><input type="email" name="applicantEmail" class="af-input" required placeholder="max@example.com"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Telefon' : 'Phone') + '</label><input type="tel" name="applicantPhone" class="af-input" placeholder="+49 123 456789"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Stadt / Ort' : 'City / Location') + '</label><input type="text" name="applicantCity" class="af-input" placeholder="' + escHtml(isDe ? 'Hannover' : 'Berlin') + '"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Berufsbezeichnung' : 'Job Title / Profession') + '</label><input type="text" name="applicantJobTitle" class="af-input" placeholder="' + escHtml(isDe ? 'Koch, Verkäufer, ...' : 'Chef, Salesperson, ...') + '"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Berufserfahrung (Jahre)' : 'Years of Experience') + '</label><input type="text" name="yearsExperience" class="af-input" placeholder="2"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Fähigkeiten' : 'Skills') + '</label><textarea name="skills" class="af-input af-ta" rows="2" placeholder="' + escHtml(isDe ? 'Teamarbeit, Kundenservice, ...' : 'Teamwork, Customer Service, ...') + '"></textarea></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Kurze Nachricht' : 'Short Cover Message') + '</label><textarea name="coverMessage" class="af-input af-ta" rows="3" placeholder="' + escHtml(isDe ? 'Warum möchtest du dich bewerben?' : 'Why do you want to apply?') + '"></textarea></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Lebenslauf (PDF, DOC, PNG, JPG)' : 'CV / Resume (PDF, DOC, PNG, JPG)') + ' <span style="color:var(--text-secondary);font-size:11px;">' + escHtml(isDe ? '(optional)' : '(optional)') + '</span></label><input type="file" name="cvFile" class="af-input" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Portfolio / Webseite' : 'Portfolio / Website Link') + ' <span style="color:var(--text-secondary);font-size:11px;">' + escHtml(isDe ? '(optional)' : '(optional)') + '</span></label><input type="text" name="portfolioUrl" class="af-input" placeholder="www.example.com"></div></div>'
    + '<div style="display:flex;gap:8px;margin-top:6px;">'
    + '<button type="submit" id="app-submit-btn" style="flex:1;padding:12px;background:var(--accent);color:#000;border:none;border-radius:12px;font-weight:700;font-size:14px;cursor:pointer;">' + escHtml(isDe ? 'Bewerbung absenden' : 'Submit Application') + '</button>'
    + '</div>'
    + '<div id="app-status" style="font-size:12px;text-align:center;color:var(--text-secondary);"></div>'
    + '</form></div>';

  closeJobsDrawer();
  overlay.classList.add('show');
}

async function submitApplication(e) {
  e.preventDefault();
  const form = document.getElementById('application-form');
  const submitBtn = document.getElementById('app-submit-btn');
  const statusEl = document.getElementById('app-status');
  if (!form || !submitBtn) return;

  const isDe = LANG === 'de';
  submitBtn.disabled = true;
  submitBtn.textContent = isDe ? 'Wird gesendet...' : 'Sending...';
  statusEl.textContent = '';

  try {
    // Upload CV first if selected
    const fileInput = form.querySelector('input[name="cvFile"]');
    let cvPath = '';
    if (fileInput && fileInput.files && fileInput.files[0]) {
      const fd = new FormData();
      fd.append('cv', fileInput.files[0]);
      const uploadR = await fetch('api/upload-cv.php', { method: 'POST', body: fd });
      if (!uploadR.ok) {
        const txt = await uploadR.text();
        throw new Error('CV upload failed: HTTP ' + uploadR.status + ' ' + txt.slice(0, 200));
      }
      const uploadData = await uploadR.json();
      if (uploadData.success) {
        cvPath = uploadData.path;
      } else {
        statusEl.textContent = isDe ? 'CV Upload fehlgeschlagen' : 'CV upload failed';
        submitBtn.disabled = false;
        submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
        return;
      }
    }

    // Gather form data
    const data = {
      jobId: form.querySelector('input[name="jobId"]').value,
      jobTitle: form.querySelector('input[name="jobTitle"]').value,
      businessId: form.querySelector('input[name="businessId"]').value,
      businessOwnerEmail: form.querySelector('input[name="businessOwnerEmail"]').value,
      applicantName: form.querySelector('input[name="applicantName"]').value.trim(),
      applicantEmail: form.querySelector('input[name="applicantEmail"]').value.trim(),
      applicantPhone: form.querySelector('input[name="applicantPhone"]').value.trim(),
      applicantCity: form.querySelector('input[name="applicantCity"]').value.trim(),
      applicantJobTitle: form.querySelector('input[name="applicantJobTitle"]').value.trim(),
      yearsExperience: form.querySelector('input[name="yearsExperience"]').value.trim(),
      skills: form.querySelector('textarea[name="skills"]').value.trim(),
      coverMessage: form.querySelector('textarea[name="coverMessage"]').value.trim(),
      portfolioUrl: form.querySelector('input[name="portfolioUrl"]').value.trim(),
      cvFilePath: cvPath
    };

    const r = await fetch('api/applications.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (!r.ok) {
      const text = await r.text();
      throw new Error('HTTP ' + r.status + ': ' + text.slice(0, 200));
    }
    const result = await r.json();

    if (result.success) {
      statusEl.innerHTML = '<span style="color:#22c55e;font-weight:600;">' + (isDe ? '✓ Bewerbung erfolgreich gesendet!' : '✓ Application submitted successfully!') + '</span>';
      submitBtn.textContent = isDe ? 'Gesendet ✓' : 'Sent ✓';
      setTimeout(() => closeApplicationForm(), 2500);
    } else {
      statusEl.textContent = result.error || (isDe ? 'Fehler beim Senden' : 'Error submitting');
      submitBtn.disabled = false;
      submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
    }
  } catch (err) {
    console.error('Application submit error:', err);
    statusEl.textContent = (isDe ? 'Fehler: ' : 'Error: ') + (err.message || err);
    submitBtn.disabled = false;
    submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
  }
}

// ====== Event Marker Functions ======

function createEventMarkerElement(event) {
  var hasStory = activeStories[event.id] && activeStories[event.id].is_active;
  var el = document.createElement('div');
  el.className = 'biz-marker';
  el.dataset.eventId = event.id;
  el.title = event.title || '';

  var logoUrl = event.logo || '';
  var hasLogo = !!logoUrl;
  var bodyContent = hasLogo
    ? '<img src="' + escHtml(logoUrl) + '" alt="' + escHtml(event.title || '') + '" class="biz-marker-img" />'
    : '';

  var storyRingHtml = hasStory
    ? '<div class="story-ring"><div class="ring-pulse"></div><div class="ring-pulse"></div><div class="ring-pulse"></div></div>'
    : '';

  el.innerHTML = ''
    + '<div class="biz-marker-label"><span class="biz-marker-name">' + escHtml(event.title || '') + '</span></div>'
    + '<div class="biz-marker-body' + (hasStory ? ' story-active' : '') + '">' + storyRingHtml + bodyContent + '</div>';

  if (!hasLogo) el.classList.add('no-logo');

  var longPressTimer = null;
  el.addEventListener('touchstart', function() {
    longPressTimer = setTimeout(function() {
      el.classList.add('long-press');
      longPressTimer = null;
    }, 500);
  }, { passive: true });
  el.addEventListener('touchmove', function() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    el.classList.remove('long-press');
  }, { passive: true });
  el.addEventListener('touchend', function(e) {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    } else {
      e.preventDefault();
      setTimeout(function() { el.classList.remove('long-press'); }, 2000);
    }
  });

  el.addEventListener('click', function(e) {
    e.stopPropagation();
    if (typeof endJourney === 'function') endJourney();
    if (typeof closeSidebar === 'function') closeSidebar();
    if (window.closeVideoPopup) window.closeVideoPopup();
    if (typeof clearRouteLine === 'function') clearRouteLine();
    document.querySelectorAll('.biz-marker.active, .flip-marker.active').forEach(function(m) { m.classList.remove('active'); });
    el.classList.add('active');
    closeEventsDrawer();
    if (hasStory && window.openStoryViewer) {
      window.openStoryViewer(event.id);
    } else {
      openEventVideoPopup(event);
    }
  });

  return el;
}

function isEventApproved(event) {
  if (!event) return false;
  if (event.qualified === false) return false;
  var status = String(event.status || '').toLowerCase();
  if (status && status !== 'active' && status !== 'approved') return false;
  if (event.endDate) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var end = new Date(event.endDate);
    if (!isNaN(end.getTime()) && end < today) return false;
  }
  return true;
}

function getVisibleEvents(events, options) {
  var items = Array.isArray(events) ? events.slice() : [];
  var opts = options || {};
  var includeInactive = !!opts.includeInactive;
  var requireCoordinates = !!opts.requireCoordinates;
  var q = String(opts.query || '').toLowerCase().trim();
  var selCity = opts.city;
  var selCoords = opts.coords || null;

  items = items.filter(function(e) {
    if (!includeInactive && !isEventApproved(e)) return false;
    if (!requireCoordinates) return true;
    return !!(e && e.latitude != null && e.longitude != null && e.latitude !== '' && e.longitude !== '');
  });

  if (selCity && selCity !== 'all') {
    items = items.filter(function(e) {
      if ((e.city || '') === selCity) return true;
      if (selCoords) {
        var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(e.latitude), parseFloat(e.longitude));
        return d <= RADIUS_KM;
      }
      return false;
    });
  } else if (selCoords) {
    items = items.filter(function(e) {
      var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(e.latitude), parseFloat(e.longitude));
      return d <= RADIUS_KM;
    });
  }

  if (q) {
    items = items.filter(function(e) {
      return (e.title && e.title.toLowerCase().includes(q)) ||
             (e.organizer && e.organizer.toLowerCase().includes(q)) ||
             (e.city && e.city.toLowerCase().includes(q));
    });
  }

  return items;
}

function refreshEventMarkers() {
  if (!eventsLoaded) return;
  var cityVal = document.getElementById('city-filter')?.value || 'all';
  var selCoords = getSelectedCoords();
  addEventMarkers(getVisibleEvents(allEvents, {
    city: cityVal,
    coords: selCoords,
    requireCoordinates: true
  }));
}

function addEventMarkers(events) {
  if (!window.map) { console.warn('addEventMarkers: window.map not ready'); return; }
  removeEventMarkers();
  if (!events || !events.length) { console.log('addEventMarkers: no events'); return; }
  var added = 0;
  events.forEach(function(e) {
    try {
      var el = createEventMarkerElement(e);
      var marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([e.longitude, e.latitude])
        .addTo(window.map);
      marker._eventId = e.id;
      eventMarkers.push(marker);
      added++;
    } catch(err) {
      console.warn('addEventMarkers error for', e.id, err);
    }
  });
  console.log('addEventMarkers: added', added, 'markers');
}

function removeEventMarkers() {
  eventMarkers.forEach(function(m) { m.remove(); });
  eventMarkers = [];
}

// ====== Location Prompt ======
function hasLocationSelected() {
  var cityVal = document.getElementById('city-filter')?.value;
  if (cityVal && cityVal !== 'all') return true;
  if (typeof getHasLocation === 'function' && getHasLocation()) return true;
  return false;
}

var _pendingDrawerAction = null;

function showLocationPopup() {
  var overlay = document.getElementById('location-popup-overlay');
  if (!overlay) return;
  overlay.style.display = 'flex';

  // Update labels
  var title = document.getElementById('loc-popup-title');
  if (title) title.textContent = LANG === 'de' ? 'Bitte wählen Sie Ihren Standort' : 'Please select your location';
  var text = document.getElementById('loc-popup-text');
  if (text) text.textContent = LANG === 'de' ? 'Wählen Sie eine Stadt aus oder teilen Sie Ihren Standort, um Anzeigen, Jobs und Veranstaltungen in Ihrer Nähe zu sehen.' : 'Select a city or share your location to view nearby ads, jobs, and events.';
  var cityBtn = document.getElementById('loc-popup-city-btn');
  if (cityBtn) cityBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> ' + (LANG === 'de' ? 'Standort auswählen' : 'Select Location');
  var gpsBtn = document.getElementById('loc-popup-gps-btn');
  if (gpsBtn) gpsBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> ' + (LANG === 'de' ? 'Mein Standort teilen' : 'Share My Location');
}

function hideLocationPopup() {
  var overlay = document.getElementById('location-popup-overlay');
  if (overlay) overlay.style.display = 'none';
  _pendingDrawerAction = null;
}

function retryPendingDrawer() {
  var fn = _pendingDrawerAction;
  var overlay = document.getElementById('location-popup-overlay');
  if (overlay) overlay.style.display = 'none';
  if (fn && typeof fn === 'function') {
    _pendingDrawerAction = null;
    fn();
  }
}

// Setup location popup event listeners
document.addEventListener('DOMContentLoaded', function() {
  var overlay = document.getElementById('location-popup-overlay');
  if (!overlay) return;
  // Close on overlay click
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) hideLocationPopup();
  });
  // Close button
  document.getElementById('loc-popup-close')?.addEventListener('click', hideLocationPopup);
  // Select Location button - expand search bar
  document.getElementById('loc-popup-city-btn')?.addEventListener('click', function() {
    var overlay = document.getElementById('location-popup-overlay');
    if (overlay) overlay.style.display = 'none';
    var sb = document.getElementById('search-bar');
    if (sb) {
      sb.classList.remove('sb-collapsed');
      sb.classList.add('sb-expanded');
    }
    var citySel = document.getElementById('city-filter');
    if (citySel) citySel.focus();
  });
  // GPS button
  document.getElementById('loc-popup-gps-btn')?.addEventListener('click', function() {
    if (typeof locateUser === 'function') locateUser();
    // Check after a few seconds if GPS succeeded, then retry
    var maxChecks = 10;
    var checkInterval = setInterval(function() {
      if (hasLocationSelected()) {
        clearInterval(checkInterval);
        retryPendingDrawer();
        return;
      }
      maxChecks--;
      if (maxChecks <= 0) clearInterval(checkInterval);
    }, 1000);
  });
});

// ====== Events Drawer ======
var allEvents = [];
var eventsDrawerOpen = false;
var eventsLoaded = false;

async function loadEvents() {
  try {
    const r = await fetch('api/events.php?_t=' + Date.now(), {cache: 'no-store'});
    if (!r.ok) throw new Error('API failed');
    allEvents = await r.json();
    if (!Array.isArray(allEvents)) allEvents = [];
  } catch (e) {
    console.warn('loadEvents API error:', e);
    try {
      const r = await fetch('data/events.json?_t=' + Date.now(), {cache: 'no-store'});
      allEvents = await r.json();
      if (!Array.isArray(allEvents)) allEvents = [];
    } catch (fallbackErr) {
      console.warn('loadEvents fallback error:', fallbackErr);
      allEvents = [];
    }
  }
  eventsLoaded = true;
  console.log('loadEvents: fetched', allEvents.length, 'events');
  if (typeof populateEventStories === 'function') populateEventStories(allEvents);
  renderEvents();
  refreshEventMarkers();
}

function toggleEventsDrawer() {
  const drawer = document.getElementById('events-drawer');
  if (!drawer) return;
  const wasOpen = drawer.classList.contains('jd-open');
  if (wasOpen) {
    drawer.classList.remove('jd-open');
    eventsDrawerOpen = false;
  } else {
    if (!hasLocationSelected()) {
      _pendingDrawerAction = toggleEventsDrawer;
      showLocationPopup();
      return;
    }
    drawer.classList.remove('jd-hidden');
    drawer.classList.add('jd-open');
    eventsDrawerOpen = true;
    loadEvents();
  }
}

function closeEventsDrawer() {
  const drawer = document.getElementById('events-drawer');
  if (drawer) { drawer.classList.remove('jd-open'); }
  eventsDrawerOpen = false;
}

function getEventCategoryInfo(evt) {
  var catInfo = evt.category ? getCategoryInfo(evt.category) : null;
  if (!catInfo) catInfo = { icon: '<i data-lucide="calendar" width="14" height="14" style="vertical-align:middle;"></i>', color: '#06b6d4', id: 'community' };
  return catInfo;
}

function renderEvents() {
  const container = document.getElementById('ed-body');
  if (!container) return;
  const adminMode = typeof isAdminLoggedIn === 'undefined' ? false : isAdminLoggedIn;
  var cf = document.getElementById('city-filter');
  var selCity = cf ? cf.value : 'all';
  var selCoords = getSelectedCoords();
  var searchInput = document.getElementById('ed-search');
  var q = searchInput ? searchInput.value.toLowerCase().trim() : '';
  var filtered = getVisibleEvents(allEvents, {
    includeInactive: adminMode,
    city: selCity,
    coords: selCoords,
    query: q
  });

  filtered.sort(function(a, b) { return new Date(b.startDate) - new Date(a.startDate); });

  if (!filtered.length) {
    container.innerHTML = '<div class="dd-empty" style="padding:20px;text-align:center;color:var(--text-secondary);font-size:13px;min-width:100%;">' + (q ? (LANG === 'de' ? 'Keine Veranstaltungen gefunden' : 'No events found') : (LANG === 'de' ? 'Keine Veranstaltungen verfügbar' : 'No events available')) + '</div>';
    return;
  }

  container.innerHTML = filtered.map(function(evt) {
    var catInfo = getEventCategoryInfo(evt);
    var catLabel = evt.category || (LANG === 'de' ? 'Veranstaltung' : 'Event');
    var catIcon = catInfo.icon || '<i data-lucide="calendar" width="14" height="14" style="vertical-align:middle;"></i>';
    var hasEvtStory = activeStories[evt.id] ? true : false;

    var coverImg = evt.thumbnail_image_url || '';
    var imgHtml = coverImg
      ? '<img class="dd-card-img" src="' + coverImg + '" alt="' + escHtml(evt.title) + '" loading="lazy" />'
      : '<div class="dd-card-img" style="font-size:28px;color:var(--text-secondary);display:flex;align-items:center;justify-content:center;">' + catIcon + '</div>';

    var storyRingHtml = hasEvtStory
      ? '<div class="story-ring-static" style="position:absolute;inset:-3px;border-radius:50%;"></div>'
      : '';

    var logoHtml = '<div class="dd-card-logo' + (hasEvtStory ? ' has-story' : '') + '" style="font-size:14px;position:relative;">'
      + storyRingHtml
      + catIcon + '</div>';

    var desc = evt.description || '';
    desc = desc.length > 100 ? desc.substring(0, 100) + '…' : desc;

    var start = evt.startDate ? new Date(evt.startDate) : null;
    var end = evt.endDate ? new Date(evt.endDate) : null;
    var dateStr = '';
    if (start) {
      dateStr = start.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'short'});
      if (end && end.toDateString() !== start.toDateString()) {
        dateStr += ' - ' + end.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'short'});
      }
    }
    var timeStr = evt.startTime || '';
    if (timeStr && evt.endTime) timeStr += ' - ' + evt.endTime;
    var dateLine = dateStr + (timeStr ? ' · ' + timeStr : '');

    var websiteBtn = evt.website
      ? '<button class="dd-card-btn event-website" data-id="' + evt.id + '">'
        + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> '
        + (LANG === 'de' ? 'Webseite' : 'Website')
        + '</button>'
      : '';

    return '<div class="dd-card' + (evt.featured ? ' dd-card-featured' : '') + '" data-event-id="' + evt.id + '">'
      + imgHtml
      + '<div class="dd-card-body">'
      + '<div class="dd-card-cat" style="color:' + (catInfo.color || '#06b6d4') + '">' + catLabel + '</div>'
      + (evt.featured ? '<div class="dd-card-badges"><span class="dd-sponsored-badge">⭐ ' + (LANG === 'de' ? 'Hervorgehoben' : 'Featured') + '</span></div>' : '')
      + '<div class="dd-card-name-row">'
      + logoHtml
      + '<div class="dd-card-name-col">'
      + '<div class="dd-card-name">' + escHtml(evt.title) + '</div>'
      + '</div>'
      + '</div>'
      + (dateLine ? '<div class="dd-card-date">' + escHtml(dateLine) + '</div>' : '')
      + (desc ? '<div class="dd-card-desc">' + escHtml(desc) + '</div>' : '')
      + '<div class="dd-card-actions">'
      + '<button class="dd-card-btn list-status' + (hasEvtStory ? ' has-story' : '') + '" data-id="' + evt.id + '" title="' + (LANG === 'de' ? 'Status ansehen' : 'View Status') + '">'
        + '<span class="ls-dot' + (hasEvtStory ? ' ls-live' : '') + '"></span> '
        + (LANG === 'de' ? 'Status' : 'Status')
        + '</button>'
      + '<button class="dd-card-btn open-event" data-id="' + evt.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> '
      + (LANG === 'de' ? 'Details' : 'Details')
      + '</button>'
      + '<button class="dd-card-btn event-directions" data-id="' + evt.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> '
      + (LANG === 'de' ? 'Route' : 'Directions')
      + '</button>'
      + websiteBtn
      + '</div></div></div>';
  }).join('');

  // Bind event buttons
  container.querySelectorAll('.open-event').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt) { closeEventsDrawer(); openEventVideoPopup(evt); }
    });
  });
  container.querySelectorAll('.event-directions').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt) { closeEventsDrawer(); closeSidebar(); openEventSidebar(evt); }
    });
  });
  container.querySelectorAll('.event-website').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt && evt.website) {
        var url = evt.website;
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
        window.open(url, '_blank');
      }
    });
  });
  container.querySelectorAll('.list-status').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt && activeStories[evt.id]) {
        closeEventsDrawer();
        window.openStoryViewer(evt.id);
      }
    });
  });
  // Click on card itself opens video popup
  container.querySelectorAll('.dd-card').forEach(function(card) {
    card.addEventListener('click', function(e) {
      if (e.target.closest('button')) return;
      var id = card.dataset.eventId;
      if (id) {
        var evt = allEvents.find(function(x) { return x.id === id; });
        if (evt) { closeEventsDrawer(); openEventVideoPopup(evt); }
      }
    });
  });
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function filterEvents() {
  renderEvents();
}

function openEventVideoPopup(evt) {
  if (!evt) return;
  var pseudoBiz = {
    id: evt.id,
    name: evt.title,
    category: evt.category || 'community',
    subcategory: '',
    thumbnail_image_url: evt.thumbnail_image_url || '',
    logo: evt.logo || '',
    description: evt.description || '',
    website: evt.website || '',
    address: evt.address || '',
    latitude: evt.latitude || null,
    longitude: evt.longitude || null,
    reward_count: 0,
    halal_reason: '',
    video_url: evt.video_url || '',
    phone: evt.phone || '',
    contactEmail: evt.contactEmail || '',
    photos: evt.photos || [],
    business_legal_type: '',
    event_access_type: evt.event_access_type || ''
  };
  window.openVideoPopup(pseudoBiz);
}

function openEventSidebar(evt) {
  if (!evt) return;
  var pseudoBiz = {
    id: evt.id,
    name: evt.title,
    category: evt.category || 'community',
    subcategory: '',
    thumbnail_image_url: evt.thumbnail_image_url || '',
    logo: evt.logo || '',
    description: evt.description || '',
    website: evt.website || '',
    address: evt.address || '',
    latitude: evt.latitude || null,
    longitude: evt.longitude || null,
    reward_count: 0,
    halal_reason: '',
    video_url: evt.video_url || '',
    phone: evt.phone || '',
    contactEmail: evt.contactEmail || '',
    photos: evt.photos || [],
    business_legal_type: '',
    event_access_type: evt.event_access_type || ''
  };
  window.openSidebar(pseudoBiz);
  // Inject event-specific info (dates, organizer) into sidebar
  setTimeout(function() {
    var content = document.getElementById('sidebar-content');
    if (!content) return;
    var descEl = content.querySelector('.halal-sb-desc');
    var infoDiv = document.createElement('div');
    infoDiv.style.cssText = 'padding:0 20px;margin-bottom:8px;';
    var html = '';
    if (evt.organizer) {
      html += '<div style="font-size:13px;color:var(--accent);font-weight:600;margin-bottom:4px;">'
        + (LANG === 'de' ? 'Veranstalter' : 'Organizer') + ': ' + escHtml(evt.organizer)
        + '</div>';
    }
    var start = evt.startDate ? new Date(evt.startDate) : null;
    var end = evt.endDate ? new Date(evt.endDate) : null;
    if (start) {
      var dateStr = start.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'long', year:'numeric'});
      if (end && end.toDateString() !== start.toDateString()) {
        dateStr += ' - ' + end.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'long', year:'numeric'});
      }
      html += '<div style="font-size:12px;color:var(--text-secondary);margin-bottom:2px;">📅 ' + escHtml(dateStr) + '</div>';
    }
    if (evt.startTime) {
      var timeStr = evt.startTime;
      if (evt.endTime) timeStr += ' - ' + evt.endTime;
      html += '<div style="font-size:12px;color:var(--text-secondary);margin-bottom:2px;">🕐 ' + escHtml(timeStr) + '</div>';
    }
    infoDiv.innerHTML = html;
    if (descEl) descEl.parentNode.insertBefore(infoDiv, descEl);
    else content.appendChild(infoDiv);
  }, 200);
}

function setupEventsDrawer() {
  var closeBtn = document.getElementById('ed-close');
  var handle = document.getElementById('ed-handle');
  if (closeBtn) {
    closeBtn.addEventListener('click', function(e) { e.stopPropagation(); closeEventsDrawer(); });
  }
  if (handle) {
    handle.addEventListener('click', toggleEventsDrawer);
  }
}

function updateEventBtnLabel() {
  var label = document.getElementById('events-toggle-label');
  if (label) label.textContent = LANG === 'de' ? 'Event' : 'Event';
}

function updateEventsDrawerLabels() {
  var title = document.getElementById('ed-title-text');
  if (title) title.textContent = LANG === 'de' ? 'Veranstaltungen' : 'Events';
  var search = document.getElementById('ed-search');
  if (search) search.placeholder = (LANG === 'de' ? 'Veranstaltungen' : 'Events') + '...';
}

function updateQuranBtn() {
  const btn = document.getElementById('quran-play-btn');
  if (!btn) return;
  if (quranIsPlaying) {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  } else {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
  }
}
