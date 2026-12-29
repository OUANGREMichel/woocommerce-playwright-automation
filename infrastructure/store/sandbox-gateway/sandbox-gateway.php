<?php
/**
 * Plugin Name: Sandbox Card Gateway
 * Description: Offline card gateway for test environments. The outcome depends on the card number only, as with the test cards of real payment providers. No network call, no real payment.
 * Version: 1.0.0
 * Requires Plugins: woocommerce
 */

defined( 'ABSPATH' ) || exit;

add_action( 'plugins_loaded', 'sandbox_gateway_init' );

function sandbox_gateway_init() {
	if ( ! class_exists( 'WC_Payment_Gateway' ) ) {
		return;
	}

	require_once __DIR__ . '/class-sandbox-gateway.php';

	add_filter(
		'woocommerce_payment_gateways',
		static function ( $gateways ) {
			$gateways[] = Sandbox_Gateway::class;
			return $gateways;
		}
	);

	add_action(
		'woocommerce_blocks_payment_method_type_registration',
		static function ( $registry ) {
			require_once __DIR__ . '/class-sandbox-gateway-blocks.php';
			$registry->register( new Sandbox_Gateway_Blocks() );
		}
	);
}
