<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
header('Content-Type: application/json');

secureSessionStart();

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/events.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadEvents() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveEvents($events) {
    global $dataFile;
    saveJsonFile($dataFile, $events);
}

function loadUserBizForEventOwner() {
    $f = __DIR__ . '/../data/user-businesses.json';
    return loadJsonFile($f);
}

$germanStates = [
    'Niedersachsen' => ['Hannover','Braunschweig','Wolfsburg','Osnabrück','Oldenburg','Göttingen','Hildesheim','Salzgitter','Celle','Lüneburg'],
    'Nordrhein-Westfalen' => ['Köln','Düsseldorf','Dortmund','Essen','Bonn','Bielefeld','Münster','Bochum','Wuppertal','Aachen'],
    'Bayern' => ['München','Nürnberg','Augsburg','Regensburg','Würzburg','Ingolstadt','Fürth','Erlangen'],
    'Baden-Württemberg' => ['Stuttgart','Karlsruhe','Mannheim','Freiburg','Heidelberg','Ulm','Heilbronn','Pforzheim'],
    'Berlin' => ['Berlin'],
    'Hamburg' => ['Hamburg'],
    'Hessen' => ['Frankfurt am Main','Wiesbaden','Kassel','Darmstadt','Offenbach'],
    'Schleswig-Holstein' => ['Kiel','Lübeck','Flensburg','Neumünster'],
    'Brandenburg' => ['Potsdam','Cottbus','Brandenburg an der Havel','Frankfurt (Oder)'],
    'Mecklenburg-Vorpommern' => ['Rostock','Schwerin','Neubrandenburg','Stralsund'],
    'Sachsen' => ['Leipzig','Dresden','Chemnitz','Zwickau'],
    'Sachsen-Anhalt' => ['Magdeburg','Halle (Saale)','Dessau-Roßlau'],
    'Thüringen' => ['Erfurt','Jena','Gera','Weimar'],
    'Rheinland-Pfalz' => ['Mainz','Ludwigshafen','Koblenz','Trier','Kaiserslautern'],
    'Saarland' => ['Saarbrücken','Saarlouis','Homburg'],
    'Bremen' => ['Bremen','Bremerhaven']
];

// Server-side geocoding (matches businesses.php pattern)
function geocodeEventAddress($address) {
    $url = 'https://nominatim.openstreetmap.org/search?q=' . urlencode($address) . '&format=json&limit=1&accept-language=de';
    $response = false;
    if (function_exists('curl_version')) {
        $ch = curl_init();
        curl_setopt_array($ch, [
            CURLOPT_URL => $url,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 5,
            CURLOPT_USERAGENT => 'AkramSafarWebsite/1.0 (https://www.akramsafar.de)',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($httpCode !== 200) $response = false;
    } else {
        $ctx = stream_context_create(['http' => [
            'header' => "User-Agent: AkramSafarWebsite/1.0 (https://www.akramsafar.de)\r\nReferer: https://www.akramsafar.de\r\n",
            'timeout' => 5,
        ]]);
        $response = @file_get_contents(str_replace('https://', 'http://', $url), false, $ctx);
    }
    if ($response === false) return null;
    $data = json_decode($response, true);
    if (!is_array($data) || count($data) === 0) return null;
    return [
        'latitude' => (float)$data[0]['lat'],
        'longitude' => (float)$data[0]['lon']
    ];
}

// GET – return all events (filtered by selected city/state for frontend)
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $events = loadEvents();
    $city = $_GET['city'] ?? '';
    $state = $_GET['state'] ?? '';
    $businessId = $_GET['business_id'] ?? '';
    $includeExpired = !empty($_GET['includeExpired']) || isAdmin();
    $now = date('Y-m-d');

    if (!empty($city)) {
        $events = array_values(array_filter($events, fn($e) => strtolower($e['city'] ?? '') === strtolower($city)));
    }
    if (!empty($state)) {
        $events = array_values(array_filter($events, fn($e) => strtolower($e['state'] ?? '') === strtolower($state)));
    }
    if (!empty($businessId)) {
        $events = array_values(array_filter($events, fn($e) => ($e['business_id'] ?? '') === $businessId));
    }
    if (!$includeExpired) {
        $events = array_values(array_filter($events, fn($e) => ($e['status'] ?? '') === 'active' && (empty($e['endDate']) || $e['endDate'] >= $now)));
    }

    echo json_encode($events);
    exit;
}

// POST – create
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    $user = requireAuth('viewer');
    $isAdminUser = isAdminRole($user);

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid request data'], 400);
    }

    $title = sanitizeString($input['title'] ?? '', 500);
    if (empty($title)) jsonResponse(['error' => 'Event title is required'], 400);

    $businessId = $input['business_id'] ?? null;

    // Permission: business_user can only create events for own businesses
    if (!$isAdminUser) {
        if (!$businessId) jsonResponse(['error' => 'business_id is required for business users'], 400);
        $userId = $user['id'];
        $db = getDB();
        $ownsBiz = false;
        $check = $db->prepare("SELECT 1 FROM user_businesses WHERE user_id = :uid AND business_id = :bid");
        $check->bindValue(':uid', $userId, SQLITE3_TEXT);
        $check->bindValue(':bid', $businessId, SQLITE3_TEXT);
        if ($check->execute()->fetchArray()) {
            $ownsBiz = true;
        }
        // Fallback: check user-businesses.json (allows pending businesses)
        if (!$ownsBiz) {
            $userBizFile = __DIR__ . '/../data/user-businesses.json';
            if (file_exists($userBizFile)) {
                $list = json_decode(file_get_contents($userBizFile), true) ?: [];
                foreach ($list as $biz) {
                    if (($biz['id'] ?? '') === $businessId && ($biz['user_id'] ?? '') === $userId) {
                        $ownsBiz = true;
                        break;
                    }
                }
            }
        }
        if (!$ownsBiz) {
            jsonResponse(['error' => 'Forbidden: you can only create events for your own businesses'], 403);
        }
    }

    $events = loadEvents();
    $event = [
        'id' => 'evt_' . time() . '_' . bin2hex(random_bytes(4)),
        'business_id' => $businessId,
        'created_by_user_id' => $user['id'],
        'title' => $title,
        'organizer' => sanitizeString($input['organizer'] ?? '', 200),
        'description' => sanitizeString($input['description'] ?? '', 5000),
        'category' => sanitizeString($input['category'] ?? '', 100),
        'subcategory' => sanitizeString($input['subcategory'] ?? '', 100),
        'website' => sanitizeString($input['website'] ?? '', 500),
        'contactEmail' => sanitizeString($input['contactEmail'] ?? '', 200),
        'phone' => sanitizeString($input['phone'] ?? '', 50),
        'street' => sanitizeString($input['street'] ?? '', 200),
        'house_number' => sanitizeString($input['house_number'] ?? '', 50),
        'postal_code' => sanitizeString($input['postal_code'] ?? '', 20),
        'city' => sanitizeString($input['city'] ?? '', 100),
        'state' => sanitizeString($input['state'] ?? '', 100),
        'country' => sanitizeString($input['country'] ?? 'Germany', 100),
        'address' => sanitizeString($input['address'] ?? '', 500),
        'latitude' => !empty($input['latitude']) ? (float)$input['latitude'] : null,
        'longitude' => !empty($input['longitude']) ? (float)$input['longitude'] : null,
        'startDate' => sanitizeString($input['startDate'] ?? '', 20),
        'endDate' => sanitizeString($input['endDate'] ?? '', 20),
        'startTime' => sanitizeString($input['startTime'] ?? '', 20),
        'endTime' => sanitizeString($input['endTime'] ?? '', 20),
        'status' => $isAdminUser ? sanitizeString($input['status'] ?? 'active', 20) : 'pending',
        'thumbnail_image_url' => sanitizeString($input['thumbnail_image_url'] ?? '', 1000),
        'logo' => sanitizeString($input['logo'] ?? '', 1000),
        'photos' => $input['photos'] ?? [],
        'video_url' => sanitizeString($input['video_url'] ?? '', 1000),
        'qualified' => !empty($input['qualified']),
        'featured' => !empty($input['featured']),
        'event_access_type' => sanitizeString($input['event_access_type'] ?? '', 20),
        'created_at' => date('c')
    ];

    // Validate state/city consistency
    $state = $event['state'];
    $city = $event['city'];
    if ($state && $city && isset($germanStates[$state])) {
        if (!in_array($city, $germanStates[$state], true)) {
            jsonResponse(['error' => "'$city' is not a valid city for $state"], 400);
        }
    }

    // Server-side geocoding fallback if client didn't provide valid coords
    if (empty($event['latitude']) || empty($event['longitude'])) {
        $parts = array_filter([$event['address'], $event['postal_code'], $event['city'], $event['state']]);
        if (!empty($parts)) {
            $coords = geocodeEventAddress(implode(', ', $parts));
            if ($coords) {
                $event['latitude'] = $coords['latitude'];
                $event['longitude'] = $coords['longitude'];
            }
        }
    }

    $events[] = $event;
    saveEvents($events);

    // Notify admins of new event by business user
    if (!$isAdminUser) {
        notifyAdmins('event_created', 'New Event Posted', "A new event \"$title\" has been posted and is pending approval.", $event['id'], 'medium', 'events');
    }

    echo json_encode(['success' => true, 'event' => $event]);
    exit;
}

// PUT – update
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    requireCsrf();
    $user = requireAuth('viewer');
    $isAdminUser = isAdminRole($user);

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['id'])) {
        jsonResponse(['error' => 'Invalid request'], 400);
    }

    $events = loadEvents();
    $found = false;
    $oldStatus = '';
    $eventTitle = '';
    $eventBizId = '';
    foreach ($events as &$e) {
        if (($e['id'] ?? '') === $input['id']) {
            // Permission: non-admin must own the business this event belongs to
            if (!$isAdminUser) {
                $bizId = $e['business_id'] ?? null;
                if (!$bizId) jsonResponse(['error' => 'Forbidden'], 403);
                $db = getDB();
                $ownsBiz = false;
                $check = $db->prepare("SELECT 1 FROM user_businesses WHERE user_id = :uid AND business_id = :bid");
                $check->bindValue(':uid', $user['id'], SQLITE3_TEXT);
                $check->bindValue(':bid', $bizId, SQLITE3_TEXT);
                if ($check->execute()->fetchArray()) {
                    $ownsBiz = true;
                }
                if (!$ownsBiz) {
                    $userBizFile = __DIR__ . '/../data/user-businesses.json';
                    if (file_exists($userBizFile)) {
                        $list = json_decode(file_get_contents($userBizFile), true) ?: [];
                        foreach ($list as $biz) {
                            if (($biz['id'] ?? '') === $bizId && ($biz['user_id'] ?? '') === $user['id']) {
                                $ownsBiz = true;
                                break;
                            }
                        }
                    }
                }
                if (!$ownsBiz) {
                    jsonResponse(['error' => 'Forbidden'], 403);
                }
            }
            $oldStatus = $e['status'] ?? '';
            $eventTitle = $e['title'] ?? '';
            $eventBizId = $e['business_id'] ?? '';

            // Owner can request deletion regardless of status
            if (!$isAdminUser && isset($input['deletion_requested']) && $input['deletion_requested'] === true) {
                $e['deletion_requested'] = true;
                $e['deletion_requested_at'] = date('c');
                saveEvents($events);
                notifyAdmins('event_deletion_request', 'Event Deletion Requested', "A business user has requested deletion of event \"{$e['title']}\".", $e['id'], 'medium', 'events');
                echo json_encode(['success' => true, 'event' => $e]);
                exit;
            }

            // Admin approves deletion — remove the event
            if ($isAdminUser && isset($input['action']) && $input['action'] === 'approve_deletion') {
                $deletedEventTitle = $e['title'] ?? 'Event';
                $deletedEventBizId = $e['business_id'] ?? '';
                $events = array_values(array_filter($events, fn($x) => ($x['id'] ?? '') !== $e['id']));
                saveEvents($events);
                if ($deletedEventBizId) {
                    notifyBusinessOwner($deletedEventBizId, 'event_deletion_approved', 'Event Deletion Approved', "Your event \"$deletedEventTitle\" has been deleted as requested.", $e['id'], 'medium', 'events');
                }
                notifyAdmins('event_deletion_approved', 'Event Deletion Completed', "Event \"$deletedEventTitle\" has been deleted after approval.", $e['id'], 'medium', 'events');
                echo json_encode(['success' => true]);
                exit;
            }

            foreach (['title','organizer','description','category','subcategory','website','contactEmail','phone',
                       'street','house_number','postal_code','city','state','country','address',
                       'startDate','endDate','startTime','endTime','status','thumbnail_image_url','logo',
                       'video_url','photos','business_id','event_access_type'] as $f) {
                if (isset($input[$f])) $e[$f] = is_string($input[$f]) ? sanitizeString($input[$f], 5000) : $input[$f];
            }
            // Only overwrite lat/lng if non-null (preserve old coords when geocoding fails)
            if (isset($input['latitude']) && $input['latitude'] !== null) $e['latitude'] = (float)$input['latitude'];
            if (isset($input['longitude']) && $input['longitude'] !== null) $e['longitude'] = (float)$input['longitude'];
            if (isset($input['qualified'])) $e['qualified'] = !empty($input['qualified']);
            if (isset($input['featured'])) $e['featured'] = !empty($input['featured']);
            $found = true;
            break;
        }
    }
    unset($e);

    if (!$found) {
        jsonResponse(['error' => 'Event not found'], 404);
    }

    // Validate state/city consistency on update
    $putState = $input['state'] ?? '';
    $putCity = $input['city'] ?? '';
    if ($putState && $putCity && isset($germanStates[$putState])) {
        if (!in_array($putCity, $germanStates[$putState], true)) {
            jsonResponse(['error' => "'$putCity' is not a valid city for $putState"], 400);
        }
    }

    // Re-geocode whenever address fields are provided
    $addrKeys = ['address', 'street', 'house_number', 'postal_code', 'city', 'state'];
    $addrChanged = array_intersect($addrKeys, array_keys($input));
    if ($addrChanged) {
        foreach ($events as &$e) {
            if (($e['id'] ?? '') === $input['id']) {
                $parts = array_filter([$e['address'] ?? '', $e['postal_code'] ?? '', $e['city'] ?? '', $e['state'] ?? '']);
                if (!empty($parts)) {
                    $coords = geocodeEventAddress(implode(', ', $parts));
                    if ($coords) {
                        $e['latitude'] = $coords['latitude'];
                        $e['longitude'] = $coords['longitude'];
                    }
                }
                break;
            }
        }
        unset($e);
    }

    saveEvents($events);

    // Notify business owner on admin status change
    $newStatus = $input['status'] ?? '';
    if ($isAdminUser && $newStatus && $newStatus !== $oldStatus) {
        if ($newStatus === 'active') {
            $msg = "Your event \"$eventTitle\" has been approved and is now active.";
            if ($eventBizId) notifyBusinessOwner($eventBizId, 'event_approved', 'Event Approved', $msg, $input['id'], 'medium', 'events');
        } elseif ($newStatus === 'rejected') {
            $msg = "Your event \"$eventTitle\" has been rejected.";
            if ($eventBizId) notifyBusinessOwner($eventBizId, 'event_rejected', 'Event Rejected', $msg, $input['id'], 'medium', 'events');
        }
    }

    echo json_encode(['success' => true, 'event' => array_values(array_filter($events, fn($x) => $x['id'] === $input['id']))[0]]);
    exit;
}

// DELETE – remove
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    $user = requireAuth('viewer');
    $isAdminUser = isAdminRole($user);

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        jsonResponse(['error' => 'Missing event ID'], 400);
    }

    $events = loadEvents();
    foreach ($events as $e) {
        if (($e['id'] ?? '') === $id) {
            if (!$isAdminUser) {
                $bizId = $e['business_id'] ?? null;
                if (!$bizId) jsonResponse(['error' => 'Forbidden'], 403);
                $db = getDB();
                $ownsBiz = false;
                $check = $db->prepare("SELECT 1 FROM user_businesses WHERE user_id = :uid AND business_id = :bid");
                $check->bindValue(':uid', $user['id'], SQLITE3_TEXT);
                $check->bindValue(':bid', $bizId, SQLITE3_TEXT);
                if ($check->execute()->fetchArray()) {
                    $ownsBiz = true;
                }
                if (!$ownsBiz) {
                    $userBizFile = __DIR__ . '/../data/user-businesses.json';
                    if (file_exists($userBizFile)) {
                        $list = json_decode(file_get_contents($userBizFile), true) ?: [];
                        foreach ($list as $biz) {
                            if (($biz['id'] ?? '') === $bizId && ($biz['user_id'] ?? '') === $user['id']) {
                                $ownsBiz = true;
                                break;
                            }
                        }
                    }
                }
                if (!$ownsBiz) {
                    jsonResponse(['error' => 'Forbidden'], 403);
                }
            }
            break;
        }
    }

    $count = count($events);
    $events = array_values(array_filter($events, fn($e) => ($e['id'] ?? '') !== $id));

    if (count($events) === $count) {
        jsonResponse(['error' => 'Event not found'], 404);
    }

    saveEvents($events);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
