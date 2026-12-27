// What every object does in the way of its kind: begin, enter a state, take a step. And copies of objects.
#include "buildings/buildings.h"
#include "effects/effects.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "people/people.h"
#include "scenery/scenery.h"
#include "spells/spells.h"
#include "vehicles/vehicles.h"

// 004ed580
GAME_FUNCTION void init_object_type(Object *object) {
  switch (object->kind) {
    case Kind::none: break;
    case Kind::person: init_person(object); break;
    case Kind::building: init_building(object); break;
    case Kind::creature: init_creature(object); break;
    case Kind::vehicle: init_vehicle(object); break;
    case Kind::scenery: init_scenery(object); break;
    case Kind::general: init_general_object(object); break;
    case Kind::effect: init_effect(object); break;
    case Kind::shot: init_shot(object); break;
    case Kind::plan: init_building_plan(object); break;
    case Kind::helper: init_internal_object(object); break;
    case Kind::spell: init_spell(object); break;
  }
  object->set(Flag4::counted);
  object->set(Flag3::set_up);
  object->visit_stamp = frame_counter;
}

static void begin_state(Object &object) {
  switch (object.kind) {
    case Kind::none: return;
    case Kind::person: return init_person_state(&object);
    case Kind::building: return init_building_state(&object);
    case Kind::creature: init_creature_state(&object); return;
    case Kind::vehicle: return init_vehicle_state(&object);
    case Kind::scenery: return init_scenery_state(&object);
    case Kind::general: return init_general_state(&object);
    case Kind::effect: return init_effect_state(&object);
    case Kind::shot: return init_shot_state(&object);
    case Kind::plan: return init_building_plan_state(&object);
    case Kind::helper: return init_internal_object_state(&object);
    case Kind::spell: return init_spell_state(&object);
  }
}

// 004ed640
GAME_FUNCTION void init_object_state(Object *object) { begin_state(*object); }

// 004ed6f0
GAME_FUNCTION void empty_unit_function(void *) {}

// 00402e20
GAME_FUNCTION u8 empty_402e20() { return 1; }

// 00401b10
GAME_FUNCTION void change_object_state(Object *object, u8 state) { enter_state(*object, state); }

// 004ed700
GAME_FUNCTION void step_object(Object *object) {
  switch (object->kind) {
    case Kind::none: break;
    case Kind::person: step_person(object); break;
    case Kind::building: step_building(object); break;
    case Kind::creature: step_creature(object); break;
    case Kind::vehicle: step_vehicle(object); break;
    case Kind::scenery: step_scenery(object); break;
    case Kind::general: step_general_object(object); break;
    case Kind::effect: step_effect(object); break;
    case Kind::shot: step_shot(object); break;
    case Kind::plan: step_building_plan(object); break;
    case Kind::helper: step_internal_object(object); break;
    case Kind::spell: step_spell(object); break;
  }
  object->visit_stamp = frame_counter;
}

/** Take some bits from one number and all others from another. */
static u32 mixed(u32 bits, u32 from, u32 others) { return (from & bits) | (others & ~bits); }

// 004ede10
GAME_FUNCTION void copy_object_template(Object *object, const Object *source) {
  const Object own = *object;
  *object = *source;
  object->previous = own.previous;
  object->next = own.next;
  object->next_in_list = nullptr;
  object->cell_next = own.cell_next;
  object->cell_previous = own.cell_previous;
  object->id = own.id;
  object->position = own.position;
  object->state = own.state;
  object->counter = own.counter;
  object->flags2 = mixed(u32(Flag2::dead) | u32(Flag2::in_cell), own.flags2, source->flags2);
  object->flags4 = mixed(u32(Flag4::counted), own.flags4, source->flags4);
  object->flags3 = mixed(u32(Flag3::set_up), own.flags3, source->flags3);
}

static void suspend(Object &object) {
  object.clear(Flag4::counted);
  if (object.has(Flag2::in_cell)) leave_cell(object);
  put_out_light(object);
  if (!object.has(Flag2::state_is_locked)) {
    object.state = 0;
    begin_state(object);
  }
  if (object.kind == Kind::building) release_building(&object);
  refresh_scenery_flags(u32(object.position.point().half_cell().corner().packed()));
}

// 004edf50
GAME_FUNCTION void suspend_trigger_templates() {
  for (Object *trigger = first_object; trigger < objects_end; trigger++) {
    if (!trigger->is(GeneralModel::trigger)) continue;
    for (const ObjectId &link : trigger->as_trigger.links)
      if (link != ObjectId::none && find(link)->has(Flag4::counted)) suspend(*find(link));
  }
}
