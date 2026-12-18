<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\EmployeePortalController;
use App\Http\Controllers\EmployeePositionController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Middleware\CompanyAccess;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    $index = base_path('../frontend/dist/index.html');

    return file_exists($index) ? response()->file($index) : response('Run npm run build in frontend.');
});
Route::get('/assets/{file}', function (string $file) {
    $path = base_path('../frontend/dist/assets/'.$file);
    abort_unless(is_file($path), 404);

    return response()->file($path, ['Content-Type' => match (pathinfo($file, PATHINFO_EXTENSION)) {
        'js' => 'application/javascript','css' => 'text/css','woff2' => 'font/woff2',default => 'application/octet-stream',
    }]);
})->where('file', '[a-zA-Z0-9._-]+');
Route::prefix('api')->group(function () {
    Route::get('session', [AccountController::class, 'session']);
    Route::post('login', [AccountController::class, 'login'])->middleware('throttle:10,1,login');
    Route::get('employee/leaves', [EmployeePortalController::class, 'leaves']);
    Route::post('employee/leaves', [EmployeePortalController::class, 'requestLeave']);
    Route::post('employee/leaves/{leave}/read', [EmployeePortalController::class, 'readDecision'])->whereNumber('leave');
    Route::get('employee/attendance/{attendance}', [EmployeePortalController::class, 'details'])->whereNumber('attendance');
    Route::post('employee/{action}', [EmployeePortalController::class, 'punch'])
        ->whereIn('action', ['check-in', 'check-out'])->middleware('throttle:30,1,employee-time');
    foreach (['demo', 'logout'] as $action) {
        Route::post($action, [AccountController::class, $action])->middleware('throttle:12,1');
    }
    Route::middleware(['auth', CompanyAccess::class])->prefix('companies/{company}')->where(['company' => '[0-9]+'])->group(function () {
        Route::get('dashboard', [WorkspaceController::class, 'dashboard']);
        Route::get('departments/{department}/employees', [WorkspaceController::class, 'departmentEmployees'])->whereNumber('department');
        Route::post('departments/delete', [WorkspaceController::class, 'deleteDepartment']);
        Route::post('positions', [EmployeePositionController::class, 'createPosition']);
        Route::post('positions/update', [EmployeePositionController::class, 'updatePosition']);
        Route::post('positions/delete', [EmployeePositionController::class, 'deletePosition']);
        Route::post('profile', [ProfileController::class, 'editProfile'])->middleware('throttle:15,1,profile');
        Route::get('profile-photo/{photo}', [ProfileController::class, 'photo'])->whereUuid('photo');
        Route::get('available-accounts', [WorkspaceController::class, 'availableAccounts']);
        Route::post('user', [WorkspaceController::class, 'createUser']);
        Route::post('user-password', [WorkspaceController::class, 'resetUserPassword'])
            ->middleware('throttle:5,1,user-password');
        Route::post('roles', [WorkspaceController::class, 'createRole']);
        Route::post('roles/update', [WorkspaceController::class, 'updateRole']);
        Route::post('roles/delete', [WorkspaceController::class, 'deleteRole']);
        Route::post('role-permissions', [WorkspaceController::class, 'rolePermissions']);
        Route::get('attendance/{attendance}', [WorkspaceController::class, 'attendanceDetails'])->whereNumber('attendance');
        Route::get('{section}', [WorkspaceController::class, 'listing'])->whereIn('section', ['employees', 'attendance', 'leaves', 'payroll']);
        foreach (['department', 'employee', 'settings'] as $action) {
            Route::post($action, [WorkspaceController::class, $action]);
        }
        Route::post('{action}', [WorkspaceController::class, 'record'])->whereIn('action', ['archive', 'attendance', 'leaves', 'editLeave', 'decision', 'payroll']);
    });
});
