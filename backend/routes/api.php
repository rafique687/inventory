<?php

use App\Http\Controllers\Api\ArtistController;
use App\Http\Controllers\Api\ArtistLabourController;
use App\Http\Controllers\Api\ArtistSilverAssignmentController;
use App\Http\Controllers\Api\ArtistSilverReportController;
use App\Http\Controllers\Api\ArtistWorkOrderController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CompanySettingController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ManufacturingOrderController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\StockMovementController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\VendorController;
use App\Http\Controllers\Api\VendorJobController;
use App\Http\Controllers\Api\VendorOrderController;
use Illuminate\Support\Facades\Route; 

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function ()
 {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/user', [AuthController::class, 'user']);
    Route::get('/dashboard', DashboardController::class);
    Route::get('/vendors', [VendorController::class, 'index']);
    Route::get('/vendor-jobs', [VendorJobController::class, 'index']);
    Route::post('/vendor-jobs', [VendorJobController::class, 'store']);
    Route::post('/vendor-jobs/{vendorJob}/receive', [VendorJobController::class, 'receive']);
    Route::get('/vendor-orders', [VendorOrderController::class, 'index']);

    Route::middleware('admin')->group(function () {
        Route::post('/vendors', [VendorController::class, 'store']);
        Route::patch('/vendors/{vendor}', [VendorController::class, 'update']);
        Route::post('/vendor-orders', [VendorOrderController::class, 'store']);
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users', [UserController::class, 'store']);
        Route::patch('/users/{user}', [UserController::class, 'update']);
        Route::get('/company-settings', [CompanySettingController::class, 'show']);
        Route::put('/company-settings', [CompanySettingController::class, 'update']);
    });

    Route::apiResource('artists', ArtistController::class)
        ->only(['index', 'store', 'update']);
    Route::get('/artist-silver-assignments', [ArtistSilverAssignmentController::class, 'index']);
    Route::get('/artist-silver-report', ArtistSilverReportController::class);
    Route::get('/artist-labour', [ArtistLabourController::class, 'index']);
    Route::post('/artist-labour', [ArtistLabourController::class, 'store']);
    Route::post('/artist-silver-assignments', [ArtistSilverAssignmentController::class, 'store']);
    Route::post('/artist-silver-assignments/{artistSilverAssignment}/reconcile', [
        ArtistSilverAssignmentController::class,
        'reconcile',
    ]);
    Route::get('/artist-work-orders', [ArtistWorkOrderController::class, 'index']);
    Route::get('/artist-manufactured-items', [ArtistWorkOrderController::class, 'manufacturedItems']);
    Route::post('/artist-work-orders/{artistWorkOrder}/finished-stock', [ArtistWorkOrderController::class, 'adjustFinishedStock']);
    Route::post('/artist-work-orders', [ArtistWorkOrderController::class, 'store']);
    Route::post('/artist-work-orders/{artistWorkOrder}/issue', [ArtistWorkOrderController::class, 'issueMaterials']);
    Route::patch('/artist-work-orders/{artistWorkOrder}', [ArtistWorkOrderController::class, 'update']);
    Route::post('/artist-work-orders/{artistWorkOrder}/materials/{material}/reconcile', [
        ArtistWorkOrderController::class,
        'reconcileMaterial',
    ]);
    Route::put('/artist-work-orders/{artistWorkOrder}/materials/{material}/reconcile', [
        ArtistWorkOrderController::class,
        'updateMaterialReconciliation',
    ]);

    Route::apiResource('products', ProductController::class)
        ->only(['index', 'store', 'update', 'destroy']);
    Route::post('/products/{product}/receipts', [ProductController::class, 'receiveStock']);
    Route::get('/stock-movements', [StockMovementController::class, 'index']);
    Route::apiResource('manufacturing-orders', ManufacturingOrderController::class)
        ->only(['index', 'store', 'update']);
});
