import base64
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import unittest
import urllib.error
import urllib.request
import uuid


ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(
    os.name == 'posix' and os.getenv('SURFPANEL_TEST_DOCKER') == '1',
    'Set SURFPANEL_TEST_DOCKER=1 on Linux with Docker Compose to test deployment',
)
class DeploymentTests(unittest.TestCase):
    def test_install_from_restrictive_build_context(self):
        # Reproduce the installer's root-owned clone under umask 077.
        with tempfile.TemporaryDirectory(prefix='surfpanel-test-') as tmp:
            context = Path(tmp)
            for name in ('Dockerfile', 'requirements.txt', 'app.py', '.dockerignore', 'compose.yaml'):
                shutil.copyfile(ROOT / name, context / name)
            shutil.copytree(ROOT / 'static', context / 'static')
            with socket.socket() as listener:
                listener.bind(('127.0.0.1', 0))
                port = listener.getsockname()[1]
            password = 'synthetic-deployment-test-password'
            (context / '.env').write_text(
                f'PANEL_USER=admin\nPANEL_PASSWORD={password}\nPANEL_PORT={port}\n'
            )
            context.chmod(0o700)
            for path in context.rglob('*'):
                path.chmod(0o700 if path.is_dir() else 0o600)
            env = os.environ.copy()
            for key in ('COMPOSE_FILE', 'COMPOSE_PROJECT_NAME', 'COMPOSE_PROFILES',
                        'COMPOSE_ENV_FILES', 'PANEL_PORT', 'PANEL_DOMAIN', 'PANEL_USER', 'PANEL_PASSWORD'):
                env.pop(key, None)
            command = ['docker', 'compose', '-p', 'surfpanel-test-' + uuid.uuid4().hex[:12]]

            def compose(*args):
                return subprocess.run(
                    [*command, *args], cwd=context, env=env, check=True,
                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=600,
                ).stdout

            try:
                compose('up', '-d', '--build', '--wait', '--wait-timeout', '120')
                self.assertEqual(compose('exec', '-T', 'surfpanel', 'id', '-u').strip(), '10001')
                opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                url = f'http://127.0.0.1:{port}'
                with self.assertRaises(urllib.error.HTTPError) as error:
                    opener.open(url + '/', timeout=5)
                self.assertEqual(error.exception.code, 401)
                error.exception.close()
                auth = base64.b64encode(f'admin:{password}'.encode()).decode()
                for path in ('/', '/assets/app.js', '/assets/style.css'):
                    request = urllib.request.Request(url + path, headers={'Authorization': 'Basic ' + auth})
                    with opener.open(request, timeout=5) as response:
                        self.assertEqual(response.status, 200)
                        self.assertTrue(response.read())
                self.assertEqual((context / '.env').stat().st_mode & 0o777, 0o600)
            except subprocess.CalledProcessError as error:
                self.fail(error.stdout)
            finally:
                compose('down', '--rmi', 'local', '--volumes', '--remove-orphans')


if __name__ == '__main__':
    unittest.main()
