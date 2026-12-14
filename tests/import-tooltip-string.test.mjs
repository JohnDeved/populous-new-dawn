// Run the actual scoped producer with only its verified-input boundary supplied.
// No original binary/language assets, native execution or image imports are needed.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

test('scoped HUD text producer preserves entries, is idempotent and rejects mismatched inputs', () => {
  const script = fileURLToPath(new URL('../scripts/import-messages.py', import.meta.url))
  const result = spawnSync(
    'python3',
    [
      '-c',
      String.raw`
import hashlib, json, pathlib, runpy, struct, sys, tempfile, types
script = sys.argv[1]
with tempfile.TemporaryDirectory() as directory:
    root = pathlib.Path(directory)
    (root / 'app').mkdir()
    (root / 'language').mkdir()
    exe = bytearray(128)
    struct.pack_into('<I', exe, 60, 64)
    (root / 'd3dpoptb.exe').write_bytes(exe)
    strings = [''] * 969
    strings[593] = 'Reincarnation fixture.'
    strings[754:757] = ["Buildings Panel: Available buildings.","Spells Panel: Available spells.","Follower Panel: Shows your Followers and their tasks."]
    strings[758] = 'Commandee Toggle: Toggle between on-screen or global Followers.'
    strings[759] = 'Shaman: {}select. |}zoom.'
    for i, label in enumerate(['Total Followers (%d of %d)', 'Braves', 'Warriors', 'Firewarriors', 'Preachers', 'Spies'], 761):
        strings[i] = label + ': {}select one. Ctrl+{}select 5. Shift+{}select all.'
    strings[768] = 'Hut: {}select. |}zoom to Huts.'
    strings[769] = 'Guard Tower: {}select. |}zoom to Guard Towers.'
    strings[770] = 'Warrior Training Hut: {}select. |}zoom to Warrior Training Huts.'
    strings[771] = 'Temple: {}select. |}zoom to Temples.'
    strings[772] = 'Spy Training Hut: {}select. |}zoom to Spy Training Huts.'
    strings[773] = 'Firewarrior Training Hut: {}select. |}zoom to Firewarrior Training Huts.'
    strings[774] = 'Boat House: {}select. |}zoom to Boat Houses.'
    strings[775] = 'Balloon Hut: {}select. |}zoom to Balloon Huts.'
    strings[776] = 'Guard Post: {}select. |}zoom to Guard Posts.'
    strings[814] = 'Blast: {}select. |}toggle on/off.'
    strings[815] = 'Lightning: {}select. |}toggle on/off.'
    strings[831] = 'Teleport: {}select. |}toggle on/off.'
    strings[834] = 'This spell is not available yet.'
    strings[966] = 'Spell Charge Rate: How efficiently your spells are charging with Mana. See the Encyclopaedia entry for more information.'
    strings[968] = 'The health of the Shaman.'
    lang = ('\0'.join(strings) + '\0').encode('utf-16le')
    (root / 'language/lang00.dat').write_bytes(lang)
    digest = hashlib.sha256(exe).hexdigest()
    supplied = types.ModuleType('decomp')
    supplied.ROOT = root
    supplied.inspect = lambda path: {'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
    sys.modules['decomp'] = supplied
    output = root / 'app/original-tooltips.json'
    original = {'executableSha256': digest, 'languageSha256': hashlib.sha256(lang).hexdigest(),
                'strings': {'908': 'retained Hut'}, 'names': {'2': [[908]]}, 'other': [1, 2, 3]}
    output.write_text(json.dumps(original))
    def run(number='814', *extra):
        sys.argv = [script, str(root), '--tooltip-string', number, *extra]
        try:
            runpy.run_path(script, run_name='__main__')
        except SystemExit as error:
            assert error.code == 0, error
    run()
    expected = {**original, 'strings': {**original['strings'], '814': strings[814]}}
    assert json.loads(output.read_text()) == expected
    numbers = (754, 755, 756, 758, 759, *range(761, 767), *range(768, 777), 815, 831, 834, 966, 968)
    for number in numbers:
        run(str(number))
        expected['strings'][str(number)] = strings[number]
        assert json.loads(output.read_text()) == expected
    saved = output.read_bytes()
    for number in numbers:
        run(str(number))
        assert output.read_bytes() == saved
    run()
    assert output.read_bytes() == saved
    for field in ['executableSha256', 'languageSha256']:
        bad = {**expected, field: 'wrong'}
        output.write_text(json.dumps(bad))
        before = output.read_bytes()
        try:
            run()
        except AssertionError:
            pass
        else:
            raise AssertionError('mismatched identity accepted: ' + field)
        assert output.read_bytes() == before
    output.write_bytes(saved)
    try:
        run('835')
    except ValueError:
        pass
    else:
        raise AssertionError('unbound text ID accepted')
    assert output.read_bytes() == saved
    assert sorted(p.name for p in (root / 'app').iterdir()) == ['original-tooltips.json']

    messages = root / 'app/original-messages.json'
    base = {'executableSha256': digest, 'sha256': {'language/lang00.dat': hashlib.sha256(lang).hexdigest()},
            'messages': {'102': {'stringId': 641}}, 'pausedManaHint': {'stringId': 1187}}
    messages.write_text(json.dumps(base))
    sys.argv = [script, str(root), '--shaman-hint']
    for _ in range(2):
        try:
            runpy.run_path(script, run_name='__main__')
        except SystemExit as error:
            assert error.code == 0, error
        assert json.loads(messages.read_text()) == {**base, 'reincarnationHint': {'stringId': 593, 'text': strings[593]}}
    before = messages.read_bytes()
    (root / 'language/lang00.dat').write_bytes(lang + b'\0\0')
    try:
        runpy.run_path(script, run_name='__main__')
    except ValueError as error:
        assert 'Mismatched Shaman hint inputs' in str(error)
    else:
        raise AssertionError('mismatched language accepted')
    assert messages.read_bytes() == before and output.read_bytes() == saved
`,
      script,
    ],
    { encoding: 'utf8' }
  )
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Imported tooltip string 814/)
})
