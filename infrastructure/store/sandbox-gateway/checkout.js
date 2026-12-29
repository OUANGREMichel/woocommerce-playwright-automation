( function () {
	const { createElement: el, useEffect, useState } = window.wp.element;
	const label = 'Credit card (sandbox)';

	const CardForm = ( { eventRegistration, emitResponse } ) => {
		const [ number, setNumber ] = useState( '' );

		useEffect(
			() =>
				eventRegistration.onPaymentSetup( () =>
					number.trim()
						? {
								type: emitResponse.responseTypes.SUCCESS,
								meta: { paymentMethodData: { sandbox_card_number: number } },
						  }
						: {
								type: emitResponse.responseTypes.ERROR,
								message: 'Please enter a card number.',
						  }
				),
			[ number, eventRegistration, emitResponse ]
		);

		return el(
			'p',
			null,
			el( 'label', { htmlFor: 'sandbox-card-number' }, 'Card number' ),
			el( 'input', {
				id: 'sandbox-card-number',
				type: 'text',
				inputMode: 'numeric',
				autoComplete: 'off',
				value: number,
				onChange: ( event ) => setNumber( event.target.value ),
			} )
		);
	};

	window.wc.wcBlocksRegistry.registerPaymentMethod( {
		name: 'sandbox_card',
		label,
		ariaLabel: label,
		content: el( CardForm ),
		edit: el( CardForm ),
		canMakePayment: () => true,
		supports: { features: [ 'products', 'refunds' ] },
	} );
} )();
