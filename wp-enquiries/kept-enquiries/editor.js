( function ( blocks, el, editor, ui, Preview ) {
	blocks.registerBlockType( 'kept/enquiry-form', {
		edit: function ( props ) {
			var a = props.attributes;
			var set = function ( key ) {
				return function ( value ) {
					var change = {};
					change[ key ] = value;
					props.setAttributes( change );
				};
			};
			return el( 'div', editor.useBlockProps(),
				el( editor.InspectorControls, null,
					el( ui.PanelBody, { title: 'Form' },
						el( ui.TextControl, { label: 'Button', value: a.button, onChange: set( 'button' ) } ),
						el( ui.TextareaControl, { label: 'After sending', value: a.thanks, onChange: set( 'thanks' ) } ),
						el( ui.ToggleControl, { label: 'Ask for a phone number', checked: a.phone, onChange: set( 'phone' ) } )
					)
				),
				el( ui.Disabled, null, el( Preview, { block: 'kept/enquiry-form', attributes: a } ) )
			);
		},
		save: function () { return null; },
	} );
}( wp.blocks, wp.element.createElement, wp.blockEditor, wp.components, wp.serverSideRender ) );
