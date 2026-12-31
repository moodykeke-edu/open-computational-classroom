import unittest

from tools.team_sync import plan


class TeamSync(unittest.TestCase):
    def test_add_delete_and_already_imported(self):
        base = {"old": b"x", "same": b"a"}
        internal = {**base, "same": b"b", "ours": b"local"}
        public = {"same": b"b", "new": b"public"}
        self.assertEqual(plan(base, internal, public, True), ["new", "old"])
        with self.assertRaisesRegex(ValueError, "Import public"):
            plan(base, internal, public, False)
        self.assertEqual(plan(base, {**public, "ours": b"local"}, public, False), ["ours"])
        self.assertEqual(plan(base, public, public, True), [])

    def test_edit_edit_and_delete_edit_stop_in_both_directions(self):
        for local in [{}, {"chapter": b"ours"}]:
            for incoming in [True, False]:
                with self.assertRaisesRegex(ValueError, "chapter"):
                    plan({"chapter": b"base"}, local, {"chapter": b"theirs"}, incoming)
