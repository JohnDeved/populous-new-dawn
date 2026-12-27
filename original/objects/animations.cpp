// The pictures of objects: which one, and when the next one comes. Rules wait for some of them.
#include "draw/draw.h"
#include "objects/objects.h"
#include "records/state.h"

// 004ee700
GAME_FUNCTION void set_object_model(u16 *picture, u8 draw_type, u16 sprite) {
  u8 *const record = reinterpret_cast<u8 *>(picture) - offsetof(Object, sprite);
  set_picture(*reinterpret_cast<Object *>(record), draw_type, sprite);
}

// 0040cbd0
GAME_FUNCTION void hold_animation(Object *object) {
  object->set(RenderFlag::morph_held);
  object->clear(RenderFlag::morph_runs_on);
}

// 0040cb90
GAME_FUNCTION void hold_animation_at(Object *object, u8 frame) {
  object->as_drawn_model.held_frame = frame;
  object->set(RenderFlag::morph_held);
  object->clear(RenderFlag::morph_runs_on);
}

// 0040cbb0
GAME_FUNCTION void run_animation_to(Object *object, u8 frame) {
  object->as_drawn_model.held_frame = frame;
  object->set(RenderFlag::morph_held);
  object->set(RenderFlag::morph_runs_on);
}

// 0040cbf0
GAME_FUNCTION void release_animation(Object *object) {
  if (!object->has(RenderFlag::one_off_morph)) object->clear(RenderFlag::morph_held);
}

// 0040cc10
GAME_FUNCTION u32 is_animation_held(const Object *object) {
  return object->has(RenderFlag::morph_held) && !object->has(RenderFlag::morph_runs_on);
}

// 0040cc30
GAME_FUNCTION void start_one_off_morph(Object *object, u16 from, u16 to, u8 steps) {
  DrawnModelPart &part = object->as_drawn_model;
  part.morph_from = from;
  part.morph_to = to;
  part.morph_time = 0;
  part.morph_steps = steps;
  object->set(RenderFlag::one_off_morph);
}

// 004f14b0
GAME_FUNCTION void start_model_morph(Object *object, i32 model, u16 from, u16 to, u8 steps) {
  object->sprite = model;
  object->morph = models[model].morph_index;
  object->draw_type = u8(Drawing::morphing_model);
  object->set(RenderFlag::morphs);
  object->clear(RenderFlag::animation_stops);
  start_one_off_morph(object, from, to, steps);
}

// 004f0f60
GAME_FUNCTION void step_flame_frame(Object *object) {
  if (++object->frame >= tile_animations[1].frame_count) object->frame = 0;
}

/** Splashes and the like vanish after their last picture. */
static bool ends_after_last_picture(u16 sprite) {
  switch (sprite) {
    case 1099:
    case 1108:
    case 1180:
    case 1194:
    case 1240:
    case 1264:
    case 1304: return true;
    default: return false;
  }
}

/** Animations in which a person walks on his feet. */
static bool leaves_footprints(u16 sprite) { return sprite == 0 || sprite == 40 || sprite == 72 || sprite == 216; }

// A picture lasts four quarters. `frame_time` counts them, for people only down to the next picture

static void step_sprite(Object &object, const DrawType &type) {
  const u16 time = object.frame_time + type.step;
  const i32 length = type.frame_count * 4;
  object.frame_time = time < length ? time : time - length;
  if (time >= length && ends_after_last_picture(object.sprite)) object.sprite = empty_sprite;
}

static void step_person_picture(Object &person, const DrawType &type) {
  if (person.frame_time != 0) {
    person.frame_time--;
  } else {
    person.frame_time = type.step;
    if (++person.frame >= animation_directions[i16(person.sprite)].frame_count) person.frame = 0;
  }
  if (leaves_footprints(person.sprite) && !has(LevelFlag2::no_footprints) && !has(LevelFlag::no_footprints))
    add_footprints(&person);
}

static void step_model_sequence(Object &object, const DrawType &type) {
  const ModelSequence &sequence = model_sequences[object.morph];
  const u16 time = object.frame_time + type.step;
  object.frame_time = time < sequence.count * 4 ? time : 0;
  object.sprite = sequence.models[object.frame_time / 4];
}

static void step_one_off_morph(Object &object, const DrawType &type) {
  DrawnModelPart &part = object.as_drawn_model;
  part.morph_time += type.step;
  if (part.morph_time >= part.morph_steps * 4) hold_animation(&object);
}

static void step_morph(Object &object, const DrawType &type) {
  const u16 time = object.frame_time + type.step;
  object.frame_time = time < morphs[object.morph].steps() * 4 ? time : 0;
}

/** People and some others only go on after a turn, not with every picture. */
static bool may_go_on(const Object &object) {
  return object.visit_stamp == frame_counter || !object.has(Flag3::animates_per_turn);
}

// 004ee7b0
GAME_FUNCTION void step_object_animation(Object *object) {
  if (object->sprite == empty_sprite || object->has(RenderFlag::animation_stops)) return;
  const DrawType &type = draw_types[object->draw_type];
  switch (type.mode) {
    case AnimationMode::still: return;
    case AnimationMode::sprites:
      if (may_go_on(*object)) step_sprite(*object, type);
      return;
    case AnimationMode::person:
      if (may_go_on(*object)) step_person_picture(*object, type);
      return;
    case AnimationMode::model_sequence: return step_model_sequence(*object, type);
    case AnimationMode::morph:
      if (object->has(RenderFlag::one_off_morph)) return step_one_off_morph(*object, type);
      if (!is_animation_held(object) && may_go_on(*object)) step_morph(*object, type);
      return;
  }
}

// 004ee770
GAME_FUNCTION void step_animations() {
  if (has(SessionFlag::paused)) return;
  for (Object *object = objects_active; object; object = object->next) step_object_animation(object);
  for (Object *object = secondary_objects_active; object; object = object->next) step_object_animation(object);
}
