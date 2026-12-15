<?php

$read = ['view:employees', 'view:attendance', 'view:leaves'];
$hrActions = [...$read, 'department', 'employee', 'archive', 'attendance', 'locations', 'leaves', 'decision'];
$adminActions = [...$hrActions, 'view:payroll', 'payroll', 'view:users', 'settings', 'rolePermissions', 'createUser', 'resetUserPassword'];
$staffRoles = ['Viewer', 'HR', 'Manager', 'Attendance Officer'];

return [
    'company_id' => (int) env('HR_COMPANY_ID', 1),
    'role_actions' => [
        'SuperAdmin' => $adminActions,
        'Admin' => $adminActions,
        'HR' => $hrActions,
        'Manager' => [...$read, 'decision', 'view:users'],
        'Attendance Officer' => [...$read, 'attendance'],
        'Viewer' => $read,
    ],
    'editable_roles' => $staffRoles,
    'permission_dependencies' => [
        'view:employees' => [],
        'employee' => ['view:employees'],
        'archive' => ['employee'],
        'department' => [],
        'view:attendance' => [],
        'attendance' => ['view:attendance'],
        'locations' => ['view:attendance'],
        'view:leaves' => [],
        'leaves' => ['view:leaves', 'view:employees'],
        'decision' => ['view:leaves'],
        'view:payroll' => [],
        'payroll' => ['view:payroll'],
        'view:users' => [],
    ],
    'assignable_roles' => [
        'SuperAdmin' => [...$staffRoles, 'Admin'],
        'Admin' => $staffRoles,
    ],
];
