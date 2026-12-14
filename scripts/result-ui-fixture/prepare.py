from pathlib import Path
import argparse,hashlib,json,os,subprocess
parser=argparse.ArgumentParser(description="Prepare a source-bound result presentation fixture outside application source.")
parser.add_argument("--game-root",default=os.environ.get("POPULOUS_GAME_ROOT",os.getcwd()))
parser.add_argument("--fixture-root",default=os.environ.get("POPULOUS_FIXTURE_ROOT"))
args=parser.parse_args()
root=Path(args.game_root).resolve()
out=Path(args.fixture_root).resolve() if args.fixture_root else root/"work"/"result-ui-fixture"
out.mkdir(parents=True,exist_ok=True)
modules=out/"node_modules"
if not modules.exists(): modules.symlink_to(root/"node_modules",target_is_directory=True)
elif modules.resolve() != (root/"node_modules").resolve(): raise SystemExit("Fixture node_modules must resolve to the selected checkout dependencies")
p=(root/'app/page.tsx').read_text()
gate_start = p.index("      {world.status !== 'playing' && !world.outcome.cameraPlaying && (")
gate = p[gate_start:p.index('      )}\n', gate_start) + len('      )}\n')]
assert gate.count('<OriginalResultScreen') == 1 and 'onSelectLevel={openSelector}' in gate
click=p[p.index('      onClickCapture={e => {'):p.index('\n    >',p.index('      onClickCapture={e => {'))]
key_start=p.index('  useEffect(() => {\n    const key = (e: KeyboardEvent) => {')
key=p[key_start:p.index('\n  useEffect(() => {',key_start+1)]
source={f:hashlib.sha256((root/f).read_bytes()).hexdigest() for f in ['app/page.tsx','app/globals.css','app/hud-layout.ts','app/original-result-screen.tsx','app/original-result-screen.module.css','app/original-result-layout.ts','app/original-result-ui.json','public/original/result-panel.png','public/original/result-font.png',
    'public/original/hud-button.png','public/original/hud-button-hover.png','public/original/hud-button-selected.png',
    'app/campaign-message-modal.ts','app/stay-selected-shortcut.ts','app/quick-camera-shortcuts.ts',
    'app/angel-camera.ts','app/follower-groups.ts','app/world-types.ts']}
meta={'sourceCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'files':source,'fragments':{k:hashlib.sha256(v.encode()).hexdigest() for k,v in {'resultGate':gate,'rootClickCapture':click,'rootKeyEffect':key}.items()},'limits':['Source-bound React presentation fixture with actual production component, current globals.css and hudScale.','Exact Home result JSX gate, click capture, and keyboard effect byte-extracted; world/store/engine/remaining dependencies are explicit fixture stubs.','Neutral source-styled battlefield, no scene, model, lifecycle, campaign, profile, save or native runtime mounted.','Callback spies prove dispatch only, never real world replacement or progression.','Headless browser; no hardware performance or natural outcome equivalence claim.']}
(out/'source.json').write_text(json.dumps(meta,indent=2)+'\n')
(out/'package.json').write_text('{"private":true,"type":"module"}\n')
(out/'index.html').write_text('<!doctype html><html><head><meta charset="utf-8"><title>Result presentation fixture</title></head><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>\n')
code='''/// <reference types="vite/client" />
import type {World,Spell} from '__GAME_ROOT__/app/world-types.ts'
import {createRoot} from 'react-dom/client'
import {useEffect,useRef,useState} from 'react'
import {hudScale} from '__GAME_ROOT__/app/hud-layout.ts'
import {OriginalResultScreen} from '__GAME_ROOT__/app/original-result-screen.tsx'
import {resultCanSelect} from '__GAME_ROOT__/app/original-result-layout.ts'
import {openMessageBox,messageBoxKey,messageBoxRequested} from '__GAME_ROOT__/app/campaign-message-modal.ts'
import {isStaySelectedShortcut} from '__GAME_ROOT__/app/stay-selected-shortcut.ts'
import {overviewShortcut,quickCameraAction,quickCameraTarget} from '__GAME_ROOT__/app/quick-camera-shortcuts.ts'
import {isAngelCameraShortcut} from '__GAME_ROOT__/app/angel-camera.ts'
import {followerGroupShortcut} from '__GAME_ROOT__/app/follower-groups.ts'
import '__GAME_ROOT__/app/globals.css'
const counts={primary:0,restart:0,continue:0,selector:0,outside:0,overview:0,skip:0,update:0,menu:0}
const noop=(..._args:unknown[])=>{}
const inactive=(..._args:unknown[])=>false
function Fixture(){
 const shell=useRef<HTMLElement>(null)
 const [state,setState]=useState({status:'won',level:1,playerTribe:0,time:125,cameraPlaying:false,inputMask:65535,nextMission:2,hudPreference:'auto',paused:false,turn:12,defeated:undefined})
 const world={
   status:state.status, turn:state.turn, time:state.time, paused:state.paused, inputMask:state.inputMask,
   outcome:{level:state.level,cameraPlaying:state.cameraPlaying,defeatedCounts:{[state.playerTribe]:state.defeated}},
   manaWorld:{playerTribe:state.playerTribe,loadFlags:0},
   land:{landFlags:state.status==='won'?0x2000000:state.status==='lost'?0x4000000:0},
   messages:{slots:[]},flyby:{flags:0},units:[],selected:[],mode:null
 } as unknown as World
 const nextMission=state.nextMission
 const restart=()=>{counts.primary++;counts.restart++}
 const continueCampaign=()=>{counts.primary++;counts.continue++}
 const openSelector=()=>{counts.selector++}
 const blockLoadingInteraction=inactive,blockMessageModalInteraction=inactive
 const cheatsOpen=false,selectorOpen=false,messageDetails=useRef(new Map())
 const syncMessageModal=noop,toggleStaySelected=noop,setHover=noop,scatterSelected=noop
 const ready=true,menu=false,tutorialLevel=79,SPELLS:{id:Spell,key:string}[]=[],HOME={}
 const update=()=>{counts.update++},openMenu=()=>{counts.menu++},setTab=noop,spellHudVisibility=(..._args:unknown[]):string=>'',cancelInteraction=noop,guardShaman=noop,rotateBuildingPlan=inactive
 const store={getWorld:()=>world,change:(fn:(w:World)=>void)=>fn(world)}
 const engine=useRef({
   world, messageModal:false, modalSuspended:false, overviewActive:false, overviewStage:0,
   skipIntroduction:()=>{counts.skip++},overview:(_key:unknown)=>{counts.overview++},
   focus:noop,followerGroup:noop,trackPortrait:inactive,trackAngel:noop,
 }),audio=useRef({cue:noop})
 engine.current.world=world
 useEffect(()=>{
  const resize=()=>shell.current?.style.setProperty('--hud-scale',String(hudScale(innerWidth,innerHeight,state.hudPreference)))
  resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)
 },[state.hudPreference])
 useEffect(()=>{Object.assign(window,{fixture:{configure:(patch:Partial<typeof state>)=>setState(current=>({...current,...patch})),read:()=>({state,world,counts:{...counts}})}})},[state])
'''+key+'''
 return <main className="game-shell" ref={shell}
'''+click+'''
 ><div className="world-viewport" onClick={()=>counts.outside++} />
'''+gate+'''
 </main>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
'''
code=code.replace('__GAME_ROOT__',str(root))
(out/'main.tsx').write_text(code)
print(json.dumps(meta,indent=2))
