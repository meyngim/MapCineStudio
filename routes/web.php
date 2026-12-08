<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'welcome')->name('home');
Route::inertia('studio', 'studio')->name('studio');
Route::inertia('blog', 'blog')->name('blog');
Route::get('blog/{slug}', fn (string $slug) => Inertia::render('blog-show', ['slug' => $slug]))->name('blog.show');

// Temporarily disabled 'verified' middleware for local dev testing
// Route::middleware(['auth', 'verified'])->group(function () {
Route::middleware(['auth'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';
