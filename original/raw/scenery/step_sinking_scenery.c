#include "../original.h"

// 004a6fd0
/* Sink scenery that lost its ground, or bring it back on land */

void step_sinking_scenery(T_object *param_1)

{
  byte bVar1;
  char cVar2;
  int iVar3;
  short sVar4;
  int iVar5;
  undefined2 local_a;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  cVar2 = terrain_supports_person(&param_1->x);
  if (cVar2 == '\0') {
    bVar1 = param_1->model;
    sVar4 = unit_type_array_scenery[bVar1].sink_step + param_1->height;
    param_1->height = sVar4;
    if (bVar1 == 9) {
      switch(param_1->field_0x97) {
      case 1:
        iVar5 = -700;
        break;
      case 2:
        iVar5 = -600;
        break;
      case 3:
        iVar5 = -0x226;
        break;
      case 4:
        iVar5 = -0x226;
        break;
      default:
        iVar5 = -0x226;
      }
    }
    else {
      iVar5 = (int)unit_type_array_scenery[bVar1].sink_depth;
    }
    iVar3 = calc_point_height(param_1->x,param_1->y);
    if ((int)sVar4 <= (short)iVar3 + iVar5) {
      remove_scenery(param_1);
    }
    iVar3 = 0;
    iVar5 = -1;
    do {
      if (iVar5 != -1) goto LAB_004a710d;
      frame_8.local_8.height = param_1->height;
      frame_8.local_8.x = param_1->x;
      frame_8.local_8.y = param_1->y;
      move_by_angle(&frame_8.local_8,(short)iVar3 << 8,0x200);
      local_a = CONCAT11(PART(frame_8.local_8.y,1,1),PART(frame_8.local_8.x,1,1));
      if ((terrain_categories
           [(&game_state.cells[0].category)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4] & 0xf].
           kind & 2) != 0) {
        iVar5 = iVar3;
      }
      iVar3 = iVar3 + 1;
    } while (iVar3 < 8);
    if (iVar5 != -1) {
LAB_004a710d:
      tilt_toward_sector((short)iVar5 << 8,(ushort *)&param_1->field_0x6c,
                         (ushort *)&param_1->field_0x6e);
      return;
    }
  }
  else {
    *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x20;
    param_1->flags3 = param_1->flags3 & 0xffdfffff;
    if ((param_1->flags2 & 0x100000) == 0) {
      empty_unit_function(param_1);
      param_1->state = 1;
      init_object_state(param_1);
    }
  }
  return;
}
