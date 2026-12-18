<?php

$read = ['view:employees', 'view:attendance', 'view:leaves'];
$hrActions = [...$read, 'createDepartment', 'department', 'employee', 'archive', 'attendance', 'locations', 'leaves', 'decision'];
$positionActions = ['createPosition', 'updatePosition', 'deletePosition'];
$adminActions = [...$hrActions, ...$positionActions, 'editLeave', 'view:payroll', 'payroll', 'view:users', 'settings', 'rolePermissions', 'createRole', 'updateRole', 'deleteRole', 'deleteDepartment', 'createUser', 'resetUserPassword', 'editProfile'];

return [
    'company_id' => (int) env('HR_COMPANY_ID', 1),
    'all_department_user_roles' => ['SuperAdmin' => 'SuperAdmin', 'Admin' => 'Administrator'],
    'role_actions' => [
        'SuperAdmin' => $adminActions,
        'Admin' => $adminActions,
    ],
    'permission_dependencies' => [
        'view:employees' => [],
        'employee' => ['view:employees'],
        'archive' => ['employee'],
        'createDepartment' => [],
        'department' => [],
        ...array_fill_keys($positionActions, []),
        'view:attendance' => [],
        'attendance' => ['view:attendance'],
        'locations' => ['view:attendance'],
        'view:leaves' => [],
        'leaves' => ['view:leaves', 'view:employees'],
        'editLeave' => ['view:leaves'],
        'decision' => ['view:leaves'],
        'view:payroll' => [],
        'payroll' => ['view:payroll'],
        'view:users' => [],
        'editProfile' => [],
    ],
    'assignable_roles' => [
        'SuperAdmin' => ['Admin'],
        'Admin' => [],
    ],
];
