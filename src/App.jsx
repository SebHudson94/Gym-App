import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Dumbbell,
  Activity,
  History,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Calendar,
  Play,
  Pause,
  SlidersVertical,
  RotateCcw,
  User,
  X,
  Check,
  Clock,
  Info,
} from 'lucide-react';

// ============================================================================
// CONFIGURATION & CONSTANTS
// ============================================================================

const STORAGE_KEY = 'precision_gym_v6_state';

const GOALS = {
  hypertrophy: { label: 'Hypertrophy', sets: 3, reps: '8–12', rest: '90–120s', minPerSet: 2.5, effort: '1–3 reps in reserve' },
  strength: { label: 'Maximal Strength', sets: 4, reps: '4–6', rest: '150–180s', minPerSet: 3.4, effort: '1–2 reps in reserve' },
  fat_loss: { label: 'Fat-Loss Muscle Retention', sets: 3, reps: '8–12', rest: '60–90s', minPerSet: 2.2, effort: '1–2 reps in reserve' },
  endurance: { label: 'Muscular Endurance', sets: 3, reps: '15–20', rest: '45–60s', minPerSet: 1.9, effort: '2–3 reps in reserve' },
  athletic: { label: 'Athletic Performance', sets: 3, reps: '5–8', rest: '120–150s', minPerSet: 2.8, effort: 'Crisp bar speed' },
  general: { label: 'General Health & Fitness', sets: 3, reps: '8–12', rest: '75–90s', minPerSet: 2.3, effort: 'Controlled, smooth' },
};

const FOCUSES = {
  full_body: { label: 'Full Body', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_pull', 'v_push', 'core'] },
  upper: { label: 'Upper Body Only', patterns: ['h_push', 'h_pull', 'v_push', 'v_pull', 'core'] },
  lower: { label: 'Lower Body Only', patterns: ['squat', 'hinge', 'core'] },
  push: { label: 'Push Focus', patterns: ['h_push', 'v_push', 'squat', 'core'] },
  pull: { label: 'Pull Focus', patterns: ['h_pull', 'v_pull', 'hinge', 'core'] },
  posterior: { label: 'Posterior Chain Focus', patterns: ['hinge', 'h_pull', 'v_pull', 'squat', 'core'] },
  core_cond: { label: 'Core & Conditioning', patterns: ['core', 'squat', 'h_push', 'h_pull', 'hinge'] },
};

const EQUIPMENT_LABELS = {
  bodyweight: 'Bodyweight',
  barbell: 'Barbell',
  rack: 'Squat Rack',
  flat_bench: 'Flat Bench',
  adj_bench: 'Adjustable Bench',
  dumbbells: 'Dumbbells',
  pullup_bar: 'Pull-Up Bar',
  band: 'Resistance Bands',
  cable: 'Cable Tower',
  leg_press: 'Leg Press Machine',
  hack_squat: 'Hack Squat Machine',
  chest_press: 'Chest Press Machine',
  leg_curl: 'Leg Curl Machine',
  mat: 'Floor Mat',
};

const RECOVERY_HOURS = {
  Quads: 60,
  Glutes: 60,
  Hamstrings: 60,
  Chest: 48,
  Back: 48,
  Lats: 48,
  Shoulders: 48,
  Core: 24,
};

// ============================================================================
// 26-EXERCISE LIBRARY (19 matched verbatim from deployed build + 7 v_push/core)
// ============================================================================

const EXERCISES = [
  // SQUAT (5)
  { id: 'back_squat', name: 'Barbell Back Squat', pattern: 'squat', muscle: 'Quads', equip: ['barbell', 'rack'], exclude: ['knee', 'lower back', 'spine'], loadType: 'barbell', bwFactor: { m: 0.55, f: 0.4 } },
  { id: 'goblet_squat', name: 'Dumbbell Goblet Squat', pattern: 'squat', muscle: 'Quads', equip: ['dumbbells'], exclude: ['knee'], loadType: 'single_db', bwFactor: { m: 0.2, f: 0.14 } },
  { id: 'leg_press', name: 'Leg Press', pattern: 'squat', muscle: 'Quads', equip: ['leg_press'], exclude: ['knee'], loadType: 'machine', bwFactor: { m: 0.9, f: 0.65 } },
  { id: 'hack_squat', name: 'Hack Squat', pattern: 'squat', muscle: 'Quads', equip: ['hack_squat'], exclude: ['knee'], loadType: 'machine', bwFactor: { m: 0.65, f: 0.45 } },
  { id: 'split_squat', name: 'Bulgarian Split Squat', pattern: 'squat', muscle: 'Quads', equip: ['dumbbells', 'flat_bench'], exclude: ['knee', 'hip'], loadType: 'pair_db', bwFactor: { m: 0.1, f: 0.08 } },
  // H_PUSH (4)
  { id: 'bench_press', name: 'Barbell Bench Press', pattern: 'h_push', muscle: 'Chest', equip: ['barbell', 'flat_bench', 'rack'], exclude: ['shoulder', 'wrist'], loadType: 'barbell', bwFactor: { m: 0.48, f: 0.3 } },
  { id: 'db_bench', name: 'Dumbbell Bench Press', pattern: 'h_push', muscle: 'Chest', equip: ['dumbbells', 'flat_bench'], exclude: ['shoulder'], loadType: 'pair_db', bwFactor: { m: 0.18, f: 0.11 } },
  { id: 'machine_chest', name: 'Machine Chest Press', pattern: 'h_push', muscle: 'Chest', equip: ['chest_press'], exclude: ['shoulder'], loadType: 'machine', bwFactor: { m: 0.45, f: 0.28 } },
  { id: 'push_up', name: 'Push-Up (3s Eccentric)', pattern: 'h_push', muscle: 'Chest', equip: ['bodyweight'], exclude: ['wrist', 'shoulder'], loadType: 'bw', bwFactor: { m: 0, f: 0 } },
  // H_PULL (3)
  { id: 'bb_row', name: 'Barbell Bent-Over Row', pattern: 'h_pull', muscle: 'Back', equip: ['barbell'], exclude: ['lower back', 'spine'], loadType: 'barbell', bwFactor: { m: 0.42, f: 0.28 } },
  { id: 'db_row', name: 'Chest-Supported / 1-Arm DB Row', pattern: 'h_pull', muscle: 'Back', equip: ['dumbbells', 'flat_bench'], exclude: ['elbow'], loadType: 'single_db', bwFactor: { m: 0.2, f: 0.13 } },
  { id: 'seated_row', name: 'Seated Cable Row', pattern: 'h_pull', muscle: 'Back', equip: ['cable'], exclude: ['elbow'], loadType: 'cable', bwFactor: { m: 0.45, f: 0.32 } },
  // HINGE (4)
  { id: 'rdl', name: 'Barbell Romanian Deadlift', pattern: 'hinge', muscle: 'Hamstrings', equip: ['barbell'], exclude: ['lower back', 'spine', 'hamstring'], loadType: 'barbell', bwFactor: { m: 0.55, f: 0.38 } },
  { id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', pattern: 'hinge', muscle: 'Hamstrings', equip: ['dumbbells'], exclude: ['lower back', 'hamstring'], loadType: 'pair_db', bwFactor: { m: 0.2, f: 0.14 } },
  { id: 'leg_curl', name: 'Seated/Lying Leg Curl', pattern: 'hinge', muscle: 'Hamstrings', equip: ['leg_curl'], exclude: ['hamstring'], loadType: 'machine', bwFactor: { m: 0.35, f: 0.25 } },
  { id: 'glute_bridge', name: 'Single-Leg Glute Bridge', pattern: 'hinge', muscle: 'Glutes', equip: ['bodyweight', 'mat'], exclude: ['hip'], loadType: 'bw', bwFactor: { m: 0, f: 0 } },
  // V_PULL (3)
  { id: 'pull_up', name: 'Pull-Up / Chin-Up', pattern: 'v_pull', muscle: 'Lats', equip: ['pullup_bar'], exclude: ['shoulder', 'elbow'], loadType: 'bw', bwFactor: { m: 0, f: 0 } },
  { id: 'lat_pulldown', name: 'Lat Pulldown', pattern: 'v_pull', muscle: 'Lats', equip: ['cable'], exclude: ['shoulder'], loadType: 'cable', bwFactor: { m: 0.5, f: 0.36 } },
  { id: 'band_pulldown', name: 'Band-Assisted Pulldown', pattern: 'v_pull', muscle: 'Lats', equip: ['band', 'pullup_bar'], exclude: ['shoulder'], loadType: 'band', bwFactor: { m: 0, f: 0 } },
  // V_PUSH (3 — reconstructed)
  { id: 'ohp', name: 'Barbell Overhead Press', pattern: 'v_push', muscle: 'Shoulders', equip: ['barbell', 'rack'], exclude: ['shoulder', 'impingement', 'neck', 'lower back'], loadType: 'barbell', bwFactor: { m: 0.3, f: 0.2 } },
  { id: 'db_ohp', name: 'Seated Dumbbell Shoulder Press', pattern: 'v_push', muscle: 'Shoulders', equip: ['dumbbells', 'adj_bench'], exclude: ['shoulder', 'impingement'], loadType: 'pair_db', bwFactor: { m: 0.13, f: 0.08 } },
  { id: 'lateral_raise', name: 'Dumbbell Lateral Raise', pattern: 'v_push', muscle: 'Shoulders', equip: ['dumbbells'], exclude: ['shoulder', 'impingement'], loadType: 'pair_db', bwFactor: { m: 0.07, f: 0.045 } },
  // CORE (4 — reconstructed)
  { id: 'plank', name: 'Forearm Plank', pattern: 'core', muscle: 'Core', equip: ['bodyweight', 'mat'], exclude: ['shoulder', 'lower back'], loadType: 'bw', bwFactor: { m: 0, f: 0 }, isTimed: true },
  { id: 'dead_bug', name: 'Dead Bug', pattern: 'core', muscle: 'Core', equip: ['bodyweight', 'mat'], exclude: [], loadType: 'bw', bwFactor: { m: 0, f: 0 } },
  { id: 'pallof_press', name: 'Cable Pallof Press', pattern: 'core', muscle: 'Core', equip: ['cable'], exclude: ['shoulder'], loadType: 'cable', bwFactor: { m: 0.14, f: 0.1 } },
  { id: 'hanging_knee_raise', name: 'Hanging Knee Raise', pattern: 'core', muscle: 'Core', equip: ['pullup_bar'], exclude: ['shoulder', 'hip'], loadType: 'bw', bwFactor: { m: 0, f: 0 } },
];

const EXERCISE_MAP = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

// ============================================================================
// 26 BESPOKE EXERCISE CUES (1-to-1 with animations)
// ============================================================================

const EXERCISE_CUES = {
  back_squat: {
    setup: 'Bar centred on upper traps; feet shoulder-width, toes angled 15–30° out.',
    execute: 'Sit down between your hips, tracking knees directly over mid-foot.',
    breath: 'Deep nasal brace before descent; exhale smoothly past the sticking point.',
    avoid: 'Heels lifting, chest collapsing forward, or knees caving inward.',
    tempo: '3-1-1-0',
    phases: ['Unrack & Brace', 'Controlled Descent', 'Parallel / Depth', 'Drive Through Mid-Foot', 'Tall Lockout'],
  },
  goblet_squat: {
    setup: 'Cup dumbbell vertically at chest height; elbows tucked lightly inside knees.',
    execute: 'Keep torso upright as hips sink smoothly below parallel if comfortable.',
    breath: 'Inhale and tighten ribs at the top; drive up and exhale steadily.',
    avoid: 'Letting the weight drift away from your sternum or rounding lumbar spine.',
    tempo: '3-1-1-0',
    phases: ['Brace & Rack Bell', 'Upright Descent', 'Pause in Hole', 'Drive Up Tall', 'Reset'],
  },
  leg_press: {
    setup: 'Hips and lower back glued firmly to pad; feet mid-platform, hip-width.',
    execute: 'Lower sled until knees reach ~90–110° without pelvis curling off seat.',
    breath: 'Brace core down; press through whole foot and exhale near extension.',
    avoid: 'Locking knees violently or letting lower back tuck at the bottom.',
    tempo: '3-0-1-0',
    phases: ['Unlock Sled', 'Controlled Lower', 'Bottom Turnaround', 'Smooth Drive', 'Soft Lockout'],
  },
  hack_squat: {
    setup: 'Back flush against carriage, shoulders under pads, feet mid-to-low on plate.',
    execute: 'Bend knees forward smoothly while keeping heels pinned flat to platform.',
    breath: 'Inhale down; hold brace out of the bottom, exhale as you stand.',
    avoid: 'Hips peeling off the backrest or bouncing aggressively off the stops.',
    tempo: '3-1-1-0',
    phases: ['Set Shoulders', 'Lower Under Control', 'Deep Knee Flexion', 'Quad Drive', 'Soft Lock'],
  },
  split_squat: {
    setup: 'Rear laces resting gently on bench; front foot planted flat two-to-three steps out.',
    execute: 'Drop back knee down and slightly back; keep front shin mostly steady.',
    breath: 'Brace down; push through front heel and mid-foot on the way up.',
    avoid: 'Over-arching lower back or rocking onto the toes of your front foot.',
    tempo: '3-1-1-0',
    phases: ['Balance & Brace', 'Drop Back Knee', 'Bottom Stretch', 'Drive Front Leg', 'Tall Finish'],
  },
  bench_press: {
    setup: 'Shoulder blades pinched back and down, subtle arch, feet driven into floor.',
    execute: 'Lower bar to lower sternum with elbows tucked ~45–60°, press slightly back.',
    breath: 'Big breath before unracking; keep chest proud and exhale past midpoint.',
    avoid: 'Elbows flared at 90°, bar bouncing off ribs, or glutes lifting off bench.',
    tempo: '3-1-1-0',
    phases: ['Set Scapulae', 'Controlled Lower', 'Light Chest Touch', 'Drive Up & Back', 'Lockout'],
  },
  db_bench: {
    setup: 'Plant feet flat, retract shoulder blades, hold dumbbells stacked above elbows.',
    execute: 'Lower in a controlled arc until elbows drop just past torso depth.',
    breath: 'Inhale on the descent; drive bells up smoothly without clanging them.',
    avoid: 'Letting wrists bend backward or losing scapular retraction at the top.',
    tempo: '3-1-1-0',
    phases: ['Stack & Brace', 'Lower Wide-Tucked', 'Chest Stretch', 'Converging Press', 'Stabilise'],
  },
  machine_chest: {
    setup: 'Adjust seat so handles align with mid-chest; pin shoulder blades to pad.',
    execute: 'Press smoothly forward until elbows near full extension, return slowly.',
    breath: 'Exhale while pressing away; inhale while controlling handles back.',
    avoid: 'Shrugging shoulders up toward ears or pushing head off the pad.',
    tempo: '2-1-1-1',
    phases: ['Anchor Shoulders', 'Controlled Return', 'Stretch Pause', 'Smooth Press', 'Squeeze'],
  },
  push_up: {
    setup: 'Hands slightly wider than shoulders, glutes squeezed, straight line head-to-heel.',
    execute: 'Take a full 3 seconds lowering chest to just off floor; elbows ~45° back.',
    breath: 'Brace core down; press the floor away strongly and exhale near top.',
    avoid: 'Hips sagging toward the floor or flaring elbows straight out to the sides.',
    tempo: '3-1-1-0',
    phases: ['Straight Plank', '3s Slow Lower', 'Hover Off Floor', 'Drive Up Solid', 'Protract Top'],
  },
  bb_row: {
    setup: 'Hinge hips back ~35–45° with flat spine, knees soft, bar hanging close to shins.',
    execute: 'Drive elbows back and pull bar toward lower ribs/upper abdomen.',
    breath: 'Brace torso rigidly; exhale sharply into the squeeze, control the lower.',
    avoid: 'Using lower-back momentum to heave the bar or rounding your spine.',
    tempo: '2-1-1-1',
    phases: ['Solid Hinge', 'Pull to Lower Ribs', 'Upper-Back Squeeze', 'Controlled Lower', 'Stretch'],
  },
  db_row: {
    setup: 'Anchor free hand firmly on bench; spine flat and square to the floor.',
    execute: 'Sweep elbow back in an arc toward your hip pocket rather than straight up.',
    breath: 'Brace core against twisting; exhale pulling elbow up, inhale lowering.',
    avoid: 'Jerking torso open to gain momentum or shrugging shoulder at top.',
    tempo: '2-1-1-1',
    phases: ['Square Spine', 'Arc to Hip', 'Peak Contraction', 'Full Lat Lower', 'Reset'],
  },
  seated_row: {
    setup: 'Feet braced, knees softly bent, torso upright with tall neutral chest.',
    execute: 'Pull handle smoothly to lower ribs while squeezing shoulder blades together.',
    breath: 'Exhale on the row; let scapulae protract calmly on the eccentric.',
    avoid: 'Swinging backward with hip extension to move extra weight.',
    tempo: '2-1-1-1',
    phases: ['Long Reach', 'Initiate With Back', 'Ribs Squeeze', 'Control Return', 'Lat Stretch'],
  },
  rdl: {
    setup: 'Start standing tall with bar against thighs, soft bend locked into knees.',
    execute: 'Push hips straight backward while shaving the bar closely down thighs/shins.',
    breath: 'Inhale and brace hard before hinging; exhale powerfully driving hips through.',
    avoid: 'Bending into a squat, letting bar drift forward, or rounding lumbar spine.',
    tempo: '3-1-1-0',
    phases: ['Lock Spine', 'Push Hips Back', 'Hamstring Stretch', 'Drive Hips Forward', 'Glute Lock'],
  },
  db_rdl: {
    setup: 'Hold dumbbells tight against outer thighs, shoulders packed down and back.',
    execute: 'Slide hips back horizontally until torso nears parallel and hamstrings bite.',
    breath: 'Brace ribs down on the way down; drive feet into floor standing up.',
    avoid: 'Hyper-extending your lower back at the top or dropping shoulders forward.',
    tempo: '3-1-1-0',
    phases: ['Tall Pack', 'Horizontal Hinge', 'Mid-Shin Stretch', 'Hip Drive', 'Stand Tall'],
  },
  leg_curl: {
    setup: 'Align knee joint with machine pivot axis; ankle pad seated above Achilles.',
    execute: 'Curl heels smoothly toward glutes while keeping hips pinned flat to pad.',
    breath: 'Exhale squeezing into peak flexion; lower slowly over 2–3 seconds.',
    avoid: 'Lifting pelvis off the bench or letting the stack slam at bottom.',
    tempo: '2-1-1-1',
    phases: ['Pin Hips', 'Controlled Curl', 'Peak Squeeze', 'Slow Extension', 'Reset'],
  },
  glute_bridge: {
    setup: 'Lie supine, working heel close to glutes, opposite knee lifted smoothly.',
    execute: 'Drive through planted heel to lift hips until thigh aligns with torso.',
    breath: 'Brace ribs down; exhale squeezing glutes for a beat at top.',
    avoid: 'Flaring ribs/arching lower back instead of extending through the hip.',
    tempo: '2-1-1-2',
    phases: ['Flat Start', 'Heel Drive Up', 'Peak Glute Lock', 'Slow Lower', 'Light Touch'],
  },
  pull_up: {
    setup: 'Grip slightly outside shoulder width; start active hang with shoulders packed.',
    execute: 'Pull elbows down toward pockets until chin clears bar smoothly.',
    breath: 'Inhale near top or before pull; exhale driving chest toward bar.',
    avoid: 'Kipping legs wildly, craning chin over bar, or stopping half-range.',
    tempo: '3-0-1-1',
    phases: ['Active Hang', 'Drive Elbows Down', 'Chest to Bar', 'Controlled Descent', 'Dead Hang'],
  },
  lat_pulldown: {
    setup: 'Lock thighs snugly under pads; lean back ~10° with tall proud chest.',
    execute: 'Sweep bar straight down toward upper chest leading with elbows down.',
    breath: 'Exhale drawing bar down; keep control letting shoulders rise at top.',
    avoid: 'Leaning way back into a row or pulling bar behind your neck.',
    tempo: '2-1-1-1',
    phases: ['Overhead Stretch', 'Lead With Elbows', 'Upper-Chest Hold', 'Slow Return', 'Full Stretch'],
  },
  band_pulldown: {
    setup: 'Loop resistance band securely overhead; tension engaged before pulling.',
    execute: 'Pull handles/bar smoothly down and slightly wide along frontal plane.',
    breath: 'Exhale down squeezing lats; fight the band recoil slowly going up.',
    avoid: 'Snapping arms back up quickly or shrugging shoulders into ears.',
    tempo: '3-1-1-1',
    phases: ['Tension Hang', 'Draw Elbows Down', 'Lat Squeeze', 'Fight Band Up', 'Reset'],
  },
  ohp: {
    setup: 'Bar resting on front delts, forearms vertical, glutes and abs locked tight.',
    execute: 'Tuck chin slightly as bar travels straight up; push head through at top.',
    breath: 'Deep core brace before pressing; exhale near lockout overhead.',
    avoid: 'Arching lower back aggressively or pressing the bar forward in an arc.',
    tempo: '2-1-1-0',
    phases: ['Tight Front Rack', 'Vertical Drive', 'Head Through', 'Stacked Lockout', 'Control Down'],
  },
  db_ohp: {
    setup: 'Seat upright (~75–85°), feet flat, dumbbells slightly in front of shoulders.',
    execute: 'Press up in the scapular plane (elbows ~30° forward) to soft lockout.',
    breath: 'Brace abs firmly against pad; exhale on press, inhale lowering slowly.',
    avoid: 'Clanging weights together overhead or letting ribs flare off backrest.',
    tempo: '2-1-1-0',
    phases: ['Scapular Rack', 'Smooth Press', 'Overhead Stack', 'Controlled Lower', 'Delts Stretch'],
  },
  lateral_raise: {
    setup: 'Stand tall with soft lean forward, dumbbells resting gently at outer thighs.',
    execute: 'Lead with elbows sweeping arms out slightly forward to shoulder height.',
    breath: 'Exhale raising to horizontal; take 2–3 seconds lowering smoothly.',
    avoid: 'Shrugging traps upward, swinging hips, or pouring thumbs sharply down.',
    tempo: '3-0-1-1',
    phases: ['Relaxed Traps', 'Sweep Out Wide', 'Shoulder Level', 'Slow Eccentric', 'Pause Short'],
  },
  plank: {
    setup: 'Elbows directly under shoulders, fists relaxed, straight line crown-to-heels.',
    execute: 'Gently pull elbows toward toes and squeeze glutes to lock pelvis neutral.',
    breath: 'Short, steady nasal breaths behind a braced abdominal wall.',
    avoid: 'Letting hips droop toward the mat or poking hips high into a pike.',
    tempo: 'ISO HOLD',
    phases: ['Stack Elbows', 'Tuck Pelvis Slightly', 'Rigid Brace Hold', 'Steady Breathing', 'Maintain Line'],
  },
  dead_bug: {
    setup: 'Lie supine with knees over hips (90°) and hands stacked over shoulders.',
    execute: 'Extend opposite arm and leg slowly while lower back stays glued flat.',
    breath: 'Exhale fully as limbs reach out to keep ribs knitted down.',
    avoid: 'Allowing lower back to arch off the floor or rushing repetitions.',
    tempo: '3-1-1-0',
    phases: ['Flatten Lower Back', 'Opposite Reach', 'Long Brace Hold', 'Return to Stack', 'Switch Sides'],
  },
  pallof_p
