#include "../original.h"

// 00501ab0
/* Find a nearby formation of the same model and similar heading with a free place. */

byte find_marching_formation(T_object *object,T_object **param_2)

{
  sbyte sVar1;
  byte bVar2;
  byte bVar3;
  undefined2 uVar4;
  T_object *poVar5;
  undefined2 uVar6;
  short sVar7;
  uint uVar8;
  int iVar9;
  uint uVar10;
  undefined8 local_8;

  sVar1 = object->tribe;
  bVar2 = object->model;
  PART(local_8,4,4) =
       calc_squared_distance_toroidal((T_position *)&object->waypoint_x,(T_position *)&object->x);
  poVar5 = game_state.tribes[sVar1].formations;
  do {
    if (poVar5 == (T_object *)0x0) {
      return 0;
    }
    if ((((poVar5->class != 0) && (poVar5->substate == bVar2)) &&
        (uVar8 = (int)(short)poVar5->x - (int)(short)object->x, uVar10 = (int)uVar8 >> 0x1f,
        (int)((uVar8 ^ uVar10) - uVar10) < 0x838)) &&
       (((uVar8 = (int)(short)poVar5->y - (int)(short)object->y, uVar10 = (int)uVar8 >> 0x1f,
         (int)((uVar8 ^ uVar10) - uVar10) < 0x838 &&
         (sVar7 = angle_distance(object->heading,poVar5->heading), sVar7 < 0x71)) &&
        (bVar3 = poVar5->field_0x69, bVar3 < 0xb)))) {
      uVar4 = poVar5->x;
      uVar6 = poVar5->y;
      PART(local_8,2,2) = uVar6 + (char)(&poVar5->field_0x83)[(uint)bVar3 * 2] * 0x10;
      PART(local_8,0,2) = uVar4 + (char)(&poVar5->field_0x82)[(uint)bVar3 * 2] * 0x10;
      iVar9 = calc_squared_distance_toroidal((T_position *)&poVar5->turn_to_x,(T_position *)&local_8);
      if (iVar9 - PART(local_8,4,4) < 0x41) {
        *param_2 = poVar5;
        return 1;
      }
    }
    poVar5 = poVar5->next_in_list;
  } while( true );
}
