<?php

namespace App\Http;

use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

final class ProfilePhoto
{
    public const RULES = 'bail|sometimes|required|file|max:2048|image|mimes:jpg,jpeg,png,webp|dimensions:max_width=4096,max_height=4096';

    public const ERROR = 'Choose a JPG, PNG or WebP photo up to 2 MB and 4096 × 4096 pixels.';

    public static function transaction(?UploadedFile $file, Closure $save): mixed
    {
        $photo = $file ? self::store($file) : null;
        try {
            return DB::transaction(fn () => $save($photo));
        } catch (Throwable $error) {
            if ($photo) {
                Storage::disk('local')->delete("profiles/$photo.jpg");
            }
            throw $error;
        }
    }

    private static function store(UploadedFile $file): string
    {
        if (! function_exists('imagecreatefromstring')) {
            throw ValidationException::withMessages(['photo' => 'Profile photos require PHP GD on the server.']);
        }
        $source = @imagecreatefromstring($file->get());
        if (! $source) {
            throw ValidationException::withMessages(['photo' => 'Invalid profile photo.']);
        }
        $size = min(imagesx($source), imagesy($source));
        $avatar = imagecreatetruecolor(256, 256);
        imagefill($avatar, 0, 0, imagecolorallocate($avatar, 255, 255, 255));
        imagecopyresampled($avatar, $source, 0, 0, intdiv(imagesx($source) - $size, 2),
            intdiv(imagesy($source) - $size, 2), 256, 256, $size, $size);

        $photo = (string) Str::uuid();
        $stream = fopen('php://temp', 'w+b');
        try {
            abort_unless(imagejpeg($avatar, $stream, 88), 500);
            rewind($stream);
            abort_unless(Storage::disk('local')->put("profiles/$photo.jpg", $stream), 500);
        } finally {
            fclose($stream);
        }

        return $photo;
    }
}
