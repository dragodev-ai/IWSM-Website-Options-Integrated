import tempfile
import unittest
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

import portfolio_store


class PortfolioStoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self.tmp.name) / 'portfolio.sqlite3')
        self.app = FastAPI()
        portfolio_store.install_portfolio(self.app, self.db_path, prefix='/api/aliceblue')
        self.client = TestClient(self.app)

    def tearDown(self):
        self.tmp.cleanup()

    def test_crud_duplicate_move_close_archive_delete(self):
        r0 = self.client.get('/api/aliceblue/portfolio/trades')
        self.assertEqual(r0.status_code, 200)
        self.assertEqual(r0.json()['trades'], [])

        payload = {
            'name': 'Bull Call Spread',
            'symbol': 'NIFTY',
            'exchange': 'nse_fo',
            'portfolio': 'paper',
            'lotSize': 65,
            'entrySpot': 25740.0,
            'notes': 'Entry on breakout',
            'legs': [
                {'expiry': '2026-12-29', 'type': 'CE', 'strike': 25900, 'side': 1, 'lots': 1, 'lotSize': 65, 'entry': 334.2, 'current': 340.0},
                {'expiry': '2026-12-29', 'type': 'CE', 'strike': 26350, 'side': -1, 'lots': 1, 'lotSize': 65, 'entry': 152.6, 'current': 155.0},
            ],
        }
        r1 = self.client.post('/api/aliceblue/portfolio/save', json=payload)
        self.assertEqual(r1.status_code, 200)
        tid = r1.json()['trade']['id']
        self.assertEqual(len(r1.json()['trades']), 1)

        # Duplicate
        r2 = self.client.post('/api/aliceblue/portfolio/bulk', json={'action': 'duplicate', 'ids': [tid]})
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(len(r2.json()['trades']), 2)
        clone_id = [t['id'] for t in r2.json()['trades'] if t['id'] != tid][0]

        # Move to custom portfolio
        r3 = self.client.post('/api/aliceblue/portfolio/bulk', json={'action': 'move', 'ids': [clone_id], 'target': 'custom'})
        self.assertEqual(r3.status_code, 200)
        moved = [t for t in r3.json()['trades'] if t['id'] == clone_id][0]
        self.assertEqual(moved['portfolio'], 'custom')

        # Close trade
        r4 = self.client.post('/api/aliceblue/portfolio/bulk', json={'action': 'close', 'ids': [tid]})
        closed = [t for t in r4.json()['trades'] if t['id'] == tid][0]
        self.assertEqual(closed['status'], 'closed')
        self.assertTrue(all(leg['closed'] and leg['exit'] == leg['current'] for leg in closed['legs']))

        # Archive & unarchive
        r5 = self.client.post('/api/aliceblue/portfolio/bulk', json={'action': 'archive', 'ids': [tid], 'target': 'paper_archive'})
        arch = [t for t in r5.json()['trades'] if t['id'] == tid][0]
        self.assertEqual(arch['portfolio'], 'paper_archive')

        r6 = self.client.post('/api/aliceblue/portfolio/bulk', json={'action': 'unarchive', 'ids': [tid]})
        rest = [t for t in r6.json()['trades'] if t['id'] == tid][0]
        self.assertEqual(rest['portfolio'], 'paper')

        # Delete both
        r7 = self.client.post('/api/aliceblue/portfolio/bulk', json={'action': 'delete', 'ids': [tid, clone_id]})
        self.assertEqual(len(r7.json()['trades']), 0)


if __name__ == '__main__':
    unittest.main()
