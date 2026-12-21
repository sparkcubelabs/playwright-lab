import unittest
from verify import operations,counts,gate
class Acceptance(unittest.TestCase):
    def setUp(self):
        timing={'med':1,'p(95)':2,'p(99)':3,'max':4}
        self.ops=dict(android=dict(device='Pixel 5',scheme='dark',passes=24,violations=[],incomplete=[]),
            iphone=dict(device='iPhone 13',scheme='light',passes=24,violations=[],incomplete=[]),
            postman=dict(requests=31,assertions=31,failures=0,version='1.0'),
            k6=dict(requests=60,failed=0,correct=1,vus=2,created=12,rate=4,read=timing,write=timing.copy()))
    def test_complete(self): operations(self.ops)
    def test_skipped(self):
        with self.assertRaises(ValueError): counts(dict(total=378,passed=377,failed=0,skipped=1),378)
    def test_dirty(self):
        with self.assertRaises(ValueError): gate(dict(status='PASS',problems=[],environment=dict(dirty=True)),[],{})
    def test_stale(self):
        with self.assertRaises(ValueError): gate(dict(status='PASS',problems=[],environment=dict(dirty=False,commit='old')),[],dict(commit='new'))
    def test_reject_incomplete(self):
        for name,key,value in [('android','passes',0),('iphone','incomplete',['review']),('android','violations',['contrast']),
                ('postman','requests',30),('postman','assertions',0),('postman','failures',1),
                ('k6','correct',0),('k6','created',11),('k6','requests',1),('k6','rate',0),('k6','failed',1),
                ('read','med',5),('write','p(95)',float('nan'))]:
            row=self.ops[name] if name in self.ops else self.ops['k6'][name]
            previous=row[key]
            with self.subTest(key=key,name=name),self.assertRaises(ValueError):
                row[key]=value
                operations(self.ops)
            row[key]=previous

class Diagnostics(unittest.TestCase):
    def test_both_failures_are_reported(self):
        data={'android':{'failure':'page-ownership','stage':'axe'},
              'iphone':{'failure':'missing-executable','stage':'launch'},
              'postman':{'version':'fixture'},'k6':{'requests':60}}
        with self.assertRaisesRegex(ValueError,'android at axe.*iphone at launch'):
            operations(data)

    def test_missing_results_fail_closed(self):
        with self.assertRaisesRegex(ValueError,'android.*iphone.*postman.*k6'):
            operations({})
