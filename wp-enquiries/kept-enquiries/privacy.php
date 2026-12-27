<?php
defined( 'ABSPATH' ) || exit;

/* Tools > Export Personal Data and Tools > Erase Personal Data include the enquiries. */

add_filter( 'wp_privacy_personal_data_exporters', function ( $list ) {
	$list['kept-enquiries'] = array(
		'exporter_friendly_name' => __( 'Enquiries', 'kept-enquiries' ),
		'callback'               => function ( $email ) {
			global $wpdb;
			$data = array();
			foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . kept_table() . ' WHERE email = %s ORDER BY id', $email ) ) as $e ) { // phpcs:ignore WordPress.DB.PreparedSQL
				$item = array();
				foreach ( array( 'name', 'email', 'phone', 'message', 'received_at' ) as $k ) {
					$item[] = array( 'name' => $k, 'value' => $e->$k );
				}
				$data[] = array( 'group_id' => 'kept', 'group_label' => __( 'Enquiries', 'kept-enquiries' ), 'item_id' => 'kept-' . $e->id, 'data' => $item );
			}
			return array( 'data' => $data, 'done' => true );
		},
	);
	return $list;
} );

add_filter( 'wp_privacy_personal_data_erasers', function ( $list ) {
	$list['kept-enquiries'] = array(
		'eraser_friendly_name' => __( 'Enquiries', 'kept-enquiries' ),
		'callback'             => function ( $email ) {
			global $wpdb;
			$n = $wpdb->delete( kept_table(), array( 'email' => $email ) );
			return array( 'items_removed' => (bool) $n, 'items_retained' => false === $n, 'messages' => array(), 'done' => true );
		},
	);
	return $list;
} );
