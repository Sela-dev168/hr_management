<?php

namespace App\Http\Controllers;

use App\Http\ProfilePhoto;
use App\Http\RolePermissions;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfileController extends Controller
{
    public function editProfile(Request $request, int $company): array
    {
        abort_if(DB::table('companies')->where('id', $company)->value('demo'), 403);
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'photo' => ProfilePhoto::RULES,
            'remove_photo' => 'sometimes|boolean|prohibits:photo',
            'user_id' => 'prohibited',
            'role' => 'prohibited',
            'email' => 'prohibited',
            'password' => 'prohibited',
        ], [
            'photo.*' => ProfilePhoto::ERROR,
        ]);
        [$user, $previous] = ProfilePhoto::transaction($data['photo'] ?? null, function (?string $new) use ($request, $data): array {
            $user = User::whereKey($request->user()->id)->lockForUpdate()->firstOrFail();
            $previous = $user->profile_photo;
            $user->name = $data['name'];
            if ($new || $request->boolean('remove_photo')) {
                $user->profile_photo = $new;
            }
            $user->save();

            return [$user, $previous];
        });
        if ($previous && $previous !== $user->profile_photo) {
            Storage::disk('local')->delete("profiles/$previous.jpg");
        }

        return $user->only('id', 'name', 'email', 'profile_photo');
    }

    public function photo(Request $request, int $company, string $photo): StreamedResponse
    {
        $members = RolePermissions::directoryMembers($company, $request->attributes->get('department_id'))
            ->where('profile_photo', $photo);
        if (! in_array('view:users', $request->attributes->get('actions'), true)) {
            $members->where('user_id', $request->user()->id);
        }
        $path = "profiles/$photo.jpg";
        abort_unless($members->exists() && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, [
            'Content-Type' => 'image/jpeg',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
