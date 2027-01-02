// One turn of the game.
#include "ai/ai.h"
#include "buildings/buildings.h"
#include "combat/fights.h"
#include "effects/effects.h"
#include "interface/interface.h"
#include "level/level.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "paths/paths.h"
#include "paths/wood.h"
#include "people/people.h"
#include "sound/sound.h"
#include "tribes/tribes.h"

/** In a match: from this number everybody gets his own ones. */
static u32 own_random;

static bool has_own_random() { return has(SessionFlag::network_game) && has(SessionFlag2::improved); }

/**
 * In the original all draw from one row of random numbers, so one more draw gives everybody after it another number. A
 * match plays ahead before it knows all orders, and with each order that came late all people would do something else.
 * There each object has numbers of its own in each turn. `who` is none for all that is no object.
 */
static void give_own_random(ObjectId who) {
  if (!has_own_random()) return;
  u32 number = own_random ^ u32(who) * 0x27d4eb2f;
  number = (number ^ number >> 16) * 0x85ebca6b;
  number = (number ^ number >> 13) * 0xc2b2ae35;
  game_state.random = number ^ number >> 16;
}

/** Another part of the turn: who takes a second step there does not draw the same numbers again. */
static void go_on_with_random() {
  if (!has_own_random()) return;
  next_random(own_random);
  give_own_random(ObjectId::none);
}

static void clear_queued(Object *first) {
  for (Object *object = first; object; object = object->next) object->clear(RenderFlag::queued);
}

// 004eca90
HOOKABLE void clear_queued_flags() {
  clear_queued(objects_active);
  clear_queued(secondary_objects_active);
}

static void clear_counters() {
  combat_mood = 0;
  attack_alert = 0;
  for (int i = 0; i < game_state.tribes_in_level; i++)
    if (game_state.tribes[i].loss_timer) game_state.tribes[i].loss_timer--;
  for (i16 &searches : game_state.path_searches_of_tribe) searches = 0;
  all_person_path_searches += person_path_searches;
  all_path_attempts += path_attempts;
  all_paths_too_long += paths_too_long;
  person_path_searches = path_attempts = path_obstacles_met = path_steps_taken = paths_too_long = 0;
}

static void step_formations() {
  for (Tribe &tribe : game_state.tribes) {
    for (Object *formation = tribe.formations, *next; formation; formation = next) {
      next = formation->next_in_list;
      if (formation->kind == Kind::none) continue;
      give_own_random(formation->id);
      step_marching_formation(formation);
    }
  }
}

/** Only the first fight of the player's people in a turn gives an alert. */
static void raise_alert(const Object &fight) {
  if (attack_alert) return;
  if (fight.as_fight.tribe_a != player_tribe && fight.as_fight.tribe_b != player_tribe) return;
  attack_alert = 1;
  const MapPoint place = fight.position.point();
  attack_alert_cell = PackedCell(anchor_to_cell(&place));
  tribe_of(player_tribe).set(TribeFlag::was_attacked);
}

static void step_fights() {
  for (Object *encounter = melee_encounters, *next; encounter; encounter = next) {
    next = encounter->next_in_list;
    give_own_random(encounter->id);
    step_melee_encounter(encounter);
  }
  update_fight_sounds(nullptr);
  for (Object *fight = fights, *next; fight; fight = next) {
    next = fight->next_in_list;
    raise_alert(*fight);
    give_own_random(fight->id);
    step_fight(fight);
    update_fight_sounds(fight);
  }
  update_fight_sounds(reinterpret_cast<const Object *>(1));
}

/**
 * An object that is made meanwhile comes in front, so it waits for the next turn. Only so many take their step: the next
 * one comes back.
 */
static Object *step_objects(Object *object, i32 many) {
  set(LevelFlag1::early_visit);
  for (Object *next; object && many > 0; object = next, many--) {
    next = object->next;
    if (object->state == 0) continue;
    object->counter++;
    give_own_random(object->id);
    step_object(object);
  }
  clear(LevelFlag1::early_visit);
  return object;
}

static void step_late_objects() {
  for (Object *object = late_step_objects, *next; object; object = next) {
    next = object->next_in_list;
    give_own_random(object->id);
    switch (object->kind) {
      case Kind::building: step_building(object); break;
      case Kind::effect: step_rising_island(object); break;
      case Kind::shot: step_firewarrior_shot(object); break;
      case Kind::helper: scan_order_area(object); break;
      default: break;
    }
  }
}

static void step_short_lived_objects() {
  for (Object *object = secondary_objects_active, *next; object; object = next) {
    next = object->next;
    object->counter++;
    give_own_random(object->id);
    step_object(object);
  }
}

/** Records of dead objects wait three turns. Until then numbers of them lead to a dead object and not to a new one. */
static void free_dead_objects() {
  for (Object *object = objects_dying, *next; object; object = next) {
    next = object->next;
    if (--object->counter != 0) continue;
    object->clear(Flag2::dead);
    free_object(object);
    object_count--;
    if (u16(object->id) < first_high_object) object_count_low--;
  }
}

static void forget_dead_portrait() {
  if (game_state.portrait_person == ObjectId::none) return;
  const Object *const person = find(game_state.portrait_person);
  if (!person || person->kind != Kind::person || person->as_person.life <= 0)
    game_state.portrait_person = ObjectId::none;
}

/** What comes before the steps of the objects. False in a pause. */
static bool begins() {
  if (has(SessionFlag::paused)) {
    // The original does not call clear_queued_flags here
    clear_queued(objects_active);
    clear_queued(secondary_objects_active);
    return false;
  }
  game_state.turn++;
  if (has_own_random()) own_random = game_state.random;
  clear_counters();
  if (!has(LoadFlag::front_end) && !game_state.has(GameFlag::land_shaping)) {
    process_outcome();
    check_level_objectives();
  }
  empty_41b230();
  cancel_invalid_orders();
  step_wood_searches();
  step_landing_reservations();
  step_formations();
  step_fights();
  go_on_with_random();
  return true;
}

static void ends() {
  go_on_with_random();
  step_late_objects();
  go_on_with_random();
  step_guard_orders();
  step_shaman_guards();
  step_short_lived_objects();
  go_on_with_random();
  recount_tribes();
  update_terrain_lights();
  free_dead_objects();
  validate_info_panels();
  if (game_state.tower_coverage_dirty) {
    mark_tower_coverage(game_state.tower_coverage_dirty);
    game_state.tower_coverage_dirty = 0;
  }
  delete_empty_triggers();
  forget_dead_portrait();
  step_forced_attacks();
  process_terrain_updates();
  autosave();
  step_tower_alarm();
  age_failed_routes();
  step_burnt_ground();
  distribute_all_mana();
  step_land_shaping();
  note_follower_tasks();
  if (combat_mood_receiver) *reinterpret_cast<u32 *>(combat_mood_receiver + 8) = combat_mood;
}

// 004ec6f0
HOOKABLE void main_loop_inner() {
  if (!begins()) return;
  step_objects(objects_active, most_in_crowd);
  ends();
}

#ifdef __wasm__  // the judge has no address for them
static Object *play_part(Object *next, i32 many) {
  next = step_objects(next, many);
  if (!next) ends();
  return next;
}

/**
 * Ours, for a crowd: the same turn in parts, so that no picture has to wait for all of it. So many objects take their
 * step. Who comes next is the answer, or nobody at the end of the turn.
 */
Object *go_on_with_turn(Object *next, i32 many) {
  // Somebody else has deleted him between two parts. The rest waits for the next turn
  if (next && (next->kind == Kind::none || next->has(Flag2::dead))) next = nullptr;
  // Who has had his step goes on with his animation in the same picture (`visit_stamp`). That of this picture is over
  // already, so these belong to the next one
  frame_counter++;
  next = play_part(next, many);
  frame_counter--;
  return next;
}
Object *begin_turn(i32 many) { return begins() ? play_part(objects_active, many) : nullptr; }
#endif
