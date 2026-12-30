<?php

namespace Tests\Feature;

use App\Models\Artist;
use App\Models\ArtistSilverAssignment;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ArtistWorkshopApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_staff_accounts_but_staff_cannot_manage_admin_resources(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;

        $created = $this->withToken($adminToken)->postJson('/api/users', [
            'name' => 'Studio Artist Coordinator',
            'email' => 'coordinator@sobiz.test',
            'password' => 'Studio-User-Password-123!',
            'password_confirmation' => 'Studio-User-Password-123!',
        ])->assertCreated()
            ->assertJsonPath('data.role', 'user')
            ->assertJsonPath('data.is_active', true);

        $user = User::query()->where('email', 'coordinator@sobiz.test')->firstOrFail();
        $this->assertSame('user', $user->role);
        $this->assertTrue(Hash::check('Studio-User-Password-123!', $user->password));

        $this->actingAs($user, 'sanctum')->getJson('/api/dashboard')->assertOk();
        $this->actingAs($user, 'sanctum')->getJson('/api/artists')->assertOk();
        $this->actingAs($user, 'sanctum')->getJson('/api/auth/user')->assertJsonPath('data.role', 'user');
        $this->actingAs($user, 'sanctum')->getJson('/api/users')->assertForbidden();
        $this->actingAs($user, 'sanctum')->getJson('/api/company-settings')->assertForbidden();
    }

    public function test_inactive_users_cannot_sign_in_and_an_admin_cannot_disable_themselves(): void
    {
        $admin = User::factory()->create([
            'email' => 'owner@sobiz.test',
            'role' => 'admin',
        ]);
        $adminToken = $admin->createToken('test')->plainTextToken;

        $this->withToken($adminToken)->patchJson("/api/users/{$admin->id}", [
            'is_active' => false,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('user');

        $staff = User::factory()->create([
            'email' => 'staff@sobiz.test',
            'role' => 'user',
            'is_active' => false,
        ]);

        $this->postJson('/api/auth/login', [
            'email' => $staff->email,
            'password' => 'password',
        ])->assertUnauthorized();
    }

    public function test_silver_receipts_increase_stock_and_create_a_stock_history_entry(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $silver = Product::create([
            'sku' => 'SILVER-RECEIPT-TEST',
            'name' => 'Sterling silver granules',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 12,
            'low_stock_threshold' => 5,
            'unit_cost' => 95,
        ]);
        $gemstone = Product::create([
            'sku' => 'GEMSTONE-RECEIPT-TEST',
            'name' => 'Receipt test sapphire',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 2,
            'low_stock_threshold' => 0,
            'unit_cost' => 800,
        ]);

        $this->withToken($token)->postJson("/api/products/{$silver->id}/receipts", [
            'quantity' => '2.125',
            'description' => 'Supplier invoice SIL-104',
        ])->assertOk()
            ->assertJsonPath('data.quantity', '14.125');

        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $silver->id,
            'movement_type' => 'received',
            'quantity_change' => '2.125',
            'quantity_after' => '14.125',
            'description' => 'Supplier invoice SIL-104',
        ]);

        $this->withToken($token)->postJson("/api/products/{$silver->id}/receipts", [
            'quantity' => '0.875',
        ])->assertOk()
            ->assertJsonPath('data.quantity', '15.000');
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $silver->id,
            'quantity_change' => '0.875',
            'description' => 'Silver stock received',
        ]);

        $this->withToken($token)->postJson("/api/products/{$gemstone->id}/receipts", [
            'quantity' => 1,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('product');

        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '2.000']);
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.silver_stock_grams', 15);
    }

    public function test_pending_artist_jobs_only_deduct_silver_when_materials_are_issued(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Meera Rao']);
        $silver = Product::create([
            'sku' => 'PENDING-JOB-SILVER',
            'name' => 'Fine silver wire',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 40,
            'low_stock_threshold' => 5,
            'unit_cost' => 95,
        ]);

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Silver leaf earrings',
            'quantity_ordered' => 2,
        ])->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->json('data');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '40.000']);
        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'in_progress',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('status');
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.active_artist_work_orders', 1)
            ->assertJsonPath('data.silver_held_by_artists_grams', 0);

        $issuedOrder = $this->withToken($token)->postJson("/api/artist-work-orders/{$order['id']}/issue", [
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 8.5],
            ],
        ])->assertOk()
            ->assertJsonPath('data.status', 'issued')
            ->assertJsonPath('data.materials.0.issued_quantity', '8.500')
            ->json('data');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '31.500']);
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.silver_held_by_artists_grams', 8.5);

        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'in_progress',
        ])->assertOk()
            ->assertJsonPath('data.status', 'in_progress');

        $material = $issuedOrder['materials'][0];
        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$material['id']}/reconcile",
            [
                'returned_quantity' => 2,
                'used_quantity' => 5,
                'waste_quantity' => 1.5,
            ],
        )->assertOk();

        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'completed',
            'quantity_completed' => 2,
        ])->assertOk()
            ->assertJsonPath('data.status', 'completed');
        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '33.500']);
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.active_artist_work_orders', 0)
            ->assertJsonPath('data.completed_artist_work_orders', 1)
            ->assertJsonPath('data.silver_returned_by_artists_grams', 2)
            ->assertJsonPath('data.silver_used_by_artists_grams', 5)
            ->assertJsonPath('data.silver_wasted_by_artists_grams', 1.5)
            ->assertJsonPath('data.silver_held_by_artists_grams', 0);

        $this->withToken($token)->postJson("/api/artist-work-orders/{$order['id']}/issue", [
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 1],
            ],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_silver_can_be_assigned_to_a_worker_directly_and_reconciled(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Asha Verma']);
        $silver = Product::create([
            'sku' => 'DIRECT-ARTIST-SILVER',
            'name' => 'Sterling silver granules',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 60,
            'low_stock_threshold' => 5,
            'unit_cost' => 95,
        ]);

        $this->withToken($token)->postJson('/api/artist-silver-assignments', [
            'artist_id' => $artist->id,
            'product_id' => $silver->id,
            'issued_quantity' => 10.5,
            'issue_date' => '2026-12-20',
        ])->assertCreated()
            ->assertJsonPath('data.artist.name', 'Asha Verma')
            ->assertJsonPath('data.issue_date', '2026-12-20')
            ->assertJsonPath('data.issued_quantity', '10.500');

        $assignment = \App\Models\ArtistSilverAssignment::query()->firstOrFail();
        $this->withToken($token)->getJson('/api/artist-silver-assignments?per_page=100')
            ->assertOk()
            ->assertJsonPath('data.0.artist.name', 'Asha Verma')
            ->assertJsonPath('data.0.product.name', 'Sterling silver granules');
        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '49.500']);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $silver->id,
            'artist_id' => $artist->id,
            'artist_silver_assignment_id' => $assignment->id,
            'movement_type' => 'artist_issue',
            'movement_date' => '2026-12-20',
            'quantity_change' => '-10.500',
            'quantity_after' => '49.500',
        ]);

        $this->withToken($token)->postJson(
            "/api/artist-silver-assignments/{$assignment->id}/reconcile",
            [
                'returned_quantity' => 2,
                'used_quantity' => 7,
                'waste_quantity' => 1.5,
            ],
        )->assertOk()
            ->assertJsonPath('data.returned_quantity', '2.000')
            ->assertJsonPath('data.used_quantity', '7.000')
            ->assertJsonPath('data.waste_quantity', '1.500');

        $this->withToken($token)->getJson('/api/stock-movements?movement_type=artist_return')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.movement_type', 'artist_return')
            ->assertJsonPath('data.0.artist.name', 'Asha Verma');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '51.500']);
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.silver_issued_to_artists_grams', 10.5)
            ->assertJsonPath('data.silver_returned_by_artists_grams', 2)
            ->assertJsonPath('data.silver_used_by_artists_grams', 7)
            ->assertJsonPath('data.silver_wasted_by_artists_grams', 1.5)
            ->assertJsonPath('data.silver_held_by_artists_grams', 0);

        $this->withToken($token)->postJson('/api/artist-silver-assignments', [
            'artist_id' => $artist->id,
            'product_id' => $silver->id,
            'issued_quantity' => 100,
            'issue_date' => '2026-12-21',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('issued_quantity');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '51.500']);
    }

    public function test_pending_artist_jobs_deduct_their_stone_weight_when_created(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Anika Shah']);
        $gemstone = Product::create([
            'sku' => 'PENDING-JOB-GEMSTONE',
            'name' => 'Rose-cut sapphire',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 6,
            'low_stock_threshold' => 1,
            'unit_cost' => 800,
        ]);
        $silver = Product::create([
            'sku' => 'PENDING-JOB-NOT-A-STONE',
            'name' => 'Sterling silver sheet',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 30,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);
        $payload = [
            'artist_id' => $artist->id,
            'design_name' => 'Sapphire pendant',
            'stone_product_id' => $gemstone->id,
            'stone_size' => '4x3 mm',
            'item_shape' => 'Oval',
            'stone_weight' => 0.75,
            'quantity_ordered' => 2,
        ];

        $response = $this->withToken($token)->postJson('/api/artist-work-orders', $payload);
        $response->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.stone_product_id', $gemstone->id)
            ->assertJsonPath('data.stone_name', 'Rose-cut sapphire')
            ->assertJsonPath('data.stone_size', '4x3 mm')
            ->assertJsonPath('data.item_shape', 'Oval')
            ->assertJsonPath('data.stone_weight', '0.750');

        $this->assertDatabaseHas('artist_work_orders', [
            'design_name' => 'Sapphire pendant',
            'stone_product_id' => $gemstone->id,
            'stone_name' => 'Rose-cut sapphire',
            'stone_size' => '4x3 mm',
            'item_shape' => 'Oval',
            'stone_weight' => '0.750',
        ]);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '5.250']);
        $this->assertDatabaseHas('artist_work_order_materials', [
            'artist_work_order_id' => $response->json('data.id'),
            'product_id' => $gemstone->id,
            'issued_quantity' => '0.750',
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'artist_work_order_id' => $response->json('data.id'),
            'product_id' => $gemstone->id,
            'movement_type' => 'artist_issue',
            'quantity_change' => '-0.750',
            'quantity_after' => '5.250',
        ]);

        $this->withToken($token)->postJson('/api/artist-work-orders', [
            ...$payload,
            'stone_product_id' => $silver->id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('stone_product_id');

        unset($payload['stone_size']);
        $this->withToken($token)->postJson('/api/artist-work-orders', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('stone_size');
    }

    public function test_finished_jewellery_weight_subtracts_only_unreturned_stone_weight_to_calculate_silver_used(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Leena Shah']);
        $silver = Product::create([
            'sku' => 'NET-SILVER-CALC',
            'name' => 'Silver for net weight calculation',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 20,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);
        $gemstone = Product::create([
            'sku' => 'NET-STONE-CALC',
            'name' => 'Stone for net weight calculation',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 5,
            'low_stock_threshold' => 0,
            'unit_cost' => 800,
        ]);
        $otherMaterial = Product::create([
            'sku' => 'NET-OTHER-MATERIAL',
            'name' => 'Other material for weight calculation',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 2,
            'low_stock_threshold' => 0,
            'unit_cost' => 100,
        ]);

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Stone weight deduction test',
            'stone_product_id' => $gemstone->id,
            'stone_size' => '4x3 mm',
            'item_shape' => 'Oval',
            'stone_weight' => 5,
            'quantity_ordered' => 1,
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 10],
                ['product_id' => $gemstone->id, 'issued_quantity' => 5],
                ['product_id' => $otherMaterial->id, 'issued_quantity' => 1],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.status', 'issued')
            ->json('data');

        $silverMaterial = collect($order['materials'])->firstWhere('product_id', $silver->id);
        $stoneMaterial = collect($order['materials'])->firstWhere('product_id', $gemstone->id);
        $otherMaterialRow = collect($order['materials'])->firstWhere('product_id', $otherMaterial->id);
        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$stoneMaterial['id']}/reconcile",
            ['returned_stone_weight' => 0.5],
        )->assertOk()
            ->assertJsonPath('data.returned_quantity', '0.500');
        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$otherMaterialRow['id']}/reconcile",
            ['finished_weight' => 3.25],
        )->assertOk();

        $this->assertDatabaseHas('artist_work_order_materials', [
            'id' => $silverMaterial['id'],
            'used_quantity' => '2.350',
            'returned_quantity' => '7.650',
        ]);
        $this->assertDatabaseHas('artist_work_order_materials', [
            'id' => $stoneMaterial['id'],
            'returned_quantity' => '0.500',
            'used_quantity' => '4.500',
        ]);
        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '17.650']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '0.500']);
        $this->assertDatabaseHas('stock_movements', [
            'artist_work_order_id' => $order['id'],
            'product_id' => $silver->id,
            'movement_type' => 'artist_use',
            'quantity_change' => '0.000',
            'description' => 'Used in the finished piece 2.350 g on '.$order['order_number'],
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'artist_work_order_id' => $order['id'],
            'product_id' => $silver->id,
            'movement_type' => 'artist_return',
            'quantity_change' => '7.650',
            'quantity_after' => '17.650',
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'artist_work_order_id' => $order['id'],
            'product_id' => $gemstone->id,
            'movement_type' => 'artist_return',
            'quantity_change' => '0.500',
            'quantity_after' => '0.500',
        ]);
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.silver_used_by_artists_grams', 2.35)
            ->assertJsonPath('data.silver_returned_by_artists_grams', 7.65)
            ->assertJsonPath('data.gemstones_returned_by_artists_carats', 0.5);

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$silverMaterial['id']}/reconcile",
            ['finished_weight' => 0.899],
        )->assertUnprocessable()
            ->assertJsonValidationErrors('finished_weight');

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$silverMaterial['id']}/reconcile",
            ['returned_stone_weight' => 4.6],
        )->assertUnprocessable()
            ->assertJsonValidationErrors('returned_stone_weight');

        $this->assertDatabaseHas('artist_work_order_materials', [
            'id' => $silverMaterial['id'],
            'used_quantity' => '2.350',
        ]);
        $this->assertDatabaseHas('products', [
            'id' => $gemstone->id,
            'quantity' => '0.500',
        ]);
    }

    public function test_finished_work_order_weight_uses_assigned_worker_silver_and_returns_its_unused_balance(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Tara Iyer']);
        $silver = Product::create([
            'sku' => 'ASSIGNED-JOB-SILVER',
            'name' => 'Worker assigned silver',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 20,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);
        $gemstone = Product::create([
            'sku' => 'ASSIGNED-JOB-STONE',
            'name' => 'Work order stone',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 5,
            'low_stock_threshold' => 0,
            'unit_cost' => 800,
        ]);

        $this->withToken($token)->postJson('/api/artist-silver-assignments', [
            'artist_id' => $artist->id,
            'product_id' => $silver->id,
            'issued_quantity' => 10,
            'issue_date' => '2026-12-22',
        ])->assertCreated();
        $assignment = ArtistSilverAssignment::query()->firstOrFail();
        $otherArtist = Artist::create(['name' => 'Other worker']);
        $otherSilver = Product::create([
            'sku' => 'OTHER-WORKER-ASSIGNED-SILVER',
            'name' => 'Other worker silver',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 5,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);
        $this->withToken($token)->postJson('/api/artist-silver-assignments', [
            'artist_id' => $otherArtist->id,
            'product_id' => $otherSilver->id,
            'issued_quantity' => 3,
            'issue_date' => '2026-12-22',
        ])->assertCreated();
        $otherAssignment = ArtistSilverAssignment::query()->where('artist_id', $otherArtist->id)->firstOrFail();

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Finished-weight silver calculation',
            'stone_product_id' => $gemstone->id,
            'stone_size' => '4x3 mm',
            'item_shape' => 'Oval',
            'stone_weight' => 5,
            'quantity_ordered' => 2,
            'materials' => [
                ['product_id' => $gemstone->id, 'issued_quantity' => 5],
            ],
        ])->assertCreated()
            ->json('data');

        $stoneMaterial = collect($order['materials'])->firstWhere('product_id', $gemstone->id);

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$stoneMaterial['id']}/reconcile",
            [
                'finished_weight' => 3.25,
                'silver_assignment_id' => $otherAssignment->id,
            ],
        )->assertUnprocessable()
            ->assertJsonValidationErrors('silver_assignment_id');

        $this->assertDatabaseHas('artist_silver_assignments', [
            'id' => $assignment->id,
            'used_quantity' => '0.000',
            'returned_quantity' => '0.000',
        ]);
        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '10.000']);

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$stoneMaterial['id']}/reconcile",
            [
                'finished_weight' => 3.25,
                'silver_assignment_id' => $assignment->id,
            ],
        )->assertOk()
            ->assertJsonPath('data.used_quantity', '5.000');

        $this->assertDatabaseHas('artist_silver_assignments', [
            'id' => $assignment->id,
            'issued_quantity' => '10.000',
            'used_quantity' => '2.250',
            'returned_quantity' => '7.750',
        ]);
        $this->assertDatabaseHas('artist_work_order_materials', [
            'id' => $stoneMaterial['id'],
            'used_quantity' => '5.000',
        ]);
        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '17.750']);
        $this->assertDatabaseHas('stock_movements', [
            'artist_silver_assignment_id' => $assignment->id,
            'artist_work_order_id' => $order['id'],
            'product_id' => $silver->id,
            'movement_type' => 'artist_use',
            'description' => 'Used in the finished piece 2.250 g on '.$order['order_number'],
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'artist_silver_assignment_id' => $assignment->id,
            'artist_work_order_id' => $order['id'],
            'product_id' => $silver->id,
            'movement_type' => 'artist_return',
            'quantity_change' => '7.750',
            'quantity_after' => '17.750',
        ]);
        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.silver_used_by_artists_grams', 2.25)
            ->assertJsonPath('data.silver_returned_by_artists_grams', 7.75);
    }

    public function test_finished_weight_returns_unused_silver_after_recording_explicit_silver_return(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Mira Das']);
        $silver = Product::create([
            'sku' => 'RETURN-UNUSED-SILVER',
            'name' => 'Silver for unused balance test',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 20,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Return unused silver',
            'quantity_ordered' => 1,
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 10],
            ],
        ])->assertCreated()
            ->json('data');

        $silverMaterial = collect($order['materials'])->firstWhere('product_id', $silver->id);

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$silverMaterial['id']}/reconcile",
            ['returned_quantity' => 2, 'finished_weight' => 5],
        )->assertOk()
            ->assertJsonPath('data.returned_quantity', '5.000')
            ->assertJsonPath('data.used_quantity', '5.000');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '15.000']);
        $this->assertDatabaseHas('artist_work_order_materials', [
            'id' => $silverMaterial['id'],
            'issued_quantity' => '10.000',
            'returned_quantity' => '5.000',
            'used_quantity' => '5.000',
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'artist_work_order_id' => $order['id'],
            'product_id' => $silver->id,
            'movement_type' => 'artist_return',
            'quantity_change' => '3.000',
            'quantity_after' => '13.000',
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'artist_work_order_id' => $order['id'],
            'product_id' => $silver->id,
            'movement_type' => 'artist_return',
            'quantity_change' => '2.000',
            'quantity_after' => '15.000',
        ]);
    }

    public function test_pending_job_deducts_stone_when_created_and_does_not_deduct_it_twice_when_issuing_silver(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Tara Rao']);
        $silver = Product::create([
            'sku' => 'ISSUE-PENDING-SILVER',
            'name' => 'Silver for pending stone job',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 25,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);
        $gemstone = Product::create([
            'sku' => 'ISSUE-PENDING-STONE',
            'name' => 'Gemstone for pending job',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 8,
            'low_stock_threshold' => 0,
            'unit_cost' => 800,
        ]);

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Pending gemstone necklace',
            'stone_product_id' => $gemstone->id,
            'stone_size' => '5 mm',
            'item_shape' => 'Round',
            'stone_weight' => 2.5,
            'quantity_ordered' => 1,
        ])->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->json('data');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '25.000']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '5.500']);

        $this->withToken($token)->postJson("/api/artist-work-orders/{$order['id']}/issue", [
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 10],
            ],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('materials');

        $this->assertDatabaseHas('artist_work_orders', ['id' => $order['id'], 'status' => 'pending']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '5.500']);

        $issuedOrder = $this->withToken($token)->postJson("/api/artist-work-orders/{$order['id']}/issue", [
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 10],
                ['product_id' => $gemstone->id, 'issued_quantity' => 2.5],
            ],
        ])->assertOk()
            ->assertJsonPath('data.status', 'issued')
            ->json('data');

        $this->assertSame(
            '2.500',
            collect($issuedOrder['materials'])->firstWhere('product_id', $gemstone->id)['issued_quantity'],
        );
        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '15.000']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '5.500']);
        $this->assertDatabaseCount('stock_movements', 2);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $gemstone->id,
            'artist_id' => $artist->id,
            'artist_work_order_id' => $order['id'],
            'movement_type' => 'artist_issue',
            'quantity_change' => '-2.500',
            'quantity_after' => '5.500',
        ]);
    }

    public function test_issuing_and_reconciling_artist_materials_keeps_the_warehouse_and_artist_balances_accurate(): void
    {
        $user = User::factory()->create(['role' => 'admin']);
        $token = $user->createToken('test')->plainTextToken;
        $artist = Artist::create([
            'name' => 'Maya Sharma',
            'phone' => '+91 98765 43210',
        ]);
        $silver = Product::create([
            'sku' => 'ARTIST-SILVER',
            'name' => 'Sterling silver sheet',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 100,
            'low_stock_threshold' => 10,
            'unit_cost' => 95,
        ]);
        $gemstone = Product::create([
            'sku' => 'ARTIST-SAPPHIRE',
            'name' => 'Blue sapphire',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 5,
            'low_stock_threshold' => 1,
            'unit_cost' => 800,
        ]);

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Silver and sapphire pendant',
            'quantity_ordered' => 3,
            'due_date' => '2027-01-30',
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 25],
                ['product_id' => $gemstone->id, 'issued_quantity' => 1],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.status', 'issued')
            ->assertJsonPath('data.artist.name', 'Maya Sharma')
            ->assertJsonPath('data.materials.0.issued_quantity', '25.000')
            ->json('data');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '75.000']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '4.000']);

        $silverMaterial = collect($order['materials'])->firstWhere('product_id', $silver->id);
        $gemstoneMaterial = collect($order['materials'])->firstWhere('product_id', $gemstone->id);

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$silverMaterial['id']}/reconcile",
            [
                'returned_quantity' => 2,
                'used_quantity' => 20,
                'waste_quantity' => 3,
            ],
        )->assertOk()
            ->assertJsonPath('data.returned_quantity', '2.000')
            ->assertJsonPath('data.used_quantity', '20.000')
            ->assertJsonPath('data.waste_quantity', '3.000');

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$gemstoneMaterial['id']}/reconcile",
            [
                'returned_quantity' => 0.1,
                'used_quantity' => 0.8,
                'waste_quantity' => 0.1,
            ],
        )->assertOk();

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '77.000']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '4.100']);

        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'in_progress',
        ])->assertOk()->assertJsonPath('data.status', 'in_progress');

        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'completed',
            'quantity_completed' => 3,
        ])->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.quantity_completed', 3);

        $dashboard = $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.active_artists', 1)
            ->assertJsonPath('data.completed_artist_work_orders', 1)
            ->assertJsonPath('data.silver_issued_to_artists_grams', 25)
            ->assertJsonPath('data.silver_returned_by_artists_grams', 2)
            ->assertJsonPath('data.silver_used_by_artists_grams', 20)
            ->assertJsonPath('data.silver_wasted_by_artists_grams', 3)
            ->assertJsonPath('data.silver_held_by_artists_grams', 0)
            ->assertJsonPath('data.gemstones_held_by_artists_carats', 0);

        $this->assertDatabaseHas('stock_movements', [
            'artist_id' => $artist->id,
            'artist_work_order_id' => $order['id'],
            'movement_type' => 'artist_waste',
            'quantity_change' => '0.000',
        ]);
        $this->assertSame(1, count($dashboard->json('data.recent_artist_work_orders')));
    }

    public function test_returns_and_waste_cannot_exceed_issued_material_or_restock_waste(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Nisha Patel']);
        $silver = Product::create([
            'sku' => 'ARTIST-LIMITED-SILVER',
            'name' => 'Limited sterling silver',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 10,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);

        $order = $this->withToken($token)->postJson('/api/artist-work-orders', [
            'artist_id' => $artist->id,
            'design_name' => 'Silver ring',
            'quantity_ordered' => 1,
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 4],
            ],
        ])->assertCreated()->json('data');

        $material = $order['materials'][0];

        $this->withToken($token)->postJson(
            "/api/artist-work-orders/{$order['id']}/materials/{$material['id']}/reconcile",
            ['returned_quantity' => 2, 'waste_quantity' => 3],
        )->assertUnprocessable()
            ->assertJsonValidationErrors('quantity');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '6.000']);
        $this->assertDatabaseHas('artist_work_order_materials', [
            'id' => $material['id'],
            'returned_quantity' => '0.000',
            'waste_quantity' => '0.000',
        ]);

        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'in_progress',
        ])->assertOk();
        $this->withToken($token)->patchJson("/api/artist-work-orders/{$order['id']}", [
            'status' => 'completed',
            'quantity_completed' => 1,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('materials');
    }

    public function test_an_artist_cannot_receive_more_stock_than_exists_or_issue_stock_after_being_deactivated(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $artist = Artist::create(['name' => 'Aarav Mehta']);
        $silver = Product::create([
            'sku' => 'ARTIST-STOCK-CHECK',
            'name' => 'Sterling silver wire',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 1,
            'low_stock_threshold' => 0,
            'unit_cost' => 95,
        ]);

        $payload = [
            'artist_id' => $artist->id,
            'design_name' => 'Silver ear cuff',
            'quantity_ordered' => 1,
            'materials' => [
                ['product_id' => $silver->id, 'issued_quantity' => 2],
            ],
        ];

        $this->withToken($token)->postJson('/api/artist-work-orders', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('materials');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '1.000']);

        $this->withToken($token)->patchJson("/api/artists/{$artist->id}", [
            'is_active' => false,
        ])->assertOk();

        $payload['materials'][0]['issued_quantity'] = 1;
        $this->withToken($token)->postJson('/api/artist-work-orders', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('artist_id');
    }
}
