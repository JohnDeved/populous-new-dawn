#include "../original.h"

// 00446120
/* One turn of a creature: movement, needs, fleeing, its state and drowning */

void step_creature(T_object *object)

{
  byte *pbVar1;
  undefined1 *puVar2;
  char cVar3;
  short sVar4;
  int iVar5;
  uint uVar6;
  byte bVar7;

  bVar7 = 0;
  if (object->field_0x97 != '\0') {
    object->field_0x97 = object->field_0x97 + -1;
  }
  if ((object->flags2 & 0x2014) != 0) {
    object->flags2 = object->flags2 & 0xffffdfeb;
    release_creature_cell(object);
    object->state = 0x13;
    if (object->model != 4) {
      object->state = 2;
    }
  }
  stop_pushed_person(object);
  if (object->model == 4) {
    step_eagle_flight(object);
  }
  else {
    step_physics((T_person *)object);
  }
  step_creature_needs(object);
  note_creature_neighbours(object);
  decide_creature_herding(object);
  if (((object->state != 0xf) &&
      ((*(uint *)&object->field_0x7e &
       (uint)(byte)unit_type_creature_ARRAY_005a7848[object->model].field_0x1a) != 0)) &&
     ((object->flags2 & 0x100000) == 0)) {
    uVar6 = *(uint *)&object->field_0x7a;
    if (uVar6 != 0xffffffff) {
      game_state.cells[((uVar6 & 0xfe00) >> 1 | uVar6 & 0xfe) >> 1].flags =
           game_state.cells[((uVar6 & 0xfe00) >> 1 | uVar6 & 0xfe) >> 1].flags & 0xffff7fff;
      *(undefined4 *)&object->field_0x7a = 0xffffffff;
    }
    empty_unit_function(object);
    object->state = 0xf;
    init_object_state(object);
  }
  iVar5 = object->state - 1;
  switch(iVar5) {
  case 0:
    bVar7 = 0;
    cVar3 = sink_step(object,*(short *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x6,
                      (int)*(short *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x8);
    if (cVar3 == '\x01') {
      bVar7 = 2;
    }
    else if (cVar3 == '\x02') {
      bVar7 = 0x17;
    }
    if (bVar7 != 0) {
      object->flags2 = object->flags2 & 0xfffffffd;
    }
    break;
  case 1:
    bVar7 = step_creature_wander(object);
    break;
  case 2:
    bVar7 = step_creature_walk_to_water(object);
    break;
  case 3:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 2;
      release_creature_cell(object);
    }
    break;
  case 4:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if ((sVar4 < 1) || ((object->flags2 & 0x2004) != 0)) {
      bVar7 = 2;
    }
    break;
  case 5:
    bVar7 = step_creature_walk_to_tree(object);
    break;
  case 6:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 2;
      live_object(CONCAT22((short)((uint)iVar5 >> 0x10),*(undefined2 *)&object->field_0x86));
    }
    break;
  case 10:
    bVar7 = step_creature_walk_to_pasture(object);
    break;
  case 0xb:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 2;
    }
    break;
  case 0xc:
    bVar7 = step_creature_walk_to_shore_food(object);
    break;
  case 0xd:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 2;
    }
    break;
  case 0xe:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 2;
    }
    break;
  case 0xf:
    bVar7 = step_creature_hunt(object);
    break;
  case 0x10:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 2;
    }
    break;
  case 0x11:
    puVar2 = &object->field_0x84;
    *(short *)puVar2 = *(short *)puVar2 + -1;
    if (*(short *)puVar2 < 0) {
      pick_creature_heading(object);
    }
    goto LAB_004464c0;
  case 0x12:
    if ((((object->counter & 0x7f) == 0) && (object->speed != 0)) && (object->state != 0x14)) {
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
      *(short *)&object->field_0x93 = (short)((ulonglong)game_state.random % 0x578) + 0x32;
    }
    puVar2 = &object->field_0x84;
    *(short *)puVar2 = *(short *)puVar2 + -1;
    if (*(short *)puVar2 < 0) {
      pick_creature_heading(object);
    }
    goto LAB_004464c0;
  case 0x13:
    bVar7 = step_eagle_approach(object);
    break;
  case 0x14:
    bVar7 = 0;
    sVar4 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar4;
    if (sVar4 < 1) {
      bVar7 = 0x13;
    }
    break;
  case 0x15:
    bVar7 = 0;
    if (*(short *)&object->field_0x93 == object->height) {
      bVar7 = 0x13;
    }
    break;
  case 0x16:
    *(int *)(*(int *)(unit_type_creature_ARRAY_005a7848 + object->model) + 8) =
         *(int *)(*(int *)(unit_type_creature_ARRAY_005a7848 + object->model) + 8) + 1;
    remove_object(object);
LAB_004464c0:
    bVar7 = 0;
  }
  if (object->class != 0) {
    if (bVar7 != 0) {
      empty_unit_function(object);
      object->state = bVar7;
      init_object_state(object);
    }
    if ((((object->flags2 & 0x100000) == 0) &&
        ((unit_type_creature_ARRAY_005a7848[object->model].field_0x1c & 1) == 0)) &&
       (cVar3 = terrain_supports_person(&object->x), cVar3 == '\0')) {
      change_object_state(object,1);
    }
  }
  uVar6 = object->flags2;
  object->flags2 = uVar6 & 0xfffffffb;
  object->flags2 = uVar6 & 0xffffdffb;
  if ((object->flags4 & 0x400) != 0) {
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x80;
    return;
  }
  object->render_flags = object->render_flags & 0x7fff;
  return;
}
