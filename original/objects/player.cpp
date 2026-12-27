// What looks at the local player: people who turn to his camera, and the alarm of his towers.
#include "math/math.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "records/interface.h"
#include "records/state.h"
#include "sound/sound.h"

constexpr i16 behind_camera = 32 * cell_size;
constexpr u16 tower_alarm_cue = 0x23;

/** The way to a point behind the camera, so all who stand in view turn the same way. */
static u16 heading_to_camera(TribeId tribe, const Position &place) {
  const Tribe &watcher = tribe_of(tribe);
  Position eye = {watcher.camera.x, watcher.camera.y, watcher.camera_height};
  move_by_angle(&eye, (watcher.camera_angle + 1024) & 2047, behind_camera);
  return calc_angle(i16(eye.x - place.x), -i16(eye.y - place.y)) & 2047;
}

// 004eebc0
GAME_FUNCTION u16 tribe_camera_heading(TribeId tribe, const Position *place) {
  return heading_to_camera(tribe, *place);
}

// 004eee50
GAME_FUNCTION void face_player_camera(Object *person) {
  const u16 heading = heading_to_camera(player_tribe, person->position);
  if (has(SessionFlag::network_game) || has(DemoFlag::plays_orders)) {
    // Every computer has its own camera, so only the picture may change
    person->angle = heading;
    return;
  }
  if (person->has(Flag2::turns_to_angle)) person->turn_to.x = heading;
  person->heading = heading;
  person->angle = person->has(Flag2::walks_backwards) ? (heading + 1024) & 2047 : heading;
}

static void forget_alarm() {
  tower_alarm_cell = -1;
  tower_alarm_enemy = tower_alarm_tower = nullptr;
  tower_alarm_turns = 0;
}

// 004f0de0
GAME_FUNCTION void clear_tower_alarm() { forget_alarm(); }

/** Dead, or busy with a fight or a sermon. */
static bool is_no_danger(const Object &enemy) {
  return enemy.has(Flag2::dead) || enemy.person_state == PersonState::fights ||
         enemy.person_state == PersonState::meets_enemy || enemy.person_state == PersonState::listening;
}

static bool is_unmanned(const Object &tower) {
  return tower.has(Flag2::dead) || tower.building_state != BuildingState::finished || tower.as_building.inside == 0;
}

// 004f0e00
GAME_FUNCTION void step_tower_alarm() {
  if (tower_alarm_enemy && is_no_danger(*tower_alarm_enemy)) forget_alarm();
  if (tower_alarm_tower && is_unmanned(*tower_alarm_tower)) forget_alarm();
  if (tower_alarm_turns != 0 && --tower_alarm_turns < 1) forget_alarm();
  if (tower_alarm_cell < 0) return;

  const u32 beat = game_state.turn % 32;
  const Cell &cell = cell_at(PackedCell(tower_alarm_cell));
  if (cell.category & 1 << ((i32(player_tribe) + 4) & 31)) {
    // A Warrior on a tower sees it: four quick beats
    if (beat == 0 || beat == 20 || beat == 24 || beat == 28) play_sound(nullptr, tower_alarm_cue, 1);
  } else if (beat == 0 && !sound_cues[tower_alarm_cue].playing) {
    play_sound(nullptr, tower_alarm_cue, 1);
  }
}
