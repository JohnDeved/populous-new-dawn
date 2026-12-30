#include "../original.h"

// 0043aec0
/* Meant to end state 23 for the enemies in a square around a Preacher; the loop never leaves the
   corner cell with the lowest x and y, so only that one is freed */

void release_sermon_listeners(T_object *object,int param_2)

{
  int iVar1;
  ushort uVar2;
  T_object *object_00;
  byte bVar3;
  int iVar4;
  undefined2 local_6;
  ushort local_4;

  if ((object->flags4 & 0x800) == 0) {
    local_4 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    bVar3 = (byte)param_2 & 0xfe;
    PART(local_6,0,1) = (char)local_4;
    PART(local_6,1,1) = (char)(local_4 >> 8);
    local_6 = CONCAT11(PART(local_6,1,1) - bVar3,(char)local_6 - bVar3);
    for (iVar1 = param_2; iVar4 = param_2, iVar1 != 0; iVar1 = iVar1 + -1) {
      for (; iVar4 != 0; iVar4 = iVar4 + -1) {
        uVar2 = (&game_state.cells[0].first_object)[((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2];
        if (uVar2 != 0) {
          for (object_00 = object_by_id[(short)uVar2]; object_00 != (T_object *)0x0;
              object_00 = object_by_id[object_00->cell_next]) {
            if ((((object_00->class == 1) && (object_00->tribe != object->tribe)) &&
                (object_00->model != 7)) &&
               (((object_00->model != 4 && (object_00->state == 0x17)) &&
                (cancel_obstacle_steering(object_00), (object_00->flags2 & 0x100000) == 0)))) {
              object_00->field_0x7d = object_00->state;
              if (((byte)game_state.game_flags & 2) == 0) {
                bVar3 = object_00->model;
LAB_0043afc4:
                bVar3 = person_types[bVar3].default_state;
              }
              else {
                bVar3 = object_00->model;
                if (bVar3 != 7) goto LAB_0043afc4;
                bVar3 = 0x27;
              }
              empty_unit_function(object_00);
              object_00->state = bVar3;
              init_object_state(object_00);
            }
          }
        }
      }
    }
  }
  return;
}
