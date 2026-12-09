<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

// Cloud saves for signed-in users. Guests never reach these routes — their
// projects autosave to the browser instead (see stores/project-autosave.ts).
class ProjectController extends Controller
{
    public function latest(Request $request): JsonResponse
    {
        $project = $request->user()->projects()->latest('updated_at')->first();

        return response()->json(['project' => $project]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'data' => ['required', 'array'],
        ]);

        $project = $request->user()->projects()->create($validated);

        return response()->json(['project' => $project], 201);
    }

    public function update(Request $request, Project $project): JsonResponse
    {
        if ($project->user_id !== $request->user()->id) {
            abort(404);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'data' => ['required', 'array'],
        ]);

        $project->update($validated);

        return response()->json(['project' => $project]);
    }

    // One narration file per project, stored as audio.{ext} under
    // storage/app/private/projects/{id}/narration. Replacing it deletes
    // the old file first, so a project never holds two audio files.
    public function uploadNarration(Request $request, Project $project): JsonResponse
    {
        if ($project->user_id !== $request->user()->id) {
            abort(404);
        }

        $validated = $request->validate([
            'audio' => ['required', 'file', 'mimes:mp3,wav,m4a,ogg', 'max:102400'],
        ]);

        Storage::disk('local')->deleteDirectory("projects/{$project->id}/narration");
        $validated['audio']->storeAs(
            "projects/{$project->id}/narration",
            'audio.'.$validated['audio']->extension(),
            'local',
        );

        return response()->json(['url' => route('studio.projects.narration', $project)]);
    }

    public function narration(Request $request, Project $project)
    {
        if ($project->user_id !== $request->user()->id) {
            abort(404);
        }

        $path = Storage::disk('local')->files("projects/{$project->id}/narration")[0] ?? null;

        if (! $path) {
            abort(404);
        }

        return Storage::disk('local')->response($path);
    }
}
