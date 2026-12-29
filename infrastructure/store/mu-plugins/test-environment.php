<?php
/**
 * Plugin Name: Test environment wiring
 * Description: Routes mail to Mailpit. Contains no business behaviour: pricing, stock and order rules stay stock WooCommerce.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'phpmailer_init',
	static function ( $mailer ) {
		$mailer->isSMTP();
		$mailer->Host        = 'mailpit';
		$mailer->Port        = 1025;
		$mailer->SMTPAuth    = false;
		$mailer->SMTPAutoTLS = false;
	}
);

add_filter( 'wp_mail_from', static fn() => 'shop@store.test' );
