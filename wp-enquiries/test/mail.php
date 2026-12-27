<?php
// Stands in for the mail server in the tests. The option "test_mail" says whether it is up.
add_filter( 'pre_wp_mail', function ( $x, $mail ) {
	if ( 'down' === get_option( 'test_mail' ) ) {
		do_action( 'wp_mail_failed', new WP_Error( 'wp_mail_failed', 'SMTP connect() failed.' ) );
		return false;
	}
	global $wpdb;
	$wpdb->insert( $wpdb->options, array( 'option_name' => 'test_sent_' . uniqid( '', true ), 'option_value' => wp_json_encode( $mail ) ) );
	return true;
}, 10, 2 );
