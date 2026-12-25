#include "../original.h"

// 00477b90
/* Remove vehicles, triggers, stone heads, effects, wild people and Angels before Armageddon; trees
   stay */

void clear_arena_objects(T_object *object)

{
  byte bVar1;
  char cVar2;
  T_object *poVar3;
  bool bVar4;
  bool bVar5;
  T_object *poVar6;
  T_object *poVar7;
  undefined4 local_4;

  poVar3 = objects_active;
  while (poVar6 = poVar3, poVar7 = first_object, poVar3 = secondary_objects_active,
        poVar6 != (T_object *)0x0) {
    poVar3 = poVar6->next;
    bVar4 = false;
    bVar5 = false;
    switch(poVar6->class) {
    case 1:
      bVar4 = true;
      if ((poVar6->model == 1) || (poVar6->model == 8)) {
        bVar5 = true;
      }
      break;
    case 2:
      cVar2 = poVar6->field_0xa6;
      while (cVar2 != '\0') {
        leave_building_slot(poVar6,0);
        cVar2 = poVar6->field_0xa6;
      }
      break;
    default:
      bVar5 = true;
      break;
    case 5:
      bVar4 = true;
      bVar1 = poVar6->model;
      if ((((unit_type_array_scenery[bVar1].flags & 0x10) == 0) && (bVar1 != 10)) && (bVar1 != 0xc))
      {
        bVar5 = true;
      }
      break;
    case 7:
      if ((poVar6->model != 0x56) && (poVar6->model != 5)) {
        bVar5 = true;
      }
      break;
    case 9:
      if (*(short *)&poVar6->field_0x92 == 0) {
        PART(local_4,2,2) = (undefined2)(local_4 >> 0x10);
        local_4 = CONCAT22(PART(local_4,2,2),CONCAT11((char)(poVar6->y >> 8),(char)(poVar6->x >> 8))) &
                  0xfffffefe;
        apply_plan_to_ground(local_4,0,0,poVar6->tribe,3);
      }
    }
    if (bVar5) {
      if (bVar4) {
        create_ghost_puff(poVar6,'\x01');
      }
      delete_object(poVar6);
    }
  }
  while (poVar6 = poVar3, first_object = poVar7, poVar6 != (T_object *)0x0) {
    poVar3 = poVar6->next;
    if ((poVar6->class == 10) && (poVar6->model == 0x10)) {
      delete_object(poVar6);
      poVar7 = first_object;
    }
  }
  if (poVar7 < unit_array_ptr_end_1) {
    do {
      if ((poVar7->flags2 & 1) != 0) {
        poVar7->class = 0;
        poVar7->flags2 = poVar7->flags2 & 0xfffffffe;
      }
      poVar7 = poVar7 + 1;
    } while (poVar7 < unit_array_ptr_end_1);
  }
  rebuild_object_lists();
  return;
}
