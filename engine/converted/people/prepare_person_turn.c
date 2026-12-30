#include "../original.h"

// 004d42a0
/* Before the state visit: count down reload, handle pushes and state resets, replan the route. */

void prepare_person_turn(T_person *person)

{
  uint uVar1;
  sbyte sVar2;
  byte bVar3;

  if (((person_types[person->model].flags & 0x40) != 0) && (bVar3 = person->disguise, bVar3 != 0)) {
    if (bVar3 == 1) {
      if ((person->counter & 3) == 0) {
        person->disguise = 0;
      }
    }
    else {
      person->disguise = bVar3 - 1;
    }
  }
  person->flags4 = person->flags4 & 0xffbfffff;
  stop_pushed_person(person);
  if (((person->flags2 & 0x10) == 0) ||
     (cancel_obstacle_steering((T_object *)person), (person->flags2 & 0x100000) != 0))
  goto LAB_004d4356;
  person->previous_state = person->state;
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar3 = person->model;
LAB_004d4336:
    bVar3 = person_types[bVar3].default_state;
  }
  else {
    bVar3 = person->model;
    if (bVar3 != 7) goto LAB_004d4336;
    bVar3 = 0x27;
  }
  empty_unit_function(person);
  person->state = bVar3;
  init_object_state((T_object *)person);
  person->flags2 = person->flags2 & 0xffffffef;
LAB_004d4356:
  if ((person->animation_turns != 0) &&
     (sVar2 = person->animation_turns + -1, person->animation_turns = sVar2, sVar2 == 0)) {
    refresh_person_animation(person);
  }
  uVar1 = person->flags2;
  if (((uVar1 & 0x80000000) != 0) && (person->flags2 = uVar1 & 0x7fffffff, (uVar1 & 0x80) == 0)) {
    set_planned_person_destination(person,&person->goal_x);
  }
  return;
}
