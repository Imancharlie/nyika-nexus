# Publishing the contact form email (agrimika.co.tz)

The landing page form now sends to `POST /api/contact/`. Publish the backend FIRST: with the old backend the new form shows an error.

## 1. Backend

1. Back up the database.
2. Update the code in the backend folder on the server.
3. Add to the backend `.env` (same values as nyikaventure.co.tz, password typed on the server only):

       SMTP_HOST=smtp.gmail.com
       SMTP_PORT=587
       SMTP_USER=info@nyikaventure.co.tz
       SMTP_PASSWORD=
       MAIL_FROM=info@nyikaventure.co.tz
       NOTIFY_TO=info@nyikaventure.co.tz

4. In the backend folder: `.venv/bin/python manage.py migrate` (adds one new table, changes nothing else).
5. Restart the backend service.

## 2. Frontend

`npm run build` in `frontend/`, then copy `dist/` to the website folder.

## Check

Send a message from the website. Every message is also saved in `/django-admin/` under Contact messages.
If a message is saved but no email arrives, look at the backend log for "Could not email the enquiry".
