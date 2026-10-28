<?php
/**
 * Server-side configuration for api/early-access.php.
 *
 * Copy to  <one level ABOVE the document root>/tripper-ticket-config/early-access.php  on the server
 * (outside public_html), fill in real values, and keep this file out of Git and out of the artifact.
 * `recipient` must be a monitored mailbox. `from` should be an address on the sending domain (SPF/DKIM).
 */
return [
    'recipient' => 'REPLACE-WITH-MONITORED-MAILBOX',
    'from' => 'REPLACE-WITH-SENDER-ON-YOUR-DOMAIN',
    'salt' => 'REPLACE-WITH-A-RANDOM-STRING-OF-AT-LEAST-24-CHARACTERS',
    'allowed_origins' => ['https://tripperticket.com'],
];
