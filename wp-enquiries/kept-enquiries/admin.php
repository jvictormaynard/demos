<?php
defined( 'ABSPATH' ) || exit;

const KEPT_CAP = 'edit_others_pages'; // Editors and administrators.

function kept_failed_count() {
	global $wpdb;
	return (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . kept_table() . " WHERE mail = 'failed'" ); // phpcs:ignore WordPress.DB.PreparedSQL
}

add_action( 'admin_menu', function () {
	$n = current_user_can( KEPT_CAP ) ? kept_failed_count() : 0;
	add_menu_page(
		__( 'Enquiries', 'kept-enquiries' ),
		esc_html__( 'Enquiries', 'kept-enquiries' ) . ( $n ? ' <span class="awaiting-mod">' . $n . '</span>' : '' ),
		KEPT_CAP, 'kept-enquiries', 'kept_page', 'dashicons-email', 26
	);
} );

function kept_button( $do, $id, $label, $class = 'button' ) {
	return '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" style="display:inline">'
		. '<input type="hidden" name="action" value="kept_' . esc_attr( $do ) . '"><input type="hidden" name="id" value="' . (int) $id . '">'
		. wp_nonce_field( 'kept_' . $do . $id, '_wpnonce', true, false )
		. '<button class="' . esc_attr( $class ) . '">' . esc_html( $label ) . '</button></form> ';
}

function kept_page() {
	global $wpdb;
	$t      = kept_table();
	$per    = 20;
	$paged  = max( 1, absint( $_GET['paged'] ?? 1 ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$total  = (int) $wpdb->get_var( "SELECT COUNT(*) FROM $t" ); // phpcs:ignore WordPress.DB.PreparedSQL
	$rows   = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t ORDER BY id DESC LIMIT %d OFFSET %d", $per, ( $paged - 1 ) * $per ) ); // phpcs:ignore WordPress.DB.PreparedSQL
	$failed = kept_failed_count();

	echo '<div class="wrap"><h1 class="wp-heading-inline">' . esc_html__( 'Enquiries', 'kept-enquiries' ) . '</h1> ';
	if ( $total ) {
		echo kept_button( 'csv', 0, __( 'Download as CSV', 'kept-enquiries' ), 'page-title-action' ); // phpcs:ignore WordPress.Security.EscapeOutput
	}
	echo '<hr class="wp-header-end">';
	if ( $failed ) {
		/* translators: %d: number of enquiries. */
		$line = sprintf( _n( '%d enquiry was saved, but the email about it did not go out.', '%d enquiries were saved, but the emails about them did not go out.', $failed, 'kept-enquiries' ), $failed );
		echo '<div class="notice notice-error"><p><strong>' . esc_html( $line ) . '</strong> ' . esc_html__( 'You can read and answer them here. The site tries again every five minutes, six times in all.', 'kept-enquiries' ) . '</p></div>';
	}
	if ( ! $rows ) {
		echo '<p>' . esc_html__( 'Nothing yet. Add the "Enquiry form" block to a page and the messages arrive here.', 'kept-enquiries' ) . '</p>';
	} else {
		echo '<table class="wp-list-table widefat striped"><thead><tr>';
		foreach ( array( __( 'From', 'kept-enquiries' ), __( 'Message', 'kept-enquiries' ), __( 'Received', 'kept-enquiries' ), __( 'Email to you', 'kept-enquiries' ), '' ) as $h ) {
			echo '<th scope="col">' . esc_html( $h ) . '</th>';
		}
		echo '</tr></thead><tbody>';
		$state = array(
			'sent'    => __( 'Sent', 'kept-enquiries' ),
			'failed'  => __( 'Did not go out', 'kept-enquiries' ),
			'waiting' => __( 'Waiting', 'kept-enquiries' ),
			'sending' => __( 'Sending', 'kept-enquiries' ),
		);
		foreach ( $rows as $e ) {
			$who = $e->answered_by ? get_userdata( $e->answered_by ) : null;
			echo '<tr><td><strong>' . esc_html( $e->name ) . '</strong><br><a href="mailto:' . esc_attr( $e->email ) . '">' . esc_html( $e->email ) . '</a>' . ( $e->phone ? '<br>' . esc_html( $e->phone ) : '' ) . '</td>'
				. '<td style="width:42%">' . nl2br( esc_html( $e->message ) ) . ( $e->page ? '<br><span class="description">' . esc_html( $e->page ) . '</span>' : '' ) . '</td>'
				. '<td>' . esc_html( get_date_from_gmt( $e->received_at, get_option( 'date_format' ) . ' ' . get_option( 'time_format' ) ) ) . '</td>'
				. '<td>' . esc_html( $state[ $e->mail ] ?? $e->mail ) . ( 'failed' === $e->mail ? '<br><span class="description">' . esc_html( $e->mail_error ) . '</span>' : '' ) . '</td><td>';
			// phpcs:disable WordPress.Security.EscapeOutput
			if ( 'failed' === $e->mail ) {
				echo kept_button( 'retry', $e->id, __( 'Send email again', 'kept-enquiries' ) );
			}
			echo $e->answered_by
				/* translators: %s: name of the person who answered. */
				? '<p>' . esc_html( sprintf( __( 'Answered by %s', 'kept-enquiries' ), $who ? $who->display_name : __( 'someone who left', 'kept-enquiries' ) ) ) . '</p>'
				: kept_button( 'answered', $e->id, __( 'Mark as answered', 'kept-enquiries' ) );
			// phpcs:enable
			echo '</td></tr>';
		}
		echo '</tbody></table>';
		echo '<div class="tablenav"><div class="tablenav-pages">' . wp_kses_post( (string) paginate_links( array( 'base' => add_query_arg( 'paged', '%#%' ), 'format' => '', 'current' => $paged, 'total' => (int) ceil( $total / $per ) ) ) ) . '</div></div>';
	}
	if ( current_user_can( 'manage_options' ) ) {
		echo '<h2>' . esc_html__( 'Settings', 'kept-enquiries' ) . '</h2><form method="post" action="options.php">';
		settings_fields( 'kept' );
		echo '<table class="form-table"><tr><th scope="row"><label for="kept_to">' . esc_html__( 'Send emails to', 'kept-enquiries' ) . '</label></th><td><input class="regular-text" type="email" id="kept_to" name="kept_to" value="' . esc_attr( get_option( 'kept_to', get_option( 'admin_email' ) ) ) . '"></td></tr>'
			. '<tr><th scope="row"><label for="kept_months">' . esc_html__( 'Delete enquiries after', 'kept-enquiries' ) . '</label></th><td><input class="small-text" type="number" min="0" max="120" id="kept_months" name="kept_months" value="' . esc_attr( get_option( 'kept_months', 12 ) ) . '"> ' . esc_html__( 'months (0 keeps them)', 'kept-enquiries' ) . '</td></tr></table>';
		submit_button();
		echo '</form>';
	}
	echo '</div>';
}

add_action( 'admin_init', function () {
	register_setting( 'kept', 'kept_to', array( 'type' => 'string', 'sanitize_callback' => function ( $v ) {
		if ( is_email( $v ) ) {
			return sanitize_email( $v );
		}
		add_settings_error( 'kept_to', 'kept_to', __( 'That email address was not saved because it looks incomplete.', 'kept-enquiries' ) );
		return get_option( 'kept_to', get_option( 'admin_email' ) );
	} ) );
	register_setting( 'kept', 'kept_months', array( 'type' => 'integer', 'sanitize_callback' => function ( $v ) { return min( 120, absint( $v ) ); } ) );
} );

function kept_allowed( $do ) {
	$id = absint( $_POST['id'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked on the next line.
	check_admin_referer( 'kept_' . $do . $id );
	if ( ! current_user_can( KEPT_CAP ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'kept-enquiries' ), 403 );
	}
	return $id;
}
function kept_back() {
	wp_safe_redirect( admin_url( 'admin.php?page=kept-enquiries' ) );
	exit;
}
add_action( 'admin_post_kept_retry', function () {
	kept_mail( kept_allowed( 'retry' ) );
	kept_back();
} );
add_action( 'admin_post_kept_answered', function () {
	global $wpdb;
	$id = kept_allowed( 'answered' );
	$wpdb->query( $wpdb->prepare( 'UPDATE ' . kept_table() . ' SET answered_by = %d WHERE id = %d AND answered_by = 0', get_current_user_id(), $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL
	kept_back();
} );
add_action( 'admin_post_kept_csv', function () {
	global $wpdb;
	kept_allowed( 'csv' );
	nocache_headers();
	header( 'Content-Type: text/csv; charset=utf-8' );
	header( 'Content-Disposition: attachment; filename="enquiries-' . current_time( 'Y-m-d' ) . '.csv"' );
	$out = fopen( 'php://output', 'w' );
	fwrite( $out, "\xEF\xBB\xBF" ); // Excel reads accents correctly with this.
	fputcsv( $out, array( 'Received (UTC)', 'Name', 'Email', 'Phone', 'Message', 'Page' ), ',', '"', '' );
	foreach ( $wpdb->get_results( 'SELECT received_at, name, email, phone, message, page FROM ' . kept_table() . ' ORDER BY id', ARRAY_N ) as $row ) { // phpcs:ignore WordPress.DB.PreparedSQL
		// A cell that starts like a formula would run when the file is opened in a spreadsheet.
		fputcsv( $out, array_map( function ( $v ) { return preg_match( '/^[=+\-@\t\r]/', $v ) ? "'" . $v : $v; }, $row ), ',', '"', '' );
	}
	exit;
} );
