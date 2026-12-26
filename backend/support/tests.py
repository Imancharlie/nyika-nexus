from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import ContactMessage

DATA = {"name": "Juma Hassan", "phone": "0712 345 678", "email": "juma@example.com", "message": "Nahitaji droni."}


@override_settings(MAIL_READY=True, CONTACT_TO="team@example.com")
class ContactTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def send(self, **changes):
        return self.client.post("/api/contact/", {**DATA, **changes}, format="json")

    def test_emails_team_and_visitor(self):
        self.assertEqual(self.send().status_code, 201)
        team, visitor = mail.outbox
        self.assertEqual(team.to, ["team@example.com"])
        self.assertIn("juma@example.com", team.reply_to[0])
        self.assertIn("Nahitaji droni.", team.body)
        self.assertIn("juma@example.com", visitor.to[0])
        self.assertIn("Tumepokea", visitor.subject)

    def test_english_confirmation(self):
        self.send(lang="en")
        self.assertIn("We received", mail.outbox[1].subject)

    def test_phone_only_emails_team_only(self):
        self.assertEqual(self.send(email="").status_code, 201)
        self.assertEqual(len(mail.outbox), 1)

    def test_needs_a_way_to_reply(self):
        self.assertEqual(self.send(email="", phone="").status_code, 400)

    def test_bots_and_bad_input(self):
        self.assertEqual(self.send(website="x").status_code, 201)
        self.assertEqual(self.send(email="not-an-email").status_code, 400)
        self.assertEqual(ContactMessage.objects.count(), 0)
        self.assertEqual(len(mail.outbox), 0)

    def test_line_breaks_in_name_cannot_add_headers(self):
        self.assertEqual(self.send(name="Juma\nBcc: x@example.com").status_code, 201)
        self.assertNotIn("\n", mail.outbox[0].subject)

    @override_settings(MAIL_READY=False)
    def test_saved_without_email_settings(self):
        self.assertEqual(self.send().status_code, 201)
        self.assertEqual(ContactMessage.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 0)
