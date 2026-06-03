<?php
/**
 * Bidirectional sync helpers for user-businesses.json <-> businesses.json
 */

function syncFieldToBusinesses($businessId, $field, $value) {
    $mainFile = __DIR__ . '/../data/businesses.json';
    if (!file_exists($mainFile)) return;
    $main = json_decode(file_get_contents($mainFile), true);
    if (!is_array($main)) return;
    foreach ($main as &$mb) {
        if (($mb['id'] ?? '') === $businessId) {
            $mb[$field] = $value;
            break;
        }
    }
    unset($mb);
    file_put_contents($mainFile, json_encode($main, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function syncFieldsToBusinesses($businessId, $data, $fields) {
    $mainFile = __DIR__ . '/../data/businesses.json';
    if (!file_exists($mainFile)) return;
    $main = json_decode(file_get_contents($mainFile), true);
    if (!is_array($main)) return;
    foreach ($main as &$mb) {
        if (($mb['id'] ?? '') === $businessId) {
            foreach ($fields as $f) {
                if (array_key_exists($f, $data)) $mb[$f] = $data[$f];
            }
            break;
        }
    }
    unset($mb);
    file_put_contents($mainFile, json_encode($main, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function syncFieldToUserBiz($businessId, $field, $value) {
    $userFile = __DIR__ . '/../data/user-businesses.json';
    if (!file_exists($userFile)) return;
    $userBiz = json_decode(file_get_contents($userFile), true);
    if (!is_array($userBiz)) return;
    foreach ($userBiz as &$b) {
        if (($b['id'] ?? '') === $businessId) {
            $b[$field] = $value;
            break;
        }
    }
    unset($b);
    file_put_contents($userFile, json_encode($userBiz, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function syncFieldsToUserBiz($businessId, $data, $fields) {
    $userFile = __DIR__ . '/../data/user-businesses.json';
    if (!file_exists($userFile)) return;
    $userBiz = json_decode(file_get_contents($userFile), true);
    if (!is_array($userBiz)) return;
    foreach ($userBiz as &$b) {
        if (($b['id'] ?? '') === $businessId) {
            foreach ($fields as $f) {
                if (array_key_exists($f, $data)) $b[$f] = $data[$f];
            }
            break;
        }
    }
    unset($b);
    file_put_contents($userFile, json_encode($userBiz, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}
