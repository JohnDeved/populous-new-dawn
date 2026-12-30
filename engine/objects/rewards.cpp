// Rewards: how they float above their site, and how a tribe gets them.
#include "ai/ai.h"
#include "buildings/buildings.h"
#include "interface/interface.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "sound/sound.h"
#include "spells/spells.h"
#include "tribes/tribes.h"

constexpr i16 height_over_site = 800;
constexpr i16 glow_below_picture = 80;
constexpr u16 glow_sprite = 0x589;
constexpr i8 vault_picture_socket = 1;

/** At the socket of a Vault, before the door of other buildings, else where the object is. */
static i16 display_point(const Object &object, MapPoint *point) {
  const Cell &cell = cell_of(object);
  MapPoint place = object.position.point();
  i32 height = height_over_site;
  if (cell.building_id() != ObjectId::none) {
    const Object *const building = find(cell.building_id());
    if (cell.has(CellFlag::building) && building->building_model == BuildingModel::vault) {
      Position socket;
      height = building_socket_point(building, vault_picture_socket, &socket);
      place = socket.point();
    } else if (building->kind == Kind::plan) {
      building_plan_outside_point(building, &place);
    } else {
      building_outside_point(building, &place);
    }
  }
  *point = place;
  return height;
}

// 004fc790
HOOKABLE i16 reward_display_point(const Object *object, MapPoint *point) { return display_point(*object, point); }

static void move_to_display_point(Object &object) {
  MapPoint point;
  const i16 height = display_point(object, &point);
  const Position to = {point.x, point.y, 0};
  move_object(&object, &to);
  place_on_ground(object);
  object.position.height += height;
}

static void show_reward(Object &object, RewardKind kind, i32 model) {
  switch (kind) {
    case RewardKind::building: return set_object_model(object, Drawing::sprite, building_types[model].reward_sprite);
    case RewardKind::mana: return set_object_model(object, Drawing::sprite, mana_reward_sprite);
    case RewardKind::spell: return set_object_model(object, Drawing::sprite, spell_table[model].reward_sprite);
  }
}

static Object *make_glow(const Position &place) {
  Object *const glow = create_object(Kind::general, u8(GeneralModel::picture), u8(TribeId::nobody), &place);
  if (!glow) return nullptr;
  set_object_model(*glow, Drawing::reward_glow, glow_sprite);
  glow->set(Flag3::has_depth_bias);
  glow->morph = 1;
  add_terrain_light(glow, 4, 4, 0);
  return glow;
}

/** Put the glow under a picture. The first time it is made. */
static void place_glow(const Object &picture, ObjectId &id) {
  Object *const glow = id == ObjectId::none ? make_glow(picture.position) : find_living(id);
  if (!glow) return;
  id = glow->id;
  glow->position.height = picture.position.height - glow_below_picture;
}

// 004faaf0
HOOKABLE void init_reward(Object *object) {
  RewardPart &reward = object->as_reward;
  const CreationArgs *const given = take_creation_args(*object);
  if (given) {
    reward.kind = RewardKind(given->values[0]);
    reward.model = given->values[1];
    reward.mode = RewardMode(given->values[2]);
    reward.automatic = given->values[3];
  } else if (!object->has(Flag3::set_up)) {
    reward.kind = RewardKind::spell;
    reward.model = i32(SpellModel::lightning);
    reward.mode = RewardMode::one_shot;
    reward.automatic = 0;
  }
  object->tribe = TribeId::nobody;
  object->substate = 0;
  enter_state(*object, GeneralState::reward);
  insert_in_own_cell(*object);
  move_to_display_point(*object);
  show_reward(*object, reward.kind, reward.model);
  object->set(RenderFlag::casts_shadow);
  object->set(RenderFlag::can_be_picked);
}

// 004fc570
HOOKABLE void step_reward_picture(Object *picture) {
  if (picture->substate == 0) {
    picture->substate = 1;
    show_reward(*picture, picture->as_reward_picture.kind, picture->as_reward_picture.model);
    picture->set(RenderFlag::casts_shadow);
    picture->clear(RenderFlag::hidden);
    picture->clear(RenderFlag::can_be_picked);
    move_to_display_point(*picture);
    place_glow(*picture, picture->as_reward_picture.glow);
  }
  if (picture->has(Flag2::ground_changed)) {
    picture->clear(Flag2::ground_changed);
    picture->substate = 0;
  }
}

/** The first one in the cell of a reward who came to take it. */
static const Object *taker_of(const Object &reward) {
  for (const Object *person = first_in(cell_of(reward)); person; person = next_in_cell(*person))
    if (person->kind == Kind::person && person->tribe != TribeId::nobody && !person->has(Flag4::ghost) &&
        has_active_order(person, u32(OrderCommand::take_gift)))
      return person;
  return nullptr;
}

static void hide_reward(Object &reward) {
  reward.set(RenderFlag::hidden);
  if (reward.as_reward.winner == player_tribe) start_reward_flight(&reward);
  Object *const glow = find_living(reward.as_reward.glow);
  if (!glow) return;
  reward.as_reward.glow = ObjectId::none;
  remove_object(glow);
}

static void award_building(const RewardPart &reward) {
  if (reward.mode == RewardMode::one_shot) allow_building_once(reward.model, u8(reward.winner), 1);
  else allow_building(reward.model, u8(reward.winner));
}

static void award_mana(const RewardPart &reward) {
  Tribe &winner = tribe_at(u8(reward.winner));
  add_slow_mana(reward.winner, reward.mana);
  winner.mana_release_delay = 0;
}

static void award_spell(const RewardPart &reward) {
  if (spell_table[reward.model].kind == SpellKind::special) set_special_spell(reward.model);
  if (reward.mode == RewardMode::one_shot) {
    add_to_spell_stock(reward.model, u8(reward.winner), 1);
    add_spell_gift(u8(reward.winner), reward.model);
  } else {
    enable_spell(reward.model, u8(reward.winner));
    add_to_spell_stock(reward.model, u8(reward.winner), 1);
  }
}

/** No level has a reward of another kind. The original counts a lasting one of those under a number left by chance. */
static void award(const RewardPart &reward) {
  switch (reward.kind) {
    case RewardKind::mana: return award_mana(reward);
    case RewardKind::building:
      award_building(reward);
      if (reward.mode == RewardMode::lasting)
        count_permanent_reward(reward.winner, Statistic::buildings_taught, reward.model);
      return;
    case RewardKind::spell:
      award_spell(reward);
      if (reward.mode == RewardMode::lasting)
        count_permanent_reward(reward.winner, Statistic::spells_taught, reward.model);
      return;
  }
}

// 004facf0
HOOKABLE void deliver_reward(Object *object) {
  RewardPart &reward = object->as_reward;
  if (object->has(Flag2::ground_changed)) {
    object->clear(Flag2::ground_changed);
    object->substate = 0;
  }
  if (object->substate == 0) {
    object->substate = 1;
    show_reward(*object, reward.kind, reward.model);
    object->set(RenderFlag::casts_shadow);
    object->set(RenderFlag::can_be_picked);
    object->clear(RenderFlag::hidden);
    move_to_display_point(*object);
    place_glow(*object, reward.glow);
  }
  if (reward.timer == 0) {
    if (object->counter % 4 != 0) return;
    const Object *const taker = taker_of(*object);
    if (!taker) return;
    reward.winner = taker->tribe;
    reward.timer = turns_until_award;
    reward.hide_timer = 6;  // only a mod that changes play_sound sees this
    play_sound(nullptr, reward_cue, 1);
    reward.hide_timer = 1;
    return;
  }
  if (reward.hide_timer != 0 && --reward.hide_timer == 0) hide_reward(*object);
  // The flight of the picture to the panel may have set the timer to 1 in the meantime
  if (--reward.timer > 0) return;
  award(reward);
  delete_object(object);
}
