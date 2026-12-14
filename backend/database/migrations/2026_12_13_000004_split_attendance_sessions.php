<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance', function (Blueprint $table) {
            $table->unsignedInteger('session_no')->default(1);
            $table->jsonb('check_in_location')->nullable();
            $table->jsonb('check_out_location')->nullable();
            $table->unique(['company_id', 'day', 'employee_id', 'session_no'], 'attendance_session_unique');
            $table->dropUnique(['company_id', 'day', 'employee_id']);
        });

        DB::table('attendance')->whereNotNull('previous_sessions')->chunkById(200, function (Collection $rows): void {
            foreach ($rows as $row) {
                $earlier = json_decode($row->previous_sessions, true, flags: JSON_THROW_ON_ERROR);
                DB::table('attendance')->where('id', $row->id)->update([
                    'session_no' => count($earlier) + 1, 'previous_sessions' => null,
                ]);
                foreach ($earlier as $index => $session) {
                    DB::table('attendance')->insert([
                        'company_id' => $row->company_id, 'employee_id' => $row->employee_id,
                        'day' => $row->day, 'status' => $row->status, 'session_no' => $index + 1,
                        'check_in' => $session['check_in'], 'check_out' => $session['check_out'],
                    ]);
                }
            }
        });
    }

    public function down(): void
    {
        if (DB::table('attendance')->whereNotNull('check_in_location')->orWhereNotNull('check_out_location')->exists()) {
            throw new RuntimeException('Export and preserve recorded locations before reverting this schema.');
        }
        DB::table('attendance')->where('session_no', 1)->chunkById(200, function (Collection $rows): void {
            foreach ($rows as $row) {
                $sessions = DB::table('attendance')->where(['company_id' => $row->company_id,
                    'employee_id' => $row->employee_id, 'day' => $row->day])->orderBy('session_no')->get();
                if ($sessions->count() > 1) {
                    $last = $sessions->pop();
                    $previous = $sessions->map(fn (object $entry): array => [
                        'check_in' => $entry->check_in, 'check_out' => $entry->check_out,
                    ]);
                    DB::table('attendance')->whereIn('id', $sessions->pluck('id'))->delete();
                    DB::table('attendance')->where('id', $last->id)->update([
                        'previous_sessions' => json_encode($previous, JSON_THROW_ON_ERROR),
                    ]);
                }
            }
        });
        Schema::table('attendance', function (Blueprint $table) {
            $table->unique(['company_id', 'day', 'employee_id']);
            $table->dropUnique('attendance_session_unique');
            $table->dropColumn(['session_no', 'check_in_location', 'check_out_location']);
        });
    }
};
