// Who has won and who has lost.
#include "interface/interface.h"
#include "level/level.h"
#include "objects/objects.h"
#include "people/people.h"
#include "tribes/tribes.h"
#include "world/world.h"

constexpr i32 last_defeat_turn = 96;
constexpr u32 all_input = 1;
constexpr u16 start_level_command = 0x4a;
constexpr u32 star_map_level = 0x36;

/** In the level, and not beaten. */
static bool lives(const Tribe &tribe) { return tribe.active && tribe.defeat_timer == 0; }

// 0041b5e0
GAME_FUNCTION i32 count_living_tribes() {
  i32 count = 0;
  for (const Tribe &tribe : game_state.tribes)
    if (lives(tribe)) count++;
  return count;
}

// 004194b0
GAME_FUNCTION u8 is_tribe_being_defeated(i32 tribe) {
  const Tribe &one = tribe_at(tribe);
  return one.active && one.defeat_timer != 0 && one.defeat_timer < last_defeat_turn;
}

// 00419480
GAME_FUNCTION i8 is_tribe_out(i32 tribe) {
  return !tribe_at(tribe).active || tribe_at(tribe).defeat_timer > last_defeat_turn;
}

// 004194f0
GAME_FUNCTION void clear_outcome() { clear(SessionFlag::over); }

/** Won or lost, for the local player. The loser of a network game may look at the whole map. */
static void show_result(SessionFlag result) {
  clear(SessionFlag::over);
  set(result);
  if (result == SessionFlag::lost && has(SessionFlag::network_game)) reveal_cells(1, PackedCell{});
  unlock_input(all_input);
}

static void celebrate(const Tribe &tribe) {
  for (Object *person = tribe.people; person; person = person->next_in_list)
    if (person->person_model != PersonModel::angel) change_state(*person, PersonState::celebrates);
}

/** A tribe without people is beaten, whatever still stands. */
static void beat(i32 number) {
  game_state.tribes[number].defeat_timer = 1;
  if (i32(player_tribe) == number) {
    begin_result_camera(TribeId(number));
    show_result(SessionFlag::lost);
  }
  defeat_tribe(number);
}

static void win_network_game(i32 number) {
  Tribe &tribe = game_state.tribes[number];
  if (!tribe.has(TribeFlag2::has_celebrated)) {
    tribe.set(TribeFlag2::has_celebrated);
    celebrate(tribe);
  }
  if (i32(player_tribe) == number && !has(SessionFlag::over)) show_result(SessionFlag::won);
}

/** Whether each of the living tribes counts all others as allies. */
static bool all_are_allied() {
  for (i32 one = 0; one < max_tribes; one++)
    for (i32 other = one + 1; other < max_tribes; other++) {
      if (!lives(game_state.tribes[one]) || !lives(game_state.tribes[other])) continue;
      if (!has_ally(TribeId(one), TribeId(other)) || !has_ally(TribeId(other), TribeId(one))) return false;
    }
  return true;
}

/** The last tribe wins, or all together when they are allies. */
static void check_network_game() {
  i32 living = 0, last = -1;
  for (i32 number = 0; number < max_tribes; number++) {
    const Tribe &tribe = game_state.tribes[number];
    if (!lives(tribe)) continue;
    if (tribe.people_count == 0) {
      beat(number);
    } else {
      living++;
      last = number;
    }
  }
  bool win_together = false;
  if (living < 2) {
    if (last != -1) win_network_game(last);
  } else {
    win_together = all_are_allied();
    for (i32 number = 0; win_together && number < max_tribes; number++)
      if (lives(game_state.tribes[number])) win_network_game(number);
  }
  send_network_result(win_together, living);
}

static void lose_mission() {
  Tribe &player = tribe_of(player_tribe);
  if (player.has(TribeFlag::lost_by_script)) {
    for (Object *person = player.people; person; person = person->next_in_list) {
      person->clear(Flag3::has_shield);
      person->clear(Flag3::bloodlust);
      damage_person(person, -1, person->as_person.life, true);
    }
  }
  player.defeat_timer++;
  show_result(SessionFlag::lost);
  begin_result_camera(player_tribe);
  defeat_tribe(u8(player_tribe));
}

static void check_victory() {
  bool all_are_beaten = true, has_beaten_one = false;
  for (i32 number = 1; number < game_state.tribe_count; number++) {
    Tribe &tribe = game_state.tribes[number];
    if (tribe.defeat_timer != 0) continue;
    if (tribe.people_count != 0) {
      all_are_beaten = false;
      continue;
    }
    has_beaten_one = true;
    tribe.defeat_timer = 1;
    defeat_tribe(number);
    add_tribe_statistic(player_tribe, Statistic::tribes_defeated, 1);
  }
  const Tribe &player = tribe_of(player_tribe);
  if (!all_are_beaten && !player.has(TribeFlag::won_by_script)) return;
  if (!has(SessionFlag::won)) celebrate(player);
  show_result(SessionFlag::won);
  if (has_beaten_one) begin_result_camera(TribeId(last_defeated_tribe));
  game_state.level_result |= 1;
  store_level_in_campaign(level_number - 1);
}

// 00418e30
GAME_FUNCTION void process_outcome() {
  if (game_state.turn % 16 != 0 || game_state.turn < 17) return;
  for (Tribe &tribe : game_state.tribes)
    if (tribe.active && tribe.defeat_timer != 0 && tribe.defeat_timer < last_defeat_turn) tribe.defeat_timer += 16;
  if (has(SessionFlag::network_game)) return check_network_game();
  const Tribe &player = tribe_of(player_tribe);
  if (player.defeat_timer != 0) return;
  if (player.people_count == 0 || player.has(TribeFlag::lost_by_script)) lose_mission();
  else check_victory();
}

// 00419510
GAME_FUNCTION void refresh_result_flags() {
  clear(SessionFlag::over);
  i32 living = 0, last = -1;
  for (i32 number = 0; number < max_tribes; number++) {
    const Tribe &tribe = game_state.tribes[number];
    if (lives(tribe) && tribe.people_count != 0) {
      living++;
      last = number;
    } else if (i32(player_tribe) == number) {
      show_result(SessionFlag::lost);
    }
  }
  const bool has_won = living < 2 ? last == i32(player_tribe) : all_are_allied() && lives(tribe_of(player_tribe));
  if (last != -1 && has_won) show_result(SessionFlag::won);
}

// 0041b8b0
GAME_FUNCTION void defeat_tribe(u8 tribe) {
  const TribeId number = TribeId(tribe);
  last_defeated_tribe = tribe;
  if (game_state.turn > 32) sky_flash_counter = 20;
  if (!tribe_of(number).has(TribeFlag::no_reincarnation)) {
    const Position nowhere{0, 0, 0};
    give_creation_args(i32(number));
    create_object(Kind::effect, u8(EffectModel::sink_stones), tribe, &nowhere);
    const MapPoint site = tribe_of(number).start.point();
    mark_reincarnation_site(&site, TribeId::nobody, false);
  }
  Object *next;
  for (Object *object = objects_active; object; object = next) {
    next = object->next;
    if (object->tribe != number) continue;
    if (object->kind == Kind::building) {
      // They fall in 16 steps, by their numbers
      object->as_building.set(BuildingFlag::self_destructs);
      object->as_building.damage = type_of_building(*object).damage_per_log - u16(object->id) % 16 * 16;
    } else if (is_shamans_body(*object) || (object->kind == Kind::person && object->has(Flag4::ghost))) {
      delete_object(object);
    } else if (object->kind == Kind::person && object->person_model == PersonModel::angel) {
      object->as_person.life = 2;
    }
  }
}

// 0041b4f0
GAME_FUNCTION void leave_result() {
  if (has(SessionFlag::network_game)) {
    set(SessionFlag::leaves_result);
    return;
  }
  set(LoadFlag::leaves_result);
  set_tribe_command(u8(player_tribe), start_level_command, star_map_level, 0);
}
