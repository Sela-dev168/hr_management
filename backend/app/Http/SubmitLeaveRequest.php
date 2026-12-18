<?php

namespace App\Http;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class SubmitLeaveRequest
{
    /** The caller holds the employee row lock until submission completes. */
    public static function store(Request $request, object $employee, ?int $leaveId = null): void
    {
        $data = $request->validate([
            'type' => 'required|in:Annual,Sick,Personal,Unpaid,Parental',
            'start' => "required|date_format:Y-m-d|after_or_equal:$employee->joined",
            'end' => 'required|date_format:Y-m-d|after_or_equal:start',
            'reason' => 'nullable|string|max:250',
        ]);
        $key = ['company_id' => $employee->company_id, 'employee_id' => $employee->id];
        $leaves = DB::table('leaves')->where($key);
        if ($leaveId !== null) {
            $pending = (clone $leaves)->where('id', $leaveId)->where('status', 'Pending');
            $pending->lockForUpdate()->firstOrFail();
            $leaves->where('id', '!=', $leaveId);
        }
        $overlap = $leaves->whereIn('status', ['Approved', 'Pending'])
            ->where('start', '<=', $data['end'])->where('end', '>=', $data['start'])->exists();
        if ($overlap) {
            throw ValidationException::withMessages(['start' => 'Leave dates overlap another request.']);
        }
        if ($leaveId !== null) {
            $pending->update($data);
        } else {
            DB::table('leaves')->insert($key + $data + ['status' => 'Pending']);
        }
    }
}
