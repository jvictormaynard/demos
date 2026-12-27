<?php
defined( 'WP_UNINSTALL_PLUGIN' ) || exit;
global $wpdb;
$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}kept_enquiries" );
delete_option( 'kept_to' );
delete_option( 'kept_months' );
