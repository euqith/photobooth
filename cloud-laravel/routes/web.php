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

    // Super Admin Tenants
    Route::post('/tenants', [AdminDashboardController::class, 'createTenant'])->name('tenants.create');
    Route::post('/tenants/{tenant}/status', [AdminDashboardController::class, 'updateTenantStatus'])->name('tenants.status');

    // Devices / License Keys
    Route::post('/devices/generate', [AdminDashboardController::class, 'generateDeviceKey'])->name('devices.generate');
    Route::post('/devices/{device}/reset', [AdminDashboardController::class, 'resetDeviceBinding'])->name('devices.reset');
    Route::post('/devices/{device}/toggle', [AdminDashboardController::class, 'toggleDevice'])->name('devices.toggle');

    // Strip Templates (Tenant Isolated)
    Route::post('/templates', [AdminDashboardController::class, 'uploadTemplate'])->name('templates.upload');
    Route::post('/templates/{template}/config', [AdminDashboardController::class, 'updateTemplateConfig'])->name('templates.config');
    Route::post('/templates/{template}/toggle', [AdminDashboardController::class, 'toggleTemplate'])->name('templates.toggle');
    Route::post('/templates/{template}/delete', [AdminDashboardController::class, 'deleteTemplate'])->name('templates.delete');

    // Payment, Vouchers & Midtrans Sandbox Test
    Route::post('/settings', [AdminDashboardController::class, 'updateBoothSettings'])->name('settings.update');
    Route::post('/settings/test-midtrans', [AdminDashboardController::class, 'testMidtrans'])->name('settings.test-midtrans');
    Route::post('/vouchers', [AdminDashboardController::class, 'addVoucher'])->name('vouchers.add');
    Route::post('/vouchers/delete', [AdminDashboardController::class, 'deleteVoucher'])->name('vouchers.delete');

    // Hardware & Kiosk Config
    Route::post('/hardware', [AdminDashboardController::class, 'updateHardwareSettings'])->name('hardware.update');

    // Operator Accounts
    Route::post('/operators', [AdminDashboardController::class, 'createOperator'])->name('operators.create');
    Route::post('/operators/{operator}/toggle', [AdminDashboardController::class, 'toggleOperator'])->name('operators.toggle');

    // Account PIN
    Route::post('/pin', [AdminDashboardController::class, 'updatePin'])->name('pin.update');
});
