from copy import deepcopy
import unittest
from gate import compare


class Evidence(unittest.TestCase):
    def setUp(self):
        item=dict(status='REHEARSAL_PASSED',unchanged=True,workspace_removed=True,cleanup='REMOVED',
                  source_sha256='a',restored_sha256='a',replay_passed=True,image_id='image',installed={},
                  before=dict(head='h',tree='t',clean=False,inputs={'package-lock.json':'lock'}),
                  adapter={},journey={'checks':list(range(29))})
        self.rows=[deepcopy(item) for _ in range(2)]
        for i,row in enumerate(self.rows):
            row['clusters']={'source':{'system':2*i},'target':{'system':2*i+1}}

    def test_partial(self):
        with self.assertRaises(ValueError):
            compare(self.rows[:1])

    def test_success(self):
        self.assertEqual(compare(self.rows)['k6'],'NOT RUN')
        self.assertFalse(compare(self.rows)['clean'])

    def test_drift(self):
        for key in ('head','tree','clean'):
            rows=deepcopy(self.rows)
            rows[1]['before'][key]='changed'
            with self.assertRaises(ValueError):
                compare(rows)

    def test_cleanup(self):
        self.rows[1]['cleanup']='UNKNOWN'
        with self.assertRaises(ValueError):
            compare(self.rows)

    def test_reuse(self):
        self.rows[1]['clusters']=self.rows[0]['clusters']
        with self.assertRaises(ValueError):
            compare(self.rows)

    def test_missing_check(self):
        self.rows[0]['journey']['checks'].pop()
        with self.assertRaises(ValueError):
            compare(self.rows)
