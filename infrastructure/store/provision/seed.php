<?php
/**
 * Idempotent reference data. Tests treat everything created here as read-only.
 * Run through: wp eval-file seed.php
 */

defined( 'ABSPATH' ) || exit;

const SEED_VERSION = '1';

if ( get_option( 'qa_seed_version' ) === SEED_VERSION ) {
	WP_CLI::log( 'Reference data already present.' );
	return;
}

// ---------------------------------------------------------------- settings.
$options = array(
	// Otherwise Storefront replaces the widgets with its starter content on the first admin visit.
	'storefront_cleared_widgets'                     => true,
	'blog_public'                                    => '0',
	'timezone_string'                                => 'UTC',
	'woocommerce_coming_soon'                        => 'no',
	'woocommerce_onboarding_profile'                 => array( 'skipped' => true ),
	'woocommerce_task_list_hidden'                   => 'yes',
	'woocommerce_allow_tracking'                     => 'no',
	'woocommerce_show_marketplace_suggestions'       => 'no',
	'woocommerce_store_address'                      => '10 Rue de Rivoli',
	'woocommerce_store_city'                         => 'Paris',
	'woocommerce_store_postcode'                     => '75001',
	'woocommerce_default_country'                    => 'FR',
	'woocommerce_default_customer_address'           => 'base',
	'woocommerce_currency'                           => 'EUR',
	'woocommerce_currency_pos'                       => 'left',
	'woocommerce_price_thousand_sep'                 => ',',
	'woocommerce_price_decimal_sep'                  => '.',
	'woocommerce_price_num_decimals'                 => '2',
	'woocommerce_calc_taxes'                         => 'yes',
	'woocommerce_prices_include_tax'                 => 'yes',
	'woocommerce_tax_display_shop'                   => 'incl',
	'woocommerce_tax_display_cart'                   => 'incl',
	'woocommerce_tax_based_on'                       => 'shipping',
	'woocommerce_tax_total_display'                  => 'itemized',
	'woocommerce_enable_coupons'                     => 'yes',
	'woocommerce_manage_stock'                       => 'yes',
	'woocommerce_hold_stock_minutes'                 => '60',
	'woocommerce_notify_low_stock'                   => 'no',
	'woocommerce_notify_no_stock'                    => 'no',
	'woocommerce_hide_out_of_stock_items'            => 'no',
	'woocommerce_stock_format'                       => 'low_amount',
	'woocommerce_catalog_columns'                    => '3',
	'woocommerce_catalog_rows'                       => '4',
	'woocommerce_enable_guest_checkout'              => 'yes',
	'woocommerce_enable_checkout_login_reminder'     => 'yes',
	'woocommerce_enable_myaccount_registration'      => 'yes',
	'woocommerce_registration_generate_username'     => 'yes',
	'woocommerce_registration_generate_password'     => 'no',
	'woocommerce_attribute_lookup_enabled'           => 'yes',
	'woocommerce_attribute_lookup_direct_updates'    => 'yes',
	'woocommerce_feature_deferred_transactional_emails_enabled' => 'no',
	'woocommerce_sandbox_card_settings'              => array( 'enabled' => 'yes' ),
	'woocommerce_bacs_settings'                      => array(
		'enabled' => 'yes',
		'title'   => 'Direct bank transfer',
	),
	'woocommerce_cod_settings'                       => array( 'enabled' => 'no' ),
);
foreach ( $options as $name => $value ) {
	update_option( $name, $value );
}

// WooCommerce finishes a new installation, order tables included, on the first back-office visit.
// Done here, or the state of the store would depend on which test runs first.
WC_Install::newly_installed();
// Otherwise the first sign-in within 30 seconds lands on the WooCommerce welcome screen.
delete_transient( '_wc_activation_redirect' );
global $wpdb;
if ( ! $wpdb->get_var( "SHOW TABLES LIKE '{$wpdb->prefix}wc_orders'" ) ) {
	WP_CLI::error( 'The order tables were not created.' );
}

WC_Install::create_pages();
WC()->payment_gateways()->init();

// ------------------------------------------------------------------- taxes.
foreach ( array( 'FR' => array( 20, 5.5 ), 'DE' => array( 19, 7 ), 'BE' => array( 21, 6 ) ) as $country => $rates ) {
	foreach ( array( '' => $rates[0], 'reduced-rate' => $rates[1] ) as $class => $rate ) {
		WC_Tax::_insert_tax_rate(
			array(
				'tax_rate_country'  => $country,
				'tax_rate_state'    => '',
				'tax_rate'          => $rate,
				'tax_rate_name'     => 'VAT',
				'tax_rate_priority' => 1,
				'tax_rate_compound' => 0,
				'tax_rate_shipping' => 1,
				'tax_rate_order'    => 0,
				'tax_rate_class'    => $class,
			)
		);
	}
}

// ---------------------------------------------------------------- shipping.
$add_zone = static function ( string $name, array $countries, array $methods ) {
	$zone = new WC_Shipping_Zone();
	$zone->set_zone_name( $name );
	foreach ( $countries as $country ) {
		$zone->add_location( $country, 'country' );
	}
	$zone->save();
	foreach ( $methods as list( $type, $settings ) ) {
		$instance_id = $zone->add_shipping_method( $type );
		update_option( "woocommerce_{$type}_{$instance_id}_settings", $settings );
	}
};
// Shipping costs are entered net of VAT: 5.00 net is 6.00 gross in France.
$add_zone(
	'France',
	array( 'FR' ),
	array(
		array( 'flat_rate', array( 'title' => 'Standard delivery', 'tax_status' => 'taxable', 'cost' => '5.00' ) ),
		array( 'flat_rate', array( 'title' => 'Express delivery', 'tax_status' => 'taxable', 'cost' => '12.50' ) ),
		array( 'free_shipping', array( 'title' => 'Free delivery', 'requires' => 'min_amount', 'min_amount' => '100', 'ignore_discounts' => 'no' ) ),
	)
);
$add_zone(
	'Neighbouring countries',
	array( 'DE', 'BE' ),
	array( array( 'flat_rate', array( 'title' => 'International delivery', 'tax_status' => 'taxable', 'cost' => '10.00' ) ) )
);

// ------------------------------------------------------------------- users.
$set_app_password = static function ( int $user_id, string $plain ) {
	WP_Application_Passwords::delete_all_application_passwords( $user_id );
	update_user_meta(
		$user_id,
		WP_Application_Passwords::USERMETA_KEY_APPLICATION_PASSWORDS,
		array(
			array(
				'uuid'      => wp_generate_uuid4(),
				'app_id'    => '',
				'name'      => 'test-automation',
				'password'  => WP_Application_Passwords::hash_password( $plain ),
				'created'   => time(),
				'last_used' => null,
				'last_ip'   => null,
			),
		)
	);
	update_network_option( null, WP_Application_Passwords::OPTION_KEY_IN_USE, true );
};
$set_app_password( get_user_by( 'login', getenv( 'ADMIN_USER' ) )->ID, getenv( 'ADMIN_APP_PASSWORD' ) );

$manager = username_exists( getenv( 'MANAGER_USER' ) );
if ( ! $manager ) {
	$manager = wp_insert_user(
		array(
			'user_login' => getenv( 'MANAGER_USER' ),
			'user_pass'  => getenv( 'MANAGER_PASSWORD' ),
			'user_email' => 'manager@store.test',
			'role'       => 'shop_manager',
		)
	);
}
$set_app_password( $manager, getenv( 'MANAGER_APP_PASSWORD' ) );
// The "Don't show again" choice of the full-screen celebration of the 1st, 100th and 1000th orders.
update_user_meta( $manager, '_wc_egg_opted_out', '1' );

// ----------------------------------------------------------------- catalog.
$category = static function ( string $name ): int {
	$term = term_exists( $name, 'product_cat' );
	$term = $term ? $term : wp_insert_term( $name, 'product_cat' );
	return (int) $term['term_id'];
};

/** Flat-colour picture carrying the product name, so visual baselines need no external asset. */
$image = static function ( string $name, array $rgb ): int {
	$canvas = imagecreatetruecolor( 600, 600 );
	imagefill( $canvas, 0, 0, imagecolorallocate( $canvas, ...$rgb ) );
	$white = imagecolorallocate( $canvas, 255, 255, 255 );
	imagefilledrectangle( $canvas, 60, 270, 540, 330, $white );
	$ink = imagecolorallocate( $canvas, 40, 40, 40 );
	imagestring( $canvas, 5, (int) ( 300 - strlen( $name ) * 4.5 ), 292, $name, $ink );
	ob_start();
	imagepng( $canvas );
	$upload = wp_upload_bits( sanitize_title( $name ) . '.png', null, ob_get_clean() );
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$id = wp_insert_attachment( array( 'post_mime_type' => 'image/png', 'post_title' => $name, 'post_status' => 'inherit' ), $upload['file'] );
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
	update_post_meta( $id, '_wp_attachment_image_alt', $name );
	return $id;
};

/** One minute apart: products created within the same second would have no defined order. */
$created_at = static function (): int {
	static $count = 0;
	return time() - DAY_IN_SECONDS + MINUTE_IN_SECONDS * $count++;
};

$simple = static function ( array $data, int $category_id, array $rgb ) use ( $image, $created_at ) {
	$product = new WC_Product_Simple();
	$product->set_name( $data['name'] );
	$product->set_sku( $data['sku'] );
	$product->set_regular_price( $data['price'] );
	if ( isset( $data['sale'] ) ) {
		$product->set_sale_price( $data['sale'] );
	}
	$product->set_short_description( $data['name'] . ' from the reference catalogue.' );
	$product->set_category_ids( array( $category_id ) );
	$product->set_tax_class( $data['tax'] ?? '' );
	$product->set_manage_stock( true );
	$product->set_stock_quantity( $data['stock'] ?? 100000 );
	$product->set_reviews_allowed( false );
	$product->set_image_id( $image( $data['name'], $rgb ) );
	$product->set_date_created( $created_at() );
	$product->save();
};

// Books: 14 titles, two pages at 12 per page. Prices 8.00 to 34.00 in steps of 2.
$books  = $category( 'Books' );
$titles = array( 'Atlas of Rivers', 'Baking at Altitude', 'Coastal Walks', 'Desert Astronomy', 'Edible Forests', 'Field Notes', 'Glacier Diaries', 'Harbour Lights', 'Island Birds', 'Journey by Rail', 'Knots and Ropes', 'Lakeside Cabins', 'Mountain Weather', 'Northern Trails' );
foreach ( $titles as $index => $title ) {
	$simple(
		array(
			'name'  => $title,
			'sku'   => sprintf( 'REF-BOOK-%02d', $index + 1 ),
			'price' => (string) ( 8 + 2 * $index ),
			'tax'   => 'reduced-rate',
		),
		$books,
		array( 60 + 8 * $index, 90, 130 )
	);
}

$gear = $category( 'Gear' );
foreach (
	array(
		array( 'name' => 'Trail Backpack', 'sku' => 'REF-GEAR-PACK', 'price' => '89.90' ),
		array( 'name' => 'Trail Headlamp', 'sku' => 'REF-GEAR-LAMP', 'price' => '34.50' ),
		array( 'name' => 'Steel Bottle', 'sku' => 'REF-GEAR-BOTTLE', 'price' => '24.00', 'sale' => '18.00' ),
		array( 'name' => 'Summit Tent', 'sku' => 'REF-GEAR-TENT', 'price' => '249.00', 'stock' => 0 ),
	) as $index => $data
) {
	$simple( $data, $gear, array( 40, 110 + 25 * $index, 90 ) );
}

// ------------------------------------------------- variable products.
$attribute = static function ( string $name, array $terms ): int {
	$id       = wc_create_attribute( array( 'name' => $name, 'slug' => sanitize_title( $name ) ) );
	$taxonomy = wc_attribute_taxonomy_name( $name );
	register_taxonomy( $taxonomy, array( 'product' ) );
	foreach ( $terms as $term ) {
		wp_insert_term( $term, $taxonomy );
	}
	return $id;
};
$attribute_ids = array(
	'pa_color' => $attribute( 'Color', array( 'Blue', 'Green', 'Red' ) ),
	'pa_size'  => $attribute( 'Size', array( 'Small', 'Medium', 'Large' ) ),
);

$apparel  = $category( 'Apparel' );
$variable = static function ( string $name, string $sku, array $colors, array $sizes, array $price_by_size, array $sold_out, array $rgb ) use ( $apparel, $attribute_ids, $image, $created_at ) {
	$attributes = array();
	foreach ( array( 'pa_color' => $colors, 'pa_size' => $sizes ) as $taxonomy => $terms ) {
		$attribute = new WC_Product_Attribute();
		$attribute->set_id( $attribute_ids[ $taxonomy ] );
		$attribute->set_name( $taxonomy );
		$attribute->set_options( array_map( static fn( $term ) => get_term_by( 'name', $term, $taxonomy )->term_id, $terms ) );
		$attribute->set_visible( true );
		$attribute->set_variation( true );
		$attributes[] = $attribute;
	}
	$product = new WC_Product_Variable();
	$product->set_name( $name );
	$product->set_sku( $sku );
	$product->set_short_description( $name . ' from the reference catalogue.' );
	$product->set_category_ids( array( $apparel ) );
	$product->set_attributes( $attributes );
	$product->set_reviews_allowed( false );
	$product->set_image_id( $image( $name, $rgb ) );
	$product->set_date_created( $created_at() );
	$parent_id = $product->save();

	foreach ( $colors as $color ) {
		foreach ( $sizes as $size ) {
			$variation = new WC_Product_Variation();
			$variation->set_parent_id( $parent_id );
			$variation->set_attributes( array( 'pa_color' => sanitize_title( $color ), 'pa_size' => sanitize_title( $size ) ) );
			$variation->set_sku( strtoupper( "$sku-$color-$size" ) );
			$variation->set_regular_price( $price_by_size[ $size ] );
			$variation->set_manage_stock( true );
			$variation->set_stock_quantity( in_array( "$color/$size", $sold_out, true ) ? 0 : 100000 );
			$variation->save();
		}
	}
	WC_Product_Variable::sync( $parent_id );
};
$variable( 'Alpine Jacket', 'REF-APP-JACKET', array( 'Blue', 'Red' ), array( 'Small', 'Medium', 'Large' ), array( 'Small' => '120.00', 'Medium' => '120.00', 'Large' => '135.00' ), array( 'Red/Large' ), array( 170, 60, 60 ) );
$variable( 'Merino Shirt', 'REF-APP-SHIRT', array( 'Blue', 'Green' ), array( 'Small', 'Medium' ), array( 'Small' => '45.00', 'Medium' => '45.00' ), array(), array( 60, 140, 100 ) );
$variable( 'Wool Beanie', 'REF-APP-BEANIE', array( 'Green', 'Red' ), array( 'Medium' ), array( 'Medium' => '19.90' ), array(), array( 150, 120, 50 ) );

// ------------------------------------------------------ storefront widgets.
update_option(
	'widget_woocommerce_price_filter',
	array( 2 => array( 'title' => 'Filter by price' ), '_multiwidget' => 1 )
);
update_option(
	'widget_woocommerce_layered_nav',
	array(
		2              => array( 'title' => 'Filter by color', 'attribute' => 'color', 'display_type' => 'list', 'query_type' => 'or' ),
		3              => array( 'title' => 'Filter by size', 'attribute' => 'size', 'display_type' => 'list', 'query_type' => 'or' ),
		'_multiwidget' => 1,
	)
);
update_option(
	'widget_woocommerce_product_categories',
	array( 2 => array( 'title' => 'Product categories', 'orderby' => 'name', 'hide_empty' => 1 ), '_multiwidget' => 1 )
);
$sidebars              = get_option( 'sidebars_widgets', array() );
$sidebars['sidebar-1'] = array( 'woocommerce_product_categories-2', 'woocommerce_price_filter-2', 'woocommerce_layered_nav-2', 'woocommerce_layered_nav-3' );
update_option( 'sidebars_widgets', $sidebars );

foreach ( array( 'sample-page', 'hello-world' ) as $slug ) {
	$default = get_page_by_path( $slug, OBJECT, array( 'page', 'post' ) );
	if ( $default ) {
		wp_delete_post( $default->ID, true );
	}
}
foreach ( array( 'cart', 'checkout' ) as $page ) {
	update_post_meta( wc_get_page_id( $page ), '_wp_page_template', 'template-fullwidth.php' );
}
update_option( 'show_on_front', 'page' );
update_option( 'page_on_front', wc_get_page_id( 'shop' ) );

wc_update_product_lookup_tables();
delete_transient( 'wc_attribute_taxonomies' );
WC_Cache_Helper::get_transient_version( 'product', true );
update_option( 'qa_seed_version', SEED_VERSION );
WP_CLI::success( 'Reference data created.' );
