// Triggers: places that give something when enough people pray there, when time is up or when a script says so.
// Their Stone Heads show how far it is.
#include "ai/ai.h"
#include "buildings/buildings.h"
#include "interface/interface.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "scenery/scenery.h"
#include "sound/sound.h"
#include "tribes/tribes.h"

constexpr u16 trigger_model = 31;  // hidden
constexpr i16 turns_until_shaman_head_ends = 51;
constexpr u8 others_pray_message = 6;

/** The Stone Head in the cell of a trigger, or none. One that sinks away does not count. */
static Object *stone_head_at(const Position &place, bool on_map_only) {
  for (Object *head = stone_heads; head; head = head->next_in_list) {
    if (head->has(Flag2::dead) || head->scenery_state == SceneryState::sinks_away) continue;
    if (on_map_only && !head->has(Flag2::in_cell)) continue;
    if (head->position.point().half_cell().is_in_cell_of(place.point().half_cell())) return head;
  }
  return nullptr;
}

// 004fbfa0
GAME_FUNCTION Object *find_stone_head_in_cell(const Object *object, u8 on_map_only) {
  return stone_head_at(object->position, on_map_only);
}

static void show_head(Object &head, Drawing drawing, u16 model) {
  head.sprite = model;
  set_scenery_model(&head, u8(drawing), model);
}

static void hold_head(Object &head, u8 frame) {
  if (!head.has(RenderFlag::morph_held)) hold_animation_at(&head, frame);
}

// 004fbd20
GAME_FUNCTION void update_stone_head(const Object *trigger, Object *head, i8 has_fired, i32 anew) {
  if (!head) head = stone_head_at(trigger->position, true);
  if (!head) return;
  const TriggerPart &part = trigger->as_trigger;
  HeadLook &look = head->as_scenery.head_look;
  if (part.kind == TriggerKind::shaman_worship) {
    look = HeadLook::shaman;
    if (anew) show_head(*head, Drawing::morphing_model, 8);
    if (has_fired) run_animation_to(head, 49);
    else hold_head(*head, 1);
  } else if (part.kind == TriggerKind::angel_statue) {
    look = HeadLook::angel_statue;
    show_head(*head, Drawing::model, 157);
  } else if (part.has(TriggerFlag::gives_shot)) {
    look = HeadLook::gives_shot;
    head->sprite = 45;
    if (anew) show_head(*head, Drawing::morphing_model, 45);
    if (part.has(TriggerFlag::on)) release_animation(head);
    else hold_head(*head, 1);
  } else if (part.has(TriggerFlag::gives_knowledge)) {
    look = HeadLook::gives_knowledge;
    if (part.has(TriggerFlag::on) && part.has(TriggerFlag::someone_prays))
      show_head(*head, Drawing::morphing_model, 146);
    else show_head(*head, Drawing::model, 147);
  } else {
    look = HeadLook::other;
    head->sprite = 149;
    if (anew) show_head(*head, Drawing::morphing_model, 149);
    if (part.has(TriggerFlag::on) && part.has(TriggerFlag::someone_prays)) release_animation(head);
    else hold_head(*head, part.has(TriggerFlag::on) ? 7 : 1);
  }
}

// 004fb1d0
GAME_FUNCTION void init_trigger(Object *object) {
  TriggerPart &trigger = object->as_trigger;
  insert_in_own_cell(*object);
  place_on_ground(*object);
  enter_state(*object, GeneralState::trigger);
  set_object_model(*object, Drawing::model, trigger_model);
  object->set(Flag2::unknown_10000000);
  object->set(RenderFlag::hidden);
  trigger.reset_request = 1;
  if (object->has(Flag3::set_up)) return;
  trigger.wanted_people = 1;
  trigger.radius = 1;
  trigger.uses = 1;
  trigger.set(TriggerFlag::on);
  trigger.work_needed = 192;
  trigger.reset_request = 2;
  trigger.leader = TriggerPart::no_leader;
}

static Object *trigger_in(const Cell &cell) {
  for (Object *object = first_in(cell); object; object = next_in_cell(*object))
    if (object->is(GeneralModel::trigger)) return object;
  return nullptr;
}

// 004fbf40
GAME_FUNCTION void force_trigger(PackedCell cell) {
  if (Object *trigger = trigger_in(cell_at(cell))) trigger->as_trigger.set(TriggerFlag::forced);
}

// 004f2160
GAME_FUNCTION void remove_trigger_in_cell(u8 x, u8 y) {
  if (Object *trigger = trigger_in(cell_at(HalfCell{x, y}))) delete_object(trigger);
}

// 004fc020
GAME_FUNCTION void delete_empty_triggers() {
  for (Object *trigger = triggers, *next; trigger; trigger = next) {
    next = trigger->next_in_list;
    bool is_empty = true;
    for (ObjectId &link : trigger->as_trigger.links) {
      if (find_living(link)) is_empty = false;
      else link = ObjectId::none;
    }
    if (is_empty) delete_object(trigger);
  }
}

// 004fc290
GAME_FUNCTION u8 trigger_link_shared(const Object *trigger, ObjectId id) {
  for (const Object *other = triggers; other; other = other->next_in_list) {
    if (other == trigger) continue;
    for (const ObjectId &link : other->as_trigger.links)
      if (link == id) return true;
  }
  const Object *const linked = find(id);
  if (!linked || !linked->is(GeneralModel::trigger)) return false;
  // A trigger also counts as shared when there is another one in its cell
  return !model_may_share_cell(i16(GeneralModel::trigger), i16(Kind::general)) && same_model_in_cell(linked);
}

/** Begin anew: at the start of the level, or when the trigger can be used again. */
static void reset(Object &object) {
  TriggerPart &trigger = object.as_trigger;
  update_stone_head(&object, nullptr, 0, 0);
  if (trigger.reset_request > 1) update_stone_head(&object, nullptr, 0, trigger.has(TriggerFlag::on));
  trigger.clear(TriggerFlag::forced);
  trigger.reset_request = 0;
  trigger.work = 0;
  for (i16 &people : trigger.people_by_tribe) people = 0;
}

static void switch_on(Object &object) {
  object.as_trigger.set(TriggerFlag::on);
  object.as_trigger.reset_request = 1;
  update_stone_head(&object, nullptr, 0, 1);
}

/** Who may be counted. At some heads only a Shaman can pray. */
static bool can_worship(const Object &person, TriggerKind kind) {
  if (person.kind != Kind::person) return false;
  if (kind != TriggerKind::worship && person.person_model != PersonModel::shaman) return false;
  return !person.has(Flag4::ghost) && person.tribe != TribeId::nobody;
}

static bool is_praying(const Object &person, bool at_head) {
  if (!has_active_order(&person, u32(OrderCommand::pray))) return false;
  return (person.speed == 0 || !at_head) && person.substate != 0;
}

/** The head of a trigger. It is looked up again when it is gone. */
static Object *head_of(Object &object) {
  if (Object *head = find_living(object.as_trigger.head)) return head;
  Object *const head = stone_head_at(object.position, true);
  if (head) object.as_trigger.head = head->id;
  return head;
}

/** Count the people of each tribe in a square. The answer is one of them, or none. */
static const Object *count_people(TriggerPart &trigger, HalfCell middle, bool anybody, bool at_head) {
  const Object *last = nullptr;
  const i32 reach = trigger.radius;
  for (i32 y = -reach; y <= reach; y++) {
    for (i32 x = -reach; x <= reach; x++) {
      for (const Object *person = first_in(cell_at(middle.moved(x * 2, y * 2))); person;
           person = next_in_cell(*person)) {
        if (!can_worship(*person, trigger.kind)) continue;
        if (!anybody && !is_praying(*person, at_head)) continue;
        trigger.people_by_tribe[i32(person->tribe)]++;
        last = person;
      }
    }
  }
  return last;
}

/** Only the tribe with most people counts, the first one of two equal ones. The answer is how many it has. */
static i32 choose_leader(TriggerPart &trigger) {
  i32 most = 0;
  trigger.leader = 0;  // also when nobody is there
  for (int tribe = 0; tribe < max_tribes; tribe++) {
    if (trigger.people_by_tribe[tribe] <= most) continue;
    trigger.leader = tribe;
    most = trigger.people_by_tribe[tribe];
  }
  return most;
}

/** Tell the player once when somebody else prays. */
static void warn_player(TriggerPart &trigger, const Object &head, const Object *worshipper) {
  if (!worshipper || worshipper->tribe == player_tribe) return trigger.clear(TriggerFlag::player_was_warned);
  if (trigger.has(TriggerFlag::player_was_warned)) return;
  trigger.set(TriggerFlag::player_was_warned);
  if (has(SessionFlag2::quiet)) return;
  const i8 message = add_message(others_pray_message);
  if (message == -1) return;
  const MapPoint place = head.position.point();
  set_message_tribe(message, i8(worshipper->tribe));
  set_message_place(message, &place, head.angle);
}

/** The square with the people who pray lies before the head, not around it. */
static HalfCell place_before(const Object &head, HalfCell middle, i32 distance) {
  switch (((head.angle + 1024) & 2047) / 512) {
    case 0: return middle.moved(0, distance);
    case 1: return middle.moved(distance, 0);
    case 2: return middle.moved(0, -distance);
    default: return middle.moved(-distance, 0);
  }
}

/** Remember for some turns that several tribes were there. Nothing reads it. */
static void note_contest(TriggerPart &trigger) {
  if (trigger.contest_timer != 0) {
    trigger.contest_timer--;
    return;
  }
  i32 tribes = 0;
  for (i16 people : trigger.people_by_tribe) tribes += people != 0;
  if (tribes > 1) trigger.contest_timer = 8;
}

static void show_prayer(Object &object, bool someone_prays) {
  TriggerPart &trigger = object.as_trigger;
  if (trigger.has(TriggerFlag::someone_prays) == someone_prays) return;
  if (someone_prays) trigger.set(TriggerFlag::someone_prays);
  else trigger.clear(TriggerFlag::someone_prays);
  update_stone_head(&object, nullptr, 0, 0);
}

/** Every person who is missing slows it down a lot: with n of w people it goes on by w * w / (w - n + 1)^2. */
static bool step_work(Object &object, i32 people) {
  TriggerPart &trigger = object.as_trigger;
  const i32 wanted = trigger.wanted_people;
  if (people == 0) {
    if (trigger.work != 0) trigger.work = larger(trigger.work - wanted * wanted, 0);
    show_prayer(object, false);
    return false;
  }
  const i32 missing = wanted - smaller(people, wanted) + 1;
  const i32 goal = trigger.work_needed * (wanted * wanted);
  trigger.work += wanted * wanted / (missing * missing);
  const bool is_done = trigger.work >= goal;
  if (is_done) trigger.work = goal;
  show_prayer(object, true);
  return is_done;
}

static bool step_worship(Object &object) {
  TriggerPart &trigger = object.as_trigger;
  if (object.counter % 4 != 0) return false;
  for (i16 &people : trigger.people_by_tribe) people = 0;
  const HalfCell middle = object.position.point().half_cell();
  i32 most;
  if (trigger.work_needed == 0) {
    // It is enough to be there
    count_people(trigger, middle, true, false);
    most = choose_leader(trigger);
  } else {
    Object *const head = head_of(object);
    const HalfCell place = head ? place_before(*head, middle, trigger.radius * 2) : middle;
    const Object *const worshipper = count_people(trigger, place, false, head);
    most = choose_leader(trigger);
    if (head) {
      open_activity_panel(head);
      warn_player(trigger, *head, worshipper);
    }
  }
  note_contest(trigger);
  return step_work(object, most);
}

/** The Vault of a trigger. It is looked up again when it is gone. */
static Object *vault_of(Object &object) {
  if (Object *vault = find_living(object.as_trigger.head)) return vault;
  const ObjectId id = cell_of(object).building_id();
  if (find(id)) object.as_trigger.head = id;
  return find(id);
}

/** Whether the player's Shaman is at work in the Vault, or before its door. */
static bool shaman_learns(Object &object) {
  const Object *const shaman = tribe_of(player_tribe).shaman;
  if (!shaman || shaman->person_state != PersonState::follows_orders) return false;
  if (shaman->as_person.order_state != u8(OrderCommand::pray_at_vault)) return false;
  Object *const vault = vault_of(object);
  if (!vault) return false;
  open_activity_panel(vault);
  if (building_at_person(shaman, i8(BuildingModel::vault))) return true;
  MapPoint door;
  building_outside_point(vault, &door);
  return shaman->position.point().half_cell().is_in_cell_of(door.half_cell());
}

/** This only counts. When it is full, the order of the Shaman forces the trigger. */
static void step_vault(Object &object) {
  TriggerPart &trigger = object.as_trigger;
  trigger.leader = u8(player_tribe);
  if (object.counter % 4 != 0) return;
  const bool is_at_work = shaman_learns(object);
  trigger.people_by_tribe[i32(player_tribe)] = is_at_work;
  if (!is_at_work) trigger.work -= trigger.work != 0;
  else if (trigger.work < trigger.work_needed) trigger.work++;
}

/** Whether what the trigger waits for has come. */
static bool is_complete(Object &object) {
  TriggerPart &trigger = object.as_trigger;
  switch (trigger.kind) {
    case TriggerKind::worship:
    case TriggerKind::shaman_worship:
    case TriggerKind::angel_statue: return step_worship(object);
    case TriggerKind::turns: return ++trigger.people_by_tribe[0] >= trigger.wanted_people;
    case TriggerKind::tribe_defeated: return is_tribe_out(trigger.wanted_people);
    case TriggerKind::vault: step_vault(object); return false;
  }
  return false;
}

/** The head of a Shaman first runs to its end. Meanwhile the trigger waits. */
static bool fires_now(Object &object, bool is_ready) {
  TriggerPart &trigger = object.as_trigger;
  if (is_ready && trigger.fire_delay == 0 && trigger.kind == TriggerKind::shaman_worship) {
    trigger.fire_delay = turns_until_shaman_head_ends;
    if (Object *head = stone_head_at(object.position, true)) update_stone_head(&object, head, 1, 0);
  }
  if (trigger.fire_delay == 0) return is_ready;
  return --trigger.fire_delay < 1;
}

/** Whether there is one like it in the cell already, such as a reward that nobody has taken. */
static bool must_wait(Object &object, const Object &source) {
  if (model_may_share_cell(source.model, i16(source.kind))) return false;
  const Object *const other = same_model_in_cell(&source);
  if (!other) return false;
  if (!other->is(GeneralModel::trigger)) return true;
  switch_on(object);
  return false;
}

static bool gives_to_leader(const TriggerPart &trigger) {
  return trigger.give_to_worshippers && trigger.leader != TriggerPart::no_leader;
}

/** Make a copy of a linked object. */
static void give(Object &object, const Object &source) {
  const TriggerPart &trigger = object.as_trigger;
  const TribeId tribe = gives_to_leader(trigger) ? TribeId(trigger.leader) : source.tribe;
  Object *const copy = create_object(source.kind, source.model, u8(tribe), &source.position);
  if (!copy) return;
  copy_object_template(copy, &source);
  if (gives_to_leader(trigger)) copy->tribe = tribe;
  step_object(copy);
  if (trigger.leader == TriggerPart::no_leader) return;
  if (!copy->is(GeneralModel::reward) || copy->as_reward.automatic != 1) return;
  copy->as_reward.timer = turns_until_award;
  copy->as_reward.winner = TribeId(trigger.leader);
  copy->as_reward.hide_timer = 6;
  play_sound(nullptr, reward_cue, 1);
}

static void delete_with_links(Object &object) {
  for (const ObjectId &link : object.as_trigger.links) {
    if (link == ObjectId::none || trigger_link_shared(&object, link)) continue;
    find(link)->set(Flag3::closed);
    delete_object(find(link));
  }
  delete_object(&object);
}

/** Go off for `turns`, 0 for good. The first time it also gets harder. */
static void switch_off(Object &object, i32 turns) {
  TriggerPart &trigger = object.as_trigger;
  if (!trigger.has(TriggerFlag::was_used)) {
    trigger.set(TriggerFlag::was_used);
    trigger.work_needed += trigger.reuse_work / 4;
  }
  trigger.clear(TriggerFlag::on);
  update_stone_head(&object, nullptr, 0, 0);
  trigger.restart_timer = turns;
}

static void fire(Object &object) {
  TriggerPart &trigger = object.as_trigger;
  for (const ObjectId &link : trigger.links)
    if (link != ObjectId::none && !must_wait(object, *find(link))) give(object, *find(link));
  trigger.work = 0;
  if (trigger.uses < 0) return switch_off(object, 0);
  if (trigger.uses > 0 && --trigger.uses == 0) return delete_with_links(object);
  if (trigger.restart_delay != -1) switch_off(object, trigger.restart_delay);
}

// 004fb270
GAME_FUNCTION void step_trigger(Object *object) {
  TriggerPart &trigger = object->as_trigger;
  if (game_state.has(GameFlag::land_shaping)) return;
  if (trigger.reset_request) reset(*object);
  if (!trigger.has(TriggerFlag::on)) {
    if (trigger.restart_timer != 0 && --trigger.restart_timer == 0) switch_on(*object);
    return;
  }
  bool is_ready = is_complete(*object);
  if (trigger.has(TriggerFlag::forced)) is_ready = true;
  else if (is_ready && trigger.chance) is_ready = next_random(game_state.random) % trigger.chance == 0;
  if (fires_now(*object, is_ready)) fire(*object);
}
