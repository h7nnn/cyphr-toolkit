# Atelier 18.2 server containment

For a site still serving the old Atelier application, copy the supplied `functions/` and `netlify/` trees over their matching paths in the old source, then redeploy through its existing host. The overlay replaces the alert, global rule and proxy handlers on Cloudflare Pages and Netlify. Each HTTP handler returns 410. The scheduled Netlify entry returns 204 and performs no work. Remove the old cron schedule from the host configuration as part of the cutover.

These files stop the retired server actions. The original HTML still contains a Twelve Data fallback and the old history renderer. Deploy Atlas 2.0.1 to replace that client. Revoke the old key in the provider account. If real webhook URLs were saved in the shared Netlify rules list, rotate those URLs at their providers too.

The containment files leave existing KV and Blobs records in place. An administrator can preserve those records privately before deciding on retention. This overlay belongs to the old deployment. The new Atlas app serves the separate `dist/` directory.
