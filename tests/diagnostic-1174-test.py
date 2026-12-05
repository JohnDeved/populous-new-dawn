import copy, importlib.util, json, os, tempfile, unittest
from pathlib import Path
P=Path(__file__).resolve().parents[1]/"scripts/browser-performance/diagnostic-1174.py"
spec=importlib.util.spec_from_file_location('d',P); d=importlib.util.module_from_spec(spec); spec.loader.exec_module(d)
class Admission(unittest.TestCase):
    def setUp(self):
        self.pr={"number":5678,"draft":True,"merged":False,"state":"open",
            "base":{"ref":d.BR,"sha":d.B,"repo":{"full_name":d.REPO}},
            "head":{"ref":d.HR,"sha":d.H,"repo":{"full_name":d.REPO}}}
    def test_exact(self): self.assertEqual(d.admit("5678",self.pr)["subjectPR"],1174)
    def test_bad_number(self):
        for v in ("1174","5679","05678","-1","","1/2","1000000000"):
            with self.subTest(v=v), self.assertRaises(ValueError): d.admit(v,self.pr)
    def test_pr_fields(self):
        for k,v in (("draft",False),("state","closed"),("merged",True),("number",True)):
            p=copy.deepcopy(self.pr);p[k]=v
            with self.subTest(k=k), self.assertRaises(ValueError): d.admit("5678",p)
    def test_sides(self):
        for side in ('base','head'):
            for k,v in [('ref','main'),('sha','a'*40),('repo',{'full_name':'another/repo'})]:
                p=copy.deepcopy(self.pr);p[side][k]=v
                with self.subTest(side=side,k=k),self.assertRaises(ValueError): d.admit("5678",p)

class Report(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.old=os.getcwd();os.chdir(self.tmp.name)
        self.p=Path('harness/outputs/browser-performance/world');self.p.mkdir(parents=True)
        self.env=dict(PR_NUMBER="5678",GITHUB_RUN_ID="987",GITHUB_RUN_ATTEMPT="1",BENCHMARK_SHARD="world")
        identity=dict(repository=d.REPO,prNumber=5678,baseSha=d.B,headSha=d.H,harnessSha=d.B,runId=987,runAttempt=1)
        self.report=dict(identity=identity,status="complete",shard="world",
                         runs=[dict(side=x,status="complete") for x in ["base","head","head","base","base","head"]])
        self.raw=dict(identity=identity,builds=[dict(side=x,code=0,signal=None,timedOut=False,cappedLog=False) for x in ['base','head']],
                      sessions=[dict(browserVersion="155.0.8059.84") for x in range(6)],
                      browser=dict(browserPath="/opt/google/chrome/chrome",browserVersion="Google Chrome 155.0.8059.84",
                                   pin=dict(packageSha256="8fbd2ae69cdf7ee98b7513c3396a7b5e06f974f8625fdd590df3091dd0c3e9de")))
        for side in ['base','head']:
            f=self.p/f'build-{side}.log';f.write_bytes(b'Vite fixture');f.chmod(0o600)
    def tearDown(self): os.chdir(self.old);self.tmp.cleanup()
    def evaluate(self):
        for k,v in [('report',self.report),('receipt',self.raw)]: (self.p/f'{k}.json').write_text(json.dumps(v))
        return d.receipt(self.env)
    def test_receipt(self):
        r=self.evaluate();self.assertFalse(r['qualifiesOriginalPR']);self.assertEqual(r['logs']['base']['bytes'],12)
    def test_log_loss(self):
        for k,v in [('cappedLog',True),('incompleteLog',True),('timedOut',True),('signal','SIGTERM'),('code',1)]:
            old=copy.deepcopy(self.raw);self.raw['builds'][0][k]=v
            with self.subTest(k=k),self.assertRaises(ValueError): self.evaluate()
            self.raw=old
    def test_mode(self):
        (self.p/'build-base.log').chmod(0o644)
        with self.assertRaises(ValueError): self.evaluate()
    def test_launch(self):
        self.raw['sessions'].pop()
        with self.assertRaises(ValueError): self.evaluate()
    def test_legacy_browser(self):
        self.raw['browser']['browserPath']='/usr/bin/chromium'
        with self.assertRaises(ValueError): self.evaluate()
    def test_failed_phase(self):
        self.report['runs'][1]['status']='incomplete'
        with self.assertRaises(ValueError): self.evaluate()
    def test_identity(self):
        self.report['identity']=dict(self.report['identity'],prNumber=1174)
        with self.assertRaises(ValueError): self.evaluate()
if __name__=='__main__': unittest.main()
