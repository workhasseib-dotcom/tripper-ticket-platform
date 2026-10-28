# Deploying the Tripper Ticket landing page to Hostinger

Status of this document: written without access to the real Hostinger account. Menu names below are the
usual hPanel names and may differ slightly. Where something cannot be known in advance, the step says what to
look at and what to do for each answer. Nothing here has been run against the real host.

## 0. What you are deploying

| Item | Value |
|---|---|
| Artifact | `tripper-ticket-landing-0.1.0-pending.zip` |
| SHA-256 | `667c17539b5b4d49745fb36a8e1a438ff656f7dc3ea81c6100401c677ca9ed17` |
| Contents | 19 static files (HTML, CSS, JS, three self-hosted fonts, images, `.htaccess`). No server code. |
| Mode | `pending`: the page collects **no** data and has **no** form. |
| Needs | File hosting with Apache/LiteSpeed `.htaccess` support (Hostinger Web, Business or Cloud hosting). |

Check the hash before uploading (Windows):

```
certutil -hashfile tripper-ticket-landing-0.1.0-pending.zip SHA256
```

It must equal the value above. If it does not, stop.

## 1. Inspect first (do not change anything yet)

Write down the answer to each line. They decide the later steps.

1. **Plan type.** hPanel, Websites, your site. Web/Business/Cloud hosting: continue. "Website Builder" or
   "Horizons": stop. These cannot serve uploaded files. Report back.
2. **Document root.** Open File Manager. For the main domain it is normally `public_html`. For an added domain
   it can be a folder such as `domains/tripperticket.com/public_html`. Use the folder that the domain really
   points to (hPanel, Domains, the domain's details show it).
3. **Existing content.** Look inside the document root with "show hidden files" on.
   - Empty, or only a Hostinger placeholder (`default.php` or a default `index.html`): continue.
   - A real site (WordPress, `wp-config.php`, an existing `.htaccess` with its own rules): **stop.** Do not
     overwrite it. Report back.
4. **DNS.** hPanel, Domains, DNS / Nameservers.
   - Nameservers are Hostinger's: DNS is edited in hPanel.
   - Nameservers belong to another provider (for example Cloudflare): DNS is edited there.
   - Needed records: `A` for `@` and for `www` pointing to this hosting's IP (hPanel shows it), or `www` as a
     `CNAME` to the apex. **Do not touch `MX`, `TXT`, `DKIM` or any mail record.**
5. **SSL.** hPanel, Security, SSL. A certificate must be Active for `tripperticket.com` and `www.tripperticket.com`.
   If it is not issued yet, it usually issues after DNS points to Hostinger. Do not go live without it.

## 2. Backup and rollback copy (mandatory)

1. File Manager, select **everything** in the document root, Compress, name it
   `backup-before-landing-YYYYMMDD.zip`.
2. Download the backup to your computer. Keep it outside the server.
3. Record its hash: `certutil -hashfile backup-before-landing-YYYYMMDD.zip SHA256`
4. Also create or confirm a hosting backup in hPanel, Files, Backups.
5. Write down whether the folder was empty before you started.

An empty folder still needs step 5. The rollback is then "remove the 19 files listed in `SHA256SUMS`".

## 3. Deploy

1. File Manager, open the document root, Upload, choose `tripper-ticket-landing-0.1.0-pending.zip`.
2. Right-click the zip, **Extract**, extract into the document root itself (not into a new sub-folder).
3. Turn on "show hidden files" and confirm `.htaccess` and `index.html` sit directly in the document root.
4. **Delete the uploaded zip from the server.** Anyone could download it otherwise.
5. If a Hostinger placeholder (`default.php`) is still there, delete it. It is not part of the artifact.

## 4. Verify (this is the deployment evidence)

Put `verify-live.ps1` and `SHA256SUMS` in one folder on your computer, then in Windows PowerShell:

```
powershell -ExecutionPolicy Bypass -File .\verify-live.ps1
```

Expected last line: `ALL CHECKS PASSED`. It checks every public file byte for byte against the artifact, the
custom 404 page, security headers, HTTPS and the three redirects (`http://` and both `www` forms must go to
`https://tripperticket.com/` in one step). Save the full text output.

Then look at it yourself on a desktop and a phone:

- `https://tripperticket.com`, `https://www.tripperticket.com`, `http://tripperticket.com` all end on
  `https://tripperticket.com/` with a valid padlock.
- `/privacy/` opens. A made-up address such as `/abc` shows the "This page does not exist." page.
- The page renders properly: headings and body text in the intended fonts, no horizontal scrolling on the phone,
  and every section visible. (There are no owner-approved design references yet, so this is a sanity check, not
  a design sign-off.)

If a redirect check fails only because DNS has not changed yet, wait and run again.
`nslookup tripperticket.com 8.8.8.8` shows what the world sees.

## 5. If the site shows "500 Internal Server Error" after extracting

The `.htaccess` was tested on Apache 2.4 but your host may run LiteSpeed. In File Manager rename `.htaccess`
to `.htaccess.off`. The site works again immediately. In that state HTTPS enforcement and the `www` redirect
depend on hPanel's "Force HTTPS" switch, and security headers are not sent. Report back so the file can be
adjusted for LiteSpeed. Do not leave it in that state longer than needed.

## 6. Rollback

1. In File Manager delete **only** the files listed in `SHA256SUMS` (the 19 deployed files and their folders
   `assets/` and `privacy/`). Do not use "select all".
2. If the folder had content before, extract `backup-before-landing-YYYYMMDD.zip` into the document root.
3. Or restore the hosting backup from hPanel, Files, Backups.
4. Open the site and confirm it is exactly as it was before. If DNS or SSL was changed for this deployment,
   restore those values from your notes in step 1.

## 7. Keep as evidence

The backup zip and its hash, the artifact zip and its hash, the saved output of `verify-live.ps1`, screenshots
from desktop and phone, the date and time, and who deployed.

## 8. Not part of this deployment

- The early-access form. It stays off until a monitored mailbox and the data controller's identity are
  confirmed and the privacy text is reviewed. Enabling it is a separate, tested deployment that also ships
  `api/early-access.php` and a server-side configuration file outside the document root.
- The official logo and favicon. The page uses a plain text name and a plain placeholder icon until the
  approved brand files are imported (`phase0/brand/README.md`, gate G0).
