<?php
defined( 'ABSPATH' ) || exit;

final class Sandbox_Gateway extends WC_Payment_Gateway {

	private const APPROVED    = '4242424242424242';
	private const DECLINED    = '4000000000000002';
	private const UNAVAILABLE = '4000000000000119';

	public function __construct() {
		$this->id                 = 'sandbox_card';
		$this->method_title       = 'Sandbox card';
		$this->method_description = 'Offline card payments for test environments.';
		$this->title              = 'Credit card (sandbox)';
		$this->has_fields         = true;
		$this->supports           = array( 'products', 'refunds' );
		$this->init_settings();
		$this->enabled = $this->get_option( 'enabled', 'yes' );
	}

	public function process_payment( $order_id ) {
		$order = wc_get_order( $order_id );
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- verified by WooCommerce checkout.
		$card = preg_replace( '/\D/', '', wc_clean( wp_unslash( $_POST['sandbox_card_number'] ?? '' ) ) );

		switch ( $card ) {
			case self::APPROVED:
				$order->payment_complete( 'sandbox_ch_' . wp_generate_uuid4() );
				WC()->cart?->empty_cart();
				return array(
					'result'   => 'success',
					'redirect' => $this->get_return_url( $order ),
				);
			case self::DECLINED:
				$order->update_status( 'failed', 'Sandbox gateway: card declined.' );
				return self::failure( 'Your card was declined. Please use a different card.' );
			case self::UNAVAILABLE:
				$order->update_status( 'failed', 'Sandbox gateway: provider unavailable.' );
				return self::failure( 'The payment service is temporarily unavailable. You have not been charged. Please try again.' );
			default:
				return self::failure( 'The card number is invalid.' );
		}
	}

	private static function failure( string $message ): array {
		return array(
			'result'  => 'failure',
			'message' => $message,
		);
	}

	public function process_refund( $order_id, $amount = null, $reason = '' ) {
		$order = wc_get_order( $order_id );
		if ( ! $order || ! str_starts_with( $order->get_transaction_id(), 'sandbox_ch_' ) ) {
			return new WP_Error( 'sandbox_refund_failed', 'This order has no sandbox charge to refund.' );
		}
		$order->add_order_note( sprintf( 'Sandbox gateway: refunded %s.', wc_format_decimal( $amount, 2 ) ) );
		return true;
	}
}
