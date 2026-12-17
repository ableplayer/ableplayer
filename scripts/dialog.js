import $ from 'jquery';
import AblePlayer from './ableplayer-base';

var focusableElementsSelector = "a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, object, embed, *[tabindex], *[contenteditable]";

// Based on the incredible accessible modal dialog.
function AccessibleDialog( modalDiv, $returnElement, title, closeButtonLabel) {

	this.title = title;
	this.closeButtonLabel = closeButtonLabel;
	this.focusedElementBeforeModal = $returnElement;
	this.baseId = $(modalDiv).attr('id') || Math.floor(Math.random() * 1000000000).toString();
	var thisObj = this;
	var modal = modalDiv;
	this.modal = modal;

	modal.addClass('able-modal-dialog');

	var $closeButton = $('<button>',{
			'class': 'modalCloseButton',
			'aria-label': thisObj.closeButtonLabel,
			'autofocus': true
	});
	AblePlayer.getSingleInstance().getIcon( $closeButton, 'close' );
	$closeButton.on( 'keydown', function (e) {
		if (e.key === ' ') {
			thisObj.hide();
		}
	}).on( 'click', function () {
		thisObj.hide();
	});

	var titleH1 = $('<h1></h1>');
	titleH1.attr('id', 'modalTitle-' + this.baseId);
	titleH1.text(title);
	this.titleH1 = titleH1;

	// A new outer <dialog> provides top layer placement, role and modality;
	// the original <div class="able-modal-dialog"> is preserved to minimize breaking changes
	modal.wrap('<dialog class="able-dialog"></dialog>');
	this.$dialog = modal.parent();
	this.$dialog.attr({
		'aria-labelledby': 'modalTitle-' + this.baseId,
	});

	// Capture the Dialog's native Cancel Event and route all close requests
	// (also Escape and Android back) through hide().
	this.$dialog.on( 'cancel', function (e) {
		e.preventDefault();
		thisObj.hide();
	});

	var modalHeader = $( '<div>', {
		'class': 'able-modal-header'
	});
	modalHeader.prepend(titleH1);
	modalHeader.prepend($closeButton);
	modal.prepend(modalHeader);

	modal.on( 'keydown', function (e) {
		if (e.key === 'Escape') {
			thisObj.hide();
			e.preventDefault();
		} else if (e.key === 'Tab') {
			// Manually loop tab navigation inside the modal.
			var parts = modal.find('*');
			var focusable = parts.filter(focusableElementsSelector).filter(':visible');

			if (focusable.length === 0) {
				return;
			}

			var focused = AblePlayer.getActiveDOMElement();
			var currentIndex = focusable.index(focused);
			if (e.shiftKey) {
				// If backwards from first element, go to last.
				if (currentIndex === 0) {
					$(focusable.get(focusable.length - 1)).trigger('focus');
					e.preventDefault();
				}
			} else {
				if (currentIndex === focusable.length - 1) {
					$(focusable.get(0)).trigger('focus');
					e.preventDefault();
				}
			}
		}
		e.stopPropagation();
	});

	if ( $( 'body' ).hasClass( 'able-modal-active' ) ) {
		$( 'body' ).removeClass( 'able-modal-active' );
	}
};

AccessibleDialog.prototype.show = function () {
	if (!this.overlay) {
		// Generate overlay.
		var overlay = $('<div></div>').attr({
				'class': 'able-modal-overlay',
				'tabindex': '-1'
		});
		this.overlay = overlay;
		this.$dialog.append(overlay);

		// Keep from moving focus out of dialog when clicking outside of it.
		overlay.on('mousedown.accessibleModal', function (e) {
			e.preventDefault();
			thisObj.hide();
		});
	}

	$( 'body' ).addClass( 'able-modal-active' );

	this.overlay.css('display', 'block');
	this.modal.css('display', 'block');
	if (!this.$dialog[0].open) {
		this.$dialog[0].showModal();
	}
	this.modal.attr({
		'tabindex': '-1'
	});

	var focusable = this.modal.find("*").filter(focusableElementsSelector).filter(':visible');
	if (focusable.length === 0) {
		this.focusedElementBeforeModal.blur();
	}
	var thisObj = this;
	setTimeout(function () {
		// set focus on the first focusable element
		thisObj.modal.find('button.modalCloseButton').first().trigger('focus');
	}, 300);
};

AccessibleDialog.prototype.hide = function () {
	if (this.overlay) {
		this.overlay.css('display', 'none');
	}
	this.modal.css('display', 'none');
	if (this.$dialog[0].open) {
		this.$dialog[0].close();
	}
	$( 'body' ).removeClass( 'able-modal-active' );

	this.focusedElementBeforeModal.trigger('focus');
};

AccessibleDialog.prototype.getInputs = function () {

	// return an array of input elements within this dialog
	if (this.modal) {
		var inputs = this.modal.find('input');
		return inputs;
	}
	return false;
};

export default AccessibleDialog;
