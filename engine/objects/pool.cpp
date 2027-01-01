// The records of objects: who gets which one, and the lists they wait in until they are used again.
#include "buildings/buildings.h"
#include "combat/fights.h"
#include "effects/effects.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "people/people.h"
#include "records/interface.h"
#include "scenery/scenery.h"
#include "vehicles/vehicles.h"

constexpr int most_high_objects = 1100;  // then things of less importance take low numbers
constexpr int most_low_objects = 592;    // the rest of them is for buildings, plans and trees
constexpr u8 turns_dying = 3;

/** What a new level clears: explored and closed cells, buildings, plans, sites, burnt ground and marks. */
constexpr u32 passing_cell_flags = 0x04013f9c;

static bool has_low_number(const Object &object) { return u16(object.id) < first_high_object; }

static Object *&free_list_of(const Object &object) {
  return has_low_number(object) ? free_objects_low : free_objects_high;
}

static void take_out(Object *&list, Object &object) {
  (object.previous ? object.previous->next : list) = object.next;
  if (object.next) object.next->previous = object.previous;
}

static void put_in_front(Object *&list, Object &object) {
  object.previous = nullptr;
  object.next = list;
  list = &object;
  if (object.next) object.next->previous = &object;
}

static void move_between(Object &object, Object *&from, Object *&to) {
  take_out(from, object);
  put_in_front(to, object);
}

// 004ed880
HOOKABLE void number_objects() {
  for (int i = 0; i < most_objects; i++) game_state.objects[i].id = ObjectId(i);
}

// 004ed820
HOOKABLE void init_object_table() {
  first_object = first_primary_object = game_state.objects + 1;
  primary_objects_end = first_secondary_object = game_state.objects + first_short_lived;
  objects_end = secondary_objects_end = game_state.objects + most_objects;
  for (int i = 0; i < most_objects; i++) object_by_id[i] = &game_state.objects[i];
  object_by_id[0] = nullptr;
}

// 0049b640
HOOKABLE void reset_creation_args() {
  has_creation_args = 0;
  creation_args_top = creation_args_start = creation_args;
  creation_args_end = creation_args + 32;
}

/** With a crowd there are more records behind those of the original. The numbers go on there. */
static int more_object_count() { return has(SessionFlag2::crowd) ? most_in_crowd - most_objects : 0; }

static void number_more_objects() {
  for (int i = 0; i < more_object_count(); i++) {
    Object &object = more_objects()[i];
    object.id = ObjectId(most_objects + i);
    object_by_id[most_objects + i] = &object;
  }
}

static void count_record(const Object &object) {
  object_count++;
  if (has_low_number(object)) object_count_low++;
}

static void put_in_its_list(Object &object) {
  if (object.kind != Kind::none) {
    put_in_front(objects_active, object);
    count_record(object);
  } else if (object.has(Flag2::dead)) {
    put_in_front(objects_dying, object);
    count_record(object);
  } else {
    put_in_front(free_list_of(object), object);
  }
}

// 004ee300
HOOKABLE void rebuild_object_lists() {
  free_objects_high = free_objects_low = objects_active = objects_dying = nullptr;
  object_count = object_count_low = 0;
  // First, so that they are taken last
  number_more_objects();
  for (int i = 0; i < more_object_count(); i++) put_in_its_list(more_objects()[i]);
  for (Object *object = first_primary_object; object < primary_objects_end; object++) put_in_its_list(*object);
  free_secondary_objects = secondary_objects_active = nullptr;
  secondary_object_count = guard_post_count = 0;
  for (Object *object = first_secondary_object; object < secondary_objects_end; object++) {
    if (object->kind == Kind::none) {
      put_in_front(free_secondary_objects, *object);
    } else {
      put_in_front(secondary_objects_active, *object);
      secondary_object_count++;
    }
  }
}

static void clear_record(Object &object) {
  object.kind = Kind::none;
  object.clear(Flag2::dead);
}

// 004eef50
HOOKABLE void clear_objects_and_cells() {
  for (Object *object = first_object; object < objects_end; object++) clear_record(*object);
  for (int i = 0; i < more_object_count(); i++) clear_record(more_objects()[i]);
  for (Cell &cell : game_state.cells) {
    cell.object_shadow &= 0xf0;
    cell.first_object = ObjectId::none;
    cell.building = 0;
    cell.site_and_towers = 0;
    cell.territory &= 0xf0;
    cell.flags &= ~passing_cell_flags;
  }
  rebuild_object_lists();
}

/** Whether the next object gets a low number. Every second tree does. */
static bool takes_low_number(Kind kind, u8 model) {
  const ObjectClassInfo &info = object_class_info[u8(kind)];
  bool is_low = info.has(BankFlag::low);
  if (!is_low && info.has(BankFlag::asks_scenery_type) && kind == Kind::scenery) {
    const SceneryType &type = scenery_types[model];
    is_low = type.has(SceneryTypeFlag::in_low_bank);
    if (type.has(SceneryTypeFlag::alternates_banks) && ++game_state.tree_bank_toggle & 1) is_low = true;
  }
  if (is_low || object_count - object_count_low <= most_high_objects + more_object_count()) return is_low;
  if (info.has(BankFlag::low_when_high_is_full)) return object_count_low <= most_low_objects && free_objects_low;
  return info.has(BankFlag::low_when_high_is_empty) && !free_objects_high;
}

/** Nobody gets them when there is no room for the object. */
static void forget_creation_args() {
  if (!has_creation_args) return;
  creation_args_top--;
  has_creation_args = 0;
}

/** Empty a record. It keeps its number and its place in the list. */
static void wipe(Object &object) {
  Object *const previous = object.previous, *const next = object.next;
  const ObjectId id = object.id;
  object = {};
  object.previous = previous;
  object.next = next;
  object.id = id;
}

static void set_up(Object &object, Kind kind, u8 model, u8 tribe, const Position &place) {
  object.counter = game_state.class_counters[u8(kind)];
  object.kind = kind;
  object.model = model;
  object.tribe = TribeId(tribe);
  object.position = place;
}

static void begin(Object &object) {
  if (has_creation_args) {
    object.set(Flag2::has_creation_args);
    has_creation_args = 0;
  }
  init_object_type(&object);
}

// 004ed8a0
HOOKABLE Object *create_object(Kind kind, u8 model, u8 tribe, const Position *place) {
  Object *const object = takes_low_number(kind, model) ? free_objects_low : free_objects_high;
  if (object) {
    move_between(*object, free_list_of(*object), objects_active);
    wipe(*object);
    count_record(*object);
    game_state.units_allocated++;
    set_up(*object, kind, model, tribe, *place);
    if (!object_class_info[u8(kind)].has(KindFlag::keeps_counter)) game_state.class_counters[u8(kind)]++;
    object->visit_stamp = frame_counter;
    if (!create_bare_object) begin(*object);
  } else {
    forget_creation_args();
  }
  create_bare_object = 0;
  return object;
}

// 004edbd0
HOOKABLE Object *create_secondary_object(Kind kind, u8 model, u8 tribe, const Position *place) {
  Object *const object = free_secondary_objects;
  if (!object) {
    // Unlike create_object it leaves create_bare_object as it is
    forget_creation_args();
    return nullptr;
  }
  move_between(*object, free_secondary_objects, secondary_objects_active);
  wipe(*object);
  secondary_object_count++;
  set_up(*object, kind, model, tribe, *place);
  if (create_bare_object) create_bare_object = 0;
  else begin(*object);
  return object;
}

/** Numbers that stay free for more important things. */
static i32 kept_numbers(Kind kind, u8 model) {
  if (kind == Kind::effect) {
    switch (EffectModel(model)) {
      case EffectModel::dust:
      case EffectModel::splash:
      case EffectModel::hut_smoke_puff: return 20;
      case EffectModel::ground_dust: return 32;
      case EffectModel::hut_smoke: return 10;
      default: return 0;
    }
  }
  if (kind == Kind::helper) {
    if (HelperModel(model) == HelperModel::panel_figure) return 1;
    if (HelperModel(model) == HelperModel::guard_post) return 4;
  }
  return 0;
}

// 004edae0
HOOKABLE u8 secondary_pool_has_room(Kind kind, u8 model) {
  // One too many when nothing is kept. create_secondary_object then says that there is no room
  return secondary_object_count <= most_objects - first_short_lived - kept_numbers(kind, model);
}

// 00401b40
HOOKABLE void free_object(Object *object) { move_between(*object, objects_dying, free_list_of(*object)); }

// 00401ba0
HOOKABLE void unlink_object(Object *object) { move_between(*object, objects_active, objects_dying); }

// 004ed530
HOOKABLE void free_secondary_record(Object *object) {
  move_between(*object, secondary_objects_active, free_secondary_objects);
}

// 004ee190
HOOKABLE void remove_object_light(Object *object) { put_out_light(*object); }

// 004edcf0
HOOKABLE void remove_object(Object *object) {
  if (object->has(Flag2::in_cell)) leave_cell(*object);
  object->kind = Kind::none;
  object->set(Flag2::dead);
  move_between(*object, objects_active, objects_dying);
  object->counter = turns_dying;
  put_out_light(*object);
}

// 004ee1e0
HOOKABLE void free_secondary_object(Object *object) {
  if (object->has(Flag2::in_cell)) leave_cell(*object);
  secondary_object_count--;
  object->kind = Kind::none;
  move_between(*object, secondary_objects_active, free_secondary_objects);
  put_out_light(*object);
}

// 00502080
HOOKABLE void remove_beacon(Object *beacon) { remove_object(beacon); }

// Below, the original calls the steps of remove_object one by one

static void take_away(Object &object) {
  if (object.has(Flag2::in_cell)) remove_object_from_cell(&object);
  object.kind = Kind::none;
  object.set(Flag2::dead);
  unlink_object(&object);
  object.counter = turns_dying;
  remove_object_light(&object);
}

static void take_away_short_lived(Object &object) {
  if (object.has(Flag2::in_cell)) remove_object_from_cell(&object);
  secondary_object_count--;
  object.kind = Kind::none;
  free_secondary_record(&object);
  remove_object_light(&object);
}

/** All who sit in it get out first. */
static void delete_vehicle(Object &vehicle) {
  MapPoint exit;
  find_vehicle_exit(&vehicle, &exit);
  while (vehicle.as_vehicle.passenger_count) launch_vehicle_person(&vehicle, nullptr, &exit);
  take_away(vehicle);
}

/** The first picture that floats above a site and shows the same reward. */
static Object *picture_of(const Object &reward) {
  for (Object *object = objects_active; object; object = object->next)
    if (object->is(GeneralModel::reward_picture) && object->as_reward_picture.kind == reward.as_reward.kind &&
        object->as_reward_picture.model == reward.as_reward.model)
      return object;
  return nullptr;
}

static void delete_general_object(Object &object) {
  switch (object.general_model) {
    case GeneralModel::reward:
      if (Object *picture = picture_of(object)) delete_object(picture);
      if (Object *glow = find_living(object.as_reward.glow)) take_away(*glow);
      break;
    case GeneralModel::reward_picture:
      if (Object *glow = find_living(object.as_reward_picture.glow)) take_away(*glow);
      break;
    case GeneralModel::trigger:
      if (interface_state == Screen::angel_hole) break;
      while (Object *head = find_stone_head_in_cell(&object, 0)) remove_scenery(head);
      break;
    default: break;
  }
  take_away(object);
}

/** The halo around the balls of a Firestorm does not go. It fades. */
static void fade_halo(Object &halo) {
  halo.as_effect.life = 16;
  set_picture(halo, u8(Drawing::fading_halo), 0x559);
}

/** Pictures of a flash that changes the colours of the whole screen. */
static bool changes_palette(const Object &flash) { return flash.sprite == 0x21 || flash.sprite == 0x551; }

static void delete_effect(Object &effect) {
  switch (effect.effect_model) {
    case EffectModel::dust:
    case EffectModel::ground_dust:
    case EffectModel::sparkle:
    case EffectModel::splash:
    case EffectModel::hut_smoke:
    case EffectModel::hut_smoke_puff:
      if (first_secondary_object <= &effect && &effect <= secondary_objects_end) return take_away_short_lived(effect);
      break;
    case EffectModel::spark_sphere: return remove_spark_sphere(&effect);
    case EffectModel::swarm: return remove_swarm(&effect);
    case EffectModel::fireball_halo: return fade_halo(effect);
    case EffectModel::flash:
      if (changes_palette(effect)) {
        pal0_mem_2_size = 16;
        set(LevelFlag1::palette_changed);
      }
      break;
    default: break;
  }
  take_away(effect);
}

static void delete_helper(Object &helper) {
  switch (helper.helper_model) {
    case HelperModel::beacon: return remove_beacon(&helper);
    case HelperModel::panel_figure: return take_away_short_lived(helper);
    case HelperModel::fight: return end_fight(&helper);
    case HelperModel::guard_post: return free_guard_post(&helper);
    default: return take_away(helper);
  }
}

// 004ef180
HOOKABLE void delete_object(Object *object) {
  switch (object->kind) {
    case Kind::none: return;
    case Kind::person: return remove_person(object);
    case Kind::building: return destroy_building(object);
    case Kind::creature: return remove_creature(object);
    case Kind::vehicle: return delete_vehicle(*object);
    case Kind::scenery: return remove_scenery(object);
    case Kind::general: return delete_general_object(*object);
    case Kind::effect: return delete_effect(*object);
    case Kind::plan: return remove_building_plan(object);
    case Kind::helper: return delete_helper(*object);
    default: return take_away(*object);
  }
}
