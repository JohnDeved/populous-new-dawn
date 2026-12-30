// Stone Heads that rise and sink, and the stones around the place where a Shaman returns.
#include "buildings/buildings.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "scenery/scenery.h"
#include "sound/sound.h"
#include "world/world.h"

constexpr u16 rumble_sound = 0x9f;
constexpr u16 stone_sinks_sound = 0xc5;
constexpr u16 worship_sound = 0xc1;
constexpr u8 morphing_draw_type = 4;

// 004a8860
HOOKABLE void init_head_motion(Object *head) {
  SceneryPart &part = head->as_scenery;
  const SceneryType &type = type_of_scenery(*head);
  head->substate = 0;
  if (part.head_look == HeadLook::angel_statue) {
    part.burn_timer = 128;  // it waits before it moves
  } else {
    head->set(Flag3::raises_dust);
    part.burn_timer = 0;
  }
  const bool rises = head->scenery_state == SceneryState::rises;
  part.growth = rises ? -type.sink_step : type.sink_step;
  part.head_offset = rises ? depth_of(*head) : 0;
  const i16 ground = calc_point_height(head->position.x, head->position.y);
  head->position.height = part.head_offset + ground;
}

/** Until it has stopped nothing else can change its state. */
static void end_motion(Object &head) {
  head.clear(Flag3::raises_dust);
  head.clear(Flag2::state_is_locked);
}

// 004a8950
HOOKABLE void step_head_motion(Object *head) {
  SceneryPart &part = head->as_scenery;
  const bool rises = head->scenery_state == SceneryState::rises;
  if (head->substate == 0) {
    init_head_motion(head);
    head->substate++;
    head->set(Flag2::state_is_locked);
  }
  if (part.burn_timer != 0) {
    if (--part.burn_timer > 0) return;
    head->set(Flag3::raises_dust);
    part.burn_timer = 0;
    return;
  }
  if (head->counter % 32 == 0) play_sound(head, rumble_sound, 0);
  if (head->counter % 32 == 0) hit_around_head(head, true);
  part.head_offset += part.growth;
  if (rises && part.head_offset >= 0) {
    part.head_offset = 0;
    end_motion(*head);
    hit_around_head(head, false);
    enter_state(*head, type_of_scenery(*head).first_state);
  } else if (!rises && part.head_offset <= depth_of(*head)) {
    end_motion(*head);
    return remove_scenery(head);
  }
  const i16 ground = calc_point_height(head->position.x, head->position.y);
  head->position.height = part.head_offset + ground;
}

/** Nothing stands where a Head comes up. */
static void clear_cell(const Cell &cell) {
  for (Object *object = first_in(cell); object; object = next_in_cell(*object)) {
    if (object->kind != Kind::scenery || object->scenery_model == SceneryModel::log) continue;
    if (object->as_scenery.has(SceneryFlag::burning)) continue;
    if (type_of_scenery(*object).has(SceneryTypeFlag::burns)) ignite_scenery(object, false, 0);
  }
}

// 004a9030
HOOKABLE void hit_around_head(const Object *head, i8 is_moving) {
  constexpr i8 around[9][2] = {{-2, 2}, {0, 2}, {2, 2}, {2, 0}, {2, -2}, {0, -2}, {-2, -2}, {-2, 0}, {0, 0}};
  const HalfCell middle = head->position.point().half_cell().corner();
  for (const auto &offset : around) {
    const Cell &cell = cell_at(middle.moved(offset[0], offset[1]));
    if (Object *const building = find_living(cell.building_id())) {
      const u16 damage = type_of_building(*building).damage_per_log;
      if (cell.has(CellFlag::building)) damage_building(building, is_moving ? damage / 4 : damage, -1);
      else if (!is_moving) remove_building_plan(building);
    }
    if (!is_moving) clear_cell(cell);
  }
}

// 004a8ed0
HOOKABLE void level_cell_ground(const Object *head) {
  const HalfCell place = head->position.point().half_cell().corner();
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(place);
  const i32 height = larger((own + plus_y + plus_xy + plus_x) / 4, 1);
  cell_at(place).height = height;
  cell_at(place.moved(0, 2)).height = height;
  cell_at(place.moved(2, 2)).height = height;
  cell_at(place.moved(2, 0)).height = height;
}

/** When the animation begins to move, make a sound. */
static void sound_at_worship(const Object &head) {
  const Morph &morph = morphs[head.morph];
  const i32 step = (u16(head.frame_time) >> 2) % morph.steps();
  const i32 begin = morph.parts[1].first;
  if (step == begin || (step > begin && !head.has(Flag4::makes_sound))) play_sound(&head, worship_sound, 0);
}

// 004a8b00
HOOKABLE void step_worship_head(Object *head) {
  const bool is_head = head->scenery_model == SceneryModel::stone_head;
  if (head->has(Flag2::ground_changed)) {
    head->clear(Flag2::ground_changed);
    if (head->reaction_timer > 8) head->reaction_timer = 0;
    if (is_head) {
      level_cell_ground(head);
      queue_terrain_update(u32(head->position.point().half_cell().corner().packed()), 3, 1);
    }
    place_on_ground(*head);
    sink_without_ground(*head);
  }
  if (!is_head) return;
  if (head->reaction_duration != 0 && --head->reaction_duration == 0) head->reaction_timer = 0;
  if (head->draw_type == morphing_draw_type && head->as_scenery.head_look != HeadLook::shaman &&
      !is_animation_held(head))
    sound_at_worship(*head);
}

// 004a8e70
HOOKABLE void worship_approach_point(const Object *head, Position *point) {
  const MapPoint middle = centre_of_cell(head->position.point().half_cell());
  point->x = middle.x;
  point->y = middle.y;
  const i32 quarter = i16(head->angle) / 512;
  move_by_angle(point, ((quarter + 2) & 3) * 512, cell_size);  // at its back
}

// 004a7d80
HOOKABLE void init_reincarnation_stone(Object *stone) {
  const MapPoint start = tribe_of(stone->tribe).start.point();
  enter_state(*stone, SceneryState::reincarnation_stone);
  MapPoint place = stone->position.point();
  insert_object_in_cell(stone, &place);
  place = centre_of_cell(place.half_cell());
  stone->position.x = place.x;
  stone->position.y = place.y;
  const SceneryType &type = type_of_scenery(*stone);
  set_scenery_model(stone, type.draw_type, type.model);
  stone->angle = direction_to(start, place);
  stone->set(Flag2::has_shadow);
  refresh_scenery_shadow(stone);
  stone->stone_substate = StoneStep::rises;
  stone->set(Flag2::step_begins);
  step_reincarnation_stone(stone);
}

/** Dust that leaves out the beginning of its animation. */
static Object *raise_dust(const Object &stone) {
  Object *const dust = create_object(Kind::effect, u8(EffectModel::ground_dust), u8(stone.tribe), &stone.position);
  if (!dust) return nullptr;
  const DrawType &type = draw_types[dust->draw_type];
  dust->frame_time += type.frame_count * 4 - type.step;
  return dust;
}

static void begin_rise(Object &stone) {
  moved_stone_count++;
  if (moved_stone_count % 2 != 0) play_sound(&stone, rumble_sound, 0);
  stone.clear(Flag2::step_begins);
  place_on_ground(stone);
  stone.position.height -= 256;
  stone.as_scenery.pitch = 256;
  stone.as_scenery.growth = 16;
  raise_dust(stone);
}

static void begin_sink(Object &stone) {
  play_sound(&stone, stone_sinks_sound, 0);
  stone.clear(Flag2::step_begins);
  place_on_ground(stone);
  stone.as_scenery.growth = 32;
  if (Object *const dust = raise_dust(stone)) dust->as_effect.life *= 2;
}

// 004a7eb0
HOOKABLE void step_reincarnation_stone(Object *stone) {
  SceneryPart &part = stone->as_scenery;
  switch (stone->stone_substate) {
    case StoneStep::stands:
      if (!stone->has(Flag2::ground_changed)) return;
      place_on_ground(*stone);
      stone->clear(Flag2::ground_changed);
      return;
    case StoneStep::rises:
      if (stone->has(Flag2::step_begins)) begin_rise(*stone);
      if (part.pitch != 0) part.pitch -= 32;
      stone->position.height += 16;
      if (--part.growth != 0) return;
      stone->stone_substate = StoneStep::stands;
      stone->set(Flag2::ground_changed);
      stone->set(Flag2::step_begins);
      return;
    case StoneStep::sinks:
      if (stone->has(Flag2::step_begins)) begin_sink(*stone);
      if (u16(part.pitch) < 256) part.pitch += 16;  // no sign: a negative one stays
      stone->position.height -= 8;
      if (--part.growth == 0) delete_object(stone);
      return;
  }
}
