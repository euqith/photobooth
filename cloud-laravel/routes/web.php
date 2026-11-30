<?php

use App\Http\Controllers\Web\AdminDashboardController;
use App\Http\Controllers\Web\AuthController;
use App\Http\Controllers\Web\ShareController;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => view('landing'))->name('landing');
Route::get('/share/{sessionUid}', [ShareController::class, 'show'])->name('share.show');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.post');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register'])->name('register.post');
});

Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');

Route::middleware('auth')->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');
    Route::post('/tenants', [AdminDashboardController::class, 'createTenant'])->name('tenants.create');
    Route::post('/tenants/{tenant}/status', [AdminDashboardController::class, 'updateTenantStatus'])->name('tenants.status');
    Route::post('/devices/generate', [AdminDashboardController::class, 'generateDeviceKey'])->name('devices.generate');
    Route::post('/devices/{device}/reset', [AdminDashboardController::class, 'resetDeviceBinding'])->name('devices.reset');
    Route::post('/settings', [AdminDashboardController::class, 'updateBoothSettings'])->name('settings.update');
    Route::post('/settings/test-midtrans', [AdminDashboardController::class, 'testMidtrans'])->name('settings.test-midtrans');
    Route::post('/pin', [AdminDashboardController::class, 'updatePin'])->name('pin.update');
});
