<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Production SPA fallback: serve the built Vite frontend from backend/public.
// API routes are registered before this catch-all route.
Route::get('/{any?}', function (Request $request) {
    if ($request->is('api', 'api/*')) {
        return response()->json(['error' => 'API route not found'], 404);
    }

    $index = public_path('index.html');

    if (! is_file($index)) {
        return response('Frontend not built yet. Run `{{RUN}} build` first.', 404);
    }

    return response()->file($index);
})->where('any', '.*');
