<?php
/**
 * Plugin Name: Kept Enquiries
 * Description: An enquiry form that saves the message before it tries to send the email, and tries again when the email fails.
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 * Text Domain: kept-enquiries
 */

defined( 'ABSPATH' ) || exit;

const KEPT_TRIES = 6;

function kept_table() {
	global $wpdb;
	return $wpdb->prefix . 'kept_enquiries';
}

register_activation_hook( __FILE__, 'kept_install' );
function kept_install() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	dbDelta(
		'CREATE TABLE ' . kept_table() . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		same_key char(64) NOT NULL,
		name varchar(100) NOT NULL,
		email varchar(190) NOT NULL,
		phone varchar(40) NOT NULL DEFAULT '',
		message text NOT NULL,
		page varchar(255) NOT NULL DEFAULT '',
		received_at datetime NOT NULL,
		mail varchar(10) NOT NULL DEFAULT 'waiting',
		mail_tries tinyint unsigned NOT NULL DEFAULT 0,
		mail_error varchar(255) NOT NULL DEFAULT '',
		answered_by bigint(20) unsigned NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		UNIQUE KEY same_key (same_key),
		KEY email (email)
		) " . $wpdb->get_charset_collate()
	);
	if ( ! wp_next_scheduled( 'kept_tick' ) ) {
		wp_schedule_event( time(), 'kept_five_minutes', 'kept_tick' );
	}
}
register_deactivation_hook( __FILE__, function () { wp_clear_scheduled_hook( 'kept_tick' ); } );

add_filter( 'cron_schedules', function ( $s ) {
	$s['kept_five_minutes'] = array( 'interval' => 300, 'display' => __( 'Every five minutes', 'kept-enquiries' ) );
	return $s;
} );

/* The form: a block in the editor, plain HTML on the page. It works without JavaScript and on cached pages. */

add_action( 'init', function () {
	wp_register_script( 'kept-editor', plugins_url( 'editor.js', __FILE__ ), array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-server-side-render' ), '1.0.0', true );
	wp_register_style( 'kept-form', plugins_url( 'form.css', __FILE__ ), array(), '1.0.0' );
	register_block_type( 'kept/enquiry-form', array(
		'api_version'     => 3,
		'title'           => __( 'Enquiry form', 'kept-enquiries' ),
		'category'        => 'widgets',
		'icon'            => 'email',
		'attributes'      => array(
			'button' => array( 'type' => 'string', 'default' => __( 'Send enquiry', 'kept-enquiries' ) ),
			'thanks' => array( 'type' => 'string', 'default' => __( 'Thank you. Your message is with us.', 'kept-enquiries' ) ),
			'phone'  => array( 'type' => 'boolean', 'default' => true ),
		),
		'supports'        => array( 'html' => false, 'multiple' => false ),
		'editor_script'   => 'kept-editor',
		'style'           => 'kept-form',
		'render_callback' => 'kept_form',
	) );
} );

function kept_form( $a ) {
	// phpcs:disable WordPress.Security.NonceVerification.Recommended -- reading a result, nothing is changed.
	$result = isset( $_GET['kept'] ) ? sanitize_key( wp_unslash( $_GET['kept'] ) ) : '';
	// phpcs:enable
	if ( 'ok' === $result ) {
		return '<div id="enquiry" class="kept-form kept-thanks" role="status"><p>' . esc_html( $a['thanks'] ) . '</p></div>';
	}
	$back = $result ? get_transient( 'kept_back_' . $result ) : false;
	$old  = $back ? $back['fields'] : array();
	$bad  = $back ? $back['errors'] : array();

	$field = function ( $key, $label, $type, $required, $auto ) use ( $old, $bad ) {
		$id    = 'kept-' . $key;
		$attrs = sprintf(
			' id="%1$s" name="%2$s"%3$s%4$s%5$s',
			esc_attr( $id ),
			esc_attr( $key ),
			$required ? ' required' : '',
			$auto ? ' autocomplete="' . esc_attr( $auto ) . '"' : '',
			isset( $bad[ $key ] ) ? ' aria-invalid="true" aria-describedby="' . esc_attr( $id ) . '-bad"' : ''
		);
		$value = $old[ $key ] ?? '';
		$input = 'textarea' === $type
			? '<textarea rows="5" maxlength="5000"' . $attrs . '>' . esc_textarea( $value ) . '</textarea>'
			: '<input type="' . esc_attr( $type ) . '" maxlength="100" value="' . esc_attr( $value ) . '"' . $attrs . '>';
		$note  = $required ? '' : ' <span>' . esc_html__( '(optional)', 'kept-enquiries' ) . '</span>';
		$error = isset( $bad[ $key ] ) ? '<p class="kept-bad" id="' . esc_attr( $id ) . '-bad">' . esc_html( $bad[ $key ] ) . '</p>' : '';
		return '<p><label for="' . esc_attr( $id ) . '">' . esc_html( $label ) . $note . '</label>' . $input . '</p>' . $error;
	};

	return '<form id="enquiry" class="kept-form" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">'
		. '<input type="hidden" name="action" value="kept_send">'
		. '<input type="hidden" name="page" value="' . esc_attr( (string) get_the_ID() ) . '">'
		. ( $bad ? '<p class="kept-bad" role="alert">' . esc_html__( 'Not sent yet. Please check what is marked below.', 'kept-enquiries' ) . '</p>' : '' )
		. $field( 'name', __( 'Name', 'kept-enquiries' ), 'text', true, 'name' )
		. $field( 'email', __( 'Email', 'kept-enquiries' ), 'email', true, 'email' )
		. ( $a['phone'] ? $field( 'phone', __( 'Phone', 'kept-enquiries' ), 'tel', false, 'tel' ) : '' )
		. $field( 'message', __( 'How can we help?', 'kept-enquiries' ), 'textarea', true, '' )
		. '<p class="kept-website" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p>'
		. '<p><button type="submit" class="wp-element-button">' . esc_html( $a['button'] ) . '</button></p></form>';
}

/* Receiving: check, save, then email. In that order. */

add_action( 'admin_post_nopriv_kept_send', 'kept_receive' );
add_action( 'admin_post_kept_send', 'kept_receive' );
function kept_receive() {
	global $wpdb;
	// No nonce on purpose: a public form on a cached page would hand out expired ones, and the form changes nothing for the visitor.
	// phpcs:disable WordPress.Security.NonceVerification.Missing
	$in   = wp_unslash( $_POST );
	$text = function ( $key, $max ) use ( $in ) {
		return isset( $in[ $key ] ) && is_string( $in[ $key ] ) ? mb_substr( sanitize_text_field( $in[ $key ] ), 0, $max ) : '';
	};
	$f    = array(
		'name'    => $text( 'name', 100 ),
		'email'   => $text( 'email', 190 ),
		'phone'   => $text( 'phone', 40 ),
		'message' => isset( $in['message'] ) && is_string( $in['message'] ) ? mb_substr( sanitize_textarea_field( $in['message'] ), 0, 5000 ) : '',
	);
	$page = absint( $in['page'] ?? 0 );
	// phpcs:enable
	$url = ( $page && 'publish' === get_post_status( $page ) ) ? get_permalink( $page ) : home_url( '/' );
	$go  = function ( $result ) use ( $url ) {
		wp_safe_redirect( add_query_arg( 'kept', $result, $url ) . '#enquiry', 303 );
		exit;
	};

	// People don't see the website field. Whoever fills it in is told it went well, and nothing is kept.
	if ( '' !== $text( 'website', 100 ) ) {
		$go( 'ok' );
	}

	$bad = array();
	if ( '' === $f['name'] ) {
		$bad['name'] = __( 'Please tell us your name.', 'kept-enquiries' );
	}
	if ( ! is_email( $f['email'] ) ) {
		$bad['email'] = __( 'This email address looks incomplete.', 'kept-enquiries' );
	}
	if ( '' === $f['message'] ) {
		$bad['message'] = __( 'Please write a message.', 'kept-enquiries' );
	}
	$again = function ( $errors ) use ( $f, $go ) {
		$token = strtolower( wp_generate_password( 20, false ) );
		set_transient( 'kept_back_' . $token, array( 'fields' => $f, 'errors' => $errors ), 10 * MINUTE_IN_SECONDS );
		$go( $token );
	};
	if ( $bad ) {
		$again( $bad );
	}

	// The same words from the same person on the same day are one enquiry. The database decides, so two clicks at once can't both win.
	$key   = hash( 'sha256', strtolower( $f['email'] ) . '|' . $f['message'] . '|' . current_time( 'Y-m-d' ) );
	$saved = $wpdb->query( $wpdb->prepare(
		'INSERT IGNORE INTO ' . kept_table() . ' (same_key, name, email, phone, message, page, received_at) VALUES (%s, %s, %s, %s, %s, %s, %s)', // phpcs:ignore WordPress.DB.PreparedSQL
		$key, $f['name'], $f['email'], $f['phone'], $f['message'], $page ? get_the_title( $page ) : '', current_time( 'mysql', true )
	) );
	if ( false === $saved ) {
		$again( array( 'message' => __( 'We could not save your message. Please try again, or call us.', 'kept-enquiries' ) ) );
	}
	if ( $saved ) {
		kept_mail( $wpdb->insert_id );
	}
	$go( 'ok' );
}

function kept_get( $id ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . kept_table() . ' WHERE id = %d', $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL
}

function kept_mail( $id ) {
	global $wpdb;
	$t = kept_table();
	// Only one run may hold an enquiry. A run that died with it is let go by kept_tick().
	$mine = $wpdb->query( $wpdb->prepare( "UPDATE $t SET mail = 'sending', mail_tries = mail_tries + 1 WHERE id = %d AND mail IN ('waiting', 'failed')", $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL
	if ( ! $mine ) {
		return false;
	}
	$e     = kept_get( $id );
	$error = '';
	$catch = function ( $wp_error ) use ( &$error ) { $error = $wp_error->get_error_message(); };
	add_action( 'wp_mail_failed', $catch );
	$ok = wp_mail(
		get_option( 'kept_to', get_option( 'admin_email' ) ),
		/* translators: %s: name of the person who wrote. */
		sprintf( __( 'Enquiry from %s', 'kept-enquiries' ), $e->name ),
		"$e->message\n\n$e->name\n$e->email\n$e->phone",
		array( 'Reply-To: ' . $e->email )
	);
	remove_action( 'wp_mail_failed', $catch );
	$wpdb->update( $t, array( 'mail' => $ok ? 'sent' : 'failed', 'mail_error' => $ok ? '' : mb_substr( $error ? $error : 'wp_mail() returned false', 0, 255 ) ), array( 'id' => $id ) );
	return $ok;
}

add_action( 'kept_tick', 'kept_tick' );
function kept_tick() {
	global $wpdb;
	$t = kept_table();
	// phpcs:disable WordPress.DB.PreparedSQL
	$wpdb->query( $wpdb->prepare( "UPDATE $t SET mail = 'failed', mail_error = 'The page stopped while sending.' WHERE mail = 'sending' AND received_at < %s", gmdate( 'Y-m-d H:i:s', time() - 600 ) ) );
	foreach ( $wpdb->get_col( $wpdb->prepare( "SELECT id FROM $t WHERE mail IN ('waiting', 'failed') AND mail_tries < %d ORDER BY id LIMIT 20", KEPT_TRIES ) ) as $id ) {
		kept_mail( $id );
	}
	$months = (int) get_option( 'kept_months', 12 );
	if ( $months > 0 ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE received_at < %s", gmdate( 'Y-m-d H:i:s', strtotime( "-$months months" ) ) ) );
	}
	// phpcs:enable
}

if ( is_admin() ) {
	require __DIR__ . '/admin.php';
}
require __DIR__ . '/privacy.php';
