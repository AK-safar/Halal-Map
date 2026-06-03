<?php
require_once __DIR__ . '/../api/config.php';

function buildFullAddress($b) {
    $parts = [];
    $street = trim($b['street'] ?? '');
    $number = trim($b['house_number'] ?? '');
    $zip = trim($b['postal_code'] ?? '');
    $city = trim($b['city'] ?? '');
    if ($street && $number) $parts[] = "$street $number";
    elseif ($street) $parts[] = $street;
    if ($zip && $city) $parts[] = "$zip $city";
    elseif ($city) $parts[] = $city;
    return implode(', ', $parts);
}

function geocodeAddress($address) {
    $url = 'https://nominatim.openstreetmap.org/search?q=' . urlencode($address) . '&format=json&limit=1&accept-language=de';
    $ctx = stream_context_create([
        'http' => ['header' => "User-Agent: AkramSafarWebsite/1.0\r\n", 'timeout' => 5],
        'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]
    ]);
    $response = @file_get_contents($url, false, $ctx);
    if ($response === false || empty($response)) {
        $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
        $cmdLine = 'curl.exe -s --max-time 5 "' . $url . '"';
        $process = @proc_open($cmdLine, $descriptors, $pipes, null, null, ['bypass_shell' => true]);
        if (is_resource($process)) {
            fclose($pipes[0]);
            $response = stream_get_contents($pipes[1]);
            fclose($pipes[1]); fclose($pipes[2]);
            proc_close($process);
        }
    }
    if ($response === false || empty($response)) return null;
    $data = json_decode($response, true);
    if (!is_array($data) || count($data) === 0) return null;
    return ['latitude' => (float)$data[0]['lat'], 'longitude' => (float)$data[0]['lon']];
}

$file = __DIR__ . '/../data/businesses.json';
$data = json_decode(file_get_contents($file), true);
if (!is_array($data)) { echo "Failed to load businesses.json\n"; exit(1); }

echo "Scanning " . count($data) . " businesses...\n";
$fixed = 0; $failed = 0;
foreach ($data as &$b) {
    if (empty($b['latitude']) || empty($b['longitude'])) {
        $addr = $b['address'] ?? buildFullAddress($b);
        if (!empty($addr)) {
            echo "Geocoding: " . $addr . " ... ";
            $coords = geocodeAddress($addr);
            if ($coords) {
                $b['latitude'] = $coords['latitude'];
                $b['longitude'] = $coords['longitude'];
                echo "OK (" . $coords['latitude'] . ", " . $coords['longitude'] . ")\n";
                $fixed++;
            } else {
                echo "FAILED\n";
                $failed++;
            }
        } else {
            echo "No address for " . ($b['name'] ?? 'unknown') . "\n";
            $failed++;
        }
    }
}
unset($b);

file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
echo "\nDone. Fixed: $fixed, Failed: $failed\n";
