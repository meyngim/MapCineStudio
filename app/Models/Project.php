<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A MapCine project. The whole studio state (destinations, routes,
 * keyframes, highlights, callouts, flow arrows, pins, theme, narration
 * metadata) lives in the single JSON `data` column — it is not normalized
 * into separate tables.
 *
 * @property int $id
 * @property int|null $user_id
 * @property string $title
 * @property array $data
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['user_id', 'title', 'data'])]
class Project extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'data' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
