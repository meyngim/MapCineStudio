<?php

use App\Http\Controllers\ProjectController;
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
    Route::get('studio/projects/latest', [ProjectController::class, 'latest'])->name('studio.projects.latest');
    Route::post('studio/projects', [ProjectController::class, 'store'])->name('studio.projects.store');
    Route::put('studio/projects/{project}', [ProjectController::class, 'update'])->name('studio.projects.update');
    Route::post('studio/projects/{project}/narration', [ProjectController::class, 'uploadNarration'])->name('studio.projects.narration.store');
    Route::get('studio/projects/{project}/narration', [ProjectController::class, 'narration'])->name('studio.projects.narration');
});

require __DIR__.'/settings.php';
