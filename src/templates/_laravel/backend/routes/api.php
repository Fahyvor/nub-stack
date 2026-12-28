<?php

use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json([
        'status' => 'online',
        'message' => 'nub-stack backend is healthy',
        'server' => 'PHP + Laravel',
        'timestamp' => now()->toISOString(),
    ]);
});

Route::get('/hello', function () {
    return response()->json([
        'greeting' => 'Hello from {{PROJECT_NAME}} API!',
    ]);
});
