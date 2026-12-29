from rest_framework.test import APITestCase

from accounts.models import User
from community.models import Group, Post


class OpenActionsTests(APITestCase):
    def setUp(self):
        self.author = User.objects.create_user("mwandishi", phone="0712000001", password="Pass#2026x")
        self.other = User.objects.create_user("mgeni", phone="0712000002", password="Pass#2026x")
        self.post = Post.objects.create(author=self.author, text="Habari za shamba")
        self.group = Group.objects.create(name="Wakulima", created_by=self.author)

    def test_everyone_can_like_save_and_comment(self):
        self.client.force_authenticate(self.other)
        r = self.client.post(f"/api/posts/{self.post.pk}/like/")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.data["liked"])
        self.assertEqual(r.data["likes"], 1)
        r = self.client.post(f"/api/posts/{self.post.pk}/like/")  # a second tap takes the like back
        self.assertFalse(r.data["liked"])
        self.assertEqual(self.client.post(f"/api/posts/{self.post.pk}/save/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/posts/{self.post.pk}/comments/", {"text": "Safi!"}).status_code, 201)

    def test_anyone_can_join_a_group(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.post(f"/api/groups/{self.group.pk}/join/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/groups/{self.group.pk}/leave/").status_code, 200)

    def test_only_the_owner_deletes(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.delete(f"/api/posts/{self.post.pk}/").status_code, 403)
        self.client.force_authenticate(self.author)
        self.assertEqual(self.client.delete(f"/api/posts/{self.post.pk}/").status_code, 204)

    def test_signed_out_cannot_like(self):
        self.assertEqual(self.client.post(f"/api/posts/{self.post.pk}/like/").status_code, 401)

    def test_who_may_remove_a_comment(self):
        self.client.force_authenticate(self.other)
        made = self.client.post(f"/api/posts/{self.post.pk}/comments/", {"text": "Safi!"}).data["id"]
        third = User.objects.create_user("wa_tatu", phone="0712000003", password="Pass#2026x")
        self.client.force_authenticate(third)
        self.assertEqual(self.client.delete(f"/api/posts/{self.post.pk}/comments/{made}/").status_code, 403)
        self.client.force_authenticate(self.author)  # the post's owner
        self.assertEqual(self.client.delete(f"/api/posts/{self.post.pk}/comments/{made}/").status_code, 204)
