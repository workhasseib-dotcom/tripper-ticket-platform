/* global document, window */
// Tripper Ticket landing page. No dependencies, no tracking, no cookies, no storage.
(function () {
  'use strict';

  // ---- mobile menu (progressive enhancement: without script the full menu stays visible) ----
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var wide = window.matchMedia('(min-width: 900px)');
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      nav.setAttribute('data-open', String(open));
    };
    setOpen(false);
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    var onWide = function () {
      if (wide.matches) nav.removeAttribute('data-open');
      else setOpen(false);
    };
    if (wide.addEventListener) wide.addEventListener('change', onWide);
  }

  // ---- early-access form (present only in builds where earlyAccess.mode = "form") ----
  var form = document.getElementById('ea-form');
  if (!form) return;

  var status = document.getElementById('ea-status');
  var loadedAt = Date.now();
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function say(state, text) {
    status.setAttribute('data-state', state);
    status.textContent = text;
  }
  function fieldError(id, message) {
    var el = document.getElementById(id + '-err');
    if (el) el.textContent = message || '';
    var input = document.getElementById(id);
    if (input) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var f = form.elements;
    var name = f.name.value.trim();
    var email = f.email.value.trim();
    var company = f.company.value.trim();
    var type = f.business_type.value;
    var firstBad = null;

    var checks = [
      ['ea-name', name.length >= 2, 'Enter your full name.'],
      ['ea-email', EMAIL.test(email) && email.length <= 254, 'Enter a valid work email address.'],
      ['ea-company', company.length >= 2, 'Enter your company name.'],
      ['ea-type', type !== '', 'Select the type of business.'],
      ['ea-consent', f.consent.checked, 'Please confirm the consent to continue.'],
    ];
    checks.forEach(function (c) {
      fieldError(c[0], c[1] ? '' : c[2]);
      if (!c[1] && !firstBad) firstBad = document.getElementById(c[0]);
    });
    if (firstBad) {
      say('error', 'Please correct the highlighted fields.');
      firstBad.focus();
      return;
    }

    var button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    say('', 'Sending…');

    var body = {
      name: name,
      email: email,
      company: company,
      business_type: type,
      message: f.message.value.trim(),
      consent: true,
      website: f.website.value,
      elapsed_ms: Date.now() - loadedAt,
    };

    fetch(form.getAttribute('action'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
    })
      .then(function (res) {
        return res.json().then(
          function (data) {
            return { ok: res.ok, data: data };
          },
          function () {
            return { ok: false, data: {} };
          },
        );
      })
      .then(function (r) {
        if (r.ok && r.data && r.data.ok) {
          form.reset();
          say('ok', 'Thank you. Your request was received.');
        } else {
          var msg =
            r.data && r.data.error === 'rate_limited'
              ? 'Too many requests from this connection. Please try again later.'
              : 'We could not send your request. Please try again later.';
          say('error', msg);
          button.disabled = false;
        }
      })
      .catch(function () {
        say('error', 'We could not send your request. Check your connection and try again.');
        button.disabled = false;
      });
  });
})();
