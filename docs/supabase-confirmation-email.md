# JBE Digital — Supabase confirmation email

## Confirmation email subject
Confirm your JBE Digital account

## Template
Use `supabase/templates/confirmation.html` as the **Confirm signup** email body.

## Apply to the hosted Supabase project
1. Open https://supabase.com/dashboard/project/sfggxsjchcaegkpyrpte/auth/templates
2. Select **Confirm signup**.
3. Set the subject to **Confirm your JBE Digital account**.
4. Paste the complete HTML from `supabase/templates/confirmation.html` into the message body.
5. Save the template.

The template uses Supabase's supported `{{ .ConfirmationURL }}` and `{{ .Data.full_name }}` variables. The confirmation button sends the user through Supabase Auth and back to the JBE Digital callback configured by the application.

## Important sender identity note
The template brands the message as JBE Digital, but the actual sender address/name is controlled by Supabase Auth SMTP settings. To send from a JBE-owned address (for example, a verified support mailbox), configure a custom SMTP provider and verify the sending domain first. Do not claim that the message is sent from a JBE email address until that SMTP setup is complete.
