#include "../original.h"

// 004a6480
/* Run one turn of a scenery object by its state; old logs disappear. */

void step_scenery(T_object *object)

{
  byte bVar1;
  uint uVar2;
  short sVar3;
  int iVar4;
  undefined4 local_8;
  short local_4;

  if ((object->flags3 & 0x200) != 0) {
    PART(local_8,0,2) = object->x;
    PART(local_8,2,2) = object->y;
    local_4 = object->height;
  }
  switch(object->state) {
  case 1:
    step_standing_scenery((T_scenery *)object);
    break;
  case 2:
    step_sinking_scenery(object);
    break;
  case 3:
    step_scenery_fire(object);
    break;
  case 4:
    step_loose_timber((T_scenery *)object);
    break;
  case 5:
    step_burning_tree((T_scenery *)object);
    break;
  case 6:
    step_reincarnation_stone((T_scenery *)object);
    break;
  case 7:
    object->flags4 = object->flags4 | 0x2000;
    move_effect(object);
    uVar2 = object->flags2;
    object->sprite =
         (((short)object->y >> 6) + ((short)object->x >> 6) & 3U) +
         unit_type_array_scenery[object->model].model;
    if ((((uVar2 & 0x80000) == 0) && ((object->flags4 & 0x400) == 0)) &&
       (iVar4 = object->speed * 0x16, sVar3 = (short)((int)(iVar4 + (iVar4 >> 0x1f & 0x1fU)) >> 5),
       object->speed = sVar3, sVar3 < 3)) {
      object->flags2 = uVar2 | 4;
      if ((uVar2 & 0x100000) == 0) {
        empty_unit_function(object);
        object->state = 1;
        init_object_state(object);
      }
      *(undefined2 *)&object->field_0x7c = 0x80;
    }
    break;
  case 9:
    step_replant(object);
    break;
  case 10:
    step_worship_head(object);
    break;
  case 0xb:
    step_head_motion(object);
    break;
  case 0xc:
    step_head_motion(object);
    break;
  case 0xd:
    follow_linked_object(object,&object->field_0x95);
  }
  if ((object->flags3 & 0x200) != 0) {
    object->velocity_x = object->x - (short)local_8;
    object->velocity_y = object->y - PART(local_8,2,2);
    object->velocity_height = object->height - local_4;
  }
  if (((unit_type_array_scenery[object->model].flags & 4) != 0) &&
     (bVar1 = object->reaction_duration, bVar1 != 0)) {
    if (bVar1 < 2) {
      if (object->reaction_timer == 0) {
        object->reaction_duration = 0;
      }
      else {
        object->reaction_timer = object->reaction_timer - 1;
      }
    }
    else {
      object->reaction_duration = bVar1 - 1;
      if ((byte)(bVar1 - 1) == 1) {
        object->flags4 = object->flags4 & 0xffefffff;
      }
    }
  }
  if ((object->model == 0xb) &&
     (iVar4 = *(int *)&object->field_0x99 + 1, *(int *)&object->field_0x99 = iVar4, 0x2a2f < iVar4))
  {
    remove_scenery(object);
  }
  return;
}
