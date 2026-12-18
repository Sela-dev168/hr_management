<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_a_department_user_with_a_private_photo_without_granting_profile_edits(): void
    {
        Storage::fake('local');
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['role' => 'Admin', 'email' => $admin->email])->assertOk();
        $department = DB::table('departments')->where('company_id', $company)->value('id');
        $account = ['name' => 'Viewer', 'email' => 'viewer@example.com', 'password' => 'secret-password',
            'password_confirmation' => 'secret-password', 'role' => 'Viewer', 'department_id' => (string) $department];
        $this->actingAs($admin)->post("$url/user", $account + ['photo' => UploadedFile::fake()->image('new.png', 120, 160)])
            ->assertOk();
        $viewer = User::whereEmail($account['email'])->firstOrFail();
        $photo = $viewer->profile_photo;
        $this->assertNotEmpty($photo);
        Storage::disk('local')->assertExists("profiles/$photo.jpg");
        $this->getJson("$url/dashboard")->assertJsonFragment(['email' => $account['email'], 'profile_photo' => $photo]);
        $this->get("$url/profile-photo/$photo")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->assertDatabaseHas('memberships', ['user_id' => $viewer->id, 'department_id' => $department,
            'role' => 'Viewer', 'profile_access' => null]);
        $this->actingAs($viewer)->get("$url/profile-photo/$photo")->assertOk();
        $this->postJson("$url/profile", ['name' => 'Changed'])->assertForbidden();
        $this->post("$url/user", ['photo' => UploadedFile::fake()->image('new.jpg')])->assertForbidden();
    }

    public function test_create_user_rejects_invalid_photos_and_allows_no_photo(): void
    {
        Storage::fake('local');
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Manager');
        $url = "/api/companies/$company/user";
        $account = ['name' => 'New', 'email' => 'new@example.com', 'password' => 'secret-password',
            'password_confirmation' => 'secret-password', 'role' => 'Manager', 'department_id' => ''];
        foreach ([
            UploadedFile::fake()->create('text.jpg', 1, 'text/plain'),
            UploadedFile::fake()->image('large.jpg')->size(2049),
            UploadedFile::fake()->image('wide.png', 4097, 40),
        ] as $photo) {
            $this->postJson($url, $account + ['photo' => $photo])->assertJsonValidationErrors('photo');
        }
        $this->assertDatabaseMissing('users', ['email' => $account['email']]);
        $this->assertSame([], Storage::disk('local')->allFiles('profiles'));
        $this->post($url, $account)->assertOk();
        $this->assertDatabaseHas('users', ['email' => $account['email'], 'profile_photo' => null]);
    }

    public function test_profile_access_can_be_granted_and_revoked_for_a_role_or_user(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $viewer = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $member = ['email' => $viewer->email, 'role' => 'Viewer'];
        $this->postJson("$url/settings", $member)->assertOk();
        $this->actingAs($viewer)->postJson("$url/profile", ['name' => 'Updated'])->assertForbidden();
        $this->postJson("$url/settings", $member + ['profile_access' => 'allow'])->assertForbidden();
        $this->actingAs($admin)->postJson("$url/settings", $member + ['profile_access' => 'allow'])->assertOk();
        $this->actingAs($viewer)->getJson("$url/dashboard")->assertJsonCount(0, 'members');
        $this->postJson("$url/profile", ['name' => 'Updated', 'user_id' => $admin->id, 'email' => $admin->email, 'role' => 'Admin'])
            ->assertJsonValidationErrors(['user_id', 'email', 'role']);
        $this->postJson("$url/profile", ['name' => 'Updated'])->assertOk()->assertJsonPath('name', 'Updated');
        $this->assertSame('Updated', $viewer->fresh()->name);
        $this->assertSame($admin->name, $admin->fresh()->name);
        $this->actingAs($admin)->postJson("$url/role-permissions", ['role' => 'Viewer', 'permissions' => ['editProfile']])->assertOk();
        $this->postJson("$url/settings", $member + ['profile_access' => 'deny'])->assertOk();
        $this->actingAs($viewer)->postJson("$url/profile", ['name' => 'Denied'])->assertForbidden();
        $this->actingAs($admin)->postJson("$url/settings", $member + ['profile_access' => null])->assertOk();
        $this->actingAs($viewer)->postJson("$url/profile", ['name' => 'By role'])->assertOk();
    }

    public function test_profile_photo_is_private_and_renamed_user_can_sign_in(): void
    {
        Storage::fake('local');
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $url = "/api/companies/$company";
        $this->postJson("$url/profile", ['name' => ''])->assertJsonValidationErrors('name');
        $this->postJson("$url/profile", ['name' => 'Test', 'photo' => UploadedFile::fake()->create('text.jpg', 2, 'text/plain')])
            ->assertJsonValidationErrors('photo');
        $this->postJson("$url/profile", ['name' => 'Test', 'photo' => UploadedFile::fake()->image('big.png')->size(2049)])
            ->assertJsonValidationErrors('photo');
        $photo = $this->post("$url/profile", ['name' => 'New Name', 'photo' => UploadedFile::fake()->image('pic.png', 100, 120)])
            ->assertOk()->json('profile_photo');
        $this->assertNotEmpty($photo);
        Storage::disk('local')->assertExists("profiles/$photo.jpg");
        $this->get("$url/profile-photo/$photo")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $viewer = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $viewer->email, 'role' => 'Viewer'])->assertOk();
        $this->actingAs($viewer)->get("$url/profile-photo/$photo")->assertNotFound();
        $this->postJson('/api/logout')->assertOk();
        $credentials = ['email' => 'super@example.com', 'password' => 'secret-password'];
        $this->postJson('/api/login', $credentials + ['name' => 'SuperAdmin'])->assertUnprocessable();
        $this->postJson('/api/login', $credentials + ['name' => 'New Name'])->assertOk()->assertJsonPath('user.profile_photo', $photo);
        $this->postJson("$url/profile", ['name' => 'Again'])->assertJsonPath('profile_photo', $photo);
        $this->postJson("$url/profile", ['name' => 'Again', 'remove_photo' => true])->assertOk()->assertJsonPath('profile_photo', null);
        Storage::disk('local')->assertMissing("profiles/$photo.jpg");
    }

    public function test_superadmin_can_grant_profile_access_at_creation_and_admin_access_is_protected(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'HR');
        $url = "/api/companies/$company";
        $account = ['name' => 'New', 'email' => 'new@example.com', 'password' => 'secret-password',
            'password_confirmation' => 'secret-password', 'role' => 'HR', 'profile_access' => 'allow'];
        $this->postJson("$url/user", ['profile_access' => 'invalid'] + $account)->assertJsonValidationErrors('profile_access');
        $this->postJson("$url/user", $account)->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('members.1.profile_access', 'allow');
        $this->postJson("$url/settings", ['email' => $account['email'], 'role' => 'Admin', 'profile_access' => 'deny'])
            ->assertJsonValidationErrors('profile_access');
        $this->postJson("$url/settings", ['email' => $account['email'], 'role' => 'Admin'])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('members.1.profile_access', null);
        $this->actingAs(User::whereEmail($account['email'])->firstOrFail())->postJson("$url/profile", ['name' => 'Updated'])->assertOk();
    }
}
