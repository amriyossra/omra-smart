<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\PackController;
use App\Http\Controllers\ReservationController;

/*
|--------------------------------------------------------------------------
| Auth Routes
|--------------------------------------------------------------------------
*/

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);

// 🔥 Packs accessibles à tous les clients, même non connectés
Route::get('/pelerin/packs', [PackController::class, 'publicPacks']);

// Routes qui nécessitent authentification
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/logout', [AuthController::class, 'logout']);

    // Agent routes
    Route::get('/packs', [PackController::class, 'index']);
    Route::post('/packs', [PackController::class, 'store']);
    Route::put('/packs/{id}', [PackController::class, 'update']);
    Route::delete('/packs/{id}', [PackController::class, 'destroy']);
    // ===== ROUTES POUR LES RÉSERVATIONS =====
    Route::get('/reservations', [ReservationController::class, 'index']);
    Route::post('/reservations', [ReservationController::class, 'store']);
    Route::get('/reservations/{id}', [ReservationController::class, 'show']);
    Route::put('/reservations/{id}', [ReservationController::class, 'update']);
    Route::delete('/reservations/{id}', [ReservationController::class, 'destroy']);
    Route::get('/reservations-statistiques', [ReservationController::class, 'statistiques']);
    Route::post('/check-disponibilite', [ReservationController::class, 'checkDisponibilite']);
});
