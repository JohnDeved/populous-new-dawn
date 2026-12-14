"""Import message/tooltip text, native string IDs and interface artwork.
Usage: python3 scripts/import-messages.py /path/to/extracted/game [--messages-only | --message NUMBER | --shaman-hint | --position-badge | --tooltip-string NUMBER]
"""
import hashlib
import importlib.util
import json
from pathlib import Path
import struct
import sys
from decomp import inspect, ROOT

source=Path(sys.argv[1]);messages_only='--messages-only' in sys.argv[2:]
exe=source/'d3dpoptb.exe';identity=inspect(exe);b=exe.read_bytes()
pe=struct.unpack_from('<I',b,60)[0];opt=struct.unpack_from('<H',b,pe+20)[0]
sections=[struct.unpack_from('<8sIIII',b,pe+24+opt+i*40) for i in range(struct.unpack_from('<H',b,pe+6)[0])]
def read(address,size):
    for _,vs,va,rs,raw in sections:
        rva=address-0x400000
        if va<=rva and rva+size<=va+min(vs,rs):return b[raw+rva-va:raw+rva-va+size]
    raise ValueError('Unmapped message table')

def message_art():
    spec = importlib.util.spec_from_file_location('assets', ROOT / 'scripts/import-original.py')
    assets = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(assets)
    return assets, (source / 'data/pal0-c.dat').read_bytes(), (source / 'data/hfx0-0.dat').read_bytes()


def position_badge(assets, palette, hfx):
    # 0049fb34 uses the width of HFX 177. 0049fb3b passes that same sprite.
    if (hashlib.sha256(palette).hexdigest() != '6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53' or
            hashlib.sha256(hfx).hexdigest() != '681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf'):
        raise ValueError('Mismatched position badge inputs')
    w, h, rgba = assets.sprites(hfx, palette)[177]
    if ((w, h) != (10, 10) or
            hashlib.sha256(rgba).hexdigest() != '53511386253054f177b780e6a488fb8b37f9304043ba1f28b07aec0d6921a253'):
        raise ValueError('Unexpected HFX 177 geometry or pixels')
    assets.png(ROOT / 'public/original/message-position.png', w, h, rgba)


if '--position-badge' in sys.argv[2:]:
    if sys.argv[2:] != ['--position-badge']:
        raise SystemExit('Use --position-badge alone after the game directory')
    position_badge(*message_art())
    raise SystemExit(0)

lang=(source/'language/lang00.dat').read_bytes()
assert len(lang)%2==0 and lang.endswith(b'\0\0')
strings=lang.decode('utf-16le').split('\0')[:-1]

# 004d5cf0 supplies a language index directly, outside the script message table.
def hint(index):
    return {'stringId': index, 'text': strings[index]}

if '--shaman-hint' in sys.argv[2:]:
    if sys.argv[2:] != ['--shaman-hint']:
        raise SystemExit('Use --shaman-hint alone after the game directory')
    output = ROOT / 'app/original-messages.json'
    existing = json.loads(output.read_text())
    if (existing['executableSha256'] != identity['sha256'] or
            existing['sha256']['language/lang00.dat'] != hashlib.sha256(lang).hexdigest()):
        raise ValueError('Mismatched Shaman hint inputs')
    existing['reincarnationHint'] = hint(593)
    output.write_text(json.dumps(existing, indent=2) + '\n')
    raise SystemExit(0)

# A newly bound campaign command may need one message without regenerating
# unrelated scripts, profiles, images, tooltips or sky assets.
if '--message' in sys.argv[2:]:
    if len(sys.argv) != 4 or sys.argv[2] != '--message':
        raise SystemExit('Use --message NUMBER alone after the game directory')
    number = int(sys.argv[3])
    if not 0 <= number < 256:
        raise ValueError('Message number must be in 0..255')
    output = ROOT / 'app/original-messages.json'
    existing = json.loads(output.read_text())
    assert existing['executableSha256'] == identity['sha256']
    assert existing['sha256']['language/lang00.dat'] == hashlib.sha256(lang).hexdigest()
    string_id = struct.unpack('<H', read(0x5ae310 + number * 2, 2))[0]
    assert 0 <= string_id < len(strings)
    existing['messages'][str(number)] = {'stringId': string_id, 'text': strings[string_id]}
    output.write_text(json.dumps(existing, indent=2) + '\n')
    print(f'Imported campaign message {number}, original string {string_id}; other entries retained')
    raise SystemExit(0)

hud_tooltips = {
    754: 'Buildings Panel: Available buildings.',
    755: 'Spells Panel: Available spells.',
    756: 'Follower Panel: Shows your Followers and their tasks.',
    758: 'Commandee Toggle: Toggle between on-screen or global Followers.',
    759: 'Shaman: {}select. |}zoom.',
    **{number: name + ': {}select one. Ctrl+{}select 5. Shift+{}select all.'
       for number, name in enumerate(('Total Followers (%d of %d)', 'Braves', 'Warriors',
                                      'Firewarriors', 'Preachers', 'Spies'), 761)},
    768: 'Hut: {}select. |}zoom to Huts.',
    769: 'Guard Tower: {}select. |}zoom to Guard Towers.',
    770: 'Warrior Training Hut: {}select. |}zoom to Warrior Training Huts.',
    771: 'Temple: {}select. |}zoom to Temples.',
    772: 'Spy Training Hut: {}select. |}zoom to Spy Training Huts.',
    773: 'Firewarrior Training Hut: {}select. |}zoom to Firewarrior Training Huts.',
    774: 'Boat House: {}select. |}zoom to Boat Houses.',
    775: 'Balloon Hut: {}select. |}zoom to Balloon Huts.',
    776: 'Guard Post: {}select. |}zoom to Guard Posts.',
    **{number: name + ': {}select. |}toggle on/off.' for number, name in enumerate((
        'Blast', 'Lightning', 'Tornado', 'Swarm', 'Invisibility', 'Hypnotise',
        'Firestorm', 'Ghost Army', 'Erode', 'Swamp', 'Land Bridge', 'Angel Of Death',
        'Earthquake', 'Flatten', 'Volcano', 'Convert', 'Magical Shield', 'Teleport',
        'Armageddon', 'Bloodlust',
    ), 814)},
    834: 'This spell is not available yet.',
    966: 'Spell Charge Rate: How efficiently your spells are charging with Mana. See the Encyclopaedia entry for more information.',
    968: 'The health of the Shaman.',
}

# Import a newly source-bound HUD description without regenerating unrelated
# message tables, profiles, images, tooltip metadata or sky assets.
if '--tooltip-string' in sys.argv[2:]:
    if len(sys.argv) != 4 or sys.argv[2] != '--tooltip-string':
        raise SystemExit('Use --tooltip-string NUMBER alone after the game directory')
    number = int(sys.argv[3])
    if number not in hud_tooltips:
        raise ValueError('No verified HUD control for this tooltip string')
    output = ROOT / 'app/original-tooltips.json'
    existing = json.loads(output.read_text())
    assert existing['executableSha256'] == identity['sha256']
    assert existing['languageSha256'] == hashlib.sha256(lang).hexdigest()
    assert strings[number] == hud_tooltips[number]
    existing['strings'][str(number)] = strings[number]
    output.write_text(json.dumps(existing, indent=2) + '\n')
    print(f'Imported tooltip string {number}; all other entries and metadata retained')
    raise SystemExit(0)

messages={}
for script_name,opcode in [
    ('original-script.json',1176),
    ('original-script-two.json',1174),
    ('original-script-two.json',1176),
    ('original-script-two.json',1177),
    ('original-script-three.json',1174),
    ('original-script-four.json',1174),
    ('original-script-four.json',1176),
    ('original-script-four.json',1177),
    ('original-script-five.json',1174),
    ('original-script-five.json',1177),
    ('original-script-seven.json',1174),
    ('original-script-seven.json',1176),
    ('original-script-eight.json',1174),
    ('original-script-nine.json',1174),
    ('original-script-ten.json',1174),
    ('original-script-ten.json',1176),
    ('original-script-ten.json',1177),
    ('original-script-eleven.json',1174),
    ('original-script-eleven.json',1176),
    ('original-script-twelve.json',1174),
    ('original-script-twelve.json',1176),
    ('original-script-thirteen.json',1174),
    ('original-script-thirteen.json',1176),
    ('original-script-fifteen.json',1174),
    ('original-script-sixteen.json',1174),
    ('original-script-sixteen.json',1176),
    ('original-script-seventeen.json',1174),
    ('original-script-seventeen.json',1176),
    ('original-script-eighteen.json',1174),
    ('original-script-nineteen.json',1174),
    ('original-script-nineteen.json',1176),
    ('original-script-nineteen.json',1177),
    ('original-script-twenty.json',1174),
    ('original-script-twenty-one.json',1174),
    ('original-script-twenty-one.json',1177),
    ('original-script-twenty-two.json',1174),
    ('original-script-twenty-two.json',1176),
    ('original-script-twenty-two.json',1177),
    ('original-script-tutorial.json',1174),
    ('original-script-tutorial.json',1176),
    ('original-script-tutorial.json',1177),
]:
    imported=json.loads((ROOT/'app'/script_name).read_text())
    for script in imported.get('tribes', {'0': imported}).values():
        codes=script['codes']
        for i in range(len(codes)-2):
            if codes[i:i+2]!=[1006,opcode]:continue
            kind,number=script['fields'][codes[i+2]]
            assert kind==0,'Resolve dynamic message IDs before importing'
            string_id=struct.unpack('<H',read(0x5ae310+number*2,2))[0]
            assert 0<=string_id<len(strings)
            messages[number]={'stringId':string_id,'text':strings[string_id]}
def profile(kind,cap):
    record=read(0x59caf8+kind*28,28)
    assert record[10]==1 and record[11]==cap and record[23]==0
    assert struct.unpack_from('<I',record,13)[0]==3
    icon=struct.unpack_from('<H',record,17)[0]
    assert struct.unpack_from('<H',record,19)[0]==icon
    return {'lifetime':struct.unpack_from('<h',record)[0],'height':struct.unpack_from('<h',record,8)[0],
            'speed':struct.unpack_from('<i',record,4)[0],'flags':struct.unpack_from('<I',record,24)[0],'icon':icon}
type1=profile(1,1);defaults=profile(3,0);icon=defaults['icon']
assets, palette, hfx = message_art()
if not messages_only:
    position_badge(assets, palette, hfx)
    w,h,pixels=assets.sprites(hfx,palette)[icon];assets.png(ROOT/'public/original/message.png',w,h,pixels)
w,h,pixels=assets.sprites(hfx,palette)[type1['icon']];assets.png(ROOT/'public/original/message-type1.png',w,h,pixels)
out={'executableSha256':identity['sha256'],'sha256':{name:hashlib.sha256((source/name).read_bytes()).hexdigest() for name in ['language/lang00.dat','data/pal0-c.dat','data/hfx0-0.dat']},'defaults':defaults,'type1':type1,'messages':messages}
out.update(pausedManaHint=hint(1187), reincarnationHint=hint(593))
(ROOT/'app/original-messages.json').write_text(json.dumps(out,indent=2)+'\n')
print(f"Imported {len(messages)} original messages and HFX icons {type1['icon']}, {icon}")
if messages_only:raise SystemExit

# 0x4f0f90: class-specific names, including enemy and multiplayer variants.
names={}
for kind,address,count,stride,offset,pair in [(1,0x5a7060,9,50,0,True),(2,0x5a7228,20,76,4,True),
                                            (4,0x5a7938,5,23,6,False),(5,0x5a79b0,20,24,2,False)]:
    names[kind]=[list(struct.unpack('<hh' if pair else '<h',read(address+i*stride+offset,4 if pair else 2))) for i in range(count)]
ids={*hud_tooltips,848,*range(888,900),597,598,600,601,609}
for entries in names.values():
    for entry in entries:
        ids.update(n for n in entry if n)
        if len(entry)==2 and entry[1]:ids.add(entry[1]+1)
assert all(0<i<len(strings) for i in ids)
window=list(struct.unpack('<9H',read(0x5caae8,18)))
assert window==[591,595,592,597,0,598,593,596,594]
bank=assets.sprites(hfx,palette);pixels=bytearray(12*12*4)
for i,sprite in enumerate(window):
    if not sprite:continue
    w,h,data=bank[sprite];assert (w,h)==(4,4)
    for y in range(4):
        start=((i//3*4+y)*12+i%3*4)*4;pixels[start:start+16]=data[y*16:y*16+16]
assets.png(ROOT/'public/original/tooltip-border.png',12,12,pixels)
# 0x44a9e8: ordinary object tooltips pass AL=0x98 to draw_ingame_window.
# 0x44a38b: text uses palette_index_1=0x50. The earlier 0x3a is ':' parsing.
assert read(0x44a9e8,2)==b'\xb0\x98'
assert read(0x44a38b,7)==b'\xc6\x05\x9c\x48\x98\x00\x50'
background,foreground=read(0x44a9e9,1)[0],read(0x44a391,1)[0]
tooltip={'executableSha256':identity['sha256'],'languageSha256':hashlib.sha256(lang).hexdigest(),
         'paletteSha256':hashlib.sha256(palette).hexdigest(),'hfxSha256':hashlib.sha256(hfx).hexdigest(),
         'names':names,'strings':{i:strings[i] for i in sorted(ids)},'window':window,
         'backgroundIndex':background,'foregroundIndex':foreground,
         'background':list(palette[background*4:background*4+3]),'foreground':list(palette[foreground*4:foreground*4+3])}
(ROOT/'app/original-tooltips.json').write_text(json.dumps(tooltip,indent=2)+'\n')
print(f'Imported {len(ids)} tooltip strings and eight original window-border sprites')

# 0x524a30: the first color in each five-byte tribe ramp tints the defeat sky.
sky_indices=[read(0x5a89c8+i*5,1)[0] for i in range(4)]
sky={'executableSha256':identity['sha256'],'paletteSha256':hashlib.sha256(palette).hexdigest(),
     'indices':sky_indices,'colors':[list(palette[i*4:i*4+3]) for i in sky_indices]}
(ROOT/'app/original-sky.json').write_text(json.dumps(sky,indent=2)+'\n')
print('Imported four native defeat-sky colors')
