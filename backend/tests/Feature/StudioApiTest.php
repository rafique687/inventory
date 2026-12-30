<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class StudioApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_studio_data_requires_authentication(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
        $this->getJson('/api/company-settings')->assertUnauthorized();
    }

    public function test_administrator_can_sign_in_and_revoke_their_token(): void
    {
        $user = User::factory()->create([
            'email' => 'owner@sobiz.test',
            'password' => 'Studio password 123!',
        ]);

        $login = $this->postJson('/api/auth/login', [
            'email' => 'owner@sobiz.test',
            'password' => 'Studio password 123!',
        ])->assertOk()->assertJsonPath('data.user.email', 'owner@sobiz.test');

        $token = $login->json('data.token');
        $this->assertNotNull($user->tokens()->first()->expires_at);

        $this->withToken($token)->getJson('/api/auth/user')
            ->assertOk()
            ->assertJsonPath('data.name', $user->name);

        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();
        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => (int) explode('|', $token, 2)[0],
        ]);
        Auth::forgetGuards();
        $this->withToken($token)->getJson('/api/auth/user')->assertUnauthorized();
    }

    public function test_company_profile_has_sobiz_defaults_and_can_be_updated(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;

        $this->withToken($token)->getJson('/api/company-settings')
            ->assertOk()
            ->assertJsonPath('data.company_name', 'Sobiz Designs');

        $this->withToken($token)->putJson('/api/company-settings', [
            'company_name' => 'Sobiz Designs Private Limited',
            'address' => 'Jewellery Quarter, Jaipur',
            'contact_phone' => '+91 98765 43210',
            'contact_email' => 'studio@sobiz.test',
            'gst_number' => '08ABCDE1234F1Z5',
        ])->assertOk()
            ->assertJsonPath('data.company_name', 'Sobiz Designs Private Limited')
            ->assertJsonPath('data.address', 'Jewellery Quarter, Jaipur')
            ->assertJsonPath('data.contact_phone', '+91 98765 43210')
            ->assertJsonPath('data.contact_email', 'studio@sobiz.test')
            ->assertJsonPath('data.gst_number', '08ABCDE1234F1Z5');

        $this->assertDatabaseHas('company_settings', [
            'id' => 1,
            'company_name' => 'Sobiz Designs Private Limited',
        ]);
    }

    public function test_product_inventory_validates_material_units_and_reports_low_stock(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;

        $this->withToken($token)->postJson('/api/products', [
            'sku' => 'SIL-925',
            'name' => 'Recycled sterling silver',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 88.5,
            'low_stock_threshold' => 100,
            'purity' => 925,
            'unit_cost' => 95,
        ])->assertCreated();

        $this->withToken($token)->postJson('/api/products', [
            'sku' => 'BAD-STONE',
            'name' => 'Incorrectly measured sapphire',
            'product_type' => 'gemstone',
            'unit' => 'g',
            'quantity' => 2,
            'low_stock_threshold' => 1,
            'unit_cost' => 500,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('unit');

        foreach (['finished_jewellery', 'component'] as $unsupportedType) {
            $this->withToken($token)->postJson('/api/products', [
                'sku' => 'UNSUPPORTED-'.strtoupper($unsupportedType),
                'name' => 'Unsupported inventory category',
                'product_type' => $unsupportedType,
                'unit' => 'pcs',
                'quantity' => 1,
                'low_stock_threshold' => 0,
                'unit_cost' => 10,
            ])->assertUnprocessable()
                ->assertJsonValidationErrors('product_type');
        }

        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.inventory_items', 1)
            ->assertJsonPath('data.low_stock_items', 1)
            ->assertJsonPath('data.silver_stock_grams', 88.5)
            ->assertJsonPath('data.low_stock.0.sku', 'SIL-925');
    }

    public function test_manufacturing_orders_follow_a_one_way_completion_workflow(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $silver = Product::create([
            'sku' => 'SIL-FOR-ORDERS',
            'name' => 'Sterling silver sheet',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 20,
            'low_stock_threshold' => 0,
            'unit_cost' => 100,
        ]);
        $gemstone = Product::create([
            'sku' => 'GEM-FOR-ORDERS',
            'name' => 'Blue sapphire',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 2,
            'low_stock_threshold' => 0,
            'unit_cost' => 800,
        ]);
        $finishedPiece = Product::create([
            'sku' => 'PENDANT-FOR-ORDERS',
            'name' => 'Silver and sapphire pendant',
            'product_type' => 'finished_jewellery',
            'unit' => 'pcs',
            'quantity' => 3,
            'low_stock_threshold' => 0,
            'unit_cost' => 1200,
        ]);

        $order = $this->withToken($token)->postJson('/api/manufacturing-orders', [
            'product_id' => $finishedPiece->id,
            'silver_product_id' => $silver->id,
            'gemstone_product_id' => $gemstone->id,
            'product_name' => 'Silver and sapphire pendant',
            'metal_type' => 'silver',
            'quantity' => 2,
            'silver_weight' => 12.5,
            'gemstone_weight' => 1.25,
            'due_date' => '2027-01-30',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.quantity', 2)
            ->json('data');

        $this->withToken($token)->patchJson("/api/manufacturing-orders/{$order['id']}", [
            'status' => 'in_progress',
        ])->assertOk()->assertJsonPath('data.status', 'in_progress');

        $completed = $this->withToken($token)->patchJson("/api/manufacturing-orders/{$order['id']}", [
            'status' => 'completed',
        ])->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->json('data');

        $this->assertIsString($completed['completed_at']);

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '7.500']);
        $this->assertDatabaseHas('products', ['id' => $gemstone->id, 'quantity' => '0.750']);
        $this->assertDatabaseHas('products', ['id' => $finishedPiece->id, 'quantity' => '5.000']);
        $this->assertDatabaseCount('stock_movements', 3);

        $this->withToken($token)->patchJson("/api/manufacturing-orders/{$order['id']}", [
            'status' => 'pending',
        ])->assertUnprocessable();

        $this->assertDatabaseHas('manufacturing_orders', [
            'id' => $order['id'],
            'status' => 'completed',
        ]);
    }

    public function test_an_order_cannot_consume_more_material_than_is_in_stock(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $silver = Product::create([
            'sku' => 'SIL-LIMITED',
            'name' => 'Limited sterling silver',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 1,
            'low_stock_threshold' => 0,
            'unit_cost' => 100,
        ]);

        $order = $this->withToken($token)->postJson('/api/manufacturing-orders', [
            'silver_product_id' => $silver->id,
            'product_name' => 'Silver ring',
            'metal_type' => 'silver',
            'quantity' => 1,
            'silver_weight' => 1.25,
        ])->assertCreated()->json('data');

        $this->withToken($token)->patchJson("/api/manufacturing-orders/{$order['id']}", [
            'status' => 'in_progress',
        ])->assertOk();

        $this->withToken($token)->patchJson("/api/manufacturing-orders/{$order['id']}", [
            'status' => 'completed',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('silver_weight');

        $this->assertDatabaseHas('products', ['id' => $silver->id, 'quantity' => '1.000']);
        $this->assertDatabaseHas('manufacturing_orders', ['id' => $order['id'], 'status' => 'in_progress']);
    }

    public function test_inventory_linked_to_active_manufacturing_cannot_be_deleted(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $finishedPiece = Product::create([
            'sku' => 'PENDANT-ACTIVE-ORDER',
            'name' => 'Custom silver pendant',
            'product_type' => 'finished_jewellery',
            'unit' => 'pcs',
            'quantity' => 0,
            'low_stock_threshold' => 0,
            'unit_cost' => 0,
        ]);
        $order = $this->withToken($token)->postJson('/api/manufacturing-orders', [
            'product_id' => $finishedPiece->id,
            'product_name' => 'Custom silver pendant',
            'metal_type' => 'silver',
            'quantity' => 1,
        ])->assertCreated()->json('data');

        $this->withToken($token)->putJson("/api/products/{$finishedPiece->id}", [
            'sku' => 'PENDANT-ACTIVE-ORDER',
            'name' => 'Custom silver pendant',
            'product_type' => 'component',
            'unit' => 'pcs',
            'quantity' => 0,
            'low_stock_threshold' => 0,
            'unit_cost' => 0,
        ])->assertStatus(409);

        $this->withToken($token)->deleteJson("/api/products/{$finishedPiece->id}")
            ->assertStatus(409);

        $this->assertDatabaseHas('manufacturing_orders', [
            'id' => $order['id'],
            'product_id' => $finishedPiece->id,
        ]);
    }

    public function test_inventory_changes_keep_an_audit_trail_and_prevent_deleting_history(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;

        $product = $this->withToken($token)->postJson('/api/products', [
            'sku' => 'SIL-STOCK-RECEIPT',
            'name' => 'Sterling silver wire',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 10,
            'low_stock_threshold' => 2,
            'unit_cost' => 95,
        ])->assertCreated()->json('data');

        $this->withToken($token)->putJson("/api/products/{$product['id']}", [
            'sku' => 'SIL-STOCK-RECEIPT',
            'name' => 'Sterling silver wire',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 6.5,
            'low_stock_threshold' => 2,
            'unit_cost' => 95,
        ])->assertOk();

        $this->withToken($token)->getJson('/api/stock-movements')
            ->assertOk()
            ->assertJsonPath('data.0.movement_type', 'adjustment')
            ->assertJsonPath('data.0.quantity_change', '-3.500')
            ->assertJsonPath('data.1.movement_type', 'received')
            ->assertJsonPath('data.1.quantity_after', '10.000');

        $this->withToken($token)->putJson("/api/products/{$product['id']}", [
            'sku' => 'SIL-STOCK-RECEIPT',
            'name' => 'Sterling silver wire',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 6.5,
            'low_stock_threshold' => 2,
            'unit_cost' => 95,
        ])->assertStatus(409);

        $this->withToken($token)->deleteJson("/api/products/{$product['id']}")
            ->assertStatus(409);
    }

    public function test_stock_movements_support_cursor_pagination_without_count_metadata(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;
        $product = Product::query()->create([
            'sku' => 'MOVEMENT-CURSOR',
            'name' => 'Cursor test silver',
            'product_type' => 'silver',
            'unit' => 'g',
            'quantity' => 2,
            'low_stock_threshold' => 0,
            'unit_cost' => 0,
        ]);

        foreach (['Older movement', 'Newer movement'] as $description) {
            StockMovement::query()->create([
                'product_id' => $product->id,
                'movement_type' => 'received',
                'quantity_change' => 1,
                'quantity_after' => 1,
                'description' => $description,
            ]);
        }

        $firstPage = $this->withToken($token)
            ->getJson('/api/stock-movements?per_page=1&pagination=cursor')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.description', 'Newer movement')
            ->assertJsonStructure(['next_cursor', 'prev_cursor']);

        $this->assertNotNull($firstPage->json('next_cursor'));
        $this->assertArrayNotHasKey('total', $firstPage->json());

        $this->withToken($token)
            ->getJson('/api/stock-movements?per_page=1&pagination=cursor&cursor=' . urlencode($firstPage->json('next_cursor')))
            ->assertOk()
            ->assertJsonPath('data.0.description', 'Older movement');
    }

    public function test_silver_and_gemstone_inventory_totals_are_reported_in_their_own_units(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;

        Product::create([
            'sku' => 'GEM-RUBY',
            'name' => 'Natural ruby',
            'product_type' => 'gemstone',
            'unit' => 'ct',
            'quantity' => 4.25,
            'low_stock_threshold' => 1,
            'unit_cost' => 1200,
        ]);

        $this->withToken($token)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.silver_stock_grams', 0)
            ->assertJsonPath('data.gemstone_stock_carats', 4.25);
    }
}
