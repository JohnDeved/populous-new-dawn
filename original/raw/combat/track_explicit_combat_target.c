#include "../original.h"

// 0051bf10
/* Keep walking to the chosen target; report when it is gone or cannot be reached */

undefined4 track_explicit_combat_target(T_person *param_1,int param_2)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  T_building *building;
  uint uVar4;
  uint uVar5;
  undefined4 uVar6;
  T_object *object;
  ushort *point;
  ushort local_6;
  ushort local_4;
  ushort local_2;

  uVar6 = 0;
  object = (T_object *)0x0;
  if (((*(ushort *)(param_2 + 6) != 0) &&
      (poVar1 = object_by_id[*(ushort *)(param_2 + 6)], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    object = poVar1;
  }
  if ((object == (T_object *)0x0) || (*(short *)&object->field_0x6e < 1)) {
    return 1;
  }
  if ((param_1->counter & 3) == 0) {
    building = (T_building *)building_at_person(object,'\0');
    if (building == (T_building *)0x0) {
      point = &object->x;
      uVar4 = (int)(short)*point - (int)(short)param_1->x;
      uVar5 = (int)uVar4 >> 0x1f;
      if (((int)((uVar4 ^ uVar5) - uVar5) < 0x438) &&
         (uVar4 = (int)(short)object->y - (int)(short)param_1->y, uVar5 = (int)uVar4 >> 0x1f,
         (int)((uVar4 ^ uVar5) - uVar5) < 0x438)) {
        set_direct_person_destination(param_1,(uint *)point);
      }
      else {
        uVar4 = (int)(short)param_1->goal_x - (int)(short)*point;
        uVar5 = (int)uVar4 >> 0x1f;
        if ((0x437 < (int)((uVar4 ^ uVar5) - uVar5)) ||
           (uVar4 = (int)(short)param_1->goal_y - (int)(short)object->y, uVar5 = (int)uVar4 >> 0x1f,
           0x437 < (int)((uVar4 ^ uVar5) - uVar5))) goto LAB_0051c005;
      }
    }
    else {
      building_outside_point(building,(short *)&local_4);
      if ((((param_1->goal_x ^ local_4) & 0xfe00) != 0) ||
         (((param_1->goal_y ^ local_2) & 0xfe00) != 0)) {
        point = &local_4;
LAB_0051c005:
        set_planned_person_destination(param_1,point);
      }
    }
  }
  if ((param_1->flags4 & 0x10000000) == 0) {
    return 0;
  }
  bVar2 = false;
  if (((object->flags4 & 0x400) != 0) ||
     ((cVar3 = terrain_supports_person(&object->x), cVar3 == '\0' &&
      (*(short *)&object->field_0x9f == 0)))) {
    bVar2 = true;
    uVar6 = 2;
  }
  if (param_1->model != 6) {
    if (*(short *)&object->field_0x9f != 0) {
      uVar6 = 1;
      bVar2 = true;
    }
    if (param_1->model != 6) goto LAB_0051c0df;
  }
  if (*(short *)&object->field_0x9f != 0) {
    local_6 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    if ((terrain_categories
         [(&game_state.cells[0].category)[((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 4] & 0xf].kind
        & 2) != 0) {
      bVar2 = true;
      if ((param_1->flags2 & 0x800) == 0) {
        set_direct_person_destination(param_1,(uint *)&object->x);
      }
      else {
        uVar6 = 1;
      }
    }
  }
LAB_0051c0df:
  if (!bVar2) {
    return uVar6;
  }
  release_route((T_object *)param_1);
  param_1->flags4 = param_1->flags4 & 0xefffffff;
  return uVar6;
}
