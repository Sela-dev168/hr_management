<?php

namespace App\Http;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class SubmitLeaveRequest
{
    /** The caller holds the employee row lock until submission completes. */
    public static function store(Request $request, object $employee): void
    {
        $data = $request->validate([
            'type' => 'required|in:Annual,Sick,Personal,Unpaid,Parental',
            'start' => "required|date_format:Y-m-d|after_or_equal:$employee->joined",
            'end' => 'required|date_format:Y-m-d|after_or_equal:start',
            'reason' => 'nullable|string|max:250',
        ]);
        $key = ['company_id' => $employee->company_id, 'employee_id' => $employee->id];
        $overlap = DB::table('leaves')->where($key)->whereIn('status', ['Approved', 'Pending'])
            ->where('start', '<=', $data['end'])->where('end', '>=', $data['start'])->exists();
        if ($overlap) {
            throw ValidationException::withMessages(['start' => 'Leave dates overlap another request.']);
        }
        DB::table('leaves')->insert($key + $data + ['status' => 'Pending']);
    }
}
