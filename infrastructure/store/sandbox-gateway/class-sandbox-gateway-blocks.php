<?php
defined( 'ABSPATH' ) || exit;

use Automattic\WooCommerce\Blocks\Payments\Integrations\AbstractPaymentMethodType;

final class Sandbox_Gateway_Blocks extends AbstractPaymentMethodType {

	protected $name = 'sandbox_card';

	public function initialize() {
		$this->settings = get_option( 'woocommerce_sandbox_card_settings', array() );
	}

	public function is_active() {
		return 'no' !== ( $this->settings['enabled'] ?? 'yes' );
	}

	public function get_payment_method_script_handles() {
		wp_register_script(
			'sandbox-card-blocks',
			plugins_url( 'checkout.js', __FILE__ ),
			array( 'wc-blocks-registry', 'wp-element' ),
			'1.0.0',
			true
		);
		return array( 'sandbox-card-blocks' );
	}

	public function get_payment_method_data() {
		return array( 'supports' => array( 'products', 'refunds' ) );
	}
}
