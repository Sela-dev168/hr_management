<?php

return [
    'superadmin' => [
        'name' => env('SEED_SUPERADMIN_NAME', env('SEED_OWNER_NAME')),
        'email' => env('SEED_SUPERADMIN_EMAIL', env('SEED_OWNER_EMAIL')),
        'password' => env('SEED_SUPERADMIN_PASSWORD', env('SEED_OWNER_PASSWORD')),
        'company' => env('SEED_COMPANY_NAME'),
    ],
    'admin' => [
        'name' => env('SEED_ADMIN_NAME'),
        'email' => env('SEED_ADMIN_EMAIL'),
        'password' => env('SEED_ADMIN_PASSWORD'),
    ],
];
