// Enhance the upstream form without replacing its authentication handlers.
frappe.ready(function () {
    document.querySelectorAll('.cute-auth .toggle-password').forEach(function (toggle) {
        toggle.setAttribute('role', 'button');
        toggle.setAttribute('tabindex', '0');
        toggle.setAttribute('aria-label', {{ _("Show password") | tojson }});
        toggle.setAttribute('aria-pressed', 'false');
        toggle.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggle.dispatchEvent(new MouseEvent('click', {bubbles: true}));
            }
        });
        toggle.addEventListener('click', function () {
            const input = document.querySelector(toggle.getAttribute('toggle'));
            const shown = input && input.type === 'text';
            toggle.setAttribute('aria-pressed', String(Boolean(shown)));
            toggle.setAttribute('aria-label', shown
                ? {{ _("Hide password") | tojson }} : {{ _("Show password") | tojson }});
        });
    });
    document.querySelectorAll('.cute-auth .field-error').forEach(function (error, index) {
        error.id = 'cute-field-error-' + index;
        error.setAttribute('aria-live', 'polite');
        const input = error.closest('.form-group').querySelector('input');
        if (input) input.setAttribute('aria-describedby', error.id);
    });
    document.querySelectorAll('.cute-auth .login-success-banner').forEach(function (banner) {
        banner.setAttribute('role', 'status');
    });
});
